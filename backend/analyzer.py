"""Structural parse of a public GitHub repo: files, routes, models, functions, tests, config and signals."""
import ast
import io
import re
import zipfile

import requests

MAX_ZIP = 60 * 1024 * 1024
MAX_FILES = 300
MAX_FILE_BYTES = 200 * 1024
SKIP_DIRS = {"node_modules", ".git", "venv", ".venv", "env", "dist", "build", "target", "__pycache__", ".next", "vendor", "site-packages", ".idea", ".vscode", "coverage", "migrations"}
CODE_EXT = {".py": "python", ".js": "js", ".jsx": "js", ".mjs": "js", ".cjs": "js", ".ts": "js", ".tsx": "js", ".java": "java"}
META_NAMES = {"requirements.txt", "package.json", "pom.xml", "build.gradle", "dockerfile", "docker-compose.yml", "docker-compose.yaml", ".gitignore", ".env.example", ".env.sample", "procfile", "render.yaml", "fly.toml", "vercel.json", "pyproject.toml", "readme.md", "readme"}
METHODS = {"get", "post", "put", "patch", "delete"}


class RepoError(Exception):
    pass


def parse_repo_url(url: str):
    m = re.search(r"github\.com[/:]([\w.-]+)/([\w.-]+)", url.strip())
    if not m:
        raise RepoError("That doesn't look like a GitHub repo URL. Use https://github.com/owner/repo")
    owner, repo = m.group(1), m.group(2)
    if repo.endswith(".git"):
        repo = repo[:-4]
    b = re.search(r"/tree/([^\s?#]+)", url)
    return owner, repo, (b.group(1).strip("/") if b else None)


def fetch_repo(owner: str, repo: str, branch=None):
    ref = f"refs/heads/{branch}" if branch else "HEAD"
    try:
        r = requests.get(f"https://github.com/{owner}/{repo}/archive/{ref}.zip", stream=True, timeout=30, allow_redirects=True)
    except requests.RequestException:
        raise RepoError("Could not reach GitHub. Try again in a moment.")
    if r.status_code == 404:
        raise RepoError("Repository not found or private. This version reads public repos only.")
    if r.status_code != 200:
        raise RepoError(f"GitHub returned status {r.status_code}. Try again shortly.")
    buf, size = io.BytesIO(), 0
    for chunk in r.iter_content(1 << 16):
        size += len(chunk)
        if size > MAX_ZIP:
            raise RepoError("Repository is larger than 60 MB. Submit a trimmed repo without build artefacts.")
        buf.write(chunk)
    try:
        z = zipfile.ZipFile(buf)
    except zipfile.BadZipFile:
        raise RepoError("GitHub did not return a valid archive. The repo may be empty.")
    names = [n for n in z.namelist() if not n.endswith("/")]
    if not names:
        raise RepoError("The repository is empty.")
    root = z.namelist()[0].split("/")[0]
    tail = root.rsplit("-", 1)[-1]
    sha = tail if re.fullmatch(r"[0-9a-f]{40}", tail) else None
    cands = []
    for n in names:
        rel = n[len(root) + 1:]
        parts = rel.split("/")
        if any(p in SKIP_DIRS for p in parts[:-1]) or not rel:
            continue
        base = parts[-1].lower()
        ext = "." + base.rsplit(".", 1)[-1] if "." in base else ""
        if ext in CODE_EXT or base in META_NAMES or rel.startswith(".github/workflows/"):
            cands.append((rel, n))
    total = len(cands)
    cands.sort(key=lambda t: (t[0].count("/"), len(t[0])))
    sampled = total > MAX_FILES
    files = {}
    for rel, n in cands[:MAX_FILES]:
        info = z.getinfo(n)
        if info.file_size > MAX_FILE_BYTES:
            continue
        try:
            files[rel] = z.read(n).decode("utf-8", errors="replace")
        except Exception:
            continue
    if not files:
        raise RepoError("No source files found. Wingtern reads Python, JavaScript/TypeScript and Java.")
    return {"files": files, "sha": sha, "sampled": sampled, "total_files": total}


def is_test_path(p: str) -> bool:
    pl = p.lower()
    return bool(re.search(r"(^|/)(tests?|__tests__)/|test_[^/]*\.py$|_test\.(py|go|js)$|\.(test|spec)\.[jt]sx?$|src/test/|Test\.java$", pl, re.I))


def lang_of(path: str):
    base = path.rsplit("/", 1)[-1].lower()
    ext = "." + base.rsplit(".", 1)[-1] if "." in base else ""
    return CODE_EXT.get(ext)


def _py_parse(path, text, S):
    try:
        tree = ast.parse(text)
    except SyntaxError:
        for i, line in enumerate(text.splitlines(), 1):
            m = re.match(r"\s*(?:async\s+)?def\s+(\w+)", line)
            if m:
                S["functions"].append({"file": path, "line": i, "name": m.group(1)})
        return
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            S["functions"].append({"file": path, "line": node.lineno, "name": node.name})
            for d in node.decorator_list:
                if isinstance(d, ast.Call) and isinstance(d.func, ast.Attribute):
                    meth = d.func.attr.lower()
                    if meth in METHODS or meth == "route":
                        route = ""
                        if d.args and isinstance(d.args[0], ast.Constant) and isinstance(d.args[0].value, str):
                            route = d.args[0].value
                        if meth == "route":
                            ms = [k for k in d.keywords if k.arg == "methods"]
                            meth = "get"
                            if ms and isinstance(ms[0].value, (ast.List, ast.Tuple)) and ms[0].value.elts:
                                e = ms[0].value.elts[0]
                                meth = str(getattr(e, "value", "get")).lower()
                        S["routes"].append({"file": path, "line": node.lineno, "method": meth.upper(), "path": route, "func": node.name})
        elif isinstance(node, ast.ClassDef):
            bases = [ast.unparse(b) for b in node.bases]
            if any(re.search(r"Model|Base|Document|Schema", b) for b in bases):
                S["models"].append({"file": path, "line": node.lineno, "name": node.name, "kind": ", ".join(bases)})


def _js_parse(path, text, S):
    for i, line in enumerate(text.splitlines(), 1):
        m = re.search(r"\b(?:app|router|\w+Router|server|api)\.(get|post|put|patch|delete)\(\s*['\"`]([^'\"`]*)", line)
        if m:
            S["routes"].append({"file": path, "line": i, "method": m.group(1).upper(), "path": m.group(2), "func": ""})
        m = re.search(r"(?:function\s+(\w+)|(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*=>)", line)
        if m:
            S["functions"].append({"file": path, "line": i, "name": m.group(1) or m.group(2)})
        if re.search(r"mongoose\.model\(|new\s+(?:mongoose\.)?Schema\(|sequelize\.define\(|extends\s+Model\b|@Entity", line):
            nm = re.search(r"model\(\s*['\"](\w+)|define\(\s*['\"](\w+)|class\s+(\w+)", line)
            S["models"].append({"file": path, "line": i, "name": (nm and next((g for g in nm.groups() if g), "")) or "Schema", "kind": "js-model"})


def _java_parse(path, text, S):
    lines = text.splitlines()
    for i, line in enumerate(lines, 1):
        m = re.search(r"@(Get|Post|Put|Patch|Delete)Mapping(?:\(\s*(?:value\s*=\s*)?\"?([^\")]*))?", line)
        if m:
            fn = ""
            for j in range(i, min(i + 4, len(lines))):
                mm = re.search(r"(\w+)\s*\(", lines[j])
                if mm and not lines[j].strip().startswith("@"):
                    fn = mm.group(1)
                    break
            S["routes"].append({"file": path, "line": i, "method": m.group(1).upper(), "path": m.group(2) or "", "func": fn})
        if "@Entity" in line:
            for j in range(i, min(i + 5, len(lines))):
                mm = re.search(r"class\s+(\w+)", lines[j])
                if mm:
                    S["models"].append({"file": path, "line": j + 1, "name": mm.group(1), "kind": "@Entity"})
                    break
        m = re.search(r"(?:public|private|protected)\s+[\w<>\[\], ?]+\s+(\w+)\s*\([^)]*\)\s*(?:throws [\w, ]+)?\{", line)
        if m:
            S["functions"].append({"file": path, "line": i, "name": m.group(1)})


SIGNALS = {
    "auth": r"jwt|jsonwebtoken|OAuth2PasswordBearer|passport|@PreAuthorize|spring-boot-starter-security|SecurityFilterChain|HTTPBearer|get_current_user|authenticate|verify_token|Authorization",
    "password_hash": r"bcrypt|argon2|passlib|scrypt|BCryptPasswordEncoder|pbkdf2",
    "db": r"sqlalchemy|pymongo|motor|mongoose|prisma|sequelize|psycopg|sqlite3|typeorm|@Entity|JpaRepository|mysql|knex|django\.db|tortoise|peewee|sqlmodel|mongodb|\bpg\b",
    "validation": r"pydantic|BaseModel|\bjoi\b|\bzod\b|express-validator|@Valid|class-validator|marshmallow|\byup\b|validate\(|validationResult",
    "error_handling": r"HTTPException|\btry\s*:|\bexcept\b|catch\s*\(|\.catch\(|@ExceptionHandler|ResponseStatusException|next\(err|errorHandler|res\.status\(4|res\.status\(5|abort\(",
    "pagination": r"\blimit\b|\boffset\b|\.skip\(|page_size|Pageable|per_page|paginate|\bpage\b\s*[=:]",
    "rate_limit": r"slowapi|rate-limit|rateLimit|ratelimit|Bucket4j|throttle|flask_limiter",
    "env_usage": r"os\.environ|os\.getenv|process\.env|dotenv|@Value\(|System\.getenv",
    "logging": r"logging\.|getLogger|\blogger\b|winston|\bpino\b|slf4j|\bmorgan\b|console\.(error|warn)",
}
SECRET_RE = re.compile(r"""(?i)\b(secret|password|passwd|api[_-]?key|token|private[_-]?key)\w*\s*[:=]\s*["'][^"'\s{}$]{6,}["']""")
SKILLS = {
    "FastAPI": r"from fastapi|import fastapi|FastAPI\(",
    "Flask": r"from flask|import flask",
    "Django": r"from django|import django",
    "Express": r"require\(\s*['\"]express|from ['\"]express",
    "React": r"from ['\"]react['\"]|require\(\s*['\"]react['\"]",
    "Spring Boot": r"org\.springframework|@SpringBootApplication",
    "MongoDB": r"pymongo|motor|mongoose|mongodb",
    "PostgreSQL": r"psycopg|postgres|\bpg\b",
    "MySQL": r"mysql",
    "SQL": r"sqlalchemy|sqlite3|CREATE TABLE|SELECT .* FROM|sequelize|JpaRepository|prisma",
}


def _scan(files, S):
    sig_left = dict(SIGNALS)
    skill_left = dict(SKILLS)
    sig = {k: None for k in SIGNALS}
    sk = {}
    secrets = []
    comp_sig = {k: re.compile(v, re.I if k not in ("validation",) else 0) for k, v in SIGNALS.items()}
    comp_sk = {k: re.compile(v, re.I) for k, v in SKILLS.items()}
    for path, text in files.items():
        base = path.rsplit("/", 1)[-1].lower()
        code = lang_of(path) is not None
        meta = base in ("requirements.txt", "package.json", "pom.xml", "build.gradle", "pyproject.toml")
        if not (code or meta):
            continue
        test = is_test_path(path)
        for i, line in enumerate(text.splitlines(), 1):
            if not test:
                for k, rx in comp_sig.items():
                    if sig[k] is None and rx.search(line):
                        sig[k] = {"file": path, "line": i}
                if code and SECRET_RE.search(line) and not re.search(r"environ|getenv|process\.env|\$\{|example|your[_-]|xxx|placeholder", line, re.I) and len(secrets) < 5:
                    secrets.append({"file": path, "line": i})
            for k, rx in comp_sk.items():
                if k not in sk and rx.search(line):
                    sk[k] = {"file": path, "line": i}
    S["signals"] = sig
    S["hardcoded_secrets"] = secrets
    S["skill_evidence"] = sk


def parse_structure(owner, repo, fetched):
    files = fetched["files"]
    S = {"repo": f"{owner}/{repo}", "sha": fetched["sha"], "sampled": fetched["sampled"], "total_files": fetched["total_files"],
         "languages": {}, "files": [], "routes": [], "models": [], "functions": [], "tests": [], "config": {}}
    for path, text in files.items():
        lg = lang_of(path)
        if not lg:
            continue
        n = text.count("\n") + 1
        S["files"].append({"path": path, "lang": lg, "lines": n})
        S["languages"][lg] = S["languages"].get(lg, 0) + 1
        if is_test_path(path):
            S["tests"].append(path)
            continue
        {"python": _py_parse, "js": _js_parse, "java": _java_parse}[lg](path, text, S)
    low = {p.lower(): p for p in files}
    readme = next((files[p] for l, p in low.items() if l.split("/")[-1].startswith("readme") and l.count("/") == 0), "")
    S["config"] = {
        "readme_chars": len(readme.strip()),
        "dockerfile": any(l.split("/")[-1] == "dockerfile" for l in low),
        "env_example": any(l.split("/")[-1] in (".env.example", ".env.sample") for l in low),
        "gitignore": any(l.split("/")[-1] == ".gitignore" for l in low),
        "ci": any(l.startswith(".github/workflows/") for l in low),
        "deploy_file": any(l.split("/")[-1] in ("procfile", "render.yaml", "fly.toml", "vercel.json", "dockerfile", "docker-compose.yml", "docker-compose.yaml") for l in low),
    }
    _scan(files, S)
    S["functions"] = S["functions"][:300]
    return S


def _ev(*items):
    return [{"file": i["file"], "line": i["line"]} for i in items if i]


def run_detector(name, S):
    sig, cfg = S["signals"], S["config"]
    routes, models = S["routes"], S["models"]
    if name in ("routes_min2", "routes_min3"):
        need = 2 if name.endswith("2") else 3
        n = len(routes)
        sc = 1.0 if n >= need else (0.5 if n >= 1 else 0.0)
        return sc, _ev(*routes[:3]), f"{n} route(s) found"
    if name == "routes_crud":
        ms = {r["method"] for r in routes}
        hit = len({"GET", "POST", "DELETE"} & ms) + (1 if ms & {"PUT", "PATCH"} else 0)
        sc = 1.0 if hit == 4 else (0.5 if hit >= 2 else 0.0)
        return sc, _ev(*routes[:4]), "methods seen: " + (", ".join(sorted(ms)) or "none")
    if name == "models_defined":
        n = len(models)
        return (1.0 if n >= 2 else 0.7 if n == 1 else 0.0), _ev(*models[:3]), f"{n} model(s)"
    if name == "auth_present":
        a, h = sig["auth"], sig["password_hash"]
        sc = 1.0 if (a and h) else 0.6 if a else 0.4 if h else 0.0
        return sc, _ev(a, h), "token auth " + ("found" if a else "missing") + ", password hashing " + ("found" if h else "missing")
    if name == "no_hardcoded_secrets":
        if S["hardcoded_secrets"]:
            return 0.0, _ev(*S["hardcoded_secrets"][:3]), "possible hardcoded secret"
        return (1.0 if sig["env_usage"] else 0.7), _ev(sig["env_usage"]), "no hardcoded secrets detected"
    if name == "env_config":
        e = sig["env_usage"]
        sc = 1.0 if (e and (cfg["env_example"] or cfg["gitignore"])) else 0.6 if e else 0.0
        return sc, _ev(e), "env usage " + ("found" if e else "missing") + (", example env present" if cfg["env_example"] else "")
    if name == "db_present":
        return (1.0 if sig["db"] else 0.0), _ev(sig["db"]), "database layer " + ("found" if sig["db"] else "not found")
    if name in ("validation", "error_handling", "pagination", "rate_limit", "logging"):
        s = sig[name]
        return (1.0 if s else 0.0), _ev(s), name.replace("_", " ") + (" found" if s else " not found")
    if name == "tests_present":
        n = len(S["tests"])
        return (1.0 if n >= 2 else 0.6 if n == 1 else 0.0), [{"file": p, "line": 1} for p in S["tests"][:3]], f"{n} test file(s)"
    if name == "readme":
        n = cfg["readme_chars"]
        return (1.0 if n >= 300 else 0.5 if n > 0 else 0.0), [], f"README {n} chars"
    if name == "ci":
        return (1.0 if cfg["ci"] else 0.0), [], "CI workflow " + ("found" if cfg["ci"] else "missing")
    if name == "deploy_config":
        return (1.0 if cfg["deploy_file"] else 0.0), [], "deploy config " + ("found" if cfg["deploy_file"] else "missing")
    if name == "health_endpoint":
        hit = next((r for r in routes if re.search(r"health|ping|status|ready|live", r["path"], re.I)), None)
        return (1.0 if hit else 0.0), _ev(hit), "health route " + ("found" if hit else "missing")
    return 0.0, [], "unknown detector"


def numbered(text: str, start=1, end=None):
    lines = text.splitlines()
    end = end or len(lines)
    return "\n".join(f"{i:>4}| {lines[i - 1]}" for i in range(start, min(end, len(lines)) + 1))


def select_code(files, S, budget=55000):
    prio = {}
    for r in S["routes"]:
        prio[r["file"]] = prio.get(r["file"], 0) + 3
    for m in S["models"]:
        prio[m["file"]] = prio.get(m["file"], 0) + 2
    for k, v in S["signals"].items():
        if v:
            prio[v["file"]] = prio.get(v["file"], 0) + 1
    ordered = sorted((p for p in files if lang_of(p) and not is_test_path(p)), key=lambda p: (-prio.get(p, 0), p.count("/")))
    chosen, used = [], 0
    for p in ordered:
        txt = numbered(files[p], 1, 300)
        if used + len(txt) > budget:
            continue
        chosen.append((p, txt))
        used += len(txt)
    return chosen


def snippet_for(text, start, end, ctx=3):
    lines = text.splitlines()
    a, b = max(1, start - ctx), min(len(lines), end + ctx)
    return [{"n": i, "text": lines[i - 1][:240], "hl": start <= i <= end} for i in range(a, b + 1)]

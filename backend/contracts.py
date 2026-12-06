"""Fixed technical contracts, problem sparks and score constants. Seeded sample values, not a validated benchmark."""

PILLARS = ["structure", "hygiene", "production", "viva"]
PILLAR_LABELS = {
    "structure": "Code Structure",
    "hygiene": "API & DB Hygiene",
    "production": "Production Readiness",
    "viva": "Viva Defense",
}
PILLAR_MAX = 25
UNVERIFIED_CAP = 60
INTERNSHIP_BENCHMARK = 60
VERIFY_CONFIDENCE = 0.7
VIVA_PASS = 0.6


def _c(cid, text, pillar, weight, detector):
    return {"id": cid, "text": text, "pillar": pillar, "weight": weight, "detector": detector}


CONTRACTS = [
    {
        "id": "starter", "order": 0, "starter": True, "weight": 0.0,
        "title": "Starter Mission: Hello, Real API",
        "stack": "Any: Python, Node/Express or Java",
        "summary": "No repos yet? Ship a tiny HTTP service with two working routes and a README. This is a first step, not a grade.",
        "checks": [
            _c("s1", "At least 2 HTTP routes are defined", "structure", 1, "routes_min2"),
            _c("s2", "No secrets or passwords hardcoded in source", "hygiene", 1, "no_hardcoded_secrets"),
            _c("s3", "README explains how to run it", "production", 1, "readme"),
        ],
    },
    {
        "id": "c1", "order": 1, "starter": False, "weight": 0.20,
        "title": "REST API with Auth",
        "stack": "FastAPI, Express or Spring Boot",
        "summary": "A small REST service where users register, log in and reach protected routes with a token.",
        "checks": [
            _c("c1a", "At least 3 HTTP routes, grouped sensibly", "structure", 1, "routes_min3"),
            _c("c1b", "Data models or schemas are defined explicitly", "structure", 1, "models_defined"),
            _c("c1c", "Login uses hashed passwords and token-based auth", "hygiene", 2, "auth_present"),
            _c("c1d", "No secrets hardcoded in source", "hygiene", 1, "no_hardcoded_secrets"),
            _c("c1e", "Config is read from environment, not code", "production", 1, "env_config"),
        ],
    },
    {
        "id": "c2", "order": 2, "starter": False, "weight": 0.20,
        "title": "DB-backed CRUD Service",
        "stack": "Any stack with a real database",
        "summary": "Create, read, update and delete a real resource persisted in a database, with input validation.",
        "checks": [
            _c("c2a", "Create, read, update and delete routes all exist", "structure", 1, "routes_crud"),
            _c("c2b", "Persistent models are defined", "structure", 1, "models_defined"),
            _c("c2c", "A real database layer is used, not in-memory lists", "hygiene", 2, "db_present"),
            _c("c2d", "Request bodies are validated by a schema", "hygiene", 1, "validation"),
            _c("c2e", "Failures are handled and return proper errors", "production", 1, "error_handling"),
        ],
    },
    {
        "id": "c3", "order": 3, "starter": False, "weight": 0.15,
        "title": "Validation and Error Handling",
        "stack": "Any stack",
        "summary": "Bad input and failures should produce clear, safe responses, and be visible in logs.",
        "checks": [
            _c("c3a", "At least 3 HTTP routes", "structure", 1, "routes_min3"),
            _c("c3b", "Input validation through schemas or validators", "hygiene", 2, "validation"),
            _c("c3c", "Explicit error handling with proper status codes", "hygiene", 1, "error_handling"),
            _c("c3d", "Logging instead of silent failures", "production", 1, "logging"),
        ],
    },
    {
        "id": "c4", "order": 4, "starter": False, "weight": 0.15,
        "title": "Tests and CI",
        "stack": "Any stack",
        "summary": "Prove the service works with automated tests that run on every push.",
        "checks": [
            _c("c4a", "Automated tests exist in a tests folder or test files", "structure", 2, "tests_present"),
            _c("c4b", "No secrets hardcoded in source or tests", "hygiene", 1, "no_hardcoded_secrets"),
            _c("c4c", "A CI workflow runs on push", "production", 1, "ci"),
            _c("c4d", "README documents how to run and test", "production", 1, "readme"),
        ],
    },
    {
        "id": "c5", "order": 5, "starter": False, "weight": 0.15,
        "title": "Deployable Service",
        "stack": "Any stack",
        "summary": "Package the service so someone else can run it: container or platform config, health check and docs.",
        "checks": [
            _c("c5a", "At least 3 HTTP routes", "structure", 1, "routes_min3"),
            _c("c5b", "Config comes from environment, with an example env file", "hygiene", 1, "env_config"),
            _c("c5c", "Dockerfile or platform deploy config present", "production", 1, "deploy_config"),
            _c("c5d", "A health endpoint exists", "production", 1, "health_endpoint"),
            _c("c5e", "README explains setup and deployment", "production", 1, "readme"),
        ],
    },
    {
        "id": "c6", "order": 6, "starter": False, "weight": 0.15,
        "title": "Scale-minded API",
        "stack": "Any stack",
        "summary": "List endpoints that survive growth: pagination, rate limiting, logging and a health check.",
        "checks": [
            _c("c6a", "Full CRUD route coverage", "structure", 1, "routes_crud"),
            _c("c6b", "List endpoints are paginated", "hygiene", 1, "pagination"),
            _c("c6c", "Rate limiting or throttling is applied", "hygiene", 1, "rate_limit"),
            _c("c6d", "Structured logging is in place", "production", 1, "logging"),
            _c("c6e", "A health endpoint exists", "production", 1, "health_endpoint"),
        ],
    },
]
CONTRACT_BY_ID = {c["id"]: c for c in CONTRACTS}

SPARKS = [
    {"id": "local-train", "title": "Local train crowd reporter", "description": "Commuters report how packed each Mumbai local is so others can pick a better one."},
    {"id": "tiffin", "title": "Tiffin and dabba subscription tracker", "description": "Messes and dabbawalas track daily orders, pauses and monthly dues."},
    {"id": "society", "title": "Housing society maintenance desk", "description": "Residents raise complaints, secretaries assign and close them, dues stay visible."},
    {"id": "kirana", "title": "Kirana stock and udhaar ledger", "description": "A neighbourhood shop tracks stock and customer credit without a spreadsheet."},
    {"id": "opd-queue", "title": "Clinic OPD queue tokens", "description": "Patients get a token and live wait estimate instead of standing in a corridor."},
    {"id": "lost-found", "title": "Campus lost and found", "description": "Students post found items and claim lost ones with simple verification."},
    {"id": "auto-fare", "title": "Auto-rickshaw fare checker", "description": "Riders compare the metered fare with a quoted fare before getting in."},
    {"id": "notes-exchange", "title": "Semester notes exchange", "description": "Seniors share organised notes and past papers with juniors, by subject."},
]

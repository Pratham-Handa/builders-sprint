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
CORE_MAX = 70
BONUS_MAX = 30
PILLAR_SCALE = {"structure": CORE_MAX / (2 * PILLAR_MAX), "viva": CORE_MAX / (2 * PILLAR_MAX), "hygiene": BONUS_MAX / (2 * PILLAR_MAX), "production": BONUS_MAX / (2 * PILLAR_MAX)}
INTERNSHIP_BENCHMARK = 60
VERIFY_CONFIDENCE = 0.7
VIVA_PASS = 0.6


def _c(cid, text, pillar, weight, detector):
    return {"id": cid, "text": text, "pillar": pillar, "weight": weight, "detector": detector}


CONTRACTS = [
    {
        "id": "c1", "order": 1, "weight": 0.20,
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
        "id": "c2", "order": 2, "weight": 0.20,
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
        "id": "c3", "order": 3, "weight": 0.15,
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
        "id": "c4", "order": 4, "weight": 0.15,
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
        "id": "c5", "order": 5, "weight": 0.15,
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
        "id": "c6", "order": 6, "weight": 0.15,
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


DETECTOR_HELP = {
    "routes_min3": ("Your app exposes a few clear URLs (routes) that do real work.", "Routes are the doors into your app. Too few usually means the app does not do much yet.", "Add routes for the main things a user does, grouped by topic (for example users, reports)."),
    "routes_crud": ("Users can create, read, update and delete the main thing your app stores.", "Without all four, people cannot fix a typo or remove a mistake.", "Add the missing create / update / delete route for your main resource."),
    "models_defined": ("The shape of your data is written down in one place.", "When the shape is clear, bad data is caught early and the next person can understand your app.", "Describe each kind of record (user, report) as a model or schema class with named fields."),
    "auth_present": ("People log in and passwords are stored scrambled (hashed), never as plain text.", "If the database leaks, plain passwords expose every user, and reused passwords expose their other accounts too.", "Hash passwords with bcrypt or argon2 and give logged-in users a token that protected routes check."),
    "no_hardcoded_secrets": ("No passwords or API keys are typed directly into your code.", "Anything in code ends up on GitHub where bots find it within minutes.", "Move keys into environment variables, remove them from code, and rotate any key that was already pushed."),
    "env_config": ("Settings such as database address live outside the code, with an example file.", "The same code must run on your laptop and on a server without edits.", "Read settings from environment variables and commit a .env.example listing the names (not the values)."),
    "db_present": ("Data is saved in a real database.", "Data kept only in memory disappears every time the app restarts.", "Connect a database (SQLite is fine to start) and save records there."),
    "validation": ("Incoming data is checked before it is used.", "Without checks, one bad request can crash the app or store junk.", "Declare the expected fields and types for every request so wrong input is rejected with a clear message."),
    "error_handling": ("When something fails, users get a clear error instead of a crash.", "Crashes with raw error text confuse users and can leak internal details.", "Catch expected failures and return the right status code (400 bad input, 404 not found) with a short message."),
    "pagination": ("Long lists are returned in pages.", "One request that returns the whole table slows everyone down once data grows.", "Accept page size and offset (with a maximum) on every list route."),
    "rate_limit": ("There is a limit on how often one person can call your app.", "Without a limit one script can overload the app or guess passwords.", "Add a rate limiter, starting with the login route."),
    "logging": ("The app writes down what happens and what goes wrong.", "When something breaks in production, logs are the only way to find out why.", "Use the logging library and log errors with enough context, never passwords."),
    "tests_present": ("Automated tests exist.", "Tests let you change code without fear of breaking what already worked.", "Write a test for your riskiest function first, then one for login."),
    "readme": ("The README tells a newcomer how to run the project.", "It is the first thing a recruiter opens.", "Add what it does, how to install, how to run, and one screenshot."),
    "ci": ("Tests run automatically on every push.", "It catches broken code before anyone else sees it.", "Add a GitHub Actions workflow that installs dependencies and runs your tests."),
    "deploy_config": ("There is a recipe for running the app on a server.", "Without one, it works on your laptop and nowhere else.", "Add a Dockerfile or platform file (Procfile, render.yaml) that starts the app."),
    "health_endpoint": ("A simple URL answers 'are you alive?'.", "Hosting platforms use it to restart a stuck app automatically.", "Add a /health route that returns ok after a quick database check."),
}

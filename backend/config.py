"""Settings from the .env file in the project root."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_env(path):
    """Real environment variables win over the file."""
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        key, equals, value = line.partition("=")
        if equals and not key.lstrip().startswith("#"):
            os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_env(ROOT / ".env")

DB_PATH = ROOT / "backend" / "data.db"
STAFF_PIN = os.environ.get("STAFF_PIN", "")
PUBLIC_URL = os.environ.get("PUBLIC_URL", "http://localhost:8000").rstrip("/")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

if not STAFF_PIN:
    raise SystemExit("STAFF_PIN is missing. Copy .env.example to .env and set it.")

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
# Menu scan: Groq is asked first, Gemini only if Groq fails.
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
GROQ_MODEL = os.environ.get("GROQ_MODEL") or "qwen/qwen3.8-27b"
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL") or "gemini-3.5-flash-lite"
# Dish suggestions for guests, also from Groq. Its own key keeps this apart from the menu scan. Without it the bot is hidden.
CHATBOT_API_KEY = os.environ.get("CHATBOT_API_KEY", "")
CHATBOT_MODEL = os.environ.get("CHATBOT_MODEL") or GROQ_MODEL
# Loyalty card in Apple Wallet: see backend/pass_certs/README.md. Without these the card is only on the web.
PASS_TYPE_ID = os.environ.get("PASS_TYPE_ID", "")
APPLE_TEAM_ID = os.environ.get("APPLE_TEAM_ID", "")
PASS_CERTS = ROOT / "backend" / "pass_certs"

if not STAFF_PIN:
    raise SystemExit("STAFF_PIN is missing. Copy .env.example to .env and set it.")

import os
from urllib.parse import quote_plus

from dotenv import load_dotenv

load_dotenv()

REQUIRED_VARS = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD"]


def _require(name: str) -> str:
    value = os.getenv(name)
    if not value:
        # Fail loudly here, at import time, rather than let SQLAlchemy raise
        # a confusing connection error later when the app is already running.
        raise RuntimeError(
            f"Missing required environment variable: {name}. "
            "Copy .env.example to .env and fill it in."
        )
    return value


DB_HOST = _require("DB_HOST")
DB_PORT = _require("DB_PORT")
DB_NAME = _require("DB_NAME")
DB_USER = _require("DB_USER")
DB_PASSWORD = _require("DB_PASSWORD")

MODEL_NAME = os.getenv("MODEL_NAME", "all-MiniLM-L6-v2")
TOP_K = int(os.getenv("TOP_K", "3"))


# Username/password are URL-encoded because MySQL passwords can contain
# characters like '@' that would otherwise be misread as part of the URL
# structure (e.g. as the host separator).
DATABASE_URL = (
    f"mysql+pymysql://{quote_plus(DB_USER)}:{quote_plus(DB_PASSWORD)}"
    f"@{DB_HOST}:{DB_PORT}/{DB_NAME}"
)

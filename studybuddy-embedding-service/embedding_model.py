from sentence_transformers import SentenceTransformer

from config import MODEL_NAME

EMBEDDING_DIM = 384

# Loaded once here, at module import time, instead of inside embed_one/embed_many.
# Loading the model from disk (or downloading it on first run) takes real time -
# doing that on every request would make each call take seconds instead of
# milliseconds. Importing this module once at app startup pays that cost once.
print(f"Loading embedding model '{MODEL_NAME}'... (first run downloads the weights, this can take a few minutes)")
_model = SentenceTransformer(MODEL_NAME)
print(f"Embedding model '{MODEL_NAME}' loaded (dim={EMBEDDING_DIM})")


def embed_one(text: str) -> list[float]:
    return _model.encode(text).tolist()


def embed_many(texts: list[str]) -> list[list[float]]:
    # Batch encoding runs all texts through the model together, which is much
    # faster than calling embed_one() in a loop.
    return _model.encode(texts).tolist()

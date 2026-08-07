import numpy as np


def cosine_similarity(vec_a, vec_b) -> float:
    # Cosine similarity measures the angle between two vectors, ignoring their
    # length: 1.0 means they point in the same direction (same meaning),
    # 0.0 means they're unrelated. Two sentences can score close to 1.0 with
    # almost no words in common - that's what makes this semantic search
    # instead of keyword matching.
    a = np.array(vec_a)
    b = np.array(vec_b)

    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        # A zero-norm (all-zero) vector has no direction, so "angle" is
        # undefined - dividing by it would produce a nan that poisons sorting.
        return 0.0

    return float(np.dot(a, b) / (norm_a * norm_b))


def rank_chunks(question_vector, chunks, top_k):
    scored = [
        {"chunkId": chunk_id, "score": round(cosine_similarity(question_vector, vector), 4)}
        for chunk_id, vector in chunks
    ]
    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:top_k]

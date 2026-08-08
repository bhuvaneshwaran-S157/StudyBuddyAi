import json

from sqlalchemy import create_engine, text

from config import DATABASE_URL

# This service owns the note_chunks ingestion pipeline: it INSERTs new chunks
# and UPDATEs their embedding. It must never DELETE a row, and must never
# touch users, subjects, or chat_history - those belong to Spring Boot, which
# also owns SELECTs for listing chunks to the user.
engine = create_engine(DATABASE_URL, pool_pre_ping=True)


def insert_chunks(subject_id: int, texts: list[str]) -> list[int]:
    stmt = text("INSERT INTO note_chunks (subject_id, content) VALUES (:subject_id, :content)")

    ids = []
    with engine.begin() as conn:
        for content in texts:
            result = conn.execute(stmt, {"subject_id": subject_id, "content": content})
            ids.append(result.lastrowid)

    return ids


def get_unembedded_chunks(subject_id: int) -> list[tuple[int, str]]:
    stmt = text(
        "SELECT id, content FROM note_chunks "
        "WHERE subject_id = :subject_id AND embedding IS NULL"
    )

    with engine.connect() as conn:
        rows = conn.execute(stmt, {"subject_id": subject_id}).fetchall()

    return [(row.id, row.content) for row in rows]


def save_embedding(chunk_id: int, vector: list[float]) -> None:
    stmt = text("UPDATE note_chunks SET embedding = :embedding WHERE id = :id")

    with engine.begin() as conn:
        conn.execute(stmt, {"embedding": json.dumps(vector), "id": chunk_id})


def get_chunks_with_embeddings(subject_id: int) -> list[tuple[int, list[float]]]:
    stmt = text(
        "SELECT id, embedding FROM note_chunks "
        "WHERE subject_id = :subject_id AND embedding IS NOT NULL"
    )

    with engine.connect() as conn:
        rows = conn.execute(stmt, {"subject_id": subject_id}).fetchall()

    return [(row.id, json.loads(row.embedding)) for row in rows]

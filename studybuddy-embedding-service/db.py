import json

from sqlalchemy import bindparam, create_engine, text

from config import DATABASE_URL

# This service only ever reads note_chunks.id/.subject_id/.content and writes
# note_chunks.embedding. It must never INSERT or DELETE a row, and must never
# touch users, subjects, or chat_history - those belong to Spring Boot.
engine = create_engine(DATABASE_URL, pool_pre_ping=True)


def get_chunk_texts(chunk_ids: list[int]) -> list[tuple[int, str]]:
    if not chunk_ids:
        return []

    stmt = text("SELECT id, content FROM note_chunks WHERE id IN :ids").bindparams(
        bindparam("ids", expanding=True)
    )

    with engine.connect() as conn:
        rows = conn.execute(stmt, {"ids": chunk_ids}).fetchall()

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

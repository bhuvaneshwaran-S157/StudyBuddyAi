from fastapi import FastAPI
from pydantic import BaseModel

import db
from config import MODEL_NAME, TOP_K
from embedding_model import EMBEDDING_DIM, embed_many, embed_one
from similarity import rank_chunks

app = FastAPI(title="StudyBuddy Embedding Service")


class ChunkIn(BaseModel):
    id: int
    text: str


class EmbedRequest(BaseModel):
    chunks: list[ChunkIn]


class EmbedResponse(BaseModel):
    status: str
    embedded: int
    skipped: int


class SearchRequest(BaseModel):
    subjectId: int
    question: str
    topK: int | None = None


class SearchResultItem(BaseModel):
    chunkId: int
    score: float


class SearchResponse(BaseModel):
    results: list[SearchResultItem]


class HealthResponse(BaseModel):
    status: str
    model: str
    dim: int


@app.get("/health", response_model=HealthResponse)
def health():
    return HealthResponse(status="ok", model=MODEL_NAME, dim=EMBEDDING_DIM)


@app.post("/embed", response_model=EmbedResponse)
def embed(request: EmbedRequest):
    # The DB row is the source of truth for chunk content, not whatever the
    # caller sent - so we look chunks up by id first. Any id that doesn't
    # exist is skipped rather than failing the whole batch.
    found = db.get_chunk_texts([chunk.id for chunk in request.chunks])

    if found:
        ids = [chunk_id for chunk_id, _ in found]
        texts = [content for _, content in found]

        vectors = embed_many(texts)
        for chunk_id, vector in zip(ids, vectors):
            db.save_embedding(chunk_id, vector)

    skipped = len(request.chunks) - len(found)
    return EmbedResponse(status="success", embedded=len(found), skipped=skipped)


@app.post("/search", response_model=SearchResponse)
def search(request: SearchRequest):
    chunks = db.get_chunks_with_embeddings(request.subjectId)
    if not chunks:
        # Not an error - it just means this subject has no embedded notes
        # yet. Spring Boot treats this as "you haven't uploaded notes yet."
        return SearchResponse(results=[])

    question_vector = embed_one(request.question)
    top_k = request.topK or TOP_K
    ranked = rank_chunks(question_vector, chunks, top_k)

    return SearchResponse(results=[SearchResultItem(**item) for item in ranked])


if __name__ == "__main__":
    import uvicorn

    # This service has no auth by design - only Spring Boot, running on the
    # same machine, ever calls it. Binding to 127.0.0.1 instead of 0.0.0.0
    # keeps it unreachable from outside the machine.
    uvicorn.run(app, host="127.0.0.1", port=8000)

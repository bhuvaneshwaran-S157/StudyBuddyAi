from fastapi import FastAPI
from pydantic import BaseModel, Field

import db
from chunking import split_into_chunks
from config import MODEL_NAME, TOP_K
from embedding_model import EMBEDDING_DIM, embed_many, embed_one
from similarity import rank_chunks

app = FastAPI(title="StudyBuddy RAG Service")


class IngestRequest(BaseModel):
    # Spring Boot has already verified the caller owns this subject before
    # calling us - Python has no concept of users, so it trusts subjectId
    # as given. It only checks that the value is a plausible id.
    subjectId: int = Field(gt=0)
    text: str


class IngestResponse(BaseModel):
    chunksCreated: int
    chunksEmbedded: int


class ReembedRequest(BaseModel):
    subjectId: int = Field(gt=0)


class ReembedResponse(BaseModel):
    chunksEmbedded: int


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


@app.post("/ingest", response_model=IngestResponse)
def ingest(request: IngestRequest):
    pieces = split_into_chunks(request.text)
    if not pieces:
        return IngestResponse(chunksCreated=0, chunksEmbedded=0)

    ids = db.insert_chunks(request.subjectId, pieces)

    vectors = embed_many(pieces)
    for chunk_id, vector in zip(ids, vectors):
        db.save_embedding(chunk_id, vector)

    return IngestResponse(chunksCreated=len(ids), chunksEmbedded=len(ids))


@app.post("/reembed", response_model=ReembedResponse)
def reembed(request: ReembedRequest):
    rows = db.get_unembedded_chunks(request.subjectId)
    if not rows:
        return ReembedResponse(chunksEmbedded=0)

    ids = [chunk_id for chunk_id, _ in rows]
    texts = [content for _, content in rows]

    vectors = embed_many(texts)
    for chunk_id, vector in zip(ids, vectors):
        db.save_embedding(chunk_id, vector)

    return ReembedResponse(chunksEmbedded=len(ids))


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

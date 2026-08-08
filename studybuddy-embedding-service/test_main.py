from main import IngestRequest, ingest


# Calling the route function directly (instead of going through an HTTP test
# client) keeps this test dependency-free - it needs nothing beyond pytest.
# Text this short produces zero usable chunks, so /ingest must short-circuit
# before touching the database or the embedding model.
def test_ingest_with_no_usable_chunks_returns_zeros():
    response = ingest(IngestRequest(subjectId=1, text="hi"))

    assert response.chunksCreated == 0
    assert response.chunksEmbedded == 0

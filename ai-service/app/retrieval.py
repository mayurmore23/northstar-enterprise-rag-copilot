
import os


import chromadb
from sentence_transformers import SentenceTransformer

from .config import CHROMA_PATH, COLLECTION, EMBEDDING_MODEL

_client = chromadb.PersistentClient(path=CHROMA_PATH)

_collection = _client.get_or_create_collection(
    COLLECTION,
    metadata={"hnsw:space": "cosine"}
)

_model = None

# Minimum cosine similarity required to accept a retrieved chunk.
MIN_RELEVANCE = float(os.getenv("RAG_MIN_RELEVANCE", "0.40"))


def model():
    global _model

    if _model is None:
        _model = SentenceTransformer(EMBEDDING_MODEL)

    return _model


def chunks(text, size=900, overlap=140):
    text = " ".join(text.split())

    if not text:
        return []

    out = []
    start = 0

    while start < len(text):
        end = min(len(text), start + size)
        out.append(text[start:end])

        if end == len(text):
            break

        start = max(end - overlap, start + 1)

    return out


def add_document(document_id, title, filename, text):
    parts = chunks(text)

    if not parts:
        raise ValueError("No readable text found in document")

    embeddings = model().encode(
        parts,
        normalize_embeddings=True
    ).tolist()

    ids = [f"{document_id}:{i}" for i in range(len(parts))]

    metas = [
        {
            "document_id": document_id,
            "title": title,
            "filename": filename,
            "chunk": i
        }
        for i in range(len(parts))
    ]

    _collection.upsert(
        ids=ids,
        documents=parts,
        embeddings=embeddings,
        metadatas=metas
    )

    return len(parts)


def retrieve(question, k=5):
    if _collection.count() == 0:
        return []

    vector = model().encode(
        [question],
        normalize_embeddings=True
    ).tolist()[0]

    result = _collection.query(
        query_embeddings=[vector],
        n_results=min(k, _collection.count()),
        include=["documents", "metadatas", "distances"]
    )

    rows = []

    for doc, meta, distance in zip(
        result["documents"][0],
        result["metadatas"][0],
        result["distances"][0]
    ):
        # Chroma cosine distance = 1 - cosine similarity.
        relevance = 1 - float(distance)

        # Reject weak or unrelated matches.
        if relevance < MIN_RELEVANCE:
            continue

        rows.append({
            "text": doc,
            "title": meta.get("title", "Knowledge source"),
            "filename": meta.get("filename", ""),
            "document_id": meta.get("document_id", ""),
            "relevance": round(relevance, 4)
        })

    return rows

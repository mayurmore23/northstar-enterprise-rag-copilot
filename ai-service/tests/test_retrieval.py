
from app import retrieval


class FakeEmbeddings:
    def tolist(self):
        return [[0.1, 0.2, 0.3]]


class FakeModel:
    def encode(self, texts, normalize_embeddings=True):
        return FakeEmbeddings()


class FakeCollection:
    def __init__(self, count=0, query_result=None):
        self.item_count = count
        self.query_result = query_result or {}
        self.upsert_data = None

    def count(self):
        return self.item_count

    def query(self, **kwargs):
        return self.query_result

    def upsert(self, **kwargs):
        self.upsert_data = kwargs


def setup_mocks(monkeypatch, collection):
    monkeypatch.setattr(retrieval, "_collection", collection)
    monkeypatch.setattr(retrieval, "_model", FakeModel())


def test_empty_document_returns_no_chunks():
    assert retrieval.chunks("") == []


def test_document_text_is_split_into_chunks():
    result = retrieval.chunks("  Hello \n world  ")

    assert result == ["Hello world"]


def test_chunks_respect_size_and_overlap():
    text = "a" * 2000

    result = retrieval.chunks(text, size=900, overlap=140)

    assert len(result) > 1
    assert all(len(chunk) <= 900 for chunk in result)
    assert result[0][-140:] == result[1][:140]


def test_empty_collection_returns_no_results(monkeypatch):
    collection = FakeCollection(count=0)
    setup_mocks(monkeypatch, collection)

    result = retrieval.retrieve("VPN connection problem")

    assert result == []


def test_retrieve_returns_relevant_documents_and_filters_weak_matches(
    monkeypatch,
):
    collection = FakeCollection(
        count=2,
        query_result={
            "documents": [[
                "Check internet connectivity and VPN client updates.",
                "Laptop replacement policy information."
            ]],
            "metadatas": [[
                {
                    "title": "VPN Troubleshooting Guide",
                    "filename": "vpn.txt",
                    "document_id": "vpn-001"
                },
                {
                    "title": "Laptop Policy",
                    "filename": "laptop.txt",
                    "document_id": "laptop-001"
                }
            ]],
            "distances": [[0.10, 0.80]]
        }
    )

    setup_mocks(monkeypatch, collection)

    result = retrieval.retrieve("How do I troubleshoot VPN?")

    assert len(result) == 1
    assert result[0]["title"] == "VPN Troubleshooting Guide"
    assert result[0]["document_id"] == "vpn-001"
    assert result[0]["relevance"] == 0.9


def test_add_document_stores_chunks_and_metadata(monkeypatch):
    collection = FakeCollection()
    setup_mocks(monkeypatch, collection)

    count = retrieval.add_document(
        document_id="test-001",
        title="Test VPN Guide",
        filename="vpn-test.txt",
        text="Check internet connectivity before troubleshooting VPN."
    )

    assert count == 1
    assert collection.upsert_data is not None
    assert collection.upsert_data["ids"] == ["test-001:0"]
    assert collection.upsert_data["metadatas"][0]["title"] == "Test VPN Guide"


def test_add_document_rejects_empty_text():
    try:
        retrieval.add_document(
            document_id="empty-001",
            title="Empty Document",
            filename="empty.txt",
            text="   "
        )
        assert False, "Expected ValueError"
    except ValueError as error:
        assert str(error) == "No readable text found in document"

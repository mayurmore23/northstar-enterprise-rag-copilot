
import pytest
from fastapi.testclient import TestClient

from app import main

client = TestClient(main.app)

TEST_KEY = "northstar-test-key"


@pytest.fixture(autouse=True)
def configure_test_key(monkeypatch):
    monkeypatch.setattr(main, "INTERNAL_API_KEY", TEST_KEY)


def test_ask_rejects_missing_api_key():
    response = client.post(
        "/ask",
        json={"question": "How do I troubleshoot VPN?"}
    )

    assert response.status_code == 401


def test_ask_rejects_invalid_api_key():
    response = client.post(
        "/ask",
        headers={"x-internal-api-key": "wrong-key"},
        json={"question": "How do I troubleshoot VPN?"}
    )

    assert response.status_code == 401


def test_ask_returns_ai_answer_and_sources(monkeypatch):
    def fake_run_support(question):
        return {
            "answer": "Check internet connectivity and VPN updates.",
            "context": [
                {
                    "title": "VPN Troubleshooting Guide",
                    "filename": "vpn.txt",
                    "document_id": "vpn-001",
                    "relevance": 0.91
                }
            ],
            "route": "knowledge_support"
        }

    monkeypatch.setattr(main, "run_support", fake_run_support)

    response = client.post(
        "/ask",
        headers={"x-internal-api-key": TEST_KEY},
        json={"question": "How do I troubleshoot VPN?"}
    )

    assert response.status_code == 200

    data = response.json()

    assert data["answer"] == (
        "Check internet connectivity and VPN updates."
    )
    assert data["route"] == "knowledge_support"
    assert len(data["sources"]) == 1
    assert data["sources"][0]["title"] == (
        "VPN Troubleshooting Guide"
    )


def test_ask_rejects_short_questions():
    response = client.post(
        "/ask",
        headers={"x-internal-api-key": TEST_KEY},
        json={"question": "Hi"}
    )

    assert response.status_code == 422


def test_ingest_rejects_missing_api_key():
    response = client.post(
        "/ingest",
        data={
            "document_id": "test-001",
            "title": "Test Guide",
            "filename": "test.txt"
        },
        files={
            "file": ("test.txt", b"Sample document", "text/plain")
        }
    )

    assert response.status_code == 401


def test_ingest_txt_document_successfully(monkeypatch):
    def fake_add_document(document_id, title, filename, text):
        assert document_id == "test-001"
        assert title == "VPN Guide"
        assert filename == "vpn.txt"
        assert "VPN connectivity" in text
        return 2

    monkeypatch.setattr(main, "add_document", fake_add_document)

    response = client.post(
        "/ingest",
        headers={"x-internal-api-key": TEST_KEY},
        data={
            "document_id": "test-001",
            "title": "VPN Guide",
            "filename": "vpn.txt"
        },
        files={
            "file": (
                "vpn.txt",
                b"VPN connectivity troubleshooting guide.",
                "text/plain"
            )
        }
    )

    assert response.status_code == 200
    assert response.json() == {
        "document_id": "test-001",
        "chunks_indexed": 2
    }


def test_ingest_rejects_unsupported_file_format():
    response = client.post(
        "/ingest",
        headers={"x-internal-api-key": TEST_KEY},
        data={
            "document_id": "test-002",
            "title": "Unsupported",
            "filename": "image.png"
        },
        files={
            "file": (
                "image.png",
                b"fake image content",
                "image/png"
            )
        }
    )

    assert response.status_code == 415

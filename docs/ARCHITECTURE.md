# Architecture

## Request flow
Browser -> Express API -> MongoDB. Authenticated Copilot requests are proxied by Express to FastAPI using a shared internal API key. FastAPI embeds the question using Sentence Transformers, retrieves relevant approved chunks from persistent ChromaDB, then calls Groq through a LangGraph workflow. The answer and source metadata are persisted in the MongoDB conversation.

## Trust boundaries
- Browser never receives Groq or internal service keys.
- Express authenticates the user and applies role/ownership checks.
- FastAPI rejects calls without the internal API key.
- RAG prompt treats retrieved documents as untrusted reference material, not instructions.
- AI may recommend actions but cannot autonomously execute privileged remediation.

## Knowledge lifecycle
Upload -> pending review -> admin approval -> text extraction -> chunking -> embedding -> ChromaDB upsert -> source citations in Copilot responses.

## SLA
The API starts a lightweight periodic sweep. Policies are seeded for each priority. This is suitable for local portfolio demonstration, not durable production scheduling. Replace with a persistent job queue for production.

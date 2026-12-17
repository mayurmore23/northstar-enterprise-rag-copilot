# Northstar — Enterprise IT Support Agentic RAG Copilot

A multi-service enterprise IT operations application built with:
- React + Vite + Tailwind
- Node.js + Express + MongoDB/Mongoose
- Python + FastAPI + LangGraph
- Groq chat completions
- Sentence Transformers embeddings
- Local persistent ChromaDB

## Included capabilities

### Product platform
- Email OTP signup and password + OTP login
- Password recovery by email OTP
- HTTP-only access and refresh cookies, refresh rotation and revocation
- Employee, analyst and admin roles with backend authorization
- Incident creation, listing, details, status, priority, assignment and resolution notes
- Incident comments and audit history
- Knowledge document upload (PDF, DOCX, TXT, Markdown), review/approval and version metadata
- Persistent AI conversations and message history
- AI answer citations with retrieved knowledge sources
- Admin user listing, document review queue and audit events
- SLA policy configuration and a periodic SLA breach checker
- In-app notification records and polling UI
- Basic operational analytics endpoint and dashboard

### AI service
- FastAPI internal service protected by shared service API key
- ChromaDB persistent vector store
- Sentence Transformers local embedding model
- Document chunking and indexing
- Groq LLM generation
- LangGraph workflow with intent routing, retrieval, grounded answer generation and safe escalation
- Explicitly bounded tools: search knowledge and create an incident draft/result
- No autonomous privileged remediation; human confirmation is required for actions that mutate business state

## Requirements
- Node.js 20+
- Python 3.11+
- MongoDB Atlas or local MongoDB
- Groq API key
- SMTP account for real OTP delivery
- Internet access on first Python run to download the embedding model

## Setup

### 1. Configure secrets
Copy `server/.env.example` to `server/.env` and `ai-service/.env.example` to `ai-service/.env`.
Generate distinct secrets, e.g. in PowerShell:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Set:
- `MONGODB_URI`
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_PEPPER`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `GROQ_API_KEY`
- `INTERNAL_API_KEY` (same value in server and ai-service)

Never commit `.env`, never paste secrets into chat, and rotate any secret previously exposed.

### 2. Start MongoDB-backed API
```powershell
cd server
npm install
npm run dev
```
API: http://localhost:5000/api/health

### 3. Start AI service
```powershell
cd ai-service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```
The first run downloads the Sentence Transformers model and may take a few minutes.
AI docs: http://localhost:8001/docs

### 4. Start frontend
```powershell
cd client
npm install
npm run dev
```
Frontend: http://localhost:5173

### 5. Bootstrap the first administrator
Public signup always creates an Employee. After verifying your first account, use a trusted local MongoDB client to update that account's `role` to `admin`. Do not expose public role selection.
Example MongoDB shell:
```javascript
db.users.updateOne({email:"your-verified-email@example.com"},{$set:{role:"admin"}})
```
Sign out and sign in again after role change.

## Environment notes
- Gmail SMTP works with a Google App Password when 2-Step Verification and App Passwords are available.
- For Gmail: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=your@gmail.com`, `SMTP_PASS=16-character-app-password`, `SMTP_FROM=Northstar <your@gmail.com>`.
- Local ChromaDB persists under `ai-service/chroma_db`.
- Uploaded files are stored under `server/uploads`; configure a private persistent volume in deployment.
- AI service requires `INTERNAL_API_KEY` and accepts calls only from the Node API when configured.

## API overview
Auth: `/api/auth/*`
Incidents: `/api/incidents`
Knowledge: `/api/knowledge`
Conversations: `/api/conversations`
Copilot: `/api/copilot/ask`
Notifications: `/api/notifications`
Analytics: `/api/analytics/overview`
Admin: `/api/admin/*`
Health: `/api/health`

## Important limitations / production checklist
This is an integrated portfolio application foundation, not a certified production ITSM platform. Before internet-facing production:
- Add CSRF tokens / origin-bound CSRF protection for cookie-authenticated mutations.
- Add malware scanning and content-disarm/reconstruction for uploads.
- Move uploads to private object storage and add retention/deletion workflows.
- Add durable background job infrastructure (e.g. Redis queue) instead of the included lightweight SLA polling loop.
- Add robust tenant isolation, organization provisioning and invitation workflows.
- Add comprehensive unit, integration, load and end-to-end tests.
- Add observability, secrets manager, backup/restore, alerting and incident response.
- Perform an independent security review and privacy review.
- Validate model/data licensing and your organization's data-processing requirements.

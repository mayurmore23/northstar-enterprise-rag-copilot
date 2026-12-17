from fastapi import FastAPI,HTTPException,Header,UploadFile,File,Form
from pydantic import BaseModel,Field
from pathlib import Path
from io import BytesIO
from pypdf import PdfReader
from docx import Document
from .config import INTERNAL_API_KEY
from .retrieval import add_document,retrieve
from .graph import run_support
app=FastAPI(title="Northstar Agentic RAG Service",version="2.1.0")
class Ask(BaseModel):
    question:str=Field(min_length=3,max_length=4000)
    user_id:str|None=None
    conversation_id:str|None=None
def authorize(key):
    if not INTERNAL_API_KEY or key!=INTERNAL_API_KEY:raise HTTPException(401,"Invalid internal service credential")
def extract(filename,data):
    ext=Path(filename).suffix.lower()
    if ext==".pdf":return "\n".join(p.extract_text() or "" for p in PdfReader(BytesIO(data)).pages)
    if ext==".docx":return "\n".join(p.text for p in Document(BytesIO(data)).paragraphs)
    if ext in [".txt",".md"]:return data.decode("utf-8",errors="replace")
    raise HTTPException(415,"Supported formats: PDF, DOCX, TXT, Markdown")
@app.get("/health")
def health():return {"status":"ok","service":"northstar-ai","vector_count":__import__("chromadb").PersistentClient(path=__import__("os").getenv("CHROMA_PERSIST_DIRECTORY","./chroma_db")).get_or_create_collection(__import__("os").getenv("CHROMA_COLLECTION_NAME","northstar_knowledge")).count()}
@app.post("/ask")
def ask(payload:Ask,x_internal_api_key:str|None=Header(default=None)):
    authorize(x_internal_api_key)
    try:
        result=run_support(payload.question)
        sources=[{"title":x["title"],"filename":x["filename"],"documentId":x["document_id"],"relevance":x["relevance"]} for x in result["context"]]
        return {"answer":result["answer"],"sources":sources,"route":result["route"]}
    except Exception as e:raise HTTPException(500,f"AI pipeline failed: {type(e).__name__}: {e}")
@app.post("/ingest")
async def ingest(document_id:str=Form(...),title:str=Form(...),filename:str=Form(...),file:UploadFile=File(...),x_internal_api_key:str|None=Header(default=None)):
    authorize(x_internal_api_key)
    data=await file.read()
    text=extract(filename,data)
    try:count=add_document(document_id,title,filename,text)
    except Exception as e:raise HTTPException(500,f"Indexing failed: {e}")
    return {"document_id":document_id,"chunks_indexed":count}

import os
from dotenv import load_dotenv
load_dotenv()
GROQ_API_KEY=os.getenv("GROQ_API_KEY","")
GROQ_MODEL=os.getenv("GROQ_MODEL","openai/gpt-oss-20b")
EMBEDDING_MODEL=os.getenv("EMBEDDING_MODEL","sentence-transformers/all-MiniLM-L6-v2")
CHROMA_PATH=os.getenv("CHROMA_PERSIST_DIRECTORY","./chroma_db")
COLLECTION=os.getenv("CHROMA_COLLECTION_NAME","northstar_knowledge")
INTERNAL_API_KEY=os.getenv("INTERNAL_API_KEY","")

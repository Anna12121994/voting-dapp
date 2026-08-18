from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import get_settings
from .database import Base, engine
from .routers import activity, candidates, documents, elections, users, votes, verifications

settings = get_settings()
app = FastAPI(title="Voting DApp API", version="1.0.0", description="REST API for Voting DApp metadata, audit logs and Pinata/IPFS uploads")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

# Створення таблиць під час запуску бекенду
@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)

@app.get("/api/health", tags=["system"])
def health():
    return {"status": "ok", "service": "voting-dapp-backend"}

for router in (
    users.router,
    elections.router,
    candidates.router,
    votes.router,
    documents.router,
    activity.router,
    verifications.router,
):
    app.include_router(router, prefix="/api")

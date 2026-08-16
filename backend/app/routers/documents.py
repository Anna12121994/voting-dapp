from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import or_, select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Candidate, Document, Election, User
from ..schemas import DocumentOut
from ..services.logging import add_log
from ..services.pinata import upload_to_pinata

router = APIRouter(prefix="/documents", tags=["documents"])
ALLOWED_TYPES = {"application/pdf", "image/jpeg", "image/png", "image/webp"}

@router.post("/upload", response_model=DocumentOut, status_code=201)
async def upload_document(
    file: UploadFile = File(...), election_id: int | None = Form(None), candidate_id: int | None = Form(None),
    uploader_id: int | None = Form(None), db: Session = Depends(get_db)
):
    if file.content_type not in ALLOWED_TYPES: raise HTTPException(415, "Only PDF, JPEG, PNG and WEBP files are allowed")
    if election_id is not None and not db.get(Election, election_id): raise HTTPException(404, "Election not found")
    if candidate_id is not None and not db.get(Candidate, candidate_id): raise HTTPException(404, "Candidate not found")
    if uploader_id is not None and not db.get(User, uploader_id): raise HTTPException(404, "Uploader not found")
    pin = await upload_to_pinata(file)
    doc = Document(election_id=election_id, candidate_id=candidate_id, uploader_id=uploader_id,
                   file_name=file.filename or "upload", file_type=file.content_type or "application/octet-stream",
                   cid=pin["cid"], pinata_file_id=pin["pinata_file_id"], url=pin["url"])
    db.add(doc); db.commit(); db.refresh(doc)
    add_log(db, "DOCUMENT_UPLOADED", "document", doc.id, uploader_id, f"cid={doc.cid}")
    return doc

@router.get("/election/{election_id}", response_model=list[DocumentOut])
def election_documents(election_id: int, db: Session = Depends(get_db)):
    return db.scalars(select(Document).where(Document.election_id == election_id).order_by(Document.created_at.desc())).all()

@router.get("/{document_id}", response_model=DocumentOut)
def get_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.get(Document, document_id)
    if not doc: raise HTTPException(404, "Document not found")
    return doc

@router.get("", response_model=list[DocumentOut])
def list_documents(q: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Document).order_by(Document.created_at.desc())
    if q: stmt = stmt.where(or_(Document.file_name.ilike(f"%{q}%"), Document.cid.ilike(f"%{q}%")))
    return db.scalars(stmt).all()

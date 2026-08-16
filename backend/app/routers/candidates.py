from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Candidate, Election
from ..schemas import CandidateCreate, CandidateOut, CandidateUpdate
from ..services.logging import add_log

router = APIRouter(prefix="/candidates", tags=["candidates"])

@router.post("", response_model=CandidateOut, status_code=201)
def create_candidate(payload: CandidateCreate, db: Session = Depends(get_db)):
    election = db.get(Election, payload.election_id)
    if not election: raise HTTPException(404, "Election not found")
    candidate = Candidate(**payload.model_dump()); db.add(candidate); db.commit(); db.refresh(candidate)
    add_log(db, "CANDIDATE_CREATED", "candidate", candidate.id, election.creator_id)
    return candidate

@router.get("/election/{election_id}", response_model=list[CandidateOut])
def list_candidates(election_id: int, db: Session = Depends(get_db)):
    return db.scalars(select(Candidate).where(Candidate.election_id == election_id).order_by(Candidate.id)).all()

@router.get("/{candidate_id}", response_model=CandidateOut)
def get_candidate(candidate_id: int, db: Session = Depends(get_db)):
    candidate = db.get(Candidate, candidate_id)
    if not candidate: raise HTTPException(404, "Candidate not found")
    return candidate

@router.patch("/{candidate_id}", response_model=CandidateOut)
def update_candidate(candidate_id: int, payload: CandidateUpdate, db: Session = Depends(get_db)):
    candidate = db.get(Candidate, candidate_id)
    if not candidate: raise HTTPException(404, "Candidate not found")
    for key, value in payload.model_dump(exclude_unset=True).items(): setattr(candidate, key, value)
    db.commit(); db.refresh(candidate)
    election = db.get(Election, candidate.election_id)
    add_log(db, "CANDIDATE_UPDATED", "candidate", candidate.id, election.creator_id if election else None)
    return candidate

@router.delete("/{candidate_id}", status_code=204)
def delete_candidate(candidate_id: int, db: Session = Depends(get_db)):
    candidate = db.get(Candidate, candidate_id)
    if not candidate: raise HTTPException(404, "Candidate not found")
    election = db.get(Election, candidate.election_id)
    if election and election.status != "DRAFT": raise HTTPException(409, "Candidates can be deleted only before blockchain activation")
    db.delete(candidate); db.commit()
    add_log(db, "CANDIDATE_DELETED", "candidate", candidate_id, election.creator_id if election else None)

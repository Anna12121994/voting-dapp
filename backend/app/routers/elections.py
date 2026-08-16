from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Candidate, Election, User, Vote
from ..schemas import ElectionCreate, ElectionOut, ElectionUpdate
from ..services.logging import add_log

router = APIRouter(prefix="/elections", tags=["elections"])

@router.post("", response_model=ElectionOut, status_code=201)
def create_election(payload: ElectionCreate, db: Session = Depends(get_db)):
    if not db.get(User, payload.creator_id): raise HTTPException(404, "Creator not found")
    election = Election(**payload.model_dump(), status="ACTIVE" if payload.contract_address else "DRAFT")
    db.add(election); db.commit(); db.refresh(election)
    add_log(db, "ELECTION_CREATED", "election", election.id, payload.creator_id)
    return election

@router.get("", response_model=list[ElectionOut])
def list_elections(status: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Election).order_by(Election.created_at.desc())
    if status: stmt = stmt.where(Election.status == status.upper())
    return db.scalars(stmt).all()

@router.get("/{election_id}", response_model=ElectionOut)
def get_election(election_id: int, db: Session = Depends(get_db)):
    election = db.get(Election, election_id)
    if not election: raise HTTPException(404, "Election not found")
    return election

@router.patch("/{election_id}", response_model=ElectionOut)
def update_election(election_id: int, payload: ElectionUpdate, db: Session = Depends(get_db)):
    election = db.get(Election, election_id)
    if not election: raise HTTPException(404, "Election not found")
    for key, value in payload.model_dump(exclude_unset=True).items(): setattr(election, key, value)
    db.commit(); db.refresh(election)
    add_log(db, "ELECTION_UPDATED", "election", election.id, election.creator_id)
    return election

@router.post("/{election_id}/complete", response_model=ElectionOut)
def complete_election(election_id: int, db: Session = Depends(get_db)):
    election = db.get(Election, election_id)
    if not election: raise HTTPException(404, "Election not found")
    election.status = "COMPLETED"; db.commit(); db.refresh(election)
    add_log(db, "ELECTION_COMPLETED", "election", election.id, election.creator_id)
    return election

@router.get("/{election_id}/results")
def election_results(election_id: int, db: Session = Depends(get_db)):
    election = db.get(Election, election_id)
    if not election: raise HTTPException(404, "Election not found")
    candidates = db.scalars(select(Candidate).where(Candidate.election_id == election_id)).all()
    result = []
    for c in candidates:
        count = len(db.scalars(select(Vote).where(Vote.candidate_id == c.id)).all())
        result.append({"candidate_id": c.id, "blockchain_candidate_id": c.blockchain_candidate_id, "name": c.name, "recorded_votes": count})
    result.sort(key=lambda x: x["recorded_votes"], reverse=True)
    return {"election_id": election_id, "source_note": "REST results mirror recorded confirmed transactions; smart contract is authoritative", "results": result, "winner": result[0] if result else None}

@router.delete("/{election_id}", status_code=204)
def delete_election(election_id: int, db: Session = Depends(get_db)):
    election = db.get(Election, election_id)
    if not election: raise HTTPException(404, "Election not found")
    if election.status != "DRAFT": raise HTTPException(409, "Only DRAFT elections can be deleted")
    creator_id = election.creator_id; db.delete(election); db.commit()
    add_log(db, "ELECTION_DELETED", "election", election_id, creator_id)

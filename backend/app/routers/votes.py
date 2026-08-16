from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Candidate, Election, Vote
from ..schemas import VoteCreate, VoteOut
from ..services.logging import add_log

router = APIRouter(prefix="/votes", tags=["votes"])

@router.post("", response_model=VoteOut, status_code=201)
def record_vote(payload: VoteCreate, db: Session = Depends(get_db)):
    election = db.get(Election, payload.election_id)
    candidate = db.get(Candidate, payload.candidate_id)
    if not election: raise HTTPException(404, "Election not found")
    if not candidate or candidate.election_id != election.id: raise HTTPException(400, "Candidate does not belong to election")
    vote = Vote(**payload.model_dump()); db.add(vote)
    try:
        db.commit(); db.refresh(vote)
    except IntegrityError:
        db.rollback(); raise HTTPException(409, "Vote transaction already recorded for this wallet/election")
    add_log(db, "VOTE_RECORDED", "vote", vote.id, details=f"wallet={vote.voter_wallet}; tx={vote.tx_hash}")
    return vote

@router.get("/election/{election_id}", response_model=list[VoteOut])
def list_election_votes(election_id: int, db: Session = Depends(get_db)):
    return db.scalars(select(Vote).where(Vote.election_id == election_id).order_by(Vote.created_at.desc())).all()

@router.get("/wallet/{wallet_address}", response_model=list[VoteOut])
def list_wallet_votes(wallet_address: str, db: Session = Depends(get_db)):
    return db.scalars(select(Vote).where(Vote.voter_wallet == wallet_address.lower()).order_by(Vote.created_at.desc())).all()

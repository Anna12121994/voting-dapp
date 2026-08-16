from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User
from ..schemas import UserCreate, UserOut
from ..services.logging import add_log

router = APIRouter(prefix="/users", tags=["users"])

@router.post("", response_model=UserOut, status_code=201)
def register_user(payload: UserCreate, db: Session = Depends(get_db)):
    user = User(**payload.model_dump())
    db.add(user)
    try:
        db.commit(); db.refresh(user)
    except IntegrityError:
        db.rollback(); raise HTTPException(409, "Wallet address or email already registered")
    add_log(db, "USER_REGISTERED", "user", user.id, user.id)
    return user

@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db)):
    return db.scalars(select(User).order_by(User.id)).all()

@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user: raise HTTPException(404, "User not found")
    return user

@router.get("/wallet/{wallet_address}", response_model=UserOut)
def get_user_by_wallet(wallet_address: str, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.wallet_address == wallet_address.lower()))
    if not user: raise HTTPException(404, "User not found")
    return user

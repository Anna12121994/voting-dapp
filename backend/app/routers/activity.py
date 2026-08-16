from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import ActivityLog
from ..schemas import ActivityOut

router = APIRouter(prefix="/activity", tags=["activity"])

@router.get("", response_model=list[ActivityOut])
def list_activity(limit: int = 100, db: Session = Depends(get_db)):
    limit = min(max(limit, 1), 500)
    return db.scalars(select(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(limit)).all()

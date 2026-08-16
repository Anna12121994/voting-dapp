from sqlalchemy.orm import Session
from ..models import ActivityLog


def add_log(db: Session, action: str, entity_type: str, entity_id: int | None = None, user_id: int | None = None, details: str = ""):
    log = ActivityLog(action=action, entity_type=entity_type, entity_id=entity_id, user_id=user_id, details=details)
    db.add(log)
    db.commit()
    db.refresh(log)
    return log

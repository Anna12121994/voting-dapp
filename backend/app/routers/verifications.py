from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Election, User, VoterVerification
from ..schemas import VerificationOut, VerificationReject, VerificationReview
from ..services.logging import add_log


router = APIRouter(prefix="/verifications", tags=["verifications"])

PASSPORT_DIR = Path(__file__).resolve().parents[2] / "private_uploads" / "passports"
PASSPORT_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_PASSPORT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}

MAX_FILE_SIZE = 10 * 1024 * 1024


def get_verification_or_404(
    verification_id: int,
    db: Session
) -> VoterVerification:
    verification = db.get(VoterVerification, verification_id)

    if not verification:
        raise HTTPException(404, "Verification request not found")

    return verification


def check_reviewer(
    reviewer_id: int,
    election: Election,
    db: Session
) -> User:
    reviewer = db.get(User, reviewer_id)

    if not reviewer:
        raise HTTPException(404, "Reviewer not found")

    if reviewer.id != election.creator_id and reviewer.role.upper() != "ADMIN":
        raise HTTPException(403, "Only election organizer or admin can review applications")

    return reviewer


@router.post("", response_model=VerificationOut, status_code=201)
async def create_verification(
    user_id: int = Form(...),
    election_id: int = Form(...),
    passport: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")

    election = db.get(Election, election_id)
    if not election:
        raise HTTPException(404, "Election not found")

    if passport.content_type not in ALLOWED_PASSPORT_TYPES:
        raise HTTPException(415, "Passport must be JPEG, PNG or WEBP")

    content = await passport.read()

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(413, "Passport image is too large")

    extension = Path(passport.filename or "").suffix.lower()

    if extension not in {".jpg", ".jpeg", ".png", ".webp"}:
        extension = ".jpg"

    file_name = f"{uuid4().hex}{extension}"
    file_path = PASSPORT_DIR / file_name

    file_path.write_bytes(content)

    verification = VoterVerification(
        user_id=user_id,
        election_id=election_id,
        passport_file=file_name,
        status="PENDING"
    )

    db.add(verification)

    try:
        db.commit()
        db.refresh(verification)
    except IntegrityError:
        db.rollback()

        if file_path.exists():
            file_path.unlink()

        raise HTTPException(
            409,
            "Verification request already exists for this election"
        )

    add_log(
        db,
        "VERIFICATION_SUBMITTED",
        "voter_verification",
        verification.id,
        user_id,
        f"election_id={election_id}"
    )

    return verification


@router.get("/election/{election_id}", response_model=list[VerificationOut])
def list_election_verifications(
    election_id: int,
    reviewer_id: int,
    db: Session = Depends(get_db)
):
    election = db.get(Election, election_id)

    if not election:
        raise HTTPException(404, "Election not found")

    check_reviewer(reviewer_id, election, db)

    return db.scalars(
        select(VoterVerification)
        .where(VoterVerification.election_id == election_id)
        .order_by(VoterVerification.submitted_at.desc())
    ).all()


@router.get("/user/{user_id}", response_model=list[VerificationOut])
def list_user_verifications(
    user_id: int,
    db: Session = Depends(get_db)
):
    if not db.get(User, user_id):
        raise HTTPException(404, "User not found")

    return db.scalars(
        select(VoterVerification)
        .where(VoterVerification.user_id == user_id)
        .order_by(VoterVerification.submitted_at.desc())
    ).all()


@router.get("/{verification_id}", response_model=VerificationOut)
def get_verification(
    verification_id: int,
    db: Session = Depends(get_db)
):
    return get_verification_or_404(verification_id, db)


@router.get("/{verification_id}/passport")
def get_passport(
    verification_id: int,
    reviewer_id: int,
    db: Session = Depends(get_db)
):
    verification = get_verification_or_404(verification_id, db)

    election = db.get(Election, verification.election_id)
    if not election:
        raise HTTPException(404, "Election not found")

    check_reviewer(reviewer_id, election, db)

    file_path = PASSPORT_DIR / verification.passport_file

    if not file_path.exists():
        raise HTTPException(404, "Passport file not found")

    return FileResponse(file_path)


@router.post("/{verification_id}/approve", response_model=VerificationOut)
def approve_verification(
    verification_id: int,
    payload: VerificationReview,
    db: Session = Depends(get_db)
):
    verification = get_verification_or_404(verification_id, db)

    election = db.get(Election, verification.election_id)
    if not election:
        raise HTTPException(404, "Election not found")

    check_reviewer(payload.reviewer_id, election, db)

    if verification.status != "PENDING":
        raise HTTPException(409, "Verification request has already been reviewed")

    if not payload.registration_tx_hash:
        raise HTTPException(
            400,
            "Blockchain registration transaction hash is required"
        )

    verification.status = "APPROVED"
    verification.reviewed_at = datetime.now(timezone.utc)
    verification.reviewed_by = payload.reviewer_id
    verification.registration_tx_hash = payload.registration_tx_hash
    verification.rejection_reason = None

    db.commit()
    db.refresh(verification)

    add_log(
        db,
        "VERIFICATION_APPROVED",
        "voter_verification",
        verification.id,
        payload.reviewer_id,
        f"tx={payload.registration_tx_hash}"
    )

    return verification


@router.post("/{verification_id}/reject", response_model=VerificationOut)
def reject_verification(
    verification_id: int,
    payload: VerificationReject,
    db: Session = Depends(get_db)
):
    verification = get_verification_or_404(verification_id, db)

    election = db.get(Election, verification.election_id)
    if not election:
        raise HTTPException(404, "Election not found")

    check_reviewer(payload.reviewer_id, election, db)

    if verification.status != "PENDING":
        raise HTTPException(409, "Verification request has already been reviewed")

    verification.status = "REJECTED"
    verification.reviewed_at = datetime.now(timezone.utc)
    verification.reviewed_by = payload.reviewer_id
    verification.rejection_reason = payload.rejection_reason

    db.commit()
    db.refresh(verification)

    add_log(
        db,
        "VERIFICATION_REJECTED",
        "voter_verification",
        verification.id,
        payload.reviewer_id,
        payload.rejection_reason
    )

    return verification
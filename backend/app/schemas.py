from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def normalize_wallet(value: str) -> str:
    value = value.strip()
    if not value.startswith("0x") or len(value) != 42:
        raise ValueError("wallet_address must be a 42-character Ethereum address")
    return value.lower()


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserCreate(BaseModel):
    wallet_address: str
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr | None = None
    role: str = "PARTICIPANT"

    _normalize_wallet = field_validator("wallet_address")(normalize_wallet)


class UserOut(ORMModel):
    id: int
    wallet_address: str
    name: str
    email: EmailStr | None
    role: str
    created_at: datetime


class ElectionCreate(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    description: str = ""
    creator_id: int
    start_at: datetime | None = None
    end_at: datetime | None = None
    contract_address: str | None = None
    registry_address: str | None = None
    factory_tx_hash: str | None = None


class ElectionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=180)
    description: str | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    contract_address: str | None = None
    registry_address: str | None = None
    factory_tx_hash: str | None = None
    status: str | None = None


class ElectionOut(ORMModel):
    id: int
    title: str
    description: str
    creator_id: int
    contract_address: str | None
    registry_address: str | None
    factory_tx_hash: str | None
    start_at: datetime | None
    end_at: datetime | None
    status: str
    created_at: datetime
    updated_at: datetime


class CandidateCreate(BaseModel):
    election_id: int
    name: str = Field(min_length=2, max_length=140)
    bio: str = ""
    blockchain_candidate_id: int | None = None
    photo_cid: str | None = None
    program_cid: str | None = None


class CandidateUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=140)
    bio: str | None = None
    blockchain_candidate_id: int | None = None
    photo_cid: str | None = None
    program_cid: str | None = None


class CandidateOut(ORMModel):
    id: int
    election_id: int
    blockchain_candidate_id: int | None
    name: str
    bio: str
    photo_cid: str | None
    program_cid: str | None
    created_at: datetime


class VoteCreate(BaseModel):
    election_id: int
    candidate_id: int
    voter_wallet: str
    tx_hash: str = Field(min_length=10, max_length=66)
    block_number: int | None = None

    _normalize_wallet = field_validator("voter_wallet")(normalize_wallet)


class VoteOut(ORMModel):
    id: int
    election_id: int
    candidate_id: int
    voter_wallet: str
    tx_hash: str
    block_number: int | None
    created_at: datetime


class DocumentOut(ORMModel):
    id: int
    election_id: int | None
    candidate_id: int | None
    uploader_id: int | None
    file_name: str
    file_type: str
    cid: str
    pinata_file_id: str | None
    url: str
    created_at: datetime


class ActivityOut(ORMModel):
    id: int
    user_id: int | None
    action: str
    entity_type: str
    entity_id: int | None
    details: str
    created_at: datetime
class VerificationCreate(BaseModel):
    user_id: int
    election_id: int


class VerificationReview(BaseModel):
    reviewer_id: int
    registration_tx_hash: str | None = Field(default=None, min_length=10, max_length=66)


class VerificationReject(BaseModel):
    reviewer_id: int
    rejection_reason: str = Field(min_length=3, max_length=500)


class VerificationOut(ORMModel):
    id: int
    user_id: int
    election_id: int
    passport_file: str
    status: str
    submitted_at: datetime
    reviewed_at: datetime | None
    reviewed_by: int | None
    rejection_reason: str | None
    registration_tx_hash: str | None
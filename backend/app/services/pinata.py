import httpx
from fastapi import HTTPException, UploadFile
from ..config import get_settings

settings = get_settings()
UPLOAD_URL = "https://uploads.pinata.cloud/v3/files"


# Завантаження файлів у Pinata/IPFS
async def upload_to_pinata(file: UploadFile) -> dict:
    if not settings.pinata_jwt:
        raise HTTPException(status_code=503, detail="PINATA_JWT is not configured on the server")

    content = await file.read()
    headers = {"Authorization": f"Bearer {settings.pinata_jwt}"}
    files = {"file": (file.filename or "upload.bin", content, file.content_type or "application/octet-stream")}
    data = {"network": "public", "name": file.filename or "upload.bin", "cid_version": "v1"}

    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(UPLOAD_URL, headers=headers, files=files, data=data)

    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"Pinata upload failed: {response.text}")

    payload = response.json().get("data", {})
    cid = payload.get("cid")
    if not cid:
        raise HTTPException(status_code=502, detail="Pinata returned no CID")
    return {
        "cid": cid,
        "pinata_file_id": payload.get("id"),
        "url": f"{settings.pinata_gateway.rstrip('/')}/{cid}",
    }

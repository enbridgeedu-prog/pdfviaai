from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
import os
import uuid
from typing import List

router = APIRouter()

@router.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="File must be a PDF")
    
    # Create uploads directory if it doesn't exist
    os.makedirs("uploads", exist_ok=True)
    
    # Generate unique filename
    file_id = str(uuid.uuid4())
    filename = f"{file_id}_{file.filename}"
    file_path = os.path.join("uploads", filename)
    
    # Save file
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
    
    return {
        "id": file_id,
        "filename": filename,
        "original_name": file.filename,
        "message": "File uploaded successfully"
    }

@router.get("/")
async def list_pdfs():
    # For now, return empty list - we'll implement proper storage later
    return []

@router.get("/{pdf_id}")
async def get_pdf_info(pdf_id: str):
    return {
        "id": pdf_id,
        "filename": "example.pdf",
        "status": "processed"
    }

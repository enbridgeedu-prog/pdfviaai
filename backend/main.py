from fastapi import FastAPI, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
import os
from pathlib import Path

app = FastAPI()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {"message": "PDFviaAI Backend API", "endpoints": ["/api/export/word", "/api/export/word/all"]}

@app.post("/api/export/word")
async def export_word_to_docx(
    file: UploadFile = File(...),
    page: str = Form(...),
    image: UploadFile = File(None),
    annotations: str = Form(None)
):
    # For now, just return a dummy Word file
    # In production, you would convert PDF to Word here
    dummy_word_content = b"Dummy Word file content - In production, this would be a real .docx file"
    
    return Response(
        content=dummy_word_content,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename={file.filename.replace('.pdf', '')}_page{page}.docx"}
    )

@app.post("/api/export/word/all")
async def export_all_pages_to_docx(
    file: UploadFile = File(...),
    annotations: str = Form(None),
    totalPages: str = Form(...)
):
    # For now, just return a dummy Word file
    dummy_word_content = b"Dummy Word file for all pages - In production, this would be a real .docx file"
    
    return Response(
        content=dummy_word_content,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename={file.filename.replace('.pdf', '')}_all_pages.docx"}
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)

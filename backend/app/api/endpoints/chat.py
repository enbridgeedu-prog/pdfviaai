from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List

router = APIRouter()

class ChatMessage(BaseModel):
    document_id: str
    message: str
    page: Optional[int] = None

class ChatResponse(BaseModel):
    response: str
    sources: List[str] = []

@router.post("/message")
async def chat_with_pdf(message: ChatMessage):
    # Mock response for now - we'll integrate AI later
    return ChatResponse(
        response=f"Mock response for document {message.document_id}. You asked: '{message.message}'",
        sources=[f"Page {message.page}" if message.page else "Document"]
    )

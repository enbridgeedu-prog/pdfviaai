from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime

class AnnotationBase(BaseModel):
    type: str
    data: Dict[str, Any]
    page: int
    document_id: str

class AnnotationCreate(AnnotationBase):
    pass

class AnnotationUpdate(BaseModel):
    data: Optional[Dict[str, Any]] = None

class Annotation(AnnotationBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class DocumentBase(BaseModel):
    filename: str
    file_size: int
    page_count: int

class DocumentCreate(DocumentBase):
    pass

class Document(DocumentBase):
    id: int
    created_at: datetime
    annotations: List[Annotation] = []

    class Config:
        from_attributes = True

class ChatMessage(BaseModel):
    message: str
    document_id: str
    page: Optional[int] = None

class ChatResponse(BaseModel):
    response: str
    sources: List[str] = []

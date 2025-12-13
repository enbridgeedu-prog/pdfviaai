from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import json

router = APIRouter()

# In-memory storage for demo (replace with database later)
annotations_store = {}

class AnnotationData(BaseModel):
    type: str
    data: Dict[str, Any]
    page: int
    document_id: str

class BatchAnnotationRequest(BaseModel):
    document_id: str
    page: int
    annotations: List[AnnotationData]

@router.post("/batch")
async def save_annotations_batch(request: BatchAnnotationRequest):
    key = f"{request.document_id}_{request.page}"
    annotations_store[key] = [ann.dict() for ann in request.annotations]
    
    return {
        "success": True,
        "saved": len(request.annotations),
        "message": f"Saved {len(request.annotations)} annotations for page {request.page}"
    }

@router.get("/{document_id}")
async def get_annotations(document_id: str, page: Optional[int] = None):
    if page is not None:
        key = f"{document_id}_{page}"
        return annotations_store.get(key, [])
    else:
        # Return all annotations for document
        result = []
        for key, annotations in annotations_store.items():
            if key.startswith(document_id):
                result.extend(annotations)
        return result

@router.delete("/{annotation_id}")
async def delete_annotation(annotation_id: int):
    # For now, just return success - we'll implement proper deletion later
    return {"success": True, "message": "Annotation deleted"}

@router.delete("/{document_id}/page/{page}")
async def clear_page_annotations(document_id: str, page: int):
    key = f"{document_id}_{page}"
    if key in annotations_store:
        count = len(annotations_store[key])
        del annotations_store[key]
        return {"cleared": count, "message": f"Cleared {count} annotations"}
    return {"cleared": 0, "message": "No annotations to clear"}

from fastapi import FastAPI, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List, Any
import json
import os
from datetime import datetime

app = FastAPI(title="PDFviaAI Annotation API")

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:8001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Data models
class AnnotationData(BaseModel):
    pdfName: str
    totalPages: int
    annotations: Dict[str, List[Dict[str, Any]]]
    timestamp: str

# Storage directory
ANNOTATIONS_DIR = "saved_annotations"
os.makedirs(ANNOTATIONS_DIR, exist_ok=True)

@app.post("/api/save-annotations")
async def save_annotations(data: AnnotationData = Body(...)):
    try:
        # Create filename based on PDF name and timestamp
        safe_name = data.pdfName.replace(" ", "_").replace(".pdf", "")
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"{safe_name}_{timestamp}.json"
        filepath = os.path.join(ANNOTATIONS_DIR, filename)
        
        # Save annotations
        with open(filepath, 'w') as f:
            json.dump(data.dict(), f, indent=2)
        
        # Also save as latest version
        latest_file = os.path.join(ANNOTATIONS_DIR, f"{safe_name}_latest.json")
        with open(latest_file, 'w') as f:
            json.dump(data.dict(), f, indent=2)
        
        return {
            "status": "success",
            "message": "Annotations saved successfully",
            "filename": filename,
            "total_pages": data.totalPages,
            "annotation_count": sum(len(anns) for anns in data.annotations.values())
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save annotations: {str(e)}")

@app.get("/api/load-annotations/{pdf_name}")
async def load_annotations(pdf_name: str):
    try:
        safe_name = pdf_name.replace(" ", "_").replace(".pdf", "")
        latest_file = os.path.join(ANNOTATIONS_DIR, f"{safe_name}_latest.json")
        
        if not os.path.exists(latest_file):
            # Try to find any annotation file for this PDF
            matching_files = [f for f in os.listdir(ANNOTATIONS_DIR) 
                            if safe_name in f and f.endswith('.json')]
            
            if not matching_files:
                return {"status": "not_found", "message": "No saved annotations found"}
            
            latest_file = os.path.join(ANNOTATIONS_DIR, sorted(matching_files)[-1])
        
        with open(latest_file, 'r') as f:
            data = json.load(f)
        
        return {
            "status": "success",
            "data": data
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load annotations: {str(e)}")

@app.get("/api/list-annotations")
async def list_annotations():
    try:
        files = os.listdir(ANNOTATIONS_DIR)
        pdf_files = [f for f in files if f.endswith('.json')]
        
        annotations_list = []
        for filename in pdf_files:
            filepath = os.path.join(ANNOTATIONS_DIR, filename)
            with open(filepath, 'r') as f:
                data = json.load(f)
                annotations_list.append({
                    "filename": filename,
                    "pdf_name": data.get("pdfName", ""),
                    "timestamp": data.get("timestamp", ""),
                    "total_pages": data.get("totalPages", 0),
                    "annotation_count": sum(len(anns) for anns in data.get("annotations", {}).values())
                })
        
        return {
            "status": "success",
            "total_files": len(annotations_list),
            "annotations": annotations_list
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list annotations: {str(e)}")

@app.delete("/api/delete-annotations/{pdf_name}")
async def delete_annotations(pdf_name: str):
    try:
        safe_name = pdf_name.replace(" ", "_").replace(".pdf", "")
        matching_files = [f for f in os.listdir(ANNOTATIONS_DIR) 
                         if safe_name in f and f.endswith('.json')]
        
        if not matching_files:
            return {"status": "not_found", "message": "No annotations found to delete"}
        
        deleted_count = 0
        for filename in matching_files:
            filepath = os.path.join(ANNOTATIONS_DIR, filename)
            os.remove(filepath)
            deleted_count += 1
        
        return {
            "status": "success",
            "message": f"Deleted {deleted_count} annotation files",
            "deleted_files": matching_files
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete annotations: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)

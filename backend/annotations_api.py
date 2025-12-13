from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List, Any, Optional
import json
import os
from datetime import datetime
import uuid

app = FastAPI(title="PDFviaAI Annotations API")

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:8001", "http://localhost:8501"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Data models
class AnnotationData(BaseModel):
    pdfName: str
    totalPages: int
    pageAnnotations: Dict[str, List[Dict[str, Any]]]
    pageScales: Dict[str, float]
    timestamp: str

# Storage directory
ANNOTATIONS_DIR = "saved_annotations"
os.makedirs(ANNOTATIONS_DIR, exist_ok=True)

@app.post("/api/save-annotations")
async def save_annotations(data: AnnotationData):
    try:
        if not data.pdfName:
            raise HTTPException(status_code=400, detail="PDF name is required")
        
        # Create a safe filename
        safe_name = data.pdfName.replace(" ", "_").replace(".pdf", "")
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        file_id = str(uuid.uuid4())[:8]
        filename = f"{safe_name}_{timestamp}_{file_id}.json"
        filepath = os.path.join(ANNOTATIONS_DIR, filename)
        
        # Calculate statistics
        total_annotations = 0
        pages_with_annotations = 0
        
        for page_num, annotations in data.pageAnnotations.items():
            if annotations:
                total_annotations += len(annotations)
                pages_with_annotations += 1
        
        # Prepare data to save
        save_data = {
            "pdfName": data.pdfName,
            "totalPages": data.totalPages,
            "pageAnnotations": data.pageAnnotations,
            "pageScales": data.pageScales,
            "timestamp": data.timestamp,
            "saved_at": datetime.now().isoformat(),
            "statistics": {
                "total_annotations": total_annotations,
                "pages_with_annotations": pages_with_annotations,
                "annotation_count": total_annotations
            }
        }
        
        # Save the file
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(save_data, f, indent=2, ensure_ascii=False)
        
        # Also update the latest file for this PDF
        latest_file = os.path.join(ANNOTATIONS_DIR, f"{safe_name}_latest.json")
        with open(latest_file, 'w', encoding='utf-8') as f:
            json.dump(save_data, f, indent=2, ensure_ascii=False)
        
        return {
            "status": "success",
            "message": "Annotations saved successfully",
            "filename": filename,
            "annotation_count": total_annotations,
            "pages_saved": pages_with_annotations,
            "total_pages": data.totalPages
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save annotations: {str(e)}")

@app.get("/api/load-annotations/{pdf_name}")
async def load_annotations(pdf_name: str):
    try:
        safe_name = pdf_name.replace(" ", "_").replace(".pdf", "")
        latest_file = os.path.join(ANNOTATIONS_DIR, f"{safe_name}_latest.json")
        
        if os.path.exists(latest_file):
            with open(latest_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
            
            # Calculate current statistics
            total_annotations = 0
            for page_num, annotations in data.get("pageAnnotations", {}).items():
                if annotations:
                    total_annotations += len(annotations)
            
            return {
                "status": "success",
                "data": data,
                "annotation_count": total_annotations,
                "pages_loaded": len(data.get("pageAnnotations", {}))
            }
        
        # If no latest file, search for any file with this PDF name
        matching_files = []
        for filename in os.listdir(ANNOTATIONS_DIR):
            if filename.startswith(safe_name) and filename.endswith('.json'):
                matching_files.append(filename)
        
        if matching_files:
            # Get the most recent file
            matching_files.sort(reverse=True)
            latest_file = os.path.join(ANNOTATIONS_DIR, matching_files[0])
            
            with open(latest_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
            
            total_annotations = 0
            for page_num, annotations in data.get("pageAnnotations", {}).items():
                if annotations:
                    total_annotations += len(annotations)
            
            return {
                "status": "success",
                "data": data,
                "annotation_count": total_annotations,
                "pages_loaded": len(data.get("pageAnnotations", {}))
            }
        
        return {
            "status": "not_found",
            "message": "No saved annotations found for this PDF"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load annotations: {str(e)}")

@app.get("/api/list-annotations")
async def list_annotations():
    try:
        files = os.listdir(ANNOTATIONS_DIR)
        json_files = [f for f in files if f.endswith('.json')]
        
        annotations_list = []
        for filename in json_files:
            if filename.endswith('_latest.json'):
                continue  # Skip latest files in main listing
                
            filepath = os.path.join(ANNOTATIONS_DIR, filename)
            try:
                with open(filepath, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                
                # Calculate annotation count
                annotation_count = 0
                for page_num, annotations in data.get("pageAnnotations", {}).items():
                    if annotations:
                        annotation_count += len(annotations)
                
                annotations_list.append({
                    "filename": filename,
                    "pdf_name": data.get("pdfName", "Unknown"),
                    "timestamp": data.get("timestamp", data.get("saved_at", "")),
                    "total_pages": data.get("totalPages", 0),
                    "annotation_count": annotation_count,
                    "pages_with_annotations": len(data.get("pageAnnotations", {}))
                })
            except:
                continue
        
        return {
            "status": "success",
            "total_files": len(annotations_list),
            "annotations": sorted(annotations_list, key=lambda x: x.get("timestamp", ""), reverse=True)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list annotations: {str(e)}")

@app.delete("/api/delete-annotations/{pdf_name}")
async def delete_annotations(pdf_name: str):
    try:
        safe_name = pdf_name.replace(" ", "_").replace(".pdf", "")
        matching_files = []
        
        for filename in os.listdir(ANNOTATIONS_DIR):
            if filename.startswith(safe_name) and filename.endswith('.json'):
                matching_files.append(filename)
        
        if not matching_files:
            return {
                "status": "not_found",
                "message": "No annotations found to delete"
            }
        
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

@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "PDFviaAI Annotations API",
        "annotations_dir": ANNOTATIONS_DIR,
        "total_files": len([f for f in os.listdir(ANNOTATIONS_DIR) if f.endswith('.json')])
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001, reload=True)

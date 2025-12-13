# Add these imports to your existing main.py:
from fastapi.middleware.cors import CORSMiddleware
import json
import os

# Add CORS middleware at the beginning of your app
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add these routes to your existing app:

ANNOTATIONS_DIR = "saved_annotations"
os.makedirs(ANNOTATIONS_DIR, exist_ok=True)

@app.post("/api/save-annotations")
async def save_annotations(data: dict):
    try:
        pdf_name = data.get("pdfName", "unknown")
        safe_name = pdf_name.replace(" ", "_").replace(".pdf", "")
        
        from datetime import datetime
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"{safe_name}_{timestamp}.json"
        filepath = os.path.join(ANNOTATIONS_DIR, filename)
        
        with open(filepath, 'w') as f:
            json.dump(data, f, indent=2)
        
        # Save as latest
        latest_file = os.path.join(ANNOTATIONS_DIR, f"{safe_name}_latest.json")
        with open(latest_file, 'w') as f:
            json.dump(data, f, indent=2)
        
        return {"status": "success", "filename": filename}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.get("/api/load-annotations/{pdf_name}")
async def load_annotations(pdf_name: str):
    try:
        safe_name = pdf_name.replace(" ", "_").replace(".pdf", "")
        latest_file = os.path.join(ANNOTATIONS_DIR, f"{safe_name}_latest.json")
        
        if os.path.exists(latest_file):
            with open(latest_file, 'r') as f:
                data = json.load(f)
            return {"status": "success", "data": data}
        
        # Look for any matching file
        import glob
        files = glob.glob(os.path.join(ANNOTATIONS_DIR, f"{safe_name}_*.json"))
        if files:
            latest = max(files, key=os.path.getctime)
            with open(latest, 'r') as f:
                data = json.load(f)
            return {"status": "success", "data": data}
        
        return {"status": "not_found"}
    except Exception as e:
        return {"status": "error", "message": str(e)}

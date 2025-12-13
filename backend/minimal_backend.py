from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {"message": "PDFviaAI Backend is running!"}

@app.get("/health")
async def health():
    return {"status": "healthy"}

# Simple test endpoints
@app.get("/api/test")
async def test():
    return {"message": "API test successful"}

@app.post("/api/annotations/batch")
async def save_annotations(data: dict):
    print("Received annotations:", data)
    return {"success": True, "saved": len(data.get('annotations', []))}

@app.get("/api/annotations/{document_id}")
async def get_annotations(document_id: str, page: int = None):
    return []

@app.delete("/api/annotations/{document_id}/page/{page}")
async def clear_annotations(document_id: str, page: int):
    return {"cleared": 0, "message": "Annotations cleared"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

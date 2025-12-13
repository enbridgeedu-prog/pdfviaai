from fastapi import FastAPI
import uvicorn

app = FastAPI()

@app.get("/")
def read_root():
    return {"message": "Backend is running", "endpoints": [
        {"path": "/", "method": "GET"},
        {"path": "/api/export/word", "method": "POST"},
        {"path": "/api/export/word/all", "method": "POST"},
        {"path": "/health", "method": "GET"},
        {"path": "/api/test", "method": "GET"}
    ]}

@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.get("/api/test")
def test_endpoint():
    return {"message": "Test endpoint working"}

@app.post("/api/export/word")
def export_word():
    return {"message": "Word export endpoint - placeholder"}

@app.post("/api/export/word/all")
def export_all_word():
    return {"message": "All pages Word export endpoint - placeholder"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8002)

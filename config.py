import os
from pathlib import Path

class Config:
    BASE_DIR = Path(__file__).parent
    SRC_DIR = BASE_DIR / "src"
    STATIC_DIR = BASE_DIR / "static"
    DATA_DIR = BASE_DIR / "data"
    UPLOAD_FOLDER = DATA_DIR / "uploads"
    
    def __init__(self):
        self.UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)

config = Config()

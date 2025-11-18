import os
import hashlib
from pathlib import Path
from config import config

class FileManager:
    def __init__(self):
        self.upload_dir = config.UPLOAD_FOLDER
        self.upload_dir.mkdir(parents=True, exist_ok=True)
    
    def save_uploaded_file(self, uploaded_file):
        """Save uploaded file with unique name"""
        try:
            file_hash = hashlib.md5(uploaded_file.name.encode()).hexdigest()[:8]
            filename = f"{file_hash}_{uploaded_file.name}"
            file_path = self.upload_dir / filename
            
            with open(file_path, "wb") as f:
                f.write(uploaded_file.getbuffer())
            
            return True, str(file_path)
        except Exception as e:
            return False, str(e)
    
    def get_file_info(self, file_path):
        """Get file information"""
        try:
            path = Path(file_path)
            stat = path.stat()
            return {
                'name': path.name,
                'size': stat.st_size,
                'created': stat.st_ctime,
            }
        except:
            return {}

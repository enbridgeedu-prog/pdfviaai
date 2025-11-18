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
    
    def save_multiple_files(self, uploaded_files):
        """Save multiple uploaded files"""
        saved_paths = []
        for uploaded_file in uploaded_files:
            success, file_path = self.save_uploaded_file(uploaded_file)
            if success:
                saved_paths.append(file_path)
        return saved_paths
    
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
    
    def create_download_file(self, content, filename):
        """Create a file for download"""
        download_path = self.upload_dir / "downloads" / filename
        download_path.parent.mkdir(parents=True, exist_ok=True)
        
        with open(download_path, "wb") as f:
            if isinstance(content, str):
                f.write(content.encode())
            else:
                f.write(content)
        
        return str(download_path)

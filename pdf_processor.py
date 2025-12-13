import fitz  # PyMuPDF
from PIL import Image
import io

# Your existing PDFProcessor class stays here
class PDFProcessor:
    # ... your existing merge, split, compress methods ...
    pass

# ADD THIS NEW CLASS FOR PDF READER
class PDFReader:
    def __init__(self, pdf_path):
        self.pdf_path = pdf_path
        self.doc = fitz.open(pdf_path)
    
    def get_total_pages(self):
        return len(self.doc)
    
    def get_page_image(self, page_number, zoom=1.5):
        """Convert PDF page to image"""
        page = self.doc[page_number]
        mat = fitz.Matrix(zoom, zoom)
        pix = page.get_pixmap(matrix=mat)
        img_data = pix.tobytes("png")
        return Image.open(io.BytesIO(img_data))
    
    def extract_page_text(self, page_number):
        """Extract text from specific page"""
        page = self.doc[page_number]
        return page.get_text()
    
    def search_text(self, search_term):
        """Search for text across all pages"""
        results = []
        for page_num in range(len(self.doc)):
            page = self.doc[page_num]
            text_instances = page.search_for(search_term)
            if text_instances:
                results.append({
                    'page': page_num + 1,
                    'count': len(text_instances),
                    'instances': text_instances
                })
        return results
    
    def get_thumbnails(self, size=(100, 150)):
        """Generate thumbnails for all pages"""
        thumbnails = []
        for page_num in range(len(self.doc)):
            page = self.doc[page_num]
            mat = fitz.Matrix(0.5, 0.5)  # Smaller matrix for thumbnails
            pix = page.get_pixmap(matrix=mat)
            img_data = pix.tobytes("png")
            thumbnails.append(Image.open(io.BytesIO(img_data)))
        return thumbnails
    
    def close(self):
        self.doc.close()

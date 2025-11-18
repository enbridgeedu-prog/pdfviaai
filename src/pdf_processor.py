import PyPDF2
import os
from pathlib import Path

class PDFProcessor:
    def extract_text(self, pdf_path):
        """Extract text from PDF file"""
        try:
            with open(pdf_path, 'rb') as file:
                reader = PyPDF2.PdfReader(file)
                text = ""
                for page in reader.pages:
                    text += page.extract_text() + "\n\n"
                return text.strip()
        except Exception as e:
            return f"Error: {str(e)}"
    
    def get_pdf_info(self, pdf_path):
        """Get comprehensive information about PDF"""
        try:
            with open(pdf_path, 'rb') as file:
                reader = PyPDF2.PdfReader(file)
                return {
                    'pages': len(reader.pages),
                    'encrypted': reader.is_encrypted,
                    'file_size': os.path.getsize(pdf_path),
                    'file_name': os.path.basename(pdf_path)
                }
        except Exception as e:
            return {'error': str(e)}
    
    def merge_pdfs(self, pdf_list, output_path):
        """Merge multiple PDF files"""
        try:
            merger = PyPDF2.PdfMerger()
            for pdf in pdf_list:
                merger.append(pdf)
            merger.write(output_path)
            merger.close()
            return True
        except Exception as e:
            print(f"Merge error: {e}")
            return False

def get_page_count(pdf_path):
    """Get number of pages in PDF"""
    try:
        with open(pdf_path, 'rb') as file:
            reader = PyPDF2.PdfReader(file)
            return len(reader.pages)
    except:
        return 0

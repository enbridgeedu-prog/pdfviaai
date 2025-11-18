import PyPDF2
import os
from pathlib import Path
from typing import List, Union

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
    
    def merge_pdfs(self, pdf_paths: List[str], output_path: str) -> bool:
        """Merge multiple PDF files into one"""
        try:
            merger = PyPDF2.PdfMerger()
            
            for pdf_path in pdf_paths:
                if not os.path.exists(pdf_path):
                    raise FileNotFoundError(f"PDF file not found: {pdf_path}")
                merger.append(pdf_path)
            
            with open(output_path, 'wb') as output_file:
                merger.write(output_file)
            
            merger.close()
            return True
        except Exception as e:
            print(f"Merge error: {e}")
            return False
    
    def split_pdf(self, pdf_path: str, output_dir: str, 
                  pages: List[int] = None) -> List[str]:
        """Split PDF into multiple files or extract specific pages"""
        try:
            output_dir = Path(output_dir)
            output_dir.mkdir(parents=True, exist_ok=True)
            
            with open(pdf_path, 'rb') as file:
                reader = PyPDF2.PdfReader(file)
                
                output_files = []
                
                if pages is None:
                    # Split each page into separate file
                    for page_num in range(len(reader.pages)):
                        writer = PyPDF2.PdfWriter()
                        writer.add_page(reader.pages[page_num])
                        
                        output_file = output_dir / f"page_{page_num + 1}.pdf"
                        with open(output_file, 'wb') as output:
                            writer.write(output)
                        
                        output_files.append(str(output_file))
                else:
                    # Extract specific pages into one file
                    writer = PyPDF2.PdfWriter()
                    for page_num in pages:
                        if 0 <= page_num < len(reader.pages):
                            writer.add_page(reader.pages[page_num])
                    
                    output_file = output_dir / "extracted_pages.pdf"
                    with open(output_file, 'wb') as output:
                        writer.write(output)
                    
                    output_files.append(str(output_file))
                
                return output_files
        except Exception as e:
            print(f"Split error: {e}")
            return []
    
    def compress_pdf(self, pdf_path: str, output_path: str) -> bool:
        """Basic PDF compression (placeholder)"""
        try:
            # Simple compression by copying (real compression would be more complex)
            with open(pdf_path, 'rb') as file:
                reader = PyPDF2.PdfReader(file)
                writer = PyPDF2.PdfWriter()
                
                for page in reader.pages:
                    writer.add_page(page)
                
                with open(output_path, 'wb') as output_file:
                    writer.write(output_file)
            
            return True
        except Exception as e:
            print(f"Compression error: {e}")
            return False

def get_page_count(pdf_path):
    """Get number of pages in PDF"""
    try:
        with open(pdf_path, 'rb') as file:
            reader = PyPDF2.PdfReader(file)
            return len(reader.pages)
    except:
        return 0

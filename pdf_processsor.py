def extract_page_as_image(self, pdf_path, page_number, zoom=1.5):
    """Extract a specific page as an image for display"""
    try:
        import fitz
        doc = fitz.open(pdf_path)
        page = doc[page_number]
        mat = fitz.Matrix(zoom, zoom)
        pix = page.get_pixmap(matrix=mat)
        img_data = pix.tobytes("png")
        
        from PIL import Image
        import io
        image = Image.open(io.BytesIO(img_data))
        doc.close()
        return image
    except Exception as e:
        print(f"Error extracting page as image: {e}")
        return None

def extract_text_from_page(self, pdf_path, page_number):
    """Extract text from a specific page"""
    try:
        import fitz
        doc = fitz.open(pdf_path)
        page = doc[page_number]
        text = page.get_text()
        doc.close()
        return text
    except Exception as e:
        print(f"Error extracting text from page: {e}")
        return ""

def search_in_pdf(self, pdf_path, search_term):
    """Search for text in PDF"""
    try:
        import fitz
        doc = fitz.open(pdf_path)
        results = []
        for page_num in range(len(doc)):
            page = doc[page_num]
            text_instances = page.search_for(search_term)
            if text_instances:
                results.append({
                    'page': page_num + 1,
                    'count': len(text_instances)
                })
        doc.close()
        return results
    except Exception as e:
        print(f"Error searching PDF: {e}")
        return []

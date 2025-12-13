import streamlit as st
import os
from pathlib import Path
import sys
import tempfile
import fitz  # PyMuPDF
from PIL import Image, ImageDraw
import io
import json
import base64

# Add src directory to Python path
sys.path.append(str(Path(__file__).parent / "src"))

# Import your existing components
from pdf_processor import PDFProcessor
from file_manager import FileManager
from ai_processor import AIProcessor
from config import config

# Configure Streamlit page
st.set_page_config(
    page_title="pdfviaai - AI PDF Assistant",
    page_icon="📄",
    layout="wide",
)

# Initialize components
@st.cache_resource
def init_components():
    return {
        'pdf_processor': PDFProcessor(),
        'file_manager': FileManager(),
        'ai_processor': AIProcessor()
    }

components = init_components()
pdf_processor = components['pdf_processor']
file_manager = components['file_manager']
ai_processor = components['ai_processor']

# PDF Reader Helper Functions
def get_page_count(pdf_path):
    """Get the total number of pages in a PDF"""
    try:
        doc = fitz.open(pdf_path)
        page_count = len(doc)
        doc.close()
        return page_count
    except Exception as e:
        st.error(f"Error getting page count: {e}")
        return 0

def extract_page_as_image(pdf_path, page_number, zoom=1.5):
    """Extract a specific page as an image for display"""
    try:
        doc = fitz.open(pdf_path)
        page = doc[page_number]
        mat = fitz.Matrix(zoom, zoom)
        pix = page.get_pixmap(matrix=mat)
        img_data = pix.tobytes("png")
        image = Image.open(io.BytesIO(img_data))
        doc.close()
        return image
    except Exception as e:
        st.error(f"Error extracting page as image: {e}")
        return None

def extract_text_from_page(pdf_path, page_number):
    """Extract text from a specific page"""
    try:
        doc = fitz.open(pdf_path)
        page = doc[page_number]
        text = page.get_text()
        doc.close()
        return text
    except Exception as e:
        st.error(f"Error extracting text from page: {e}")
        return ""

def search_in_pdf(pdf_path, search_term):
    """Search for text in PDF"""
    try:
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
        st.error(f"Error searching PDF: {e}")
        return []

# PDF Processing Functions using PyMuPDF directly
def merge_pdfs(pdf_paths, output_path):
    """Merge multiple PDFs into one"""
    try:
        merged_doc = fitz.open()
        
        for pdf_path in pdf_paths:
            doc = fitz.open(pdf_path)
            merged_doc.insert_pdf(doc)
            doc.close()
        
        merged_doc.save(output_path)
        merged_doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error merging PDFs: {e}")
        return None

def split_pdf(pdf_path, output_dir):
    """Split PDF into individual pages"""
    try:
        doc = fitz.open(pdf_path)
        output_files = []
        
        for page_num in range(len(doc)):
            single_page_doc = fitz.open()
            single_page_doc.insert_pdf(doc, from_page=page_num, to_page=page_num)
            
            output_file = os.path.join(output_dir, f"page_{page_num + 1}.pdf")
            single_page_doc.save(output_file)
            single_page_doc.close()
            
            output_files.append(output_file)
        
        doc.close()
        return output_files
    except Exception as e:
        st.error(f"Error splitting PDF: {e}")
        return []

def compress_pdf(input_path, output_path, quality=3):
    """Compress PDF using different methods based on quality level"""
    try:
        doc = fitz.open(input_path)
        
        # Different compression strategies based on quality level
        if quality == 1:  # Light compression - best quality
            doc.save(output_path, garbage=3, deflate=True, clean=True)
        elif quality == 2:  # Medium compression
            doc.save(output_path, garbage=4, deflate=True, clean=True)
        elif quality == 3:  # Balanced compression
            doc.save(output_path, garbage=4, deflate=True, clean=True, pretty=True)
        elif quality == 4:  # Strong compression
            try:
                doc.save(output_path, garbage=4, deflate=True, clean=True, pretty=True, 
                        compress=True, compress_images=True)
            except:
                doc.save(output_path, garbage=4, deflate=True, clean=True, pretty=True)
        else:  # quality == 5 - Maximum compression
            try:
                doc.save(output_path, garbage=4, deflate=True, clean=True, 
                        compress=True, compress_images=True, deflate_images=True)
            except:
                doc.save(output_path, garbage=4, deflate=True, clean=True)
        
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error compressing PDF: {e}")
        return None

def extract_text_from_pdf(pdf_path, all_pages=True, start_page=1, end_page=1):
    """Extract text from PDF using PyMuPDF directly"""
    try:
        doc = fitz.open(pdf_path)
        extracted_text = ""
        
        if all_pages:
            for page_num in range(len(doc)):
                page = doc[page_num]
                text = page.get_text()
                if text.strip():
                    extracted_text += f"--- Page {page_num + 1} ---\n{text}\n\n"
        else:
            start_idx = max(0, start_page - 1)
            end_idx = min(len(doc), end_page)
            for page_num in range(start_idx, end_idx):
                page = doc[page_num]
                text = page.get_text()
                if text.strip():
                    extracted_text += f"--- Page {page_num + 1} ---\n{text}\n\n"
        
        doc.close()
        return extracted_text.strip()
    except Exception as e:
        st.error(f"Error extracting text from PDF: {e}")
        return ""

# PDF EDITOR FUNCTIONS
def rotate_page(pdf_path, page_number, rotation_angle):
    """Rotate a specific page in the PDF"""
    try:
        doc = fitz.open(pdf_path)
        page = doc[page_number]
        page.set_rotation(rotation_angle)
        
        output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        output_path = output_file.name
        output_file.close()
        
        doc.save(output_path)
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error rotating page: {e}")
        return None

def delete_page(pdf_path, page_number):
    """Delete a specific page from the PDF"""
    try:
        doc = fitz.open(pdf_path)
        doc.delete_page(page_number)
        
        output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        output_path = output_file.name
        output_file.close()
        
        doc.save(output_path)
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error deleting page: {e}")
        return None

def reorder_pages(pdf_path, new_order):
    """Reorder pages in the PDF"""
    try:
        doc = fitz.open(pdf_path)
        new_doc = fitz.open()
        for page_num in new_order:
            new_doc.insert_pdf(doc, from_page=page_num, to_page=page_num)
        
        output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        output_path = output_file.name
        output_file.close()
        
        new_doc.save(output_path)
        new_doc.close()
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error reordering pages: {e}")
        return None

def add_blank_page(pdf_path, position=-1, page_size="A4"):
    """Add a blank page to the PDF"""
    try:
        doc = fitz.open(pdf_path)
        
        page_sizes = {
            "A4": (595, 842),
            "Letter": (612, 792),
            "A3": (842, 1191),
            "Legal": (612, 1008)
        }
        
        width, height = page_sizes.get(page_size, (595, 842))
        
        if position == -1:
            doc.new_page(-1, width=width, height=height)
        else:
            doc.new_page(position, width=width, height=height)
        
        output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        output_path = output_file.name
        output_file.close()
        
        doc.save(output_path)
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error adding blank page: {e}")
        return None

# IMPROVED PDF ANNOTATION FUNCTIONS
def highlight_selected_text(pdf_path, page_number, text_to_highlight, color=(1, 1, 0)):
    """Highlight specific text on a page"""
    try:
        doc = fitz.open(pdf_path)
        page = doc[page_number]
        
        # Search for the text
        text_instances = page.search_for(text_to_highlight)
        
        for inst in text_instances:
            highlight = page.add_highlight_annot(inst)
            highlight.set_colors(stroke=color)
            highlight.update()
        
        output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        output_path = output_file.name
        output_file.close()
        
        doc.save(output_path)
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error highlighting text: {e}")
        return None

def add_text_markup(pdf_path, page_number, text_to_mark, markup_type="underline", color=(0, 0, 1)):
    """Add text markup (underline, strikethrough, etc.)"""
    try:
        doc = fitz.open(pdf_path)
        page = doc[page_number]
        
        text_instances = page.search_for(text_to_mark)
        
        for inst in text_instances:
            if markup_type == "underline":
                annot = page.add_underline_annot(inst)
            elif markup_type == "strikethrough":
                annot = page.add_strikeout_annot(inst)
            elif markup_type == "squiggly":
                annot = page.add_squiggly_annot(inst)
            else:
                annot = page.add_highlight_annot(inst)
            
            annot.set_colors(stroke=color)
            annot.update()
        
        output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        output_path = output_file.name
        output_file.close()
        
        doc.save(output_path)
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error adding text markup: {e}")
        return None

def add_clean_sticky_note(pdf_path, page_number, position, content, color=(1, 1, 0.8), text_color=(0, 0, 0)):
    """Add a clean sticky note without borders - just text"""
    try:
        doc = fitz.open(pdf_path)
        page = doc[page_number]
        
        # Add text directly without background
        page.insert_text(
            position,
            content,
            fontsize=12,
            color=text_color
        )
        
        output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        output_path = output_file.name
        output_file.close()
        
        doc.save(output_path)
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error adding sticky note: {e}")
        return None

def add_watermark_simple(pdf_path, watermark_text, color=(0.7, 0.7, 0.7)):
    """Add simple visible watermark to all pages"""
    try:
        doc = fitz.open(pdf_path)
        
        for page_num in range(len(doc)):
            page = doc[page_num]
            rect = page.rect
            
            # Add single large watermark in center
            center_x = rect.width / 2
            center_y = rect.height / 2
            
            # Insert watermark text
            page.insert_text(
                (center_x - 100, center_y),
                watermark_text,
                fontsize=36,
                color=color
            )
        
        output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        output_path = output_file.name
        output_file.close()
        
        doc.save(output_path)
        doc.close()
        return output_path
    except Exception as e:
        st.error(f"Error adding watermark: {e}")
        return None

# PDF Reader Function
def pdf_reader_page():
    st.title("📖 PDF Reader")
    st.write("View and navigate through your PDF documents")
    
    uploaded_file = st.file_uploader("Upload PDF to read", type=['pdf'], key="reader_upload")
    
    if uploaded_file is not None:
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
            tmp_file.write(uploaded_file.getvalue())
            temp_path = tmp_file.name
        
        try:
            total_pages = get_page_count(temp_path)
            
            if total_pages == 0:
                st.error("Could not read the PDF file. It might be corrupted or encrypted.")
                return
            
            st.sidebar.header("Navigation")
            current_page = st.sidebar.number_input(
                "Page Number:", 
                min_value=1, 
                max_value=total_pages, 
                value=1,
                key="page_input"
            )
            
            zoom_level = st.sidebar.slider("Zoom Level", 1.0, 3.0, 1.5, 0.1)
            
            st.subheader(f"Page {current_page} of {total_pages}")
            
            page_image = extract_page_as_image(temp_path, current_page-1, zoom=zoom_level)
            if page_image:
                st.image(page_image, width='stretch')
            else:
                st.error("Could not display page image")
            
            with st.expander("📝 View Text Content"):
                page_text = extract_text_from_page(temp_path, current_page-1)
                if page_text and page_text.strip():
                    st.text_area("Extracted Text", page_text, height=200, key=f"text_{current_page}")
                else:
                    st.warning("No text found on this page (might be scanned image)")
            
            with st.expander("🔍 Search in PDF"):
                search_term = st.text_input("Enter search term", key="search_term")
                if search_term:
                    results = search_in_pdf(temp_path, search_term)
                    if results:
                        st.write(f"Found '{search_term}' in {len(results)} pages:")
                        for result in results:
                            st.write(f"- Page {result['page']}: {result['count']} occurrences")
                    else:
                        st.info(f"No results found for '{search_term}'")
            
        except Exception as e:
            st.error(f"Error processing PDF: {e}")
        finally:
            if os.path.exists(temp_path):
                os.unlink(temp_path)

# ENHANCED PDF Editor Function with Save/Undo and Navigation
def pdf_editor_page():
    st.title("✏️ PDF Editor & Annotator")
    st.write("Edit your PDF files and add annotations - rotate, delete, reorder pages, highlight text, add notes and more!")
    
    # Initialize session state for undo/redo and editing history
    if 'edit_history' not in st.session_state:
        st.session_state.edit_history = []
    if 'current_edit_index' not in st.session_state:
        st.session_state.current_edit_index = -1
    if 'current_pdf_path' not in st.session_state:
        st.session_state.current_pdf_path = None
    if 'current_pdf_name' not in st.session_state:
        st.session_state.current_pdf_name = None
    
    uploaded_file = st.file_uploader("Upload PDF to edit", type=['pdf'], key="editor_upload")
    
    if uploaded_file is not None:
        # Reset history if new file is uploaded
        if st.session_state.current_pdf_name != uploaded_file.name:
            st.session_state.edit_history = []
            st.session_state.current_edit_index = -1
            
            if st.session_state.current_pdf_path and os.path.exists(st.session_state.current_pdf_path):
                os.unlink(st.session_state.current_pdf_path)
            
            with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
                tmp_file.write(uploaded_file.getvalue())
                st.session_state.current_pdf_path = tmp_file.name
                st.session_state.current_pdf_name = uploaded_file.name
            
            # Add initial state to history
            st.session_state.edit_history.append(st.session_state.current_pdf_path)
            st.session_state.current_edit_index = 0
        
        current_pdf_path = st.session_state.current_pdf_path
        
        try:
            total_pages = get_page_count(current_pdf_path)
            
            if total_pages == 0:
                st.error("Could not read the PDF file. It might be corrupted or encrypted.")
                return
            
            st.success(f"Uploaded: {uploaded_file.name} ({total_pages} pages)")
            
            # Save and Undo buttons at the top
            col_save, col_undo, col_redo, col_space = st.columns([1, 1, 1, 2])
            
            with col_save:
                if st.button("💾 Save Changes", use_container_width=True):
                    # The current state is already saved in history
                    st.success("Changes saved!")
            
            with col_undo:
                undo_disabled = st.session_state.current_edit_index <= 0
                if st.button("↶ Undo", disabled=undo_disabled, use_container_width=True):
                    if st.session_state.current_edit_index > 0:
                        st.session_state.current_edit_index -= 1
                        st.session_state.current_pdf_path = st.session_state.edit_history[st.session_state.current_edit_index]
                        st.rerun()
            
            with col_redo:
                redo_disabled = st.session_state.current_edit_index >= len(st.session_state.edit_history) - 1
                if st.button("↷ Redo", disabled=redo_disabled, use_container_width=True):
                    if st.session_state.current_edit_index < len(st.session_state.edit_history) - 1:
                        st.session_state.current_edit_index += 1
                        st.session_state.current_pdf_path = st.session_state.edit_history[st.session_state.current_edit_index]
                        st.rerun()
            
            # Page navigation that works across all tabs
            st.sidebar.header("📄 Page Navigation")
            selected_page = st.sidebar.number_input(
                "Current Page:",
                min_value=1,
                max_value=total_pages,
                value=1,
                key="global_page_select"
            )
            
            # Create tabs for different editing modes
            tab1, tab2, tab3 = st.tabs(["📄 Page Management", "🎨 Text Annotations", "✏️ Drawing Tools"])
            
            with tab1:
                col1, col2 = st.columns([1, 2])
                
                with col1:
                    st.subheader("Page Operations")
                    
                    st.write("**Rotate Page**")
                    rotation_col1, rotation_col2, rotation_col3 = st.columns(3)
                    with rotation_col1:
                        if st.button("90° Right", key="rotate_90"):
                            with st.spinner("Rotating page..."):
                                result_path = rotate_page(current_pdf_path, selected_page-1, 90)
                                if result_path:
                                    add_to_history(result_path)
                                    st.success("Page rotated successfully!")
                                    st.rerun()
                    with rotation_col2:
                        if st.button("180°", key="rotate_180"):
                            with st.spinner("Rotating page..."):
                                result_path = rotate_page(current_pdf_path, selected_page-1, 180)
                                if result_path:
                                    add_to_history(result_path)
                                    st.success("Page rotated successfully!")
                                    st.rerun()
                    with rotation_col3:
                        if st.button("90° Left", key="rotate_270"):
                            with st.spinner("Rotating page..."):
                                result_path = rotate_page(current_pdf_path, selected_page-1, 270)
                                if result_path:
                                    add_to_history(result_path)
                                    st.success("Page rotated successfully!")
                                    st.rerun()
                    
                    st.write("---")
                    
                    # Page Deletion
                    st.write("**Delete Page**")
                    if st.button("Delete This Page", type="secondary", key="delete_page"):
                        if total_pages > 1:
                            with st.spinner("Deleting page..."):
                                result_path = delete_page(current_pdf_path, selected_page-1)
                                if result_path:
                                    add_to_history(result_path)
                                    st.success("Page deleted successfully!")
                                    st.rerun()
                        else:
                            st.error("Cannot delete the only page in the PDF")
                    
                    st.write("---")
                    
                    # Add Blank Page
                    st.write("**Add Blank Page**")
                    blank_page_pos = st.selectbox(
                        "Add page:",
                        ["At the end", "Before current page", "After current page"],
                        key="blank_page_pos"
                    )
                    
                    page_size = st.selectbox(
                        "Page size:",
                        ["A4", "Letter", "A3", "Legal"],
                        key="page_size"
                    )
                    
                    if st.button("Add Blank Page", key="add_blank_page"):
                        position_map = {
                            "At the end": -1,
                            "Before current page": selected_page-1,
                            "After current page": selected_page
                        }
                        with st.spinner("Adding blank page..."):
                            result_path = add_blank_page(current_pdf_path, position_map[blank_page_pos], page_size)
                            if result_path:
                                add_to_history(result_path)
                                st.success("Blank page added successfully!")
                                st.rerun()
                
                with col2:
                    st.subheader("Page Preview")
                    updated_total_pages = get_page_count(current_pdf_path)
                    page_image = extract_page_as_image(current_pdf_path, selected_page-1, zoom=1.2)
                    if page_image:
                        st.image(page_image, width='stretch')
                        st.write(f"**Page {selected_page} of {updated_total_pages}**")
                    else:
                        st.error("Could not display page image")
                    
                    st.write("---")
                    st.subheader("Page Reordering")
                    pages_list = list(range(1, updated_total_pages + 1))
                    current_order = st.text_input(
                        "Page order (comma-separated numbers):",
                        value=", ".join(map(str, pages_list)),
                        key="page_order"
                    )
                    
                    if st.button("Apply New Order", key="reorder_pages"):
                        try:
                            new_order = [int(x.strip()) - 1 for x in current_order.split(",")]
                            if len(new_order) == updated_total_pages and all(0 <= x < updated_total_pages for x in new_order):
                                with st.spinner("Reordering pages..."):
                                    result_path = reorder_pages(current_pdf_path, new_order)
                                    if result_path:
                                        add_to_history(result_path)
                                        st.success("Pages reordered successfully!")
                                        st.rerun()
                            else:
                                st.error(f"Invalid page order. Please enter {updated_total_pages} unique page numbers between 1 and {updated_total_pages}.")
                        except ValueError:
                            st.error("Please enter valid page numbers separated by commas (e.g., '1, 3, 2').")
            
            with tab2:
                col1, col2 = st.columns([1, 2])
                
                with col1:
                    st.subheader("Text Annotation Tools")
                    
                    st.write("**Text Selection Helper**")
                    st.info("""
                    **How to select text for annotations:**
                    1. View the page preview on the right
                    2. Find the text you want to annotate
                    3. Copy the exact text (including spaces and punctuation)
                    4. Paste it in the appropriate box below
                    """)
                    
                    st.write("**Text Highlighting**")
                    highlight_text = st.text_area("Text to highlight:", key="highlight_text", 
                                                placeholder="Paste the exact text you want to highlight here...")
                    highlight_color = st.color_picker("Highlight Color", "#FFFF00", key="highlight_color")
                    
                    if st.button("Highlight Text", key="highlight_btn"):
                        if highlight_text.strip():
                            with st.spinner("Adding highlight..."):
                                hex_color = highlight_color.lstrip('#')
                                rgb = tuple(int(hex_color[i:i+2], 16)/255 for i in (0, 2, 4))
                                result_path = highlight_selected_text(current_pdf_path, selected_page-1, highlight_text, rgb)
                                if result_path:
                                    add_to_history(result_path)
                                    st.success("Text highlighted successfully!")
                                    st.rerun()
                        else:
                            st.warning("Please enter text to highlight")
                    
                    st.write("---")
                    
                    st.write("**Text Markup**")
                    markup_text = st.text_area("Text to mark:", key="markup_text", 
                                             placeholder="Paste text for underline/strikethrough...")
                    markup_type = st.selectbox("Markup Type:", ["underline", "strikethrough", "squiggly"], key="markup_type")
                    markup_color = st.color_picker("Markup Color", "#0000FF", key="markup_color")
                    
                    if st.button("Add Markup", key="markup_btn"):
                        if markup_text.strip():
                            with st.spinner("Adding markup..."):
                                hex_color = markup_color.lstrip('#')
                                rgb = tuple(int(hex_color[i:i+2], 16)/255 for i in (0, 2, 4))
                                result_path = add_text_markup(current_pdf_path, selected_page-1, markup_text, markup_type, rgb)
                                if result_path:
                                    add_to_history(result_path)
                                    st.success("Text markup added successfully!")
                                    st.rerun()
                        else:
                            st.warning("Please enter text to mark")
                    
                    st.write("---")
                    
                    st.write("**Sticky Notes**")
                    note_content = st.text_area("Note content:", key="note_content", 
                                              placeholder="Enter your note here...", height=100)
                    note_color = st.color_picker("Text Color", "#000000", key="note_color")
                    note_position = st.selectbox("Note Position:", 
                                               ["Top Left (50,50)", "Top Right (400,50)", "Bottom Left (50,500)", 
                                                "Bottom Right (400,500)", "Center (250,300)"], 
                                               key="note_position")
                    
                    if st.button("Add Sticky Note", key="note_btn"):
                        if note_content.strip():
                            with st.spinner("Adding sticky note..."):
                                hex_color = note_color.lstrip('#')
                                text_rgb = tuple(int(hex_color[i:i+2], 16)/255 for i in (0, 2, 4))
                                
                                # Position mapping
                                position_map = {
                                    "Top Left (50,50)": (50, 50),
                                    "Top Right (400,50)": (400, 50),
                                    "Bottom Left (50,500)": (50, 500),
                                    "Bottom Right (400,500)": (400, 500),
                                    "Center (250,300)": (250, 300)
                                }
                                
                                result_path = add_clean_sticky_note(current_pdf_path, selected_page-1, 
                                                                  position_map[note_position], note_content, 
                                                                  text_color=text_rgb)
                                if result_path:
                                    add_to_history(result_path)
                                    st.success("Sticky note added successfully!")
                                    st.rerun()
                        else:
                            st.warning("Please enter note content")
                
                with col2:
                    st.subheader("Annotation Preview")
                    page_image = extract_page_as_image(current_pdf_path, selected_page-1, zoom=1.2)
                    if page_image:
                        st.image(page_image, width='stretch')
                        st.write(f"**Page {selected_page}** - Annotations will appear here")
                        
                        # Show current page text for easier text selection
                        with st.expander("📄 View Page Text (for easier selection)"):
                            page_text = extract_text_from_page(current_pdf_path, selected_page-1)
                            if page_text and page_text.strip():
                                st.text_area("Page Text", page_text, height=150, key=f"selectable_text_{selected_page}")
                            else:
                                st.warning("No text found on this page")
                    else:
                        st.error("Could not display page image")
            
            with tab3:
                col1, col2 = st.columns([1, 2])
                
                with col1:
                    st.subheader("Drawing Tools")
                    
                    st.write("**Watermark**")
                    st.info("Watermark will be added to ALL pages in the PDF")
                    watermark_text = st.text_input("Watermark text:", key="watermark_text", 
                                                 placeholder="e.g., CONFIDENTIAL, DRAFT, SAMPLE")
                    watermark_color = st.color_picker("Watermark Color", "#808080", key="watermark_color")
                    
                    if st.button("Add Watermark to All Pages", key="watermark_btn"):
                        if watermark_text.strip():
                            with st.spinner("Adding watermark to all pages..."):
                                hex_color = watermark_color.lstrip('#')
                                rgb = tuple(int(hex_color[i:i+2], 16)/255 for i in (0, 2, 4))
                                result_path = add_watermark_simple(current_pdf_path, watermark_text, rgb)
                                if result_path:
                                    add_to_history(result_path)
                                    st.success("Watermark added successfully to all pages!")
                                    st.rerun()
                        else:
                            st.warning("Please enter watermark text")
                    
                    st.write("---")
                    
                    st.write("**About Drawing Tools**")
                    st.info("""
                    **Note about interactive drawing:**
                    Advanced mouse-based drawing tools require complex web components 
                    that are beyond Streamlit's current capabilities.
                    
                    For now, use the annotation tools in the Text Annotations tab 
                    for highlighting and text markup.
                    """)
                
                with col2:
                    st.subheader("Tool Information")
                    page_image = extract_page_as_image(current_pdf_path, selected_page-1, zoom=1.2)
                    if page_image:
                        st.image(page_image, width='stretch')
                        st.write(f"**Page {selected_page}**")
                    else:
                        st.error("Could not display page image")
            
            # Download section
            st.write("---")
            st.subheader("Download Edited PDF")
            
            with open(current_pdf_path, "rb") as file:
                st.download_button(
                    label="Download Edited PDF",
                    data=file,
                    file_name=f"edited_{uploaded_file.name}",
                    mime="application/pdf",
                    key="download_edited"
                )
            
        except Exception as e:
            st.error(f"Error editing PDF: {e}")
    else:
        # Clean up when no file is uploaded
        if st.session_state.current_pdf_path and os.path.exists(st.session_state.current_pdf_path):
            os.unlink(st.session_state.current_pdf_path)
        st.session_state.current_pdf_path = None
        st.session_state.current_pdf_name = None
        st.session_state.edit_history = []
        st.session_state.current_edit_index = -1
        st.info("Please upload a PDF file to edit")

def add_to_history(new_pdf_path):
    """Add new PDF state to edit history"""
    # Remove any future states if we're not at the end
    if st.session_state.current_edit_index < len(st.session_state.edit_history) - 1:
        st.session_state.edit_history = st.session_state.edit_history[:st.session_state.current_edit_index + 1]
    
    # Add new state to history
    st.session_state.edit_history.append(new_pdf_path)
    st.session_state.current_edit_index = len(st.session_state.edit_history) - 1
    
    # Update current PDF path
    st.session_state.current_pdf_path = new_pdf_path

# [Keep all other existing functions exactly as they were: pdf_merger_page, pdf_splitter_page, pdf_compressor_page, text_extractor_page, ai_processor_page]

# PDF Merger Function
def pdf_merger_page():
    st.title("🔗 PDF Merger")
    st.write("Merge multiple PDF files into one")
    
    uploaded_files = st.file_uploader(
        "Upload PDF files to merge", 
        type=['pdf'], 
        accept_multiple_files=True,
        key="merger_upload"
    )
    
    if uploaded_files and len(uploaded_files) >= 2:
        st.success(f"Uploaded {len(uploaded_files)} PDF files")
        
        if st.button("Merge PDFs"):
            try:
                temp_paths = []
                for uploaded_file in uploaded_files:
                    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
                    temp_file.write(uploaded_file.getvalue())
                    temp_paths.append(temp_file.name)
                    temp_file.close()
                
                output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
                output_path = output_file.name
                output_file.close()
                
                result_path = merge_pdfs(temp_paths, output_path)
                
                if result_path and os.path.exists(result_path):
                    with open(result_path, "rb") as file:
                        st.download_button(
                            label="Download Merged PDF",
                            data=file,
                            file_name="merged_document.pdf",
                            mime="application/pdf"
                        )
                    st.success("PDFs merged successfully!")
                else:
                    st.error("Failed to merge PDFs")
                
                for temp_path in temp_paths:
                    if os.path.exists(temp_path):
                        os.remove(temp_path)
                        
            except Exception as e:
                st.error(f"Error merging PDFs: {e}")
    elif uploaded_files and len(uploaded_files) < 2:
        st.warning("Please upload at least 2 PDF files to merge")
    else:
        st.info("Please upload two or more PDF files to merge")

# PDF Splitter Function
def pdf_splitter_page():
    st.title("✂️ PDF Splitter")
    st.write("Split PDF files into individual pages")
    
    uploaded_file = st.file_uploader(
        "Upload PDF file to split",
        type=['pdf'],
        key="splitter_upload"
    )
    
    if uploaded_file:
        st.success(f"Uploaded: {uploaded_file.name}")
        
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
            tmp_file.write(uploaded_file.getvalue())
            temp_path = tmp_file.name
        
        try:
            total_pages = get_page_count(temp_path)
            st.write(f"Total pages: {total_pages}")
            
            if st.button("Split into Individual Pages"):
                try:
                    with tempfile.TemporaryDirectory() as temp_dir:
                        output_files = split_pdf(temp_path, temp_dir)
                        
                        if output_files:
                            st.success(f"Created {len(output_files)} individual pages")
                            for output_file in output_files:
                                if os.path.exists(output_file):
                                    with open(output_file, "rb") as file:
                                        st.download_button(
                                            label=f"Download {os.path.basename(output_file)}",
                                            data=file,
                                            file_name=os.path.basename(output_file),
                                            mime="application/pdf"
                                        )
                        else:
                            st.error("Failed to split PDF")
                            
                except Exception as e:
                    st.error(f"Error splitting PDF: {e}")
            
        except Exception as e:
            st.error(f"Error processing PDF: {e}")
        finally:
            if os.path.exists(temp_path):
                os.unlink(temp_path)
    else:
        st.info("Please upload a PDF file to split")

# PDF Compressor Function
def pdf_compressor_page():
    st.title("📦 PDF Compressor")
    st.write("Compress PDF files to reduce file size")
    
    uploaded_file = st.file_uploader(
        "Upload PDF file to compress",
        type=['pdf'],
        key="compressor_upload"
    )
    
    if uploaded_file:
        original_size = len(uploaded_file.getvalue()) / 1024
        st.success(f"Uploaded: {uploaded_file.name} ({original_size:.1f} KB)")
        
        compression_level = st.select_slider(
            "Compression Level",
            options=["Light", "Medium", "Strong", "Maximum"],
            value="Medium",
            help="Light = Best quality, Maximum = Smallest file size"
        )
        
        quality_map = {"Light": 1, "Medium": 2, "Strong": 3, "Maximum": 4}
        quality = quality_map[compression_level]
        
        if st.button("Compress PDF"):
            try:
                with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
                    tmp_file.write(uploaded_file.getvalue())
                    temp_path = tmp_file.name
                
                output_file = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
                output_path = output_file.name
                output_file.close()
                
                with st.spinner(f"Compressing PDF with {compression_level.lower()} compression..."):
                    result_path = compress_pdf(temp_path, output_path, quality)
                
                if result_path and os.path.exists(result_path):
                    compressed_size = os.path.getsize(result_path) / 1024
                    reduction = ((original_size - compressed_size) / original_size) * 100
                    
                    if reduction > 0:
                        st.success(f"Compression successful! Size reduced by {reduction:.1f}%")
                        st.write(f"Original: {original_size:.1f} KB → Compressed: {compressed_size:.1f} KB")
                    else:
                        st.info("File size remained the same (PDF might already be optimized)")
                        st.write(f"File size: {original_size:.1f} KB")
                    
                    with open(result_path, "rb") as file:
                        st.download_button(
                            label="Download Compressed PDF",
                            data=file,
                            file_name="compressed_document.pdf",
                            mime="application/pdf"
                        )
                else:
                    st.error("Failed to compress PDF")
                    
            except Exception as e:
                st.error(f"Error compressing PDF: {e}")
    else:
        st.info("Please upload a PDF file to compress")

# Text Extractor Function
def text_extractor_page():
    st.title("📝 Text Extractor")
    st.write("Extract text from PDF files")
    
    uploaded_file = st.file_uploader(
        "Upload PDF file to extract text from",
        type=['pdf'],
        key="extractor_upload"
    )
    
    if uploaded_file:
        st.success(f"Uploaded: {uploaded_file.name}")
        
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
            tmp_file.write(uploaded_file.getvalue())
            temp_path = tmp_file.name
        
        try:
            total_pages = get_page_count(temp_path)
            st.write(f"Total pages: {total_pages}")
            
            extract_option = st.radio(
                "Extract from:",
                ["All pages", "Page range"],
                key="extract_option"
            )
            
            start_page = 1
            end_page = total_pages
            
            if extract_option == "Page range":
                col1, col2 = st.columns(2)
                with col1:
                    start_page = st.number_input("Start page", min_value=1, max_value=total_pages, value=1)
                with col2:
                    end_page = st.number_input("End page", min_value=1, max_value=total_pages, value=total_pages)
            
            if st.button("Extract Text"):
                try:
                    all_pages = (extract_option == "All pages")
                    extracted_text = extract_text_from_pdf(temp_path, all_pages, start_page, end_page)
                    
                    if extracted_text and extracted_text.strip():
                        st.text_area("Extracted Text", extracted_text, height=400)
                        st.download_button(
                            label="Download Text",
                            data=extracted_text,
                            file_name="extracted_text.txt",
                            mime="text/plain"
                        )
                        st.success(f"Text extracted successfully from {end_page - start_page + 1} pages!")
                    else:
                        st.warning("No text could be extracted from this PDF")
                        
                except Exception as e:
                    st.error(f"Error extracting text: {e}")
        finally:
            if os.path.exists(temp_path):
                os.unlink(temp_path)
    else:
        st.info("Please upload a PDF file to extract text from")

def ai_processor_page():
    st.title("🤖 AI PDF Processor")
    st.write("Use AI to analyze and process your PDF files")
    
    uploaded_file = st.file_uploader(
        "Upload PDF file for AI processing",
        type=['pdf'],
        key="ai_upload"
    )
    
    if uploaded_file:
        st.success(f"Uploaded: {uploaded_file.name}")
        st.info("AI processing would be implemented here")
    else:
        st.info("Please upload a PDF file for AI processing")

# Main navigation
def main():
    st.sidebar.title("📄 pdfviaai - Navigation")
    app_mode = st.sidebar.selectbox("Choose the tool", [
        "PDF Reader", "PDF Editor", "PDF Merger", "PDF Splitter", "PDF Compressor", "Text Extractor", "AI Processor"
    ])
    
    if app_mode == "PDF Reader":
        pdf_reader_page()
    elif app_mode == "PDF Editor":
        pdf_editor_page()
    elif app_mode == "PDF Merger":
        pdf_merger_page()
    elif app_mode == "PDF Splitter":
        pdf_splitter_page()
    elif app_mode == "PDF Compressor":
        pdf_compressor_page()
    elif app_mode == "Text Extractor":
        text_extractor_page()
    elif app_mode == "AI Processor":
        ai_processor_page()

if __name__ == "__main__":
    main()

# =============================================
# REACT PDF EDITOR INTEGRATION
# =============================================

def generate_session_id():
    """Generate unique session ID for React editor"""
    import uuid
    return str(uuid.uuid4())

def save_temp_pdf(source_pdf_path, session_id):
    """Save PDF to temporary location for React editor"""
    import shutil
    temp_dir = tempfile.gettempdir()
    temp_pdf_path = os.path.join(temp_dir, f"{session_id}.pdf")
    shutil.copy2(source_pdf_path, temp_pdf_path)
    return temp_pdf_path

def launch_react_editor(pdf_path):
    """Launch React PDF editor with current PDF"""
    try:
        session_id = generate_session_id()
        temp_pdf_path = save_temp_pdf(pdf_path, session_id)
        
        # React editor URL (adjust if needed)
        react_url = f"http://localhost:3000?session={session_id}"
        
        st.success("🚀 Advanced PDF Editor Ready!")
        st.markdown(f'''
        ### [Click here to Open Advanced PDF Editor]({react_url})
        
        **Features available:**
        - 📄 PDF viewing with smooth navigation
        - 🔍 Zoom in/out controls  
        - 🖱️ Multiple annotation tools
        - 🎨 Real-time editing experience
        
        **Note:** The editor will open in a new tab. Keep this Streamlit app running.
        ''', unsafe_allow_html=True)
        
        return session_id
        
    except Exception as e:
        st.error(f"Error launching editor: {e}")
        return None

# =============================================

# Add this in your PDF display/operations section
if 'current_pdf' in st.session_state and st.session_state.current_pdf:
    st.markdown("---")
    col1, col2, col3 = st.columns([2, 1, 1])
    
    with col2:
        if st.button("🎨 Launch Advanced Editor", type="primary", use_container_width=True):
            session_id = launch_react_editor(st.session_state.current_pdf)
            if session_id:
                st.session_state.editor_session = session_id
                
    with col3:
        if st.button("🔄 Refresh Editor Link", use_container_width=True):
            if 'current_pdf' in st.session_state:
                session_id = launch_react_editor(st.session_state.current_pdf)

# =============================================
# REACT PDF EDITOR INTEGRATION FUNCTIONS
# =============================================

def generate_session_id():
    """Generate unique session ID for React editor"""
    import uuid
    return str(uuid.uuid4())

def save_temp_pdf(source_pdf_path, session_id):
    """Save PDF to temporary location for React editor"""
    import shutil
    temp_dir = tempfile.gettempdir()
    temp_pdf_path = os.path.join(temp_dir, f"{session_id}.pdf")
    shutil.copy2(source_pdf_path, temp_pdf_path)
    return temp_pdf_path

def launch_react_editor(pdf_path):
    """Launch React PDF editor with current PDF"""
    try:
        session_id = generate_session_id()
        temp_pdf_path = save_temp_pdf(pdf_path, session_id)
        
        # React editor URL
        react_url = f"http://localhost:3000?session={session_id}"
        
        st.success("🚀 Advanced PDF Editor Ready!")
        st.markdown(f'''
        ### [Click here to Open Advanced PDF Editor]({react_url})
        
        **Features available:**
        - 📄 PDF viewing with smooth navigation
        - 🔍 Zoom in/out controls  
        - 🖱️ Multiple annotation tools
        - 🎨 Real-time editing experience
        
        **Note:** The editor opens in a new tab. Keep this Streamlit app running.
        ''', unsafe_allow_html=True)
        
        return session_id
        
    except Exception as e:
        st.error(f"Error launching editor: {e}")
        return None

# =============================================

# =============================================
# MAIN STREAMLIT UI
# =============================================

# Main title
st.title("📄 pdfviaai - AI PDF Assistant")
st.markdown("Advanced PDF processing with AI capabilities")

# Sidebar for navigation and tools
with st.sidebar:
    st.header("🔧 Tools")
    
    # File upload in sidebar
    uploaded_file = st.file_uploader("Upload PDF", type=['pdf'])
    
    if uploaded_file is not None:
        # Save uploaded file to temporary location
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
            tmp_file.write(uploaded_file.getvalue())
            st.session_state.current_pdf = tmp_file.name
        
        st.success(f"✅ PDF uploaded successfully!")
        
        # React Editor Button in Sidebar
        st.markdown("---")
        st.subheader("🎨 Advanced Editor")
        if st.button("🚀 LAUNCH REACT EDITOR", use_container_width=True, type="primary"):
            session_id = launch_react_editor(st.session_state.current_pdf)
            if session_id:
                st.session_state.editor_session = session_id
        st.caption("Opens advanced PDF editor in new tab")

# Main content area
if 'current_pdf' in st.session_state and st.session_state.current_pdf:
    st.header("📊 PDF Information")
    
    # Show basic PDF info
    pdf_path = st.session_state.current_pdf
    page_count = get_page_count(pdf_path)
    
    col1, col2, col3 = st.columns(3)
    with col1:
        st.metric("Total Pages", page_count)
    with col2:
        st.metric("File Size", f"{os.path.getsize(pdf_path) / 1024:.1f} KB")
    with col3:
        if st.button("🔄 Launch Editor in Main Area", type="secondary"):
            session_id = launch_react_editor(st.session_state.current_pdf)
    
    # Quick page preview
    st.subheader("📄 Quick Preview")
    if page_count > 0:
        page_num = st.slider("Select page to preview", 1, page_count, 1) - 1
        preview_image = extract_page_as_image(pdf_path, page_num, zoom=1.0)
        if preview_image:
            st.image(preview_image, caption=f"Page {page_num + 1}", use_column_width=True)
    
    # Your existing PDF operations can go here...
    st.subheader("🛠 PDF Operations")
    # Add your existing merge/split/compress buttons here...
    
else:
    # Welcome screen when no PDF is loaded
    st.info("👆 Upload a PDF file using the sidebar to get started!")
    st.markdown("""
    ### Features:
    - **Basic PDF Operations**: Merge, split, compress
    - **AI-Powered Analysis**: Chat with your PDF content
    - **Advanced Editor**: Rich annotation tools (React-based)
    """)

# Continue with your existing app logic below...

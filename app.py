import streamlit as st
import os
from pathlib import Path
import sys
import tempfile
import shutil

# Add src directory to Python path
sys.path.append(str(Path(__file__).parent / "src"))

from pdf_processor import PDFProcessor, get_page_count
from file_manager import FileManager
from ai_processor import AIProcessor
from config import config

# Configure Streamlit page
st.set_page_config(
    page_title="pdfviaai - AI PDF Assistant",
    page_icon="📄",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Initialize components
@st.cache_resource
def get_pdf_processor():
    return PDFProcessor()

@st.cache_resource
def get_file_manager():
    return FileManager()

@st.cache_resource
def get_ai_processor():
    return AIProcessor()

def main():
    st.markdown("""
    <style>
    .main-header {
        font-size: 2.5rem;
        color: #1f77b4;
        text-align: center;
        margin-bottom: 1rem;
    }
    </style>
    """, unsafe_allow_html=True)
    
    # Header
    st.markdown('<h1 class="main-header">📄 pdfviaai</h1>', unsafe_allow_html=True)
    st.markdown("### Your AI-Powered PDF Assistant - Complete Phase 1")
    
    # Initialize session state
    if 'processed_files' not in st.session_state:
        st.session_state.processed_files = []
    if 'current_file' not in st.session_state:
        st.session_state.current_file = None
    if 'merge_files' not in st.session_state:
        st.session_state.merge_files = []
    
    # Sidebar
    with st.sidebar:
        st.header("📤 File Management")
        
        tab1, tab2 = st.tabs(["Single File", "Multiple Files"])
        
        with tab1:
            uploaded_file = st.file_uploader("Upload PDF", type=['pdf'])
            if uploaded_file:
                file_manager = get_file_manager()
                success, file_path = file_manager.save_uploaded_file(uploaded_file)
                if success:
                    st.session_state.current_file = file_path
                    st.success(f"✅ {uploaded_file.name}")
        
        with tab2:
            merge_files = st.file_uploader("Upload PDFs for Merging", 
                                         type=['pdf'], 
                                         accept_multiple_files=True)
            if merge_files:
                file_manager = get_file_manager()
                saved_paths = file_manager.save_multiple_files(merge_files)
                st.session_state.merge_files = saved_paths
                st.success(f"✅ {len(saved_paths)} files ready for merging")
        
        st.header("🔧 Tools")
        st.info("""
        Available Features:
        - 📖 Text Extraction
        - 📊 PDF Information  
        - 🔗 Merge PDFs
        - ✂️ Split PDF
        - 💾 Compression
        - 🤖 AI Features
        """)
    
    # Main content
    if not st.session_state.current_file and not st.session_state.merge_files:
        show_welcome_page()
    else:
        show_pdf_tools()

def show_welcome_page():
    st.info("👈 Upload PDF files to get started!")
    
    col1, col2 = st.columns([2, 1])
    
    with col1:
        st.markdown("""
        ### 🚀 Complete Phase 1 Features
        
        **PDF Operations:**
        - 📖 Extract text from PDFs
        - 📊 View PDF information
        - 🔗 Merge multiple PDFs
        - ✂️ Split PDF by pages
        - 💾 Basic compression
        
        **File Management:**
        - 📤 Single and multiple file upload
        - 💾 Download processed files
        - 🔄 Batch operations
        
        **Coming in Phase 2:**
        - 🤖 Advanced AI features
        - 🔍 OCR for scanned PDFs
        - 📝 Format conversion
        - 🎯 Smart analysis
        """)

def show_pdf_tools():
    pdf_processor = get_pdf_processor()
    file_manager = get_file_manager()
    
    st.header("🛠️ PDF Tools")
    
    # Show current file info if available
    if st.session_state.current_file:
        file_info = file_manager.get_file_info(st.session_state.current_file)
        col1, col2, col3 = st.columns(3)
        with col1:
            st.metric("Current File", file_info.get('name', 'Unknown'))
        with col2:
            st.metric("Size", f"{file_info.get('size', 0) / 1024:.1f} KB")
        with col3:
            pages = get_page_count(st.session_state.current_file)
            st.metric("Pages", pages)
    
    # Tool tabs
    tab1, tab2, tab3, tab4, tab5, tab6 = st.tabs([
        "📖 Extract Text", "📊 PDF Info", "🔗 Merge PDFs", 
        "✂️ Split PDF", "💾 Compression", "🤖 AI Features"
    ])
    
    with tab1:
        show_text_extraction(pdf_processor, file_manager)
    with tab2:
        show_pdf_info(pdf_processor)
    with tab3:
        show_merge_pdfs(pdf_processor, file_manager)
    with tab4:
        show_split_pdf(pdf_processor, file_manager)
    with tab5:
        show_compression(pdf_processor, file_manager)
    with tab6:
        show_ai_features()

def show_text_extraction(pdf_processor, file_manager):
    st.subheader("Text Extraction")
    
    if st.button("Extract All Text", type="primary"):
        with st.spinner("Extracting text..."):
            text = pdf_processor.extract_text(st.session_state.current_file)
            
            if "Error:" not in text:
                st.text_area("Extracted Text", text, height=300)
                st.download_button(
                    "Download Text",
                    text,
                    file_name="extracted_text.txt"
                )
            else:
                st.error("Failed to extract text")

def show_pdf_info(pdf_processor):
    st.subheader("PDF Information")
    
    info = pdf_processor.get_pdf_info(st.session_state.current_file)
    st.json(info)

def show_merge_pdfs(pdf_processor, file_manager):
    st.subheader("Merge PDFs")
    
    if len(st.session_state.merge_files) < 2:
        st.warning("Upload at least 2 PDF files for merging")
        return
    
    st.write(f"Ready to merge {len(st.session_state.merge_files)} PDF files:")
    for i, file_path in enumerate(st.session_state.merge_files):
        file_info = file_manager.get_file_info(file_path)
        st.write(f"{i+1}. {file_info.get('name', 'Unknown')}")
    
    output_name = st.text_input("Merged file name", "merged_document.pdf")
    
    if st.button("Merge PDFs", type="primary"):
        with st.spinner("Merging PDFs..."):
            # Create temporary output file
            with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
                output_path = tmp_file.name
            
            success = pdf_processor.merge_pdfs(st.session_state.merge_files, output_path)
            
            if success:
                st.success("PDFs merged successfully!")
                
                # Offer download
                with open(output_path, 'rb') as f:
                    merged_data = f.read()
                
                st.download_button(
                    "Download Merged PDF",
                    merged_data,
                    file_name=output_name,
                    mime="application/pdf"
                )
                
                # Cleanup
                os.unlink(output_path)
            else:
                st.error("Failed to merge PDFs")

def show_split_pdf(pdf_processor, file_manager):
    st.subheader("Split PDF")
    
    if not st.session_state.current_file:
        st.warning("Please upload a PDF file first")
        return
    
    pages = get_page_count(st.session_state.current_file)
    st.write(f"PDF has {pages} pages")
    
    split_option = st.radio("Split option:", ["All pages", "Page range"])
    
    if split_option == "Page range":
        start_page = st.number_input("Start page", 1, pages, 1)
        end_page = st.number_input("End page", 1, pages, pages)
        if start_page > end_page:
            st.error("Start page must be less than or equal to end page")
            return
        page_list = list(range(start_page-1, end_page))  # Convert to 0-based
    else:
        page_list = None
    
    if st.button("Split PDF", type="primary"):
        with st.spinner("Splitting PDF..."):
            # Create temporary output directory
            with tempfile.TemporaryDirectory() as temp_dir:
                output_files = pdf_processor.split_pdf(
                    st.session_state.current_file, 
                    temp_dir, 
                    pages=page_list
                )
                
                if output_files:
                    st.success(f"Created {len(output_files)} file(s)")
                    
                    # Create zip if multiple files
                    if len(output_files) > 1:
                        zip_path = Path(temp_dir) / "split_pages.zip"
                        shutil.make_archive(str(zip_path).replace('.zip', ''), 'zip', temp_dir)
                        
                        with open(zip_path, 'rb') as f:
                            zip_data = f.read()
                        
                        st.download_button(
                            "Download All Pages (ZIP)",
                            zip_data,
                            file_name="split_pages.zip",
                            mime="application/zip"
                        )
                    else:
                        # Single file download
                        with open(output_files[0], 'rb') as f:
                            file_data = f.read()
                        
                        st.download_button(
                            "Download Extracted Pages",
                            file_data,
                            file_name=Path(output_files[0]).name,
                            mime="application/pdf"
                        )
                else:
                    st.error("Failed to split PDF")

def show_compression(pdf_processor, file_manager):
    st.subheader("PDF Compression")
    
    if not st.session_state.current_file:
        st.warning("Please upload a PDF file first")
        return
    
    if st.button("Compress PDF", type="primary"):
        with st.spinner("Compressing PDF..."):
            # Create temporary output file
            with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
                output_path = tmp_file.name
            
            success = pdf_processor.compress_pdf(st.session_state.current_file, output_path)
            
            if success:
                original_size = os.path.getsize(st.session_state.current_file)
                compressed_size = os.path.getsize(output_path)
                reduction = ((original_size - compressed_size) / original_size) * 100
                
                st.success(f"Compression complete! Size reduction: {reduction:.1f}%")
                
                # Offer download
                with open(output_path, 'rb') as f:
                    compressed_data = f.read()
                
                st.download_button(
                    "Download Compressed PDF",
                    compressed_data,
                    file_name="compressed.pdf",
                    mime="application/pdf"
                )
                
                # Cleanup
                os.unlink(output_path)
            else:
                st.error("Failed to compress PDF")

def show_ai_features():
    st.subheader("AI Features")
    st.info("🤖 Advanced AI features coming in Phase 2!")
    
    st.markdown("""
    **Planned AI Features:**
    - Smart document summarization
    - Question & Answer with PDF content
    - Content analysis and insights
    - Automated document processing
    - Intelligent formatting
    """)

if __name__ == "__main__":
    main()

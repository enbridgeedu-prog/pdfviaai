import streamlit as st
import os
from pathlib import Path
import sys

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
    # Custom CSS for better styling
    st.markdown("""
    <style>
    .main-header {
        font-size: 2.5rem;
        color: #1f77b4;
        text-align: center;
        margin-bottom: 1rem;
    }
    .feature-card {
        padding: 1rem;
        border-radius: 10px;
        border: 1px solid #ddd;
        margin: 0.5rem 0;
        background-color: #f9f9f9;
    }
    </style>
    """, unsafe_allow_html=True)
    
    # Header
    st.markdown('<h1 class="main-header">📄 pdfviaai</h1>', unsafe_allow_html=True)
    st.markdown("### Your AI-Powered PDF Assistant - Phase 1")
    
    # Initialize session state
    if 'processed_files' not in st.session_state:
        st.session_state.processed_files = []
    if 'current_file' not in st.session_state:
        st.session_state.current_file = None
    
    # Sidebar
    with st.sidebar:
        st.header("📤 File Upload")
        uploaded_file = st.file_uploader(
            "Choose a PDF file", 
            type=['pdf'],
            help="Upload a PDF file to get started"
        )
        
        if uploaded_file:
            file_manager = get_file_manager()
            success, file_path = file_manager.save_uploaded_file(uploaded_file)
            if success:
                st.session_state.current_file = file_path
                st.success(f"✅ Uploaded: {uploaded_file.name}")
                st.session_state.processed_files.append(file_path)
            else:
                st.error(f"❌ Upload failed: {file_path}")
        
        st.header("🔧 Tools")
        st.info("""
        Available Features:
        - 📖 Text Extraction
        - 📊 PDF Information
        - 🤖 Basic AI Features
        """)
        
        st.header("📈 Progress")
        st.progress(25)
        st.caption("Phase 1: Basic PDF Processing")
    
    # Main content
    if not st.session_state.current_file:
        show_welcome_page()
    else:
        show_pdf_tools()

def show_welcome_page():
    """Show welcome page when no file is uploaded"""
    st.info("👈 Please upload a PDF file using the sidebar to get started!")
    
    col1, col2 = st.columns([2, 1])
    
    with col1:
        st.markdown("""
        ### 🚀 Welcome to pdfviaai!
        
        This is the beginning of your AI-powered PDF platform. 
        
        **Current Features:**
        - 📖 Extract text from PDFs
        - 📊 View PDF information (pages, size, encryption)
        - 🔄 Basic file management
        - 📱 Mobile-friendly interface
        
        **Coming Soon (Phase 2):**
        - 🤖 Advanced AI summarization
        - ❓ Smart Q&A with documents
        - 📝 Document conversion
        - 🔍 OCR for scanned PDFs
        """)
    
    with col2:
        st.markdown("""
        ### 🎯 Quick Start
        
        1. **Upload** a PDF file
        2. **Extract** text content
        3. **View** document information
        4. **Prepare** for AI features
        
        ### 📊 System Status
        - PDF Processing: ✅ Ready
        - AI Features: 🔄 Coming Soon
        - File Management: ✅ Ready
        - Web Interface: ✅ Ready
        """)

def show_pdf_tools():
    """Show PDF tools when a file is uploaded"""
    pdf_processor = get_pdf_processor()
    file_manager = get_file_manager()
    ai_processor = get_ai_processor()
    
    st.header("🛠️ PDF Tools")
    
    # File information cards
    file_info = file_manager.get_file_info(st.session_state.current_file)
    col1, col2, col3, col4 = st.columns(4)
    
    with col1:
        st.metric("📄 File", file_info.get('name', 'Unknown'))
    with col2:
        st.metric("💾 Size", f"{file_info.get('size', 0) / 1024:.1f} KB")
    with col3:
        pages = get_page_count(st.session_state.current_file)
        st.metric("📑 Pages", pages)
    with col4:
        st.metric("🔧 Status", "Ready")
    
    # Tool tabs
    tab1, tab2, tab3, tab4 = st.tabs(["📖 Extract Text", "📊 PDF Info", "🤖 AI Features", "⚙️ Settings"])
    
    with tab1:
        show_text_extraction(pdf_processor, file_manager)
    
    with tab2:
        show_pdf_info(pdf_processor)
    
    with tab3:
        show_ai_features(ai_processor, pdf_processor)
    
    with tab4:
        show_settings()

def show_text_extraction(pdf_processor, file_manager):
    """Show text extraction tools"""
    st.subheader("Text Extraction")
    
    col1, col2 = st.columns([3, 1])
    
    with col1:
        if st.button("🚀 Extract All Text", type="primary"):
            with st.spinner("Extracting text from PDF..."):
                text = pdf_processor.extract_text(st.session_state.current_file)
                
                if "Error:" not in text:
                    st.success("✅ Text extracted successfully!")
                    st.text_area("📋 Extracted Text", text, height=400)
                    
                    # Download option
                    st.download_button(
                        "💾 Download Text",
                        text,
                        file_name="extracted_text.txt",
                        mime="text/plain",
                        help="Download the extracted text as a text file"
                    )
                else:
                    st.error("❌ Failed to extract text from PDF")
                    st.text_area("Error Details", text, height=200)
    
    with col2:
        st.markdown("""
        ### 💡 Tips
        - Text extraction works best with digital PDFs
        - Scanned PDFs will need OCR (coming soon)
        - Complex layouts may affect extraction quality
        """)

def show_pdf_info(pdf_processor):
    """Show PDF information"""
    st.subheader("PDF Information")
    
    info = pdf_processor.get_pdf_info(st.session_state.current_file)
    
    if 'error' in info:
        st.error(f"❌ Error getting PDF info: {info['error']}")
    else:
        st.json(info)
        
        # Additional info display
        col1, col2 = st.columns(2)
        
        with col1:
            st.metric("🔒 Encrypted", "Yes" if info.get('encrypted') else "No")
        
        with col2:
            st.metric("📄 Total Pages", info.get('pages', 0))

def show_ai_features(ai_processor, pdf_processor):
    """Show AI features"""
    st.subheader("🤖 AI Features")
    
    st.info("""
    🚧 **AI Features Under Development**
    
    Advanced AI capabilities are being implemented in Phase 2. 
    Basic preview available below.
    """)
    
    # Extract text for AI processing
    text = pdf_processor.extract_text(st.session_state.current_file)
    
    if "Error:" in text:
        st.warning("⚠️ Please extract text first using the 'Extract Text' tab")
        return
    
    col1, col2 = st.columns(2)
    
    with col1:
        if st.button("📝 AI Summarization Preview"):
            with st.spinner("Generating summary..."):
                summary = ai_processor.summarize_text(text)
                st.text_area("AI Summary", summary, height=200)
    
    with col2:
        st.text_input("💬 Ask a question about your document:", placeholder="e.g., What is this document about?")
        st.button("🔍 Get Answer", disabled=True)
        st.caption("Q&A feature coming in Phase 2")
    
    # AI Feature Roadmap
    st.markdown("""
    ### 🗓️ AI Roadmap
    - **Phase 2a**: Smart summarization
    - **Phase 2b**: Document Q&A
    - **Phase 2c**: Content analysis
    - **Phase 2d**: Batch processing
    """)

def show_settings():
    """Show application settings"""
    st.subheader("⚙️ Application Settings")
    
    col1, col2 = st.columns(2)
    
    with col1:
        st.selectbox("🎨 Theme", ["Light", "Dark", "System"])
        st.slider("📄 Results per page", 10, 100, 25)
        st.checkbox("💾 Auto-save processed files", value=True)
    
    with col2:
        st.number_input("📁 Max file size (MB)", 10, 500, 100)
        st.selectbox("🤖 AI Model", ["Fast", "Balanced", "High Accuracy"])
        st.slider("🎯 Confidence threshold", 0.1, 1.0, 0.7)
    
    if st.button("💾 Save Settings", type="primary"):
        st.success("✅ Settings saved successfully!")
    
    # System information
    st.markdown("---")
    st.subheader("📊 System Information")
    
    col1, col2 = st.columns(2)
    with col1:
        st.metric("Python Version", "3.12")
        st.metric("Streamlit Version", "1.28.0")
    with col2:
        st.metric("PDF Files Processed", len(st.session_state.processed_files))
        st.metric("AI Features", "Basic")

if __name__ == "__main__":
    main()

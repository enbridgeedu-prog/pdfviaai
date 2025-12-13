const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');

// We'll add undo/redo buttons in the navigation controls
// Look for the section with "NAVIGATION CONTROLS"
const searchString = 'NAVIGATION CONTROLS';
const startIndex = content.indexOf(searchString);

if (startIndex !== -1) {
    // Find the div that contains the navigation controls
    let navControlsStart = content.lastIndexOf('<div style={{', startIndex);
    let navControlsEnd = content.indexOf('</div>', navControlsStart) + 6;
    
    let navSection = content.substring(navControlsStart, navControlsEnd);
    
    // We'll add undo/redo buttons in the zoom controls area or create a new section
    // Let's add them between page navigation and export section
    const updatedContent = content.replace(
        /{\/\* Page Navigation \*\/}[^]*?{\/\* EXPORT SECTION \*\/}/,
        `{/* Page Navigation */}
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              flex: '0 0 250px'
            }}>
              <button
                onClick={tools.prevPage.action}
                disabled={currentPage <= 1 || isLoading}
                style={{
                  padding: '6px 12px',
                  background: currentPage > 1 ? '#3498db' : '#bdc3c7',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: currentPage > 1 ? 'pointer' : 'not-allowed',
                  fontSize: '12px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap'
                }}
              >
                ← Prev
              </button>
              
              <div style={{ textAlign: 'center', minWidth: '160px' }}>
                <div style={{ fontWeight: '600', color: '#2c3e50', fontSize: '13px', marginBottom: '4px' }}>
                  Page {currentPage} of {totalPages}
                </div>
                
                {/* Page Navigation Input */}
                {pdfName && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center' }}>
                    <input
                      ref={pageInputRef}
                      type="number"
                      min="1"
                      max={totalPages}
                      value={pageInput}
                      onChange={handlePageInputChange}
                      onKeyDown={handlePageInputKeyDown}
                      style={{
                        width: '50px',
                        padding: '4px 6px',
                        border: '1px solid #ced4da',
                        borderRadius: '4px',
                        fontSize: '11px',
                        textAlign: 'center',
                        color: '#2c3e50',
                        backgroundColor: 'white'
                      }}
                      disabled={isLoading}
                      placeholder="Page #"
                    />
                    <button
                      onClick={handlePageGo}
                      disabled={isLoading}
                      style={{
                        padding: '4px 8px',
                        background: '#3498db',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: '500',
                        cursor: isLoading ? 'not-allowed' : 'pointer',
                        opacity: isLoading ? 0.5 : 1,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Go
                    </button>
                  </div>
                )}
                
                {pdfName && (
                  <div style={{ 
                    fontSize: '9px', 
                    color: '#7f8c8d', 
                    maxWidth: '180px', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis', 
                    whiteSpace: 'nowrap',
                    marginTop: '4px'
                  }}>
                    {pdfName}
                  </div>
                )}
              </div>
              
              <button
                onClick={tools.nextPage.action}
                disabled={currentPage >= totalPages || isLoading}
                style={{
                  padding: '6px 12px',
                  background: currentPage < totalPages ? '#3498db' : '#bdc3c7',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: currentPage < totalPages ? 'pointer' : 'not-allowed',
                  fontSize: '12px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap'
                }}
              >
                Next →
              </button>
            </div>
            
            {/* UNDO/REDO CONTROLS */}
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              flex: '0 0 150px',
              justifyContent: 'center'
            }}>
              <button
                onClick={handleUndo}
                disabled={undoStack.length === 0 || isLoading || exporting}
                style={{
                  padding: '6px 12px',
                  background: undoStack.length === 0 ? '#bdc3c7' : '#9b59b6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: undoStack.length === 0 ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap'
                }}
                title="Undo (Ctrl+Z)"
              >
                <span>↩️</span>
                <span>Undo</span>
              </button>
              
              <button
                onClick={handleRedo}
                disabled={redoStack.length === 0 || isLoading || exporting}
                style={{
                  padding: '6px 12px',
                  background: redoStack.length === 0 ? '#bdc3c7' : '#2ecc71',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: redoStack.length === 0 ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap'
                }}
                title="Redo (Ctrl+Y)"
              >
                <span>↪️</span>
                <span>Redo</span>
              </button>
            </div>
            
            {/* EXPORT SECTION */}`
    );
    
    fs.writeFileSync('src/components/PDFEditorAllTools_Complete.js', updatedContent);
    console.log('✅ Added undo/redo buttons to navigation');
} else {
    console.error('❌ Could not find navigation controls section');
}

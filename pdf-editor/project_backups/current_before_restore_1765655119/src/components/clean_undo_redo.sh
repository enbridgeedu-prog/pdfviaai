#!/bin/bash

# Backup
cp PDFEditorAllTools_Complete.js PDFEditorAllTools_Complete.js.clean.backup

# Step 1: Add history state variables after selectedObjects
sed -i '/const \[selectedObjects, setSelectedObjects\] = useState/ a\
  // History State\
  const [history, setHistory] = useState([]);\
  const [historyIndex, setHistoryIndex] = useState(-1);\
  const [isRecordingHistory, setIsRecordingHistory] = useState(true);' PDFEditorAllTools_Complete.js

# Step 2: Create a temporary file with the undo/redo functions
cat > temp_undo_functions.js << 'UNEOF'
  // ===== UNDO/REDO FUNCTIONS =====

  // Take a snapshot of current state
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now(),
      totalPages: totalPages
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      const updatedHistory = [...newHistory, snapshot];
      return updatedHistory.slice(-50);
    });
    
    setHistoryIndex(prev => Math.min(prev + 1, 49));
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex, totalPages]);

  // Undo function
  const undo = useCallback(() => {
    if (historyIndex <= 0 || !fabricCanvas || !pdfName) {
      setStatus('❌ Nothing to undo');
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    if (snapshot) {
      setPageAnnotations(snapshot.pageAnnotations);
      setHistoryIndex(newIndex);
      
      if (snapshot.currentPage !== currentPage) {
        setCurrentPage(snapshot.currentPage);
        setPageInput(snapshot.currentPage.toString());
        if (pdfDoc) renderPdfPage(pdfDoc, snapshot.currentPage, scale);
      }
      
      if (fabricCanvas) {
        const objects = fabricCanvas.getObjects();
        objects.forEach(obj => {
          if (obj.selectable !== false) fabricCanvas.remove(obj);
        });
        
        const currentPageNum = snapshot.currentPage || currentPage;
        const pageAnns = snapshot.pageAnnotations[currentPageNum] || [];
        
        if (pageAnns.length > 0) {
          fabric.util.enlivenObjects(
            pageAnns,
            (enlivenedObjects) => {
              enlivenedObjects.forEach(obj => fabricCanvas.add(obj));
              fabricCanvas.renderAll();
            },
            'fabric'
          );
        }
        fabricCanvas.renderAll();
      }
      
      setStatus(`↩️ Undo - Step \${newIndex + 1}/\${history.length}`);
    }
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex, fabricCanvas, pdfName, currentPage, pdfDoc, scale]);

  // Redo function
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1 || !fabricCanvas || !pdfName) {
      setStatus('❌ Nothing to redo');
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    if (snapshot) {
      setPageAnnotations(snapshot.pageAnnotations);
      setHistoryIndex(newIndex);
      
      if (snapshot.currentPage !== currentPage) {
        setCurrentPage(snapshot.currentPage);
        setPageInput(snapshot.currentPage.toString());
        if (pdfDoc) renderPdfPage(pdfDoc, snapshot.currentPage, scale);
      }
      
      if (fabricCanvas) {
        const objects = fabricCanvas.getObjects();
        objects.forEach(obj => {
          if (obj.selectable !== false) fabricCanvas.remove(obj);
        });
        
        const currentPageNum = snapshot.currentPage || currentPage;
        const pageAnns = snapshot.pageAnnotations[currentPageNum] || [];
        
        if (pageAnns.length > 0) {
          fabric.util.enlivenObjects(
            pageAnns,
            (enlivenedObjects) => {
              enlivenedObjects.forEach(obj => fabricCanvas.add(obj));
              fabricCanvas.renderAll();
            },
            'fabric'
          );
        }
        fabricCanvas.renderAll();
      }
      
      setStatus(`↪️ Redo - Step \${newIndex + 1}/\${history.length}`);
    }
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex, fabricCanvas, pdfName, currentPage, pdfDoc, scale]);
UNEOF

# Step 3: Insert the undo functions before handleHexChange
# Find the line number of handleHexChange
HANDLE_HEX_LINE=$(grep -n "const handleHexChange = (e) => {" PDFEditorAllTools_Complete.js | head -1 | cut -d: -f1)
if [ ! -z "$HANDLE_HEX_LINE" ]; then
    head -n $((HANDLE_HEX_LINE-1)) PDFEditorAllTools_Complete.js > temp1.js
    cat temp_undo_functions.js >> temp1.js
    tail -n +$HANDLE_HEX_LINE PDFEditorAllTools_Complete.js >> temp1.js
    mv temp1.js PDFEditorAllTools_Complete.js
fi

# Step 4: Update saveCurrentPageAnnotations to call takeHistorySnapshot
sed -i 's/setCurrentPageAnnotations(annotations);/setCurrentPageAnnotations(annotations);\
\
    \/\/ Take history snapshot\
    takeHistorySnapshot();/g' PDFEditorAllTools_Complete.js

# Step 5: Add undo/redo to tools object - find the zoomReset tool and insert before it
sed -i '/zoomReset:/i\
  undo: {\
    name: "Undo",\
    icon: "↩️",\
    color: "#9b59b6",\
    action: () => undo()\
  },\
  redo: {\
    name: "Redo",\
    icon: "↪️",\
    color: "#9b59b6",\
    action: () => redo()\
  },' PDFEditorAllTools_Complete.js

# Step 6: Update the tool buttons array
sed -i "s/\['select', 'freehand', 'eraser', 'deleteSelected'\]/\['select', 'freehand', 'eraser', 'deleteSelected', 'undo', 'redo'\]/g" PDFEditorAllTools_Complete.js

# Step 7: Add keyboard shortcuts at the end of useEffect section
# Find a good place - look for the last useEffect
sed -i '/useEffect(() => {/,/^  }, \[scale, currentPage\]);/ {
    /^  }, \[scale, currentPage\]);/ a\
\
  \/\/ Keyboard shortcuts for undo\/redo\
  useEffect(() => {\
    const handleKeyDown = (e) => {\
      \/\/ Ctrl+Z or Cmd+Z for undo\
      if ((e.ctrlKey || e.metaKey) \&\& e.key === "z" \&\& !e.shiftKey) {\
        e.preventDefault();\
        undo();\
        return;\
      }\
      \
      \/\/ Ctrl+Y or Ctrl+Shift+Z or Cmd+Shift+Z for redo\
      if ((e.ctrlKey || e.metaKey) \&\& (e.key === "y" || (e.key === "z" \&\& e.shiftKey))) {\
        e.preventDefault();\
        redo();\
        return;\
      }\
    };\
    \
    window.addEventListener("keydown", handleKeyDown);\
    return () => window.removeEventListener("keydown", handleKeyDown);\
  }, [undo, redo]);
}' PDFEditorAllTools_Complete.js

# Clean up
rm -f temp_undo_functions.js temp1.js

echo "Undo/Redo implementation complete!"

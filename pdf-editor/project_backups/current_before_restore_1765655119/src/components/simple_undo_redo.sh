#!/bin/bash

# Create backup
cp PDFEditorAllTools_Complete.js PDFEditorAllTools_Complete.js.backup.undo

# Step 1: Already added state variables - verify
echo "Step 1: Checking if history state is added..."
if grep -q "const \[history, setHistory\] = useState" PDFEditorAllTools_Complete.js; then
    echo "✓ History state already added"
else
    echo "✗ History state not found, adding..."
    # Insert after selectedObjects line
    sed -i '/const \[selectedObjects, setSelectedObjects\] = useState/ a\
  // History State\
  const [history, setHistory] = useState([]);\
  const [historyIndex, setHistoryIndex] = useState(-1);\
  const [isRecordingHistory, setIsRecordingHistory] = useState(true);' PDFEditorAllTools_Complete.js
fi

# Step 2: Add takeHistorySnapshot function after hexToHsl
echo "Step 2: Adding takeHistorySnapshot function..."
# Find the line number after hexToHsl function
HEX_END_LINE=$(grep -n "handleHexChange" PDFEditorAllTools_Complete.js | head -1 | cut -d: -f1)
if [ ! -z "$HEX_END_LINE" ]; then
    # Insert before handleHexChange
    UNDO_FUNCTIONS='\
\
  // ===== UNDO/REDO FUNCTIONS =====\
\
  // Take a snapshot of current state\
  const takeHistorySnapshot = useCallback(() => {\
    if (!isRecordingHistory || !pdfName) return;\
    \
    const snapshot = {\
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),\
      currentPage: currentPage,\
      timestamp: Date.now(),\
      totalPages: totalPages\
    };\
    \
    setHistory(prev => {\
      const newHistory = prev.slice(0, historyIndex + 1);\
      const updatedHistory = [...newHistory, snapshot];\
      return updatedHistory.slice(-50);\
    });\
    \
    setHistoryIndex(prev => Math.min(prev + 1, 49));\
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex, totalPages]);\
\
  // Undo function\
  const undo = useCallback(() => {\
    if (historyIndex <= 0 || !fabricCanvas || !pdfName) {\
      setStatus(\"❌ Nothing to undo\");\
      return;\
    }\
    \
    setIsRecordingHistory(false);\
    const newIndex = historyIndex - 1;\
    const snapshot = history[newIndex];\
    \
    if (snapshot) {\
      setPageAnnotations(snapshot.pageAnnotations);\
      setHistoryIndex(newIndex);\
      \
      if (snapshot.currentPage !== currentPage) {\
        setCurrentPage(snapshot.currentPage);\
        setPageInput(snapshot.currentPage.toString());\
        if (pdfDoc) renderPdfPage(pdfDoc, snapshot.currentPage, scale);\
      }\
      \
      if (fabricCanvas) {\
        const objects = fabricCanvas.getObjects();\
        objects.forEach(obj => {\
          if (obj.selectable !== false) fabricCanvas.remove(obj);\
        });\
        \
        const currentPageNum = snapshot.currentPage || currentPage;\
        const pageAnns = snapshot.pageAnnotations[currentPageNum] || [];\
        \
        if (pageAnns.length > 0) {\
          fabric.util.enlivenObjects(\
            pageAnns,\
            (enlivenedObjects) => {\
              enlivenedObjects.forEach(obj => fabricCanvas.add(obj));\
              fabricCanvas.renderAll();\
            },\
            \"fabric\"\
          );\
        }\
        fabricCanvas.renderAll();\
      }\
      \
      setStatus(\`↩️ Undo - Step \${newIndex + 1}/\${history.length}\`);\
    }\
    \
    setTimeout(() => setIsRecordingHistory(true), 100);\
  }, [history, historyIndex, fabricCanvas, pdfName, currentPage, pdfDoc, scale]);\
\
  // Redo function\
  const redo = useCallback(() => {\
    if (historyIndex >= history.length - 1 || !fabricCanvas || !pdfName) {\
      setStatus(\"❌ Nothing to redo\");\
      return;\
    }\
    \
    setIsRecordingHistory(false);\
    const newIndex = historyIndex + 1;\
    const snapshot = history[newIndex];\
    \
    if (snapshot) {\
      setPageAnnotations(snapshot.pageAnnotations);\
      setHistoryIndex(newIndex);\
      \
      if (snapshot.currentPage !== currentPage) {\
        setCurrentPage(snapshot.currentPage);\
        setPageInput(snapshot.currentPage.toString());\
        if (pdfDoc) renderPdfPage(pdfDoc, snapshot.currentPage, scale);\
      }\
      \
      if (fabricCanvas) {\
        const objects = fabricCanvas.getObjects();\
        objects.forEach(obj => {\
          if (obj.selectable !== false) fabricCanvas.remove(obj);\
        });\
        \
        const currentPageNum = snapshot.currentPage || currentPage;\
        const pageAnns = snapshot.pageAnnotations[currentPageNum] || [];\
        \
        if (pageAnns.length > 0) {\
          fabric.util.enlivenObjects(\
            pageAnns,\
            (enlivenedObjects) => {\
              enlivenedObjects.forEach(obj => fabricCanvas.add(obj));\
              fabricCanvas.renderAll();\
            },\
            \"fabric\"\
          );\
        }\
        fabricCanvas.renderAll();\
      }\
      \
      setStatus(\`↪️ Redo - Step \${newIndex + 1}/\${history.length}\`);\
    }\
    \
    setTimeout(() => setIsRecordingHistory(true), 100);\
  }, [history, historyIndex, fabricCanvas, pdfName, currentPage, pdfDoc, scale]);'
    
    # Create temporary file
    head -n $((HEX_END_LINE-1)) PDFEditorAllTools_Complete.js > temp_file.js
    echo "$UNDO_FUNCTIONS" >> temp_file.js
    tail -n +$HEX_END_LINE PDFEditorAllTools_Complete.js >> temp_file.js
    mv temp_file.js PDFEditorAllTools_Complete.js
    echo "✓ Undo/redo functions added"
else
    echo "✗ Could not find handleHexChange"
fi

# Step 3: Modify saveCurrentPageAnnotations to call takeHistorySnapshot
echo "Step 3: Modifying saveCurrentPageAnnotations function..."
sed -i 's/setCurrentPageAnnotations(annotations);/setCurrentPageAnnotations(annotations);\n\n    \/\/ Take history snapshot\n    takeHistorySnapshot();/g' PDFEditorAllTools_Complete.js

# Step 4: Add undo/redo to tools object
echo "Step 4: Adding undo/redo tools..."
# Find the tools object and add undo/redo at the end
if grep -q "zoomReset:" PDFEditorAllTools_Complete.js; then
    # Insert after zoomReset
    sed -i '/zoomReset:/,/^  \},/ {
        /^  \},/ i\
  undo: {\
    name: \"Undo\",\
    icon: \"↩️\",\
    color: \"#9b59b6\",\
    action: () => undo()\
  },\
  redo: {\
    name: \"Redo\",\
    icon: \"↪️\",\
    color: \"#9b59b6\",\
    action: () => redo()\
  },
    }' PDFEditorAllTools_Complete.js
    echo "✓ Undo/redo tools added"
else
    echo "✗ Could not find tools object"
fi

# Step 5: Add undo/redo buttons to UI (in the Annotation Tools section)
echo "Step 5: Adding undo/redo buttons to UI..."
# Find the Annotation Tools section and update the button array
sed -i "s/\['select', 'freehand', 'eraser', 'deleteSelected'\]/\['select', 'freehand', 'eraser', 'deleteSelected', 'undo', 'redo'\]/g" PDFEditorAllTools_Complete.js

# Step 6: Add keyboard shortcut useEffect
echo "Step 6: Adding keyboard shortcuts..."
# Find a good place to add the useEffect - after the existing useEffects
KEYBOARD_EFFECT='\
\/\/ Keyboard shortcuts for undo\/redo\
useEffect(() => {\
  const handleKeyDown = (e) => {\
    \/\/ Ctrl+Z or Cmd+Z for undo\
    if ((e.ctrlKey || e.metaKey) && e.key === \"z\" && !e.shiftKey) {\
      e.preventDefault();\
      undo();\
      return;\
    }\
    \
    \/\/ Ctrl+Y or Ctrl+Shift+Z or Cmd+Shift+Z for redo\
    if ((e.ctrlKey || e.metaKey) && (e.key === \"y\" || (e.key === \"z\" && e.shiftKey))) {\
      e.preventDefault();\
      redo();\
      return;\
    }\
  };\
  \
  window.addEventListener(\"keydown\", handleKeyDown);\
  return () => window.removeEventListener(\"keydown\", handleKeyDown);\
}, [undo, redo]);'

# Add after the existing useEffect for page input
EFFECT_END=$(grep -n "useEffect(() => {" PDFEditorAllTools_Complete.js | tail -1 | cut -d: -f1)
if [ ! -z "$EFFECT_END" ]; then
    # Find the closing brace of the last useEffect
    awk -v line=$EFFECT_END -v effect="$KEYBOARD_EFFECT" '
    NR >= line && /^  };/ {
        print effect
        print $0
        next
    }
    {print}
    ' PDFEditorAllTools_Complete.js > temp_file.js
    mv temp_file.js PDFEditorAllTools_Complete.js
    echo "✓ Keyboard shortcuts added"
else
    echo "✗ Could not find useEffect to add keyboard shortcuts"
fi

echo "Done! Now test the application."

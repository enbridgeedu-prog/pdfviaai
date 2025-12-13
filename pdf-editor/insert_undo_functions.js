const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
const lines = content.split('\n');

// Find the line after saveCurrentPageAnnotations function ends
let insertLine = -1;
let braceCount = 0;
let inFunction = false;

for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('const saveCurrentPageAnnotations = useCallback')) {
        inFunction = true;
    }
    
    if (inFunction) {
        braceCount += (lines[i].match(/{/g) || []).length;
        braceCount -= (lines[i].match(/}/g) || []).length;
        
        if (braceCount === 0 && inFunction) {
            insertLine = i + 1; // Line after the function ends
            break;
        }
    }
}

if (insertLine !== -1) {
    const undoFunctions = `
  // Record state for undo
  const recordUndoState = useCallback(() => {
    if (!isRecordingAction || !fabricCanvas || !pdfName) return;
    
    const objects = fabricCanvas.getObjects();
    const annotations = objects
      .filter(obj => obj.selectable !== false)
      .map(obj => obj.toObject());
    
    const currentState = {
      page: currentPage,
      annotations: annotations,
      timestamp: Date.now()
    };
    
    setUndoStack(prev => {
      // Keep only last 50 actions to prevent memory issues
      const newStack = [...prev, currentState];
      return newStack.slice(-50);
    });
    
    // Clear redo stack when new action is recorded
    setRedoStack([]);
    
    console.log(\`📝 Recorded undo state (stack size: \${undoStack.length + 1})\`);
  }, [fabricCanvas, pdfName, currentPage, isRecordingAction, undoStack.length]);

  // Handle undo
  const handleUndo = useCallback(() => {
    if (undoStack.length === 0 || !fabricCanvas) return;
    
    setIsRecordingAction(false);
    
    // Get the last state from undo stack
    const lastState = undoStack[undoStack.length - 1];
    
    // Move current state to redo stack
    const currentObjects = fabricCanvas.getObjects()
      .filter(obj => obj.selectable !== false)
      .map(obj => obj.toObject());
    
    setRedoStack(prev => [...prev, {
      page: currentPage,
      annotations: currentObjects,
      timestamp: Date.now()
    }]);
    
    // Remove from undo stack
    setUndoStack(prev => prev.slice(0, -1));
    
    // Clear canvas and restore previous state
    const objects = fabricCanvas.getObjects();
    objects.forEach(obj => {
      if (obj.selectable !== false) {
        fabricCanvas.remove(obj);
      }
    });
    
    // Restore annotations
    if (lastState.annotations && lastState.annotations.length > 0) {
      fabric.util.enlivenObjects(lastState.annotations, (enlivenedObjects) => {
        enlivenedObjects.forEach(obj => {
          fabricCanvas.add(obj);
        });
        fabricCanvas.renderAll();
        
        // Update current annotations state
        const restoredAnnotations = fabricCanvas.getObjects()
          .filter(obj => obj.selectable !== false)
          .map(obj => obj.toObject());
        
        setPageAnnotations(prev => ({
          ...prev,
          [currentPage]: restoredAnnotations
        }));
        setCurrentPageAnnotations(restoredAnnotations);
        
        setIsRecordingAction(true);
        setStatus(\`↩️ Undo: Restored previous state (\${restoredAnnotations.length} objects)\`);
      }, 'fabric');
    } else {
      fabricCanvas.renderAll();
      setIsRecordingAction(true);
      setStatus('↩️ Undo: Cleared all annotations');
    }
  }, [fabricCanvas, currentPage, undoStack]);

  // Handle redo
  const handleRedo = useCallback(() => {
    if (redoStack.length === 0 || !fabricCanvas) return;
    
    setIsRecordingAction(false);
    
    // Get the next state from redo stack
    const nextState = redoStack[redoStack.length - 1];
    
    // Move current state to undo stack
    const currentObjects = fabricCanvas.getObjects()
      .filter(obj => obj.selectable !== false)
      .map(obj => obj.toObject());
    
    setUndoStack(prev => [...prev, {
      page: currentPage,
      annotations: currentObjects,
      timestamp: Date.now()
    }]);
    
    // Remove from redo stack
    setRedoStack(prev => prev.slice(0, -1));
    
    // Clear canvas and restore next state
    const objects = fabricCanvas.getObjects();
    objects.forEach(obj => {
      if (obj.selectable !== false) {
        fabricCanvas.remove(obj);
      }
    });
    
    // Restore annotations
    if (nextState.annotations && nextState.annotations.length > 0) {
      fabric.util.enlivenObjects(nextState.annotations, (enlivenedObjects) => {
        enlivenedObjects.forEach(obj => {
          fabricCanvas.add(obj);
        });
        fabricCanvas.renderAll();
        
        // Update current annotations state
        const restoredAnnotations = fabricCanvas.getObjects()
          .filter(obj => obj.selectable !== false)
          .map(obj => obj.toObject());
        
        setPageAnnotations(prev => ({
          ...prev,
          [currentPage]: restoredAnnotations
        }));
        setCurrentPageAnnotations(restoredAnnotations);
        
        setIsRecordingAction(true);
        setStatus(\`↪️ Redo: Restored next state (\${restoredAnnotations.length} objects)\`);
      }, 'fabric');
    } else {
      fabricCanvas.renderAll();
      setIsRecordingAction(true);
      setStatus('↪️ Redo: Cleared all annotations');
    }
  }, [fabricCanvas, currentPage, redoStack]);
`;

    // Insert the functions
    lines.splice(insertLine, 0, undoFunctions);
    
    // Write back to file
    fs.writeFileSync('src/components/PDFEditorAllTools_Complete.js', lines.join('\n'));
    console.log('✅ Undo/redo functions inserted at line', insertLine);
} else {
    console.error('❌ Could not find where to insert undo functions');
}

const fs = require('fs');
let content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');

// Add useEffect for keyboard shortcuts near other useEffects
const keyboardHandler = `
  // Keyboard shortcuts for undo/redo
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Prevent default browser undo/redo
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Z') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleUndo, handleRedo]);
`;

// Find a good place to insert - after other useEffects
const insertAfter = '// Close export dropdown when clicking outside';
const insertIndex = content.indexOf(insertAfter);

if (insertIndex !== -1) {
    const before = content.substring(0, insertIndex);
    const after = content.substring(insertIndex);
    
    content = before + keyboardHandler + after;
    fs.writeFileSync('src/components/PDFEditorAllTools_Complete.js', content);
    console.log('✅ Added keyboard shortcuts');
} else {
    console.error('❌ Could not find place to insert keyboard handler');
}

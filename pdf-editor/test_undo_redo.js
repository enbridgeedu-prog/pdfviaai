const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');

console.log('Testing undo/redo implementation...');

const tests = [
    { name: 'Has undoStack state', test: content.includes('const [undoStack, setUndoStack] = useState([])') },
    { name: 'Has redoStack state', test: content.includes('const [redoStack, setRedoStack] = useState([])') },
    { name: 'Has recordUndoState function', test: content.includes('const recordUndoState = useCallback') },
    { name: 'Has handleUndo function', test: content.includes('const handleUndo = useCallback') },
    { name: 'Has handleRedo function', test: content.includes('const handleRedo = useCallback') },
    { name: 'Has undo button in UI', test: content.includes('onClick={handleUndo}') },
    { name: 'Has redo button in UI', test: content.includes('onClick={handleRedo}') },
    { name: 'Has keyboard shortcuts', test: content.includes('window.addEventListener(\'keydown\'') },
];

let passed = 0;
tests.forEach(({ name, test }) => {
    if (test) {
        console.log(`✅ ${name}`);
        passed++;
    } else {
        console.log(`❌ ${name}`);
    }
});

console.log(`\n${passed}/${tests.length} tests passed`);
if (passed === tests.length) {
    console.log('🎉 Ready to test! Run: npm start');
} else {
    console.log('⚠️ Some tests failed. Check the implementation.');
}

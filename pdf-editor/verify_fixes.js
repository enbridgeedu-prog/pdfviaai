const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
const lines = content.split('\n');

console.log('Checking fixes:');

// Check line 41
console.log('Line 41 (originalPdfFile):', lines[40].includes('_originalPdfFile') ? '✅ Fixed' : '❌ Not fixed');

// Check for eslint-disable comments
const hasESLintDisable = lines.some(l => l.includes('eslint-disable'));
console.log('ESLint disable comments:', hasESLintDisable ? '✅ Added' : '❌ Missing');

// Check dependencies
const depChecks = [
    { name: 'initializeCanvases deps', check: /\[fabricCanvas, enforceCanvasLayering, handleSelectionChange, handleSelectionCleared, saveCurrentPageAnnotations\]/ },
    { name: 'updateSelectedObjectsColor deps', check: /saveCurrentPageAnnotations\]/ },
];

depChecks.forEach(({ name, check }) => {
    const found = lines.some(l => check.test(l));
    console.log(`${name}:`, found ? '✅ Fixed' : '❌ Not fixed');
});

// Basic syntax check
try {
    // Remove import statements for eval
    let evalContent = content.replace(/import.*from.*/g, '');
    evalContent = evalContent.replace(/export default.*/, '');
    eval('(function() { ' + evalContent + ' })()');
    console.log('✅ Syntax is valid');
} catch(e) {
    console.log('❌ Syntax error:', e.message);
}

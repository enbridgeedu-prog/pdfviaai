const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
const lines = content.split('\n');

console.log('Checking file structure...');

// Check for component declaration
if (!content.includes('const PDFEditorAllTools = () => {')) {
    console.error('❌ Missing component declaration');
    process.exit(1);
}

// Check for return statement in component
const componentStart = content.indexOf('const PDFEditorAllTools = () => {');
const componentContent = content.substring(componentStart);
const returnStatements = (componentContent.match(/return \(/g) || []).length;

if (returnStatements === 0) {
    console.error('❌ No return statement found in component');
    process.exit(1);
}

// Check for export
if (!content.includes('export default PDFEditorAllTools;')) {
    console.error('❌ Missing export statement');
    process.exit(1);
}

// Check brackets balance
const openBraces = (content.match(/{/g) || []).length;
const closeBraces = (content.match(/}/g) || []).length;

if (openBraces !== closeBraces) {
    console.error(`❌ Unbalanced braces: {=${openBraces} }=${closeBraces}`);
    console.error('Difference:', openBraces - closeBraces);
    process.exit(1);
}

console.log('✅ Component declaration found');
console.log('✅ Return statement(s) found:', returnStatements);
console.log('✅ Export statement found');
console.log('✅ Braces balanced:', openBraces, 'pairs');
console.log('✅ File appears structurally correct');

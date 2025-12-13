const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
const lines = content.split('\n');

console.log('Basic checks:');
console.log('- Lines:', lines.length);
console.log('- Has component:', content.includes('const PDFEditorAllTools = () => {'));
console.log('- Has return:', content.includes('return ('));
console.log('- Has export:', content.includes('export default PDFEditorAllTools'));

// Count braces
let open = (content.match(/{/g) || []).length;
let close = (content.match(/}/g) || []).length;
console.log(`- Braces: {=${open} }=${close} ${open === close ? '✅' : '❌'}`);

// Check for common syntax issues
const issues = [];
if (content.includes('import.meta.url')) issues.push('import.meta.url');
if ((content.match(/GlobalWorkerOptions.workerSrc/g) || []).length > 1) issues.push('Duplicate worker lines');

if (issues.length > 0) {
    console.log('Issues found:', issues);
} else {
    console.log('✅ No obvious syntax issues found');
}

// Try to parse as JavaScript
try {
    // This is a simple eval test - not perfect but can catch some issues
    eval('(function() {' + content + '})');
    console.log('✅ JavaScript parsing succeeded');
} catch (e) {
    console.log('❌ JavaScript parsing failed:', e.message);
}

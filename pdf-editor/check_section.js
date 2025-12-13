const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
const lines = content.split('\n');

const startLine = lines.findIndex(l => l.includes('const PDFEditorAllTools = () => {'));
const returnLine = lines.findIndex((l, i) => i > startLine && l.trim().startsWith('return ('));

console.log(`Checking lines ${startLine + 1} to ${returnLine + 1}`);

let braceCount = 0;
for (let i = startLine; i <= returnLine; i++) {
    const line = lines[i];
    const open = (line.match(/{/g) || []).length;
    const close = (line.match(/}/g) || []).length;
    braceCount += open - close;
    
    if (braceCount < 0) {
        console.error(`❌ Extra closing brace at line ${i + 1}: ${line}`);
    }
}

console.log(`Brace count at return: ${braceCount}`);

if (braceCount === 1) {
    console.log('✅ Component function is properly open at the return statement');
} else if (braceCount > 1) {
    console.error(`❌ Too many open braces: ${braceCount}`);
} else if (braceCount < 1) {
    console.error('❌ Component function might be closed before return');
}

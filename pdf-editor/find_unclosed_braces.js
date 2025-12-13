const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
const lines = content.split('\n');

const startLine = lines.findIndex(l => l.includes('const PDFEditorAllTools = () => {'));
console.log(`Component starts at line: ${startLine + 1}`);

// Find the main return statement (after line 1000)
let mainReturnLine = -1;
for (let i = startLine; i < lines.length; i++) {
    if (lines[i].trim().startsWith('return (') && i > 1000) {
        mainReturnLine = i;
        break;
    }
}
console.log(`Main return at line: ${mainReturnLine + 1}`);

// Count braces and track where they open/close
let braceCount = 0;
let unclosedBlocks = [];

for (let i = startLine; i <= mainReturnLine; i++) {
    const line = lines[i];
    const open = (line.match(/{/g) || []).length;
    const close = (line.match(/}/g) || []).length;
    
    if (open > 0 || close > 0) {
        for (let j = 0; j < open; j++) {
            unclosedBlocks.push({ line: i + 1, type: 'open', text: line.trim() });
        }
        for (let j = 0; j < close; j++) {
            if (unclosedBlocks.length > 0) {
                unclosedBlocks.pop(); // Close the last open block
            }
        }
    }
    
    braceCount += open - close;
    
    // Log when brace count changes significantly
    if (braceCount > 10) {
        console.log(`Warning: High brace count ${braceCount} at line ${i + 1}`);
    }
}

console.log(`\nBrace count at main return: ${braceCount}`);
console.log(`Unclosed blocks at return: ${unclosedBlocks.length}`);

if (unclosedBlocks.length > 0) {
    console.log('\nUnclosed blocks:');
    unclosedBlocks.forEach((block, index) => {
        console.log(`${index + 1}. Line ${block.line}: ${block.text.substring(0, 50)}...`);
    });
}

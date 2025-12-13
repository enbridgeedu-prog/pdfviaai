const fs = require('fs');
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
const lines = content.split('\n');

console.log('Checking for syntax errors...');

// Find the component function start
const componentStart = lines.findIndex(line => line.includes('const PDFEditorAllTools = () => {'));
console.log(`Component starts at line: ${componentStart + 1}`);

// Find the return statement in the component
let returnLine = -1;
for (let i = componentStart; i < lines.length; i++) {
    if (lines[i].trim().startsWith('return (')) {
        returnLine = i + 1;
        console.log(`Return statement at line: ${returnLine}`);
        break;
    }
}

if (returnLine === -1) {
    console.error('❌ No return statement found in component');
    process.exit(1);
}

// Check what's immediately before the return
console.log('\nLines before return (1465-1475):');
for (let i = 1464; i <= 1474 && i < lines.length; i++) {
    console.log(`${i + 1}: ${lines[i]}`);
}

// Count braces in the entire file
let openBraces = 0;
let closeBraces = 0;
lines.forEach((line, i) => {
    const open = (line.match(/{/g) || []).length;
    const close = (line.match(/}/g) || []).length;
    openBraces += open;
    closeBraces += close;
});

console.log(`\nTotal braces: {=${openBraces} }=${closeBraces}`);
if (openBraces === closeBraces) {
    console.log('✅ Braces are balanced');
} else {
    console.log(`❌ Braces are unbalanced! Difference: ${openBraces - closeBraces}`);
    
    // Try to find where the imbalance occurs
    let balance = 0;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        balance += (line.match(/{/g) || []).length;
        balance -= (line.match(/}/g) || []).length;
        
        if (i >= 1460 && i <= 1480) {
            console.log(`Line ${i + 1}: ${balance} - ${line}`);
        }
    }
    console.log(`Final balance: ${balance}`);
}

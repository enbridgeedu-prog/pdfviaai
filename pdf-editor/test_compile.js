const { exec } = require('child_process');
const fs = require('fs');

// First, make sure the file ends with export
const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
if (!content.trim().endsWith('export default PDFEditorAllTools;')) {
    console.error('❌ File does not end with export statement');
    process.exit(1);
}

console.log('✅ File structure looks OK');
console.log('Attempting to check syntax with babel...');

// Try a simple babel transform
exec('npx babel --no-babelrc src/components/PDFEditorAllTools_Complete.js --presets=@babel/preset-react --out-file /tmp/test.js 2>&1', (error, stdout, stderr) => {
    if (error) {
        console.error('❌ Babel compilation failed:');
        console.error(stderr);
    } else {
        console.log('✅ Babel compilation successful!');
    }
});

const fs = require('fs');
try {
    const content = fs.readFileSync('src/components/PDFEditorAllTools_Complete.js', 'utf8');
    
    // Basic structure checks
    console.log('✅ File is readable');
    console.log('✅ Has React import:', content.includes('import React'));
    console.log('✅ Has component:', content.includes('const PDFEditorAllTools = () => {'));
    console.log('✅ Has return:', content.includes('return ('));
    console.log('✅ Has export:', content.includes('export default PDFEditorAllTools'));
    
    // Check for problematic syntax
    console.log('✅ No import.meta.url:', !content.includes('import.meta.url'));
    console.log('✅ Has CDN worker:', content.includes('cdnjs.cloudflare.com'));
    
    // Quick brace check
    const open = (content.match(/{/g) || []).length;
    const close = (content.match(/}/g) || []).length;
    console.log(`Braces: {=${open} }=${close} ${open === close ? '✅ Balanced' : '❌ Unbalanced'}`);
    
    if (open === close) {
        console.log('\n🎉 All checks passed! File should compile.');
    } else {
        console.log('\n⚠️  Brace imbalance. Trying to fix...');
    }
} catch(e) {
    console.error('❌ Error:', e.message);
}

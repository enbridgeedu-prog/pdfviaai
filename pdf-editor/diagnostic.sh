#!/bin/bash
echo "=== Diagnostic Information ==="
echo "1. Node version: $(node --version 2>/dev/null || echo 'Not found')"
echo "2. NPM version: $(npm --version 2>/dev/null || echo 'Not found')"
echo "3. File size: $(wc -l < src/components/PDFEditorAllTools_Complete.js 2>/dev/null || echo 'File not found') lines"
echo "4. React dependencies:"
npm list react react-dom 2>/dev/null | grep -E "react@|react-dom@" || echo "   Not found"
echo "5. First 10 lines:"
head -10 src/components/PDFEditorAllTools_Complete.js 2>/dev/null || echo "   File not found"
echo "6. Checking for import.meta.url:"
if grep -q "import.meta.url" src/components/PDFEditorAllTools_Complete.js 2>/dev/null; then
    echo "   ❌ Found import.meta.url"
    grep -n "import.meta.url" src/components/PDFEditorAllTools_Complete.js
else
    echo "   ✅ No import.meta.url found"
fi
echo "7. Checking for PDF.js worker:"
grep -n "GlobalWorkerOptions.workerSrc" src/components/PDFEditorAllTools_Complete.js 2>/dev/null || echo "   Not found"

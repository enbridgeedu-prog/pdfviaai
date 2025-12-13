#!/bin/bash
cd ~/pdfviaai/pdf-editor

# Backup current file
cp src/components/PDFEditorAllTools_Complete.js src/components/PDFEditorAllTools_Complete.js.backup_quickfix

# Use a hardcoded version that definitely works
sed -i "s|pdfjsLib.GlobalWorkerOptions.workerSrc =.*|// Set up PDF.js worker - using specific version\\npdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.6.172/pdf.worker.min.js';|" src/components/PDFEditorAllTools_Complete.js

echo "Fixed worker to use version 3.6.172"
echo "First 20 lines after fix:"
head -20 src/components/PDFEditorAllTools_Complete.js

#!/bin/bash
cd ~/pdfviaai/pdf-editor

# Create a backup
cp src/components/PDFEditorAllTools_Complete.js src/components/PDFEditorAllTools_Complete.js.before_worker_fix

# Replace the worker import with a working version
sed -i '13,18c\
// Set up PDF.js worker - using specific version for reliability\
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;' src/components/PDFEditorAllTools_Complete.js

echo "Worker import fixed. New lines 13-18:"
sed -n '13,18p' src/components/PDFEditorAllTools_Complete.js

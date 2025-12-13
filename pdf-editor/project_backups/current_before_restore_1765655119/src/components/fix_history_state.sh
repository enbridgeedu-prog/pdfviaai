#!/bin/bash

# Backup
cp PDFEditorAllTools_Complete.js PDFEditorAllTools_Complete.js.backup

# Use awk to fix line 59
awk '
NR == 59 {
    print "  // History State"
    print "  const [history, setHistory] = useState([]);"
    print "  const [historyIndex, setHistoryIndex] = useState(-1);"
    print "  const [isRecordingHistory, setIsRecordingHistory] = useState(true);"
    next
}
{print}
' PDFEditorAllTools_Complete.js > temp.js && mv temp.js PDFEditorAllTools_Complete.js

echo "Fixed history state declarations"

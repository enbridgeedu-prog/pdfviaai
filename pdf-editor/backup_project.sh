#!/bin/bash
# PDF Editor Project Backup Script
# Usage: ./backup_project.sh [backup-name]

set -e  # Exit on error

PROJECT_DIR="$HOME/pdfviaai/pdf-editor"
BACKUP_ROOT="$PROJECT_DIR/project_backups"

# Create backup name
if [ -n "$1" ]; then
    BACKUP_NAME="$1"
else
    BACKUP_NAME="backup_$(date +"%Y%m%d_%H%M%S")"
fi

BACKUP_DIR="$BACKUP_ROOT/$BACKUP_NAME"

echo "📦 Creating project backup: $BACKUP_NAME"
echo "========================================"

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Backup all important files (excluding node_modules, build, etc.)
echo "📁 Backing up project files..."

# 1. Backup source code
echo "  📝 Source files..."
mkdir -p "$BACKUP_DIR/src"
cp -r src/* "$BACKUP_DIR/src/" 2>/dev/null || true

# 2. Backup config files
echo "  ⚙️  Configuration files..."
cp package.json package-lock.json "$BACKUP_DIR/" 2>/dev/null || true
cp -r public/* "$BACKUP_DIR/public/" 2>/dev/null || true

# 3. Backup important root files
echo "  📄 Documentation..."
cp README.md "$BACKUP_DIR/" 2>/dev/null || true
cp .gitignore "$BACKUP_DIR/" 2>/dev/null || true

# 4. Create backup info file
cat > "$BACKUP_DIR/BACKUP_INFO.txt" << INFO
PDF EDITOR PROJECT BACKUP
=========================
Backup Name: $BACKUP_NAME
Created: $(date)
Project: PDFviaAI Editor
Location: $PROJECT_DIR

CONTENTS:
- src/ (Source code)
- package.json (Dependencies)
- public/ (Static files)
- Backup info (this file)

RESTORE INSTRUCTIONS:
1. Stop any running servers (Ctrl+C)
2. Run: cd ~/pdfviaai/pdf-editor
3. Run: ./restore_project.sh $BACKUP_NAME

OR manually:
1. Copy files from $BACKUP_DIR to project root
2. Run: npm install

FILE COUNT:
$(find "$BACKUP_DIR" -type f | wc -l) files backed up
INFO

echo ""
echo "✅ BACKUP COMPLETE!"
echo "📁 Location: $BACKUP_DIR"
echo "📊 Files backed up: $(find "$BACKUP_DIR" -type f | wc -l)"
echo ""
echo "📝 Backup info:"
echo "---------------"
cat "$BACKUP_DIR/BACKUP_INFO.txt" | grep -E "(Backup Name:|Created:|FILE COUNT:)"
echo ""
echo "🚀 To restore: ./restore_project.sh $BACKUP_NAME"

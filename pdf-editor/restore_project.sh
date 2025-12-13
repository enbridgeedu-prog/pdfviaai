#!/bin/bash
# PDF Editor Project Restore Script
# Usage: ./restore_project.sh [backup-name]

set -e  # Exit on error

PROJECT_DIR="$HOME/pdfviaai/pdf-editor"
BACKUP_ROOT="$PROJECT_DIR/project_backups"

# Check if backups exist
if [ ! -d "$BACKUP_ROOT" ] || [ -z "$(ls -A "$BACKUP_ROOT" 2>/dev/null)" ]; then
    echo "❌ No backups found in: $BACKUP_ROOT"
    echo "   Run ./backup_project.sh first to create a backup."
    exit 1
fi

# List available backups
echo "📚 Available Backups:"
echo "====================="
BACKUPS=($(ls -1t "$BACKUP_ROOT"))
for i in "${!BACKUPS[@]}"; do
    echo "  $((i+1)). ${BACKUPS[$i]}"
done

# Get backup name
if [ -n "$1" ]; then
    BACKUP_NAME="$1"
else
    echo ""
    read -p "📝 Enter backup number or name (default: latest): " INPUT
    
    if [ -z "$INPUT" ]; then
        BACKUP_NAME="${BACKUPS[0]}"
    elif [[ "$INPUT" =~ ^[0-9]+$ ]] && [ "$INPUT" -le "${#BACKUPS[@]}" ]; then
        BACKUP_NAME="${BACKUPS[$((INPUT-1))]}"
    else
        BACKUP_NAME="$INPUT"
    fi
fi

BACKUP_DIR="$BACKUP_ROOT/$BACKUP_NAME"

# Check if backup exists
if [ ! -d "$BACKUP_DIR" ]; then
    echo "❌ Backup not found: $BACKUP_NAME"
    echo "   Available backups: ${BACKUPS[*]}"
    exit 1
fi

echo ""
echo "🔄 RESTORING FROM BACKUP: $BACKUP_NAME"
echo "========================================"

# Show backup info
if [ -f "$BACKUP_DIR/BACKUP_INFO.txt" ]; then
    echo "📋 Backup info:"
    grep -E "(Created:|FILE COUNT:)" "$BACKUP_DIR/BACKUP_INFO.txt"
fi

# Safety check - ask for confirmation
echo ""
read -p "⚠️  This will overwrite current files. Continue? (y/N): " CONFIRM
if [[ ! "$CONFIRM" =~ ^[Yy]$ ]]; then
    echo "❌ Restore cancelled."
    exit 0
fi

# Create current state backup (just in case)
CURRENT_BACKUP="$BACKUP_ROOT/current_before_restore_$(date +%s)"
echo "💾 Creating backup of current state..."
mkdir -p "$CURRENT_BACKUP"
cp -r src package.json package-lock.json public "$CURRENT_BACKUP/" 2>/dev/null || true

echo "📁 Restoring files..."

# 1. Restore source code
echo "  📝 Source files..."
rm -rf src 2>/dev/null || true
cp -r "$BACKUP_DIR/src" .

# 2. Restore config files
echo "  ⚙️  Configuration files..."
cp "$BACKUP_DIR/package.json" . 2>/dev/null || true
cp "$BACKUP_DIR/package-lock.json" . 2>/dev/null || true

# 3. Restore public files
if [ -d "$BACKUP_DIR/public" ]; then
    echo "  🌐 Public files..."
    rm -rf public 2>/dev/null || true
    cp -r "$BACKUP_DIR/public" .
fi

# 4. Restore other files
echo "  📄 Other files..."
cp "$BACKUP_DIR/README.md" . 2>/dev/null || true
cp "$BACKUP_DIR/.gitignore" . 2>/dev/null || true

echo ""
echo "✅ RESTORE COMPLETE!"
echo "📁 Restored from: $BACKUP_DIR"
echo "💾 Current state backed up to: $CURRENT_BACKUP"
echo ""
echo "📋 Next steps:"
echo "   1. Check restored files: ls -la src/components/"
echo "   2. Install dependencies if needed: npm install"
echo "   3. Start the app: npm start"
echo ""
echo "🔧 Quick verification:"
echo "   File count in src/components/: $(find src/components -type f 2>/dev/null | wc -l)"
echo "   Main file size: $(wc -l < src/components/PDFEditorAllTools_Complete.js 2>/dev/null || echo "0") lines"

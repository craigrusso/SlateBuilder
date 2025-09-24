#!/bin/bash

# Build Distribution Package for Slate Builder Extension
# Creates a clean, portable CEP extension ready for distribution

set -e  # Exit on any error

DIST_NAME="SlateBuilder-CEP-Extension"
DIST_DIR="distribution"
VERSION=$(date +"%Y.%m.%d")

echo "🚀 Building Distribution Package: $DIST_NAME v$VERSION"

# Clean up old distribution
rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR/$DIST_NAME"

# Build the extension first
echo "🔨 Building extension..."
./build_cep.sh

# Copy built extension to distribution
echo "📦 Packaging extension..."
cp -r dist/com.slatebuilder.panel "$DIST_DIR/$DIST_NAME/"

# Create installation instructions
cat > "$DIST_DIR/$DIST_NAME/INSTALL.md" << 'EOF'
# Slate Builder CEP Extension - Installation

## Requirements
- Adobe Premiere Pro 2023 or later
- CEP debugging enabled (see below)

## Installation Steps

### 1. Enable CEP Debugging
Run this command in Terminal/Command Prompt:

**macOS:**
```bash
defaults write com.adobe.CSXS.11 PlayerDebugMode 1
```

**Windows:**
```cmd
regedit
# Navigate to: HKEY_CURRENT_USER\Software\Adobe\CSXS.11
# Create DWORD "PlayerDebugMode" with value 1
```

### 2. Install Extension

**macOS:**
Copy `com.slatebuilder.panel` folder to:
```
~/Library/Application Support/Adobe/CEP/extensions/
```

**Windows:**
Copy `com.slatebuilder.panel` folder to:
```
C:\Program Files (x86)\Common Files\Adobe\CEP\extensions\
```

### 3. Restart Premiere Pro
Close and reopen Premiere Pro, then open the Slate Builder panel from:
`Window > Extensions > Slate Builder`

## Usage
1. Create or open a Premiere Pro project
2. Open the Slate Builder extension panel
3. Import CSV data or enter slate information
4. Click "Build Slates" to generate timeline content

## Troubleshooting
- Ensure CEP debugging is enabled
- Check that all files are in the correct extension folder
- Restart Premiere Pro after installation
- Check Premiere Pro console for error messages

## Files Included
- `panel.html` - Extension UI
- `panel-bundled.js` - Main functionality (generated from modular source)
- `jsx/` - Premiere Pro automation scripts
- `BLACK.png` - Black video source
- `tone.wav` - Audio tone source
- `mogrt/` - Motion Graphics templates
EOF

# Create version info
cat > "$DIST_DIR/$DIST_NAME/VERSION.txt" << EOF
Slate Builder CEP Extension
Version: $VERSION
Build Date: $(date)
Architecture: Modular (300-line rule compliant)

Source Files Under 300 Lines:
- csvService.js (119 lines)
- uiService.js (91 lines) 
- previewService.js (109 lines)
- jsxLoader.js (138 lines)
- slateBuilder.js (224 lines)
- init.js (34 lines)

Total: 715 lines across 6 modules (avg 119 lines each)
EOF

# Create README
cat > "$DIST_DIR/$DIST_NAME/README.md" << 'EOF'
# Slate Builder CEP Extension

Professional broadcast slate generation tool for Adobe Premiere Pro.

## Features
- CSV import for batch slate creation
- Professional broadcast-style slate layouts
- Automatic BLACK.png and tone.wav insertion
- Timeline positioning and timing control
- Clean, modular codebase (300-line rule compliant)

## Quick Start
1. Follow installation instructions in `INSTALL.md`
2. Open Premiere Pro and load the Slate Builder panel
3. Import your slate data via CSV or manual entry
4. Click "Build Slates" to generate timeline content

## Technical Details
- Built with modular architecture (all source files under 300 lines)
- Cross-platform path resolution for portable installation
- Automatic asset discovery and import
- Professional broadcast industry standards

For installation help, see `INSTALL.md`
EOF

# Create ZIP package
echo "📦 Creating ZIP package..."
cd "$DIST_DIR"
zip -r "$DIST_NAME-v$VERSION.zip" "$DIST_NAME/"
cd ..

# Create file listing
echo "📋 Creating file listing..."
find "$DIST_DIR/$DIST_NAME" -type f | sort > "$DIST_DIR/$DIST_NAME-FILES.txt"

echo "✅ Distribution package created!"
echo "📁 Location: $(pwd)/$DIST_DIR/"
echo "📦 Package: $DIST_NAME-v$VERSION.zip"
echo ""
echo "Distribution includes:"
echo "- Complete CEP extension"
echo "- Installation instructions"
echo "- Cross-platform compatibility"
echo "- All required assets (BLACK.png, tone.wav, MOGRTs)"
echo ""
echo "Ready for distribution to other users!"
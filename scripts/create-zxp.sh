#!/bin/bash

# Create ZXP Package for Slate Builder Extension (no CEP debug mode required)

set -e

echo "📦 Creating ZXP Package (No CEP Debugging Required)"

# Resolve ZXPSignCmd binary (prefer local copy so we can work offline)
ZXPSIGNCMD_BIN="${ZXPSIGNCMD_BIN:-}"

if [ -z "$ZXPSIGNCMD_BIN" ]; then
    if [ -x "./ZXPSignCmd" ]; then
        ZXPSIGNCMD_BIN="$(pwd)/ZXPSignCmd"
    elif [ -x "tools/ZXPSignCmd" ]; then
        ZXPSIGNCMD_BIN="$(pwd)/tools/ZXPSignCmd"
    else
        ZXPSIGNCMD_BIN="$(command -v ZXPSignCmd 2>/dev/null || true)"
    fi
fi

if [ -z "$ZXPSIGNCMD_BIN" ] || [ ! -x "$ZXPSIGNCMD_BIN" ]; then
    echo "❌ ZXPSignCmd binary not found. Place it at ./ZXPSignCmd or export ZXPSIGNCMD_BIN."
    exit 1
fi

echo "🔐 Using ZXPSignCmd at: $ZXPSIGNCMD_BIN"

# Certificate configuration (provided by Craig)
CERT_FILE="SlateBuilderCert.p12"
CERT_PASSWORD="wicqij-Qokfek-soxbi3"

if [ ! -f "$CERT_FILE" ]; then
    echo "🔐 Creating self-signed certificate..."
    "$ZXPSIGNCMD_BIN" -selfSignedCert \
        "US" \
        "California" \
        "CR2 Creative" \
        "Slate Builder" \
        "$CERT_PASSWORD" \
        "$CERT_FILE"
    echo "✅ Certificate created: $CERT_FILE"
fi

# Build the CEP payload
echo "🔨 Building extension..."
./build_cep.sh

# Sign the extension
ZXP_NAME="SlateBuilder-CEP-Extension-v$(date +%Y.%m.%d).zxp"

echo "📦 Creating ZXP package..."
"$ZXPSIGNCMD_BIN" -sign \
    "dist/com.slatebuilder.panel" \
    "$ZXP_NAME" \
    "$CERT_FILE" \
    "$CERT_PASSWORD"

# Prepare distribution bundle
INSTALL_DIR="distribution-zxp"
rm -rf "$INSTALL_DIR"
mkdir -p "$INSTALL_DIR"

cp "$ZXP_NAME" "$INSTALL_DIR/"

cat <<__INSTALL__ > "$INSTALL_DIR/INSTALL.md"
# Slate Builder CEP Extension - ZXP Installation

## NO CEP DEBUGGING REQUIRED! 🎉

This ZXP package eliminates the need to enable CEP debugging mode.

## Installation Options

### Option 1: Adobe Extension Manager (Recommended)
1. Download and install Adobe Extension Manager
2. Double-click the "$ZXP_NAME" file
3. Follow the installation prompts
4. Restart Premiere Pro
5. Open Window > Extensions > Slate Builder

### Option 2: Manual ZXP Installation
**macOS:**
    # Install using Adobe's ExManCmd
    /Applications/Adobe\ Creative\ Cloud/Utils/ExManCmd --install "$ZXP_NAME"

**Windows:**
    # Install using Adobe's ExManCmd
    "C:\\Program Files (x86)\\Common Files\\Adobe\\OOBE\\PDApp\\core\\ExManCmd.exe" --install "$ZXP_NAME"

### Option 3: ZXP Installer (Third-party)
1. Download ZXP Installer from: https://zxpinstaller.com/
2. Drag and drop the .zxp file onto ZXP Installer
3. Restart Premiere Pro

## Troubleshooting
- Restart Premiere Pro after installation
- Confirm "Slate Builder" appears under Window > Extensions
- Ensure the ZXP file is not quarantined (macOS Gatekeeper)

## Uninstalling
Use Adobe Extension Manager or delete from:
- **macOS:** ~/Library/Application Support/Adobe/CEP/extensions/
- **Windows:** C:\\Program Files (x86)\\Common Files\\Adobe\\CEP\\extensions\\
__INSTALL__

cat <<__README__ > "$INSTALL_DIR/README.md"
# Slate Builder CEP Extension - ZXP Distribution

## Professional Broadcast Slate Generation for Premiere Pro

### ✅ No CEP Debugging Required
This ZXP package is properly signed and installs without enabling CEP debug mode.

### Features
- 📊 CSV import for batch slate creation
- 🎬 Broadcast-ready visual templates
- ⚫ Automatic BLACK.png and tone.wav insertion
- ⏱️ Timeline automation helpers
- 🔧 Modular codebase built for maintenance

### Quick Start
1. Install the "$ZXP_NAME" file (see INSTALL.md)
2. Restart Premiere Pro
3. Open Slate Builder from Window > Extensions
4. Import CSV data or enter slate details manually
5. Press **Build Slates** to populate the timeline

### Technical Details
- Compatible with Premiere Pro 2023+
- Self-signed certificate included in this repo
- Uses Adobe CEP runtime 12
- Tested on macOS and Windows builds

Happy slate building!
__README__

echo "✅ ZXP Package Created!"
echo "📁 Location: $(pwd)/$INSTALL_DIR/"
echo "📦 Package: $ZXP_NAME"

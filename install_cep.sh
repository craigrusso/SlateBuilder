#!/bin/bash

# Install CEP extension into Premiere Pro CEP extensions folder
# Also builds the dist output first (using build_cep.sh)

set -e

echo "🔨 Building CEP extension before install..."
bash ./build_cep.sh

EXT_ID="com.slatebuilder.panel"
SRC_DIR="$(pwd)/dist/${EXT_ID}"

if [ ! -d "$SRC_DIR" ]; then
  echo "❌ Build output not found: $SRC_DIR"
  exit 1
fi

OS_NAME="$(uname -s)"

if [[ "$OS_NAME" == "Darwin" ]]; then
  DEST_BASE="${HOME}/Library/Application Support/Adobe/CEP/extensions"
elif [[ "$OS_NAME" == "Linux" ]]; then
  DEST_BASE="${HOME}/.config/Adobe/CEP/extensions"
else
  # Windows (Git Bash/WSL): try common path
  DEST_BASE="${APPDATA}/Adobe/CEP/extensions"
fi

echo "📁 Installing to: $DEST_BASE/$EXT_ID"
mkdir -p "$DEST_BASE"
rm -rf "$DEST_BASE/$EXT_ID"
cp -R "$SRC_DIR" "$DEST_BASE/$EXT_ID"

echo "✅ Installed CEP extension to: $DEST_BASE/$EXT_ID"
echo "🔧 Enabling CEP PlayerDebugMode (CSXS 12/13) for dev..."
defaults write com.adobe.CSXS.12 PlayerDebugMode 1 || true
defaults write com.adobe.CSXS.13 PlayerDebugMode 1 || true
defaults write com.adobe.CSXS.12 LogLevel 4 || true
defaults write com.adobe.CSXS.13 LogLevel 4 || true

echo "🔓 Clearing macOS quarantine flag (if present)..."
if command -v xattr >/dev/null 2>&1; then
  xattr -rd com.apple.quarantine "$DEST_BASE/$EXT_ID" 2>/dev/null || true
fi

echo "ℹ️ If Premiere is open, restart it. Then open: Window > Extensions > Slate Builder"

#!/bin/bash

# Install CEP extension into system-level CEP folder (requires privileges)
set -e

EXT_ID="com.slatebuilder.panel"

echo "🔨 Building CEP extension before system install..."
bash ./build_cep.sh

SRC_DIR="$(pwd)/dist/${EXT_ID}"
DEST_BASE="/Library/Application Support/Adobe/CEP/extensions"
DEST_DIR="${DEST_BASE}/${EXT_ID}"

echo "📁 Installing to system folder: ${DEST_DIR}"
sudo mkdir -p "${DEST_BASE}"
sudo rm -rf "${DEST_DIR}"
sudo cp -R "${SRC_DIR}" "${DEST_DIR}"

echo "🔧 Ensuring readable permissions..."
sudo chmod -R a+rX "${DEST_DIR}"

echo "✅ System-level install complete: ${DEST_DIR}"
echo "ℹ️ Restart Premiere Pro and open Window > Extensions > Slate Builder"


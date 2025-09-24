#!/bin/bash

# Create Simple Installer Package for Slate Builder Extension
# Alternative approach that's easier for users

set -e

echo "📦 Creating Simple Installer Package"

# Build the extension first
echo "🔨 Building extension..."
./build_cep.sh

# Create installer package
INSTALLER_DIR="SlateBuilder-Installer"
rm -rf "$INSTALLER_DIR"
mkdir -p "$INSTALLER_DIR"

# Copy extension
cp -r dist/com.slatebuilder.panel "$INSTALLER_DIR/"

# Create one-click installer script for macOS
cat > "$INSTALLER_DIR/install-mac.sh" << 'EOF'
#!/bin/bash

echo "🚀 Installing Slate Builder CEP Extension..."

# Enable CEP debugging
echo "🔧 Enabling CEP debugging mode..."
defaults write com.adobe.CSXS.11 PlayerDebugMode 1

# Create CEP extensions directory if it doesn't exist
CEP_DIR="$HOME/Library/Application Support/Adobe/CEP/extensions"
mkdir -p "$CEP_DIR"

# Copy extension
echo "📋 Installing extension files..."
cp -r com.slatebuilder.panel "$CEP_DIR/"

echo "✅ Installation complete!"
echo ""
echo "Next steps:"
echo "1. Restart Adobe Premiere Pro"
echo "2. Open Window > Extensions > Slate Builder"
echo ""
echo "The extension is now ready to use!"
EOF

# Create one-click installer script for Windows
cat > "$INSTALLER_DIR/install-windows.bat" << 'EOF'
@echo off
echo Installing Slate Builder CEP Extension...

echo Enabling CEP debugging mode...
reg add HKEY_CURRENT_USER\Software\Adobe\CSXS.11 /v PlayerDebugMode /t REG_DWORD /d 1 /f

echo Creating CEP extensions directory...
set "CEP_DIR=%APPDATA%\Adobe\CEP\extensions"
if not exist "%CEP_DIR%" mkdir "%CEP_DIR%"

echo Installing extension files...
xcopy /E /I "com.slatebuilder.panel" "%CEP_DIR%\com.slatebuilder.panel"

echo.
echo Installation complete!
echo.
echo Next steps:
echo 1. Restart Adobe Premiere Pro
echo 2. Open Window ^> Extensions ^> Slate Builder
echo.
echo The extension is now ready to use!
pause
EOF

# Create universal installation instructions
cat > "$INSTALLER_DIR/README.md" << 'EOF'
# Slate Builder CEP Extension - Easy Install

## One-Click Installation

### macOS Users
1. Double-click `install-mac.sh`
2. Enter your password if prompted
3. Restart Premiere Pro
4. Find extension in Window > Extensions > Slate Builder

### Windows Users  
1. Right-click `install-windows.bat` and select "Run as Administrator"
2. Restart Premiere Pro
3. Find extension in Window > Extensions > Slate Builder

## Manual Installation (Alternative)
If the scripts don't work, copy the `com.slatebuilder.panel` folder to:

**macOS:**
```
~/Library/Application Support/Adobe/CEP/extensions/
```

**Windows:**
```
%APPDATA%\Adobe\CEP\extensions\
```

Then enable CEP debugging:

**macOS Terminal:**
```bash
defaults write com.adobe.CSXS.11 PlayerDebugMode 1
```

**Windows (Run as Admin):**
```cmd
reg add HKEY_CURRENT_USER\Software\Adobe\CSXS.11 /v PlayerDebugMode /t REG_DWORD /d 1 /f
```

## Features
- 📊 Professional broadcast slate generation
- 📁 CSV import for batch processing
- ⚫ Automatic black video and tone insertion
- ⏱️ Precise timeline positioning
- 🔧 Clean, modular architecture

## Troubleshooting
- Restart Premiere Pro completely after installation
- Check Window > Extensions menu for "Slate Builder"
- Ensure CEP debugging is enabled (scripts do this automatically)
- Extension requires Premiere Pro 2023 or later

## Usage
1. Open Premiere Pro project
2. Launch Slate Builder from Window > Extensions
3. Import CSV data or enter slate information
4. Click "Build Slates" to generate timeline content

Ready to create professional broadcast slates!
EOF

# Make scripts executable
chmod +x "$INSTALLER_DIR/install-mac.sh"

# Create ZIP package
ZIP_NAME="SlateBuilder-Easy-Install-$(date +%Y%m%d).zip"
zip -r "$ZIP_NAME" "$INSTALLER_DIR"

echo "✅ Easy Installer Created!"
echo "📁 Location: $(pwd)/$INSTALLER_DIR/"
echo "📦 ZIP Package: $ZIP_NAME"
echo ""
echo "🎯 User-Friendly Installation:"
echo "- One-click install scripts for macOS and Windows"
echo "- Automatic CEP debugging enablement"
echo "- Clear instructions included"
echo ""
echo "Users just need to:"
echo "1. Download and extract the ZIP"
echo "2. Run the install script for their platform"
echo "3. Restart Premiere Pro"
echo "4. Use the extension!"
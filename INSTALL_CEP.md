# Slate Builder CEP Installation

## Quick Setup for Shipping Premiere Pro 2025

### 1. Enable CEP Debug Mode
```bash
# Enable CEP debugging (run in Terminal)
defaults write com.adobe.CSXS.11 PlayerDebugMode 1
```

### 2. Install Extension
Copy the `dist/cep` folder to your CEP extensions directory:

**Mac:**
```bash
cp -r "/Users/craigrusso/SynologyDrive/SCRIPTS/SLATE_BUILDER_EXTENSION/dist/cep" "/Library/Application Support/Adobe/CEP/extensions/slate-builder"
```

**Windows:**
```cmd
xcopy "C:\path\to\dist\cep" "C:\Program Files (x86)\Common Files\Adobe\CEP\extensions\slate-builder" /E /I
```

### 3. Launch Premiere Pro
1. Restart Premiere Pro if it's running
2. Go to **Window → Extensions → Slate Builder**
3. The panel should appear with the modern dark interface

### 4. Test the Extension
1. Paste your slate data in the Input section:
   ```
   NAME
   EVS
   THIS IS THE SONG
   ```
2. Click **Parse** to see the preview
3. Click **Create Slates** to build in your sequence

## Troubleshooting

If the extension doesn't appear:
- Verify CEP debug mode: `defaults read com.adobe.CSXS.11 PlayerDebugMode` (should return 1)
- Check Console.app for CEP errors
- Ensure Premiere Pro version is 2025 (25.0.0+)

## Features
✅ Modern dark UI with scrolling
✅ Font and color controls  
✅ Live typography preview
✅ TXT/CSV input parsing
✅ Professional slate timing (first at 00:59:50:00)
✅ Undo functionality
✅ Native text layers in Premiere Pro
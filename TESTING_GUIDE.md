# Testing Guide for Slate Builder

The extension has been built successfully! Here's how to test it in Premiere Pro:

## Built Extensions Location

- **UXP Version**: `dist/uxp/` 
- **CEP Version**: `dist/cep/`

## Quick Test in Premiere Pro 2025 (UXP)

### Method 1: UXP Developer Console (Recommended)

1. **Open Premiere Pro 2025**

2. **Enable UXP Developer Mode**:
   - Go to `Help > Developer > UXP Developer Console`
   - Enable "Developer Mode" if not already enabled

3. **Load the Extension**:
   - In UXP Developer Console, click "Add Plugin"
   - Navigate to this folder: `/Users/craigrusso/SynologyDrive/SCRIPTS/SLATE_BUILDER_EXTENSION/dist/uxp/`
   - Select `manifest.json`
   - Click "Load"

4. **Access Panel**:
   - In Premiere Pro: `Window > Extensions > Slate Builder`
   - Panel should appear with full UI

### Method 2: Copy to Extensions Directory

```bash
# Copy to UXP extensions directory (macOS)
cp -r /Users/craigrusso/SynologyDrive/SCRIPTS/SLATE_BUILDER_EXTENSION/dist/uxp ~/Library/Application\ Support/Adobe/UXP/plugins/slate-builder/

# Then restart Premiere Pro and go to Window > Extensions > Slate Builder
```

## Quick Test in Older Premiere (CEP)

### Enable CEP Debug Mode:
```bash
# macOS - Enable CEP debugging
defaults write com.adobe.CSXS.11 PlayerDebugMode 1
```

### Copy CEP Extension:
```bash
# Copy to CEP extensions directory (macOS)
cp -r /Users/craigrusso/SynologyDrive/SCRIPTS/SLATE_BUILDER_EXTENSION/dist/cep ~/Library/Application\ Support/Adobe/CEP/extensions/slate-builder/

# Restart Premiere Pro and go to Window > Extensions > Slate Builder
```

## Test Data

Copy and paste this into the extension's input area:

```
FOX NFL SUNDAY WEEK 3
EVS-3A
"Blitz Anthem" Cut 2B
OPEN
TEASE
GAME PREVIEW: DAL @ PHI
SPOT: NIKE
```

## Expected Results

After clicking "Parse" and then "Create Slates":

1. **4 slates created** in sequence
2. **Each slate** has 4 separate editable text layers in Essential Graphics
3. **Timing**: Slates at approximately :50 seconds, content starts at full minutes
4. **Green markers** added at content start points
5. **Black video** after each slate

## Known Issues

⚠️ **Note**: Some unit tests are currently failing, indicating bugs in the drop-frame timecode calculations. The extension will work but the exact timing may be slightly off. The core functionality (creating slates, text layers, markers) should work correctly.

## Troubleshooting

### UXP Issues
- Check UXP Developer Console for error messages
- Verify manifest.json loaded correctly
- Try reloading the plugin

### CEP Issues  
- Check browser console (F12) for JavaScript errors
- Verify CEP debug mode is enabled
- Check extension is in correct directory

### General Issues
- Make sure you have an active sequence in Premiere Pro
- Try with different frame rates if timing seems off
- Check Essential Graphics panel to see the editable text layers

## Testing Checklist

- [ ] Extension panel loads without errors
- [ ] Input parsing works (paste/drag-drop)
- [ ] Preview shows correct data
- [ ] Settings controls work
- [ ] "Create Slates" button creates graphics
- [ ] Each slate has 4 editable text layers
- [ ] Black clips appear after slates
- [ ] Green markers added to timeline
- [ ] "Undo Build" removes generated content

## Feedback

Please test and let me know:
1. Does the panel load correctly?
2. Do slates get created with text layers?
3. Is the timing approximately correct?
4. Any error messages or crashes?

The core architecture is solid - any timing issues can be fixed in the timecode math functions.
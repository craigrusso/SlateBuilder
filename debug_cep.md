# CEP Extension Debug Guide

## Current Status
✅ CEP debug mode enabled for all CSXS versions (10-20)
✅ Extension installed at: `~/Library/Application Support/Adobe/CEP/extensions/com.slatebuilder.panel/`
✅ Manifest updated with correct ExtensionBundleId and wide version range
✅ Folder name matches ExtensionBundleId exactly

## Testing Steps

1. **Restart Premiere Pro** (required after enabling debug mode)

2. **Check for extension in menu**:
   - Go to `Window > Extensions > Slate Builder`

3. **If extension doesn't appear**:
   - Press `Cmd+Opt+Shift+D` to open Chrome DevTools
   - Check Console for errors
   - Look for CEP logs at: `~/Library/Logs/CEP/`

4. **Test basic functionality**:
   - The panel should show "Panel loaded." when it opens
   - Use the test button to verify JSX bridge is working

## Debug Commands

```bash
# Check if debug mode is enabled
defaults read com.adobe.CSXS.10 PlayerDebugMode
# Should return: 1

# View extension files
ls -la ~/Library/Application\ Support/Adobe/CEP/extensions/com.slatebuilder.panel/

# Check logs
ls -la ~/Library/Logs/CEP/
tail -f ~/Library/Logs/CEP/CEP*-PPro.log
```

## Common Issues

1. **Extension not in menu**: Folder name must exactly match ExtensionBundleId
2. **Panel won't open**: Check manifest.xml syntax and host version range
3. **JS errors**: Open DevTools with Cmd+Opt+Shift+D
4. **JSX bridge not working**: Check ScriptPath in manifest and JSX files

## Current Extension ID
- ExtensionBundleId: `com.slatebuilder.panel`
- Folder name: `com.slatebuilder.panel` ✅
- Menu name: `Slate Builder`
# 🚨 CLEAR CACHE AND RELOAD EXTENSION

## The Issue
Premiere Pro is caching the old extension version. The nuclear option is deployed but Premiere Pro is still running the old code.

## STEPS TO CLEAR CACHE:

### 1. Close Premiere Pro Completely
- Close all Premiere Pro windows
- Quit the application entirely

### 2. Clear CEP Extension Cache
Run these commands in Terminal:

```bash
# Clear CEP cache folders
rm -rf ~/Library/Caches/com.adobe.CSXS.12*
rm -rf ~/Library/Caches/com.adobe.CSXS.11*
rm -rf ~/Library/Caches/com.adobe.CSXS.10*

# Clear Premiere Pro cache
rm -rf ~/Library/Caches/com.adobe.PremierePro.25*
rm -rf ~/Library/Caches/com.adobe.PremierePro.24*
```

### 3. Restart Premiere Pro
- Launch Premiere Pro fresh
- Open Window > Extensions > Slate Builder
- The extension should now load the NEW version with nuclear option

### 4. Test the Nuclear Option
1. Type "test" in input field → should work (shows JSX connection)
2. Type "hello" in input field → should now work with nuclear injection
3. Use your CSV data → should finally parse correctly

## What You Should See in Extension:
After cache clearing, when you click Parse Data, you should see in the extension's message area:
- First attempt: "parseInput function not available" 
- Then: Nuclear option kicks in and function gets injected
- Finally: "Parsed X slates successfully"

The nuclear option is deployed - Premiere Pro just needs to stop using the cached old version!
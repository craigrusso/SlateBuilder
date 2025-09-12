# Slate Builder Installation Guide

## Overview

The Slate Builder extension comes in two versions:
1. **UXP Version** - Primary implementation for Premiere Pro 2025+
2. **CEP Version** - Fallback for older versions or when UXP APIs are limited

## Prerequisites

- Adobe Premiere Pro 2025 (for UXP) or 2020+ (for CEP)
- Node.js 16+ (for development)
- After Effects (to create custom mogrt templates)

## Development Setup

1. **Clone and install dependencies**:
   ```bash
   git clone <repository-url>
   cd premiere-slate-builder
   make setup
   ```

2. **Build the extension**:
   ```bash
   make build
   ```

3. **Run tests**:
   ```bash
   make test
   ```

## UXP Installation (Premiere Pro 2025+)

### Method 1: Developer Mode

1. **Enable UXP Developer Mode**:
   - Open Premiere Pro
   - Go to Help > Developer > UXP Developer Console
   - Enable "Developer Mode"

2. **Load extension**:
   - In UXP Developer Console, click "Add Plugin"
   - Navigate to `premiere-slate-builder/uxp/` folder
   - Select `manifest.json`
   - Click "Load"

3. **Access panel**:
   - Window > Extensions > Slate Builder

### Method 2: Production Installation

1. **Package extension**:
   ```bash
   make package
   ```

2. **Install UXP package**:
   - Use Adobe's UXP extension installer
   - Or copy to UXP extensions directory:
     ```bash
     # macOS
     cp -r dist/uxp/ ~/Library/Application\ Support/Adobe/UXP/plugins/slate-builder/
     
     # Windows
     copy dist\\uxp\\ %APPDATA%\\Adobe\\UXP\\plugins\\slate-builder\\
     ```

## CEP Installation (Premiere Pro 2020+)

### Method 1: Developer Mode

1. **Enable CEP debugging**:
   ```bash
   # macOS
   defaults write com.adobe.CSXS.11 PlayerDebugMode 1
   
   # Windows (run as administrator)
   reg add HKCU\Software\Adobe\CSXS.11 /v PlayerDebugMode /t REG_DWORD /d 1
   ```

2. **Copy extension**:
   ```bash
   # macOS
   cp -r cep-fallback/ ~/Library/Application\ Support/Adobe/CEP/extensions/slate-builder/
   
   # Windows
   copy cep-fallback\\ %APPDATA%\\Adobe\\CEP\\extensions\\slate-builder\\
   ```

3. **Access panel**:
   - Window > Extensions > Slate Builder

### Method 2: ZXP Package

1. **Create ZXP package** (requires Adobe ZXPSignCmd):
   ```bash
   ZXPSignCmd -sign cep-fallback/ slate-builder.zxp certificate.p12 password
   ```

2. **Install with Extension Manager**:
   - Use Adobe Extension Manager CC
   - Or ExManCmd command line tool

## Mogrt Template Setup

The extension requires a mogrt template with four text layers for fallback scenarios.

1. **Create template in After Effects** (see `/resources/mogrts/README.md`)
2. **Export as** `slate4layer.mogrt`
3. **Place in** `resources/mogrts/` directory

Required text parameters:
- "Project Name" - Project name text
- "EVS Name" - EVS designation text  
- "Music Cut" - Music track text
- "Slate Title" - Individual slate title text

## Verification

### Test UXP Installation

1. Open Premiere Pro
2. Window > Extensions > Slate Builder
3. Panel should load with full UI
4. Test with sample input:
   ```
   FOX NFL SUNDAY WEEK 3
   EVS-3A
   "Blitz Anthem" Cut 2B
   OPEN
   TEASE
   GAME PREVIEW: DAL @ PHI
   ```

### Test CEP Installation

1. Open Premiere Pro  
2. Window > Extensions > Slate Builder
3. Should see "CEP Fallback Mode" in panel header
4. Test with same sample input

### Expected Results

- **4 slates created** at 00:59:50:00, 01:00:50:00, 01:01:50:00, 01:02:50:00
- **5s black after each slate**
- **Green markers** at 01:00:00:00, 01:01:00:00, 01:02:00:00, 01:03:00:00
- **Each slate has 4 editable text layers** in Essential Graphics

## Troubleshooting

### UXP Issues

**Panel won't load**:
- Check UXP Developer Console for errors
- Verify manifest.json syntax
- Ensure file permissions are correct

**Native text creation fails**:
- Extension will attempt mogrt fallback
- Check console for "mogrt fallback" message
- Ensure mogrt template exists and is valid

### CEP Issues

**Panel not visible**:
- Verify CEP debug mode is enabled
- Check extension is in correct CEP directory
- Restart Premiere Pro

**ExtendScript errors**:
- Check Browser Console (F12) for JavaScript errors
- Verify jsx files are properly formatted
- Check ExtendScript Toolkit for syntax errors

**Mogrt not found**:
- Ensure `slate4layer.mogrt` exists in resources/mogrts/
- Check file paths in ExtendScript
- Verify mogrt has required text parameters

### General Issues

**Timecode math errors**:
- Verify sequence frame rate matches extension settings
- Check drop-frame vs non-drop frame settings
- Ensure timecode format is valid

**Build errors**:
- Run `npm install` to update dependencies
- Check Node.js version (16+ required)
- Run `make validate` to check all requirements

## Development Tips

1. **Live reload** during development:
   ```bash
   make dev
   ```

2. **Line count enforcement**:
   - All files must be <300 lines
   - Run `make line-count` to check
   - Split large files into modules

3. **Testing**:
   - Unit tests cover timecode math and parsing
   - Integration tests verify slate positioning
   - Run `make test` before committing

4. **Debugging**:
   - UXP: Use Chrome DevTools via UXP Developer Console
   - CEP: Use browser F12 developer tools
   - ExtendScript: Use ExtendScript Toolkit or $.writeln()

## Support

For issues, feature requests, or contributions:
- Check existing GitHub issues
- Create new issue with reproduction steps
- Include Premiere Pro version and extension mode (UXP/CEP)
- Attach sample input data if relevant
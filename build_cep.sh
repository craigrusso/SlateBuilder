#!/bin/bash

# Build script for CEP Extension
# Syncs source files to dist folder for testing

set -e  # Exit on any error

echo "🔨 Building CEP Extension..."

# Create dist directory structure if it doesn't exist
mkdir -p dist/com.slatebuilder.panel/jsx
mkdir -p dist/com.slatebuilder.panel/js
mkdir -p dist/com.slatebuilder.panel/lib
mkdir -p dist/com.slatebuilder.panel/CSXS
mkdir -p dist/com.slatebuilder.panel/mogrt

# Build browser bundle from modular source files
echo "🔨 Building browser bundle..."
if [ -f "scripts/build-browser-bundle.js" ]; then
    node scripts/build-browser-bundle.js
    echo "✅ Browser bundle built from modular files"
else
    echo "⚠️ Browser bundle script not found, using existing bundle"
fi

# Copy main files
echo "📋 Copying main files..."
cp com.slatebuilder.panel/panel.html dist/com.slatebuilder.panel/
cp com.slatebuilder.panel/panel-bundled.js dist/com.slatebuilder.panel/

# Copy JSX files
echo "📋 Copying JSX files..."
cp com.slatebuilder.panel/jsx/*.jsx dist/com.slatebuilder.panel/jsx/

# Copy JSX include files
echo "📋 Copying JSX include files..."
if [ -d "com.slatebuilder.panel/jsx/parts" ]; then
    mkdir -p dist/com.slatebuilder.panel/jsx/parts
    cp com.slatebuilder.panel/jsx/parts/*.jsxinc dist/com.slatebuilder.panel/jsx/parts/
    echo "✅ JSX include files copied"
else
    echo "⚠️ JSX parts directory not found"
fi

# Copy JS files  
echo "📋 Copying JS files..."
cp com.slatebuilder.panel/js/*.js dist/com.slatebuilder.panel/js/

# Copy lib files
echo "📋 Copying lib files..."
if [ -d "com.slatebuilder.panel/lib" ]; then
    cp com.slatebuilder.panel/lib/*.js dist/com.slatebuilder.panel/lib/
fi

# Copy manifest
echo "📋 Copying manifest..."
cp com.slatebuilder.panel/CSXS/manifest.xml dist/com.slatebuilder.panel/CSXS/

# Copy MOGRT templates
echo "📋 Copying MOGRT templates..."
if [ -f "AE_SLATES/BLANK_SLATE.mogrt" ]; then
    cp AE_SLATES/BLANK_SLATE.mogrt dist/com.slatebuilder.panel/mogrt/
    echo "✅ MOGRT template included"
else
    echo "⚠️ MOGRT template not found at AE_SLATES/BLANK_SLATE.mogrt"
fi

# Copy tone audio file
echo "📋 Copying tone audio..."
if [ -f "com.slatebuilder.panel/tone.wav" ]; then
    cp com.slatebuilder.panel/tone.wav dist/com.slatebuilder.panel/
    echo "✅ tone.wav included"
elif [ -f "AE_SLATES/tone.wav" ]; then
    cp AE_SLATES/tone.wav dist/com.slatebuilder.panel/
    echo "✅ tone.wav included from AE_SLATES"
else
    echo "⚠️ tone.wav not found in com.slatebuilder.panel/ or AE_SLATES/"
fi

# Copy BLACK.png file  
echo "📋 Copying BLACK.png..."
if [ -f "AE_SLATES/BLACK.png" ]; then
    cp AE_SLATES/BLACK.png dist/com.slatebuilder.panel/
    echo "✅ BLACK.png included"
else
    echo "⚠️ BLACK.png not found at AE_SLATES/BLACK.png"
fi

# Copy test data files if they exist
if [ -f dist/com.slatebuilder.panel/test_data.csv ]; then
    echo "✅ Test data already exists"
else 
    echo "📋 Creating test data..."
    cat > dist/com.slatebuilder.panel/test_data.csv << 'EOF'
DATE,MATCHUP,DESCRIPTION,EVS,MUSIC
9/12/2025,Team A vs Team B,Opening Segment,EVS1,MusicTrack1
9/13/2025,Team E vs Team F,Closing Segment,EVS3,MusicTrack3
9/14/2025,Team G vs Team H,Middle Segment,EVS2,MusicTrack2
EOF
fi

# Verify critical files exist
echo "🔍 Verifying build..."
critical_files=(
    "dist/com.slatebuilder.panel/panel.html"
    "dist/com.slatebuilder.panel/panel-bundled.js"
    "dist/com.slatebuilder.panel/jsx/parseInput.jsx"
    "dist/com.slatebuilder.panel/jsx/utils.jsx"
    "dist/com.slatebuilder.panel/js/JSXBridge.js"
    "dist/com.slatebuilder.panel/CSXS/manifest.xml"
)

for file in "${critical_files[@]}"; do
    if [ -f "$file" ]; then
        echo "✅ $file"
    else
        echo "❌ Missing: $file"
        exit 1
    fi
done

echo "✅ CEP Extension build complete!"
echo "📁 Extension location: $(pwd)/dist/com.slatebuilder.panel"
echo ""
echo "Next steps:"
echo "1. Load extension in Premiere Pro from the dist folder"
echo "2. Open the extension panel"
echo "3. Test the Parse Data button"
echo ""
echo "For debugging, open: $(pwd)/test_parser.html"
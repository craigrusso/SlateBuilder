# Mogrt Template Creation Guide

This directory should contain the `slate4layer.mogrt` template used as fallback when UXP native text creation isn't available.

## Creating the Template

1. **Open After Effects** and create a new composition:
   - Resolution: 1920×1080 (HD) or 3840×2160 (4K)
   - Duration: 10 seconds
   - Frame rate: Match your target frame rate (typically 29.97fps)

2. **Create the background layer**:
   - Create a solid layer, full composition size
   - Color: #1E1E1E (dark gray)
   - Name: "Background"

3. **Create text layers** (from bottom to top in layer stack):
   - **Layer 1 - Project Name**:
     - Font: Inter Bold (or Arial Bold)
     - Size: 130px (1080p) / 260px (4K)  
     - Color: White (#FFFFFF)
     - Position: Center horizontally, upper portion vertically
     - Name: "Project Name"

   - **Layer 2 - EVS Name**:
     - Font: Inter Semibold (or Arial Bold)
     - Size: 110px (1080p) / 220px (4K)
     - Color: White (#FFFFFF)
     - Position: Center, below project name
     - Name: "EVS Name"

   - **Layer 3 - Music Cut**:
     - Font: Inter Regular (or Arial Regular)  
     - Size: 90px (1080p) / 180px (4K)
     - Color: White (#FFFFFF)
     - Position: Center, below EVS name
     - Name: "Music Cut"

   - **Layer 4 - Slate Title**:
     - Font: Inter Bold (or Arial Bold)
     - Size: 150px (1080p) / 300px (4K)
     - Color: White (#FFFFFF)
     - Position: Center, bottom portion (most prominent)
     - Name: "Slate Title"

4. **Configure Essential Graphics**:
   - Open Window > Essential Graphics
   - Select each text layer and click "Add to Essential Graphics"
   - Ensure the following properties are exposed:
     - "Project Name" → Source Text
     - "EVS Name" → Source Text  
     - "Music Cut" → Source Text
     - "Slate Title" → Source Text

5. **Optional - Expose styling controls**:
   - Font Family (dropdown)
   - Text Color (color picker)  
   - Background Color (color picker)
   - Font sizes for each layer

6. **Export the template**:
   - In Essential Graphics panel, click "Export Motion Graphics Template"
   - Save as `slate4layer.mogrt` in this directory
   - Set category: "Text"
   - Add description: "Four-layer slate template for Premiere Slate Builder"

## Template Requirements

The exported .mogrt must have these exact parameter names for the ExtendScript to find them:

- **Project Name** - Source text for project name
- **EVS Name** - Source text for EVS name  
- **Music Cut** - Source text for music cut
- **Slate Title** - Source text for slate title

Optional styling parameters:
- **Font Family** - Font dropdown
- **Text Color** - Text color picker
- **Background Color** - Background color picker

## Testing the Template

1. Import the .mogrt into Premiere Pro
2. Drag to timeline and check Essential Graphics panel
3. Verify all text fields are editable
4. Test that CEP fallback can set text values programmatically

## Template Variations

You can create additional templates for different aspect ratios:
- `slate4layer_16x9.mogrt` - 16:9 aspect ratio  
- `slate4layer_4x3.mogrt` - 4:3 aspect ratio
- `slate4layer_vertical.mogrt` - Vertical/mobile format

The ExtendScript will fall back to `slate4layer.mogrt` by default.
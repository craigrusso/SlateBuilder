// === modular includes; add files incrementally as you carve helpers ===
#include "./parts/90_utils.jsxinc"
#include "./parts/02_sequence.jsxinc"
#include "./parts/01_timecode.jsxinc"
#include "./parts/10_media.jsxinc"
#include "./parts/13_simple_imports.jsxinc"
#include "./parts/20_mogrt.jsxinc"
#include "./parts/30_graphics.jsxinc"
#include "./parts/40_slates.jsxinc"

var slateBuilderMetadata = "X-SlateBuilder";
var builtClips = [];
var cachedMogrtPath = null;
var gExtensionPath = null; // Global to store path from panel
var cachedBarsAndToneItem = null;
var barsAndToneMissingLogged = false;
var cachedBlackVideoItem = null; // Reset cache to force regeneration
var blackImportAttempted = false; // Track if we've already tried importing BLACK.png
var blackVideoMissingLogged = false;

var qeDomEnabled = false;
var cachedExtensionPath = null;

failsafeLog("buildSlates.jsx script loaded.");

















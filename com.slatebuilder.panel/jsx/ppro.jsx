// Premiere Pro ExtendScript for Slate Builder
// CEP Fallback Implementation

function buildSlates(params) {
    try {
        var project = app.project;
        var activeSequence = project.activeSequence;
        
        if (!activeSequence) {
            return { success: false, error: "No active sequence found" };
        }

        // Note: app.beginUndoGroup is not supported in Premiere Pro ExtendScript

        var slatesCreated = 0;
        var videoTrack = activeSequence.videoTracks[0];
        
        if (!videoTrack) {
            throw new Error("No video track found in sequence");
        }

        for (var i = 0; i < params.slateSpecs.length; i++) {
            var spec = params.slateSpecs[i];
            
            try {
                createSlateClip(activeSequence, videoTrack, spec, params.parsedData, params.settings);
                createBlackClip(activeSequence, videoTrack, spec, params.settings);
                addContentMarker(activeSequence, spec);
                slatesCreated++;
                
            } catch (slateError) {
                $.writeln("Failed to create slate " + (i + 1) + ": " + slateError.message);
            }
        }

        // Note: app.endUndoGroup is not supported in Premiere Pro ExtendScript

        return {
            success: true,
            slatesCreated: slatesCreated,
            message: "Created " + slatesCreated + " slates"
        };

    } catch (error) {
        // Note: Undo group management is not supported in Premiere Pro ExtendScript
        return {
            success: false,
            error: error.message || "Unknown error occurred"
        };
    }
}

function createSlateClip(sequence, videoTrack, spec, parsedData, settings) {
    try {
        var mogrtPath = getMogrtTemplatePath();
        
        if (!existsFile(mogrtPath)) {
            throw new Error("Mogrt template not found at: " + mogrtPath);
        }

        var templateItem = null;
        if (typeof findMogrtItem === 'function') {
            templateItem = findMogrtItem(mogrtPath);
        }
        if (!templateItem) {
            templateItem = importMogrtDirect(mogrtPath);
        }
        if (!templateItem) {
            throw new Error("Failed to import mogrt template");
        }

        var slateStart = timecodeToTicks(spec.timecode, sequence);
        var slateEnd = slateStart + secondsToTicks(spec.slateDuration);
        
        var newClip = videoTrack.insertClip(templateItem, slateStart);
        
        // Handle MOGRT duration override - force proper end time regardless of source duration
        try {
            // Set project item in/out points before timeline insertion to override AE duration
            if (templateItem.setInPoint && templateItem.setOutPoint) {
                $.writeln("Setting MOGRT source duration to " + spec.slateDuration + " seconds");
                templateItem.setInPoint(0);
                templateItem.setOutPoint(spec.slateDuration);
            }
            
            // Force timeline clip end time
            newClip.end = slateEnd;
            
            // Verify the clip duration matches our intention
            var actualDurationTicks = newClip.end.ticks - newClip.start.ticks;
            var expectedDurationTicks = secondsToTicks(spec.slateDuration);
            
            if (Math.abs(actualDurationTicks - expectedDurationTicks) > 1000) {
                $.writeln("Warning: MOGRT duration mismatch. Expected: " + (expectedDurationTicks/254016000000) + "s, Got: " + (actualDurationTicks/254016000000) + "s");
                
                // Force the end time again as a fallback
                newClip.end = slateEnd;
            }
        } catch (endError) {
            $.writeln("Warning: Could not set exact MOGRT end time: " + endError.toString());
            // Try basic end time setting as fallback
            try {
                newClip.end = slateEnd;
            } catch (fallbackError) {
                $.writeln("Error: Could not set MOGRT end time at all: " + fallbackError.toString());
            }
        }
        newClip.name = "SLATE – " + spec.title + " – " + spec.timecode;

        configureMogrtText(newClip, spec, parsedData, settings);
        
        setClipMetadata(newClip, "X-SlateBuilder", "true");

    } catch (error) {
        throw new Error("Failed to create slate clip: " + error.message);
    }
}

function createBlackClip(sequence, videoTrack, spec, settings) {
    try {
        // Use the working black video creation from buildSlates.jsx
        var blackItem = createBlackVideoItem(sequence, spec.blackDuration);
        if (!blackItem) {
            $.writeln("Failed to create black video, falling back to color matte");
            blackItem = createColorMatteBasic(settings.width, settings.height, "000000");
        }
        
        var blackStart = timecodeToTicks(spec.timecode, sequence) + secondsToTicks(spec.slateDuration);
        var blackEnd = blackStart + secondsToTicks(spec.blackDuration);
        
        var blackClip = videoTrack.insertClip(blackItem, blackStart);
        
        // Handle black clip duration override - override Premiere's default import duration
        try {
            // Set project item in/out points to override default still image duration
            if (blackItem.setInPoint && blackItem.setOutPoint) {
                $.writeln("Setting black source duration to " + spec.blackDuration + " seconds to override import defaults");
                blackItem.setInPoint(0);
                blackItem.setOutPoint(spec.blackDuration);
            }
            
            // Force timeline clip end time
            blackClip.end = blackEnd;
            
            // Verify the clip duration matches our intention
            var actualDurationTicks = blackClip.end.ticks - blackClip.start.ticks;
            var expectedDurationTicks = secondsToTicks(spec.blackDuration);
            
            if (Math.abs(actualDurationTicks - expectedDurationTicks) > 1000) {
                $.writeln("Warning: Black clip duration mismatch. Expected: " + (expectedDurationTicks/254016000000) + "s, Got: " + (actualDurationTicks/254016000000) + "s");
                $.writeln("This may be due to Premiere Pro's default still image duration setting");
                
                // Force the end time again as a fallback
                blackClip.end = blackEnd;
            }
        } catch (endError) {
            $.writeln("Warning: Could not set exact black clip end time: " + endError.toString());
            // Try basic end time setting as fallback
            try {
                blackClip.end = blackEnd;
            } catch (fallbackError) {
                $.writeln("Error: Could not set black clip end time at all: " + fallbackError.toString());
            }
        }
        blackClip.name = "BLACK – " + spec.timecode;
        
        setClipMetadata(blackClip, "X-SlateBuilder", "true");

    } catch (error) {
        throw new Error("Failed to create black clip: " + error.message);
    }
}

function addContentMarker(sequence, spec) {
    try {
        var markerTime = timecodeToTicks(spec.contentStart, sequence);
        var marker = sequence.markers.createMarker(markerTime);
        marker.name = "CONTENT START " + spec.contentStart;
        marker.comments = "Generated by Slate Builder";
        marker.setColorByIndex(2); // Green
        
    } catch (error) {
        $.writeln("Failed to add marker: " + error.message);
    }
}

function configureMogrtText(clip, spec, parsedData, settings) {
    try {
        if (!clip.getMGTComponent) {
            $.writeln("Warning: Clip does not support Essential Graphics");
            return;
        }

        var mgtComponent = clip.getMGTComponent();
        if (!mgtComponent) {
            $.writeln("Warning: No Essential Graphics component found");
            return;
        }

        var textMappings = [
            { param: "Project Name", value: parsedData.project },
            { param: "EVS Name", value: parsedData.evs },
            { param: "Music Cut", value: parsedData.music },
            { param: "Slate Title", value: spec.title }
        ];

        for (var i = 0; i < textMappings.length; i++) {
            var mapping = textMappings[i];
            try {
                setMogrtParameter(mgtComponent, mapping.param, mapping.value);
            } catch (paramError) {
                $.writeln("Warning: Failed to set parameter '" + mapping.param + "': " + paramError.message);
            }
        }

        // Check if MOGRT has built-in auto-scaling expressions
        var hasAutoScaling = checkForAutoScalingExpressions(mgtComponent);
        
        // Force enable auto-scaling detection for testing (remove this later)
        hasAutoScaling = true; // TESTING: This will skip font size overrides to let AE expressions work
        
        // Apply typography settings from UI controls
        try {
            if (settings.typography && !hasAutoScaling) {
                var typo = settings.typography;
                
                // Apply font sizes based on UI controls ONLY if no auto-scaling detected
                var titleSize = (typo.title && typo.title.size) ? typo.title.size : 120;
                var evsSize = (typo.evs && typo.evs.size) ? typo.evs.size : 80;
                var musicSize = (typo.music && typo.music.size) ? typo.music.size : 36;
                
                setMogrtParameter(mgtComponent, "Title Font Size", titleSize);
                setMogrtParameter(mgtComponent, "Project Font Size", titleSize);
                setMogrtParameter(mgtComponent, "EVS Font Size", evsSize);
                setMogrtParameter(mgtComponent, "Music Font Size", musicSize);
                
                $.writeln("Applied typography settings: Title=" + titleSize + "px, EVS=" + evsSize + "px, Music=" + musicSize + "px");
            } else if (hasAutoScaling) {
                $.writeln("Auto-scaling expressions detected - skipping font size overrides to preserve AE scaling");
            }
            
            // Always apply positioning (this shouldn't interfere with scaling)
            if (settings.typography) {
                var typo = settings.typography;
                var titlePosY = (typo.title && typo.title.posY) ? typo.title.posY : 55;
                var evsPosY = (typo.evs && typo.evs.posY) ? typo.evs.posY : 65;
                var musicPosY = (typo.music && typo.music.posY) ? typo.music.posY : 75;
                
                setMogrtParameter(mgtComponent, "Title Y Position", titlePosY);
                setMogrtParameter(mgtComponent, "EVS Y Position", evsPosY);
                setMogrtParameter(mgtComponent, "Music Y Position", musicPosY);
            }
            
            // Apply other styling
            setMogrtParameter(mgtComponent, "Font Family", settings.fontFamily);
            setMogrtParameter(mgtComponent, "Text Color", settings.textColor);
            setMogrtParameter(mgtComponent, "Background Color", settings.backgroundColor);
        } catch (styleError) {
            $.writeln("Warning: Failed to apply styling: " + styleError.message);
        }
        
        // Only use manual auto-scaling if MOGRT doesn't have its own
        if (!hasAutoScaling) {
            try {
                autoScaleLongText(mgtComponent, textMappings, settings.typography);
            } catch (autoScaleError) {
                $.writeln("Warning: Auto-scaling failed: " + autoScaleError.message);
            }
        }

    } catch (error) {
        $.writeln("Warning: Failed to configure mogrt text: " + error.message);
    }
}

function checkForAutoScalingExpressions(mgtComponent) {
    try {
        $.writeln("=== CHECKING FOR AUTO-SCALING EXPRESSIONS ===");
        
        // Look for common indicators that the MOGRT has built-in scaling
        var properties = mgtComponent.properties;
        if (!properties) {
            $.writeln("No properties found");
            return false;
        }
        
        // Check for scale-related parameters that might indicate expressions
        var scaleIndicators = [
            "Auto Scale", "Auto Fit", "Scale Expression", "Text Scale",
            "Smart Scale", "Dynamic Scale", "Responsive Scale"
        ];
        
        for (var i = 0; i < properties.numItems; i++) {
            try {
                var prop = properties[i];
                var displayName = prop.displayName || "";
                
                // Check parameter names for auto-scaling indicators
                for (var j = 0; j < scaleIndicators.length; j++) {
                    if (displayName.indexOf(scaleIndicators[j]) !== -1) {
                        $.writeln("Found auto-scaling parameter: " + displayName);
                        return true;
                    }
                }
                
                // Look for text layers with expressions (this is harder to detect via ExtendScript)
                // For now, we'll use a simpler heuristic approach
                
            } catch (propError) {
                // Skip problematic properties
            }
        }
        
        // Additional heuristic: if we have specific text parameters but no font size controls,
        // it might indicate the MOGRT uses expressions for scaling
        var hasTextParams = false;
        var hasFontSizeParams = false;
        
        for (var k = 0; k < properties.numItems; k++) {
            try {
                var param = properties[k];
                var name = param.displayName || "";
                
                if (name.indexOf("Text") !== -1 || name.indexOf("Title") !== -1 || 
                    name.indexOf("Project") !== -1 || name.indexOf("EVS") !== -1) {
                    hasTextParams = true;
                }
                
                if (name.indexOf("Font Size") !== -1 || name.indexOf("Size") !== -1) {
                    hasFontSizeParams = true;
                }
            } catch (paramError) {
                // Skip
            }
        }
        
        // If we have text parameters but no font size controls, likely using expressions
        if (hasTextParams && !hasFontSizeParams) {
            $.writeln("Heuristic detection: Text params without font size controls - likely using expressions");
            return true;
        }
        
        $.writeln("No auto-scaling expressions detected");
        return false;
        
    } catch (error) {
        $.writeln("Error checking for auto-scaling: " + error.toString());
        return false; // Default to allowing manual scaling if detection fails
    }
}

function autoScaleLongText(mgtComponent, textMappings, typography) {
    try {
        $.writeln("=== AUTO-SCALING LONG TEXT ===");
        
        var scalingRules = [
            { param: "Project Name", maxLength: 30, fontSizeParams: ["Project Font Size", "Title Font Size"], baseSize: (typography && typography.title && typography.title.size) ? typography.title.size : 120 },
            { param: "EVS Name", maxLength: 15, fontSizeParams: ["EVS Font Size"], baseSize: (typography && typography.evs && typography.evs.size) ? typography.evs.size : 80 },
            { param: "Music Cut", maxLength: 25, fontSizeParams: ["Music Font Size"], baseSize: (typography && typography.music && typography.music.size) ? typography.music.size : 36 },
            { param: "Slate Title", maxLength: 35, fontSizeParams: ["Title Font Size", "Project Font Size"], baseSize: (typography && typography.title && typography.title.size) ? typography.title.size : 120 }
        ];
        
        for (var i = 0; i < scalingRules.length; i++) {
            var rule = scalingRules[i];
            var textValue = "";
            
            // Find the text value from mappings
            for (var j = 0; j < textMappings.length; j++) {
                if (textMappings[j].param === rule.param) {
                    textValue = textMappings[j].value || "";
                    break;
                }
            }
            
            if (textValue.length > rule.maxLength) {
                var scaleFactor = Math.max(0.6, rule.maxLength / textValue.length);
                var newSize = Math.round(rule.baseSize * scaleFactor);
                
                $.writeln("Text '" + textValue + "' is too long (" + textValue.length + " chars, max " + rule.maxLength + ")");
                $.writeln("Scaling from " + rule.baseSize + "px to " + newSize + "px (factor: " + scaleFactor + ")");
                
                // Try to set font size parameters
                for (var k = 0; k < rule.fontSizeParams.length; k++) {
                    try {
                        setMogrtParameter(mgtComponent, rule.fontSizeParams[k], newSize);
                        $.writeln("Successfully scaled " + rule.fontSizeParams[k] + " to " + newSize + "px");
                    } catch (fontError) {
                        $.writeln("Failed to scale " + rule.fontSizeParams[k] + ": " + fontError.message);
                    }
                }
            }
        }
        
        $.writeln("=== AUTO-SCALING COMPLETE ===");
    } catch (error) {
        $.writeln("Auto-scaling error: " + error.toString());
    }
}

function setMogrtParameter(mgtComponent, paramName, value) {
    try {
        var properties = mgtComponent.properties;
        if (!properties) return false;

        for (var i = 0; i < properties.numItems; i++) {
            var prop = properties.getItemAt(i);
            if (prop && prop.displayName === paramName) {
                if (prop.canSetValue()) {
                    prop.setValue(value);
                    return true;
                }
            }
        }
        return false;
    } catch (error) {
        return false;
    }
}

function createBlackVideoWithDuration(width, height, durationSeconds) {
    try {
        $.writeln("Creating black video with exact duration: " + durationSeconds + " seconds");
        checkImportSettings();
        
        // Try QE DOM API first (most reliable for custom durations)
        try {
            if (typeof app.enableQE === 'function') {
                app.enableQE();
            }
            
            if (typeof qe !== 'undefined' && qe && qe.project && typeof qe.project.newBlackVideo === 'function') {
                var frameRate = 29.97; // Default framerate
                var pixelAspectRatio = 1.0;
                
                $.writeln("Attempting qe.project.newBlackVideo with duration: " + durationSeconds + "s");
                var qeResult = qe.project.newBlackVideo(width, height, frameRate, pixelAspectRatio, durationSeconds);
                
                if (qeResult) {
                    $.writeln("SUCCESS: Created black video via QE DOM API");
                    return qeResult;
                }
            }
        } catch (qeError) {
            $.writeln("qe.project.newBlackVideo failed: " + qeError.toString());
        }
        
        // Try regular project API
        try {
            if (typeof app.project.newBlackVideo === 'function') {
                $.writeln("Attempting app.project.newBlackVideo with duration: " + durationSeconds + "s");
                var frameRate = 29.97;
                var pixelAspectRatio = 1.0;
                var targetName = 'Slate Builder Black ' + durationSeconds + 's';
                
                var result = app.project.newBlackVideo(width, height, frameRate, pixelAspectRatio, durationSeconds, targetName);
                
                if (result) {
                    $.writeln("SUCCESS: Created black video via project API");
                    return result;
                }
            }
        } catch (projectError) {
            $.writeln("app.project.newBlackVideo failed: " + projectError.toString());
        }
        
        // Fallback to createColorMatte with duration parameter
        try {
            if (typeof app.project.createColorMatte === 'function') {
                $.writeln("Attempting createColorMatte fallback with duration: " + durationSeconds + "s");
                var targetName = 'Black Video ' + durationSeconds + 's';
                var pixelAspectRatio = 1.0;
                
                var matteResult = app.project.createColorMatte(targetName, width, height, pixelAspectRatio, durationSeconds, 0, 0, 0);
                
                if (matteResult) {
                    $.writeln("SUCCESS: Created black video via createColorMatte");
                    return matteResult;
                }
            }
        } catch (matteError) {
            $.writeln("createColorMatte fallback failed: " + matteError.toString());
        }
        
        // Last resort: old method (will have duration issues but won't break)
        $.writeln("WARNING: All duration-specific methods failed, falling back to basic createColorMatte");
        return createColorMatteBasic(width, height, "000000");
        
    } catch (error) {
        $.writeln("createBlackVideoWithDuration error: " + error.toString());
        throw new Error("Failed to create black video: " + error.message);
    }
}

function createColorMatteBasic(width, height, colorHex) {
    try {
        var colorMatte = app.project.createColorMatte(
            colorHex,
            width,
            height,
            1.0, // pixel aspect ratio
            25   // duration in seconds - this will be overridden by import settings
        );
        
        if (!colorMatte) {
            throw new Error("Failed to create color matte");
        }
        
        return colorMatte;
        
    } catch (error) {
        throw new Error("Color matte creation failed: " + error.message);
    }
}

function undoBuild(params) {
    try {
        var project = app.project;
        var activeSequence = project.activeSequence;
        
        if (!activeSequence) {
            return { success: false, error: "No active sequence found" };
        }

        // Note: app.beginUndoGroup is not supported in Premiere Pro ExtendScript
        
        var removedCount = 0;
        
        for (var t = 0; t < activeSequence.videoTracks.numTracks; t++) {
            var track = activeSequence.videoTracks[t];
            var clipsToRemove = [];
            
            for (var c = 0; c < track.clips.numItems; c++) {
                var clip = track.clips[c];
                if (getClipMetadata(clip, "X-SlateBuilder") === "true") {
                    clipsToRemove.push(clip);
                }
            }
            
            for (var r = 0; r < clipsToRemove.length; r++) {
                try {
                    clipsToRemove[r].remove(false, false);
                    removedCount++;
                } catch (removeError) {
                    $.writeln("Failed to remove clip: " + removeError.message);
                }
            }
        }

        var markersToRemove = [];
        for (var m = 0; m < activeSequence.markers.numMarkers; m++) {
            var marker = activeSequence.markers[m];
            if (marker.comments === "Generated by Slate Builder") {
                markersToRemove.push(marker);
            }
        }
        
        for (var mr = 0; mr < markersToRemove.length; mr++) {
            try {
                markersToRemove[mr].remove();
                removedCount++;
            } catch (markerError) {
                $.writeln("Failed to remove marker: " + markerError.message);
            }
        }

        // Note: app.endUndoGroup is not supported in Premiere Pro ExtendScript

        return {
            success: true,
            removedCount: removedCount,
            message: "Removed " + removedCount + " generated items"
        };

    } catch (error) {
        // Note: Undo group management is not supported in Premiere Pro ExtendScript
        return {
            success: false,
            error: error.message || "Unknown error occurred"
        };
    }
}

function secondsToTicks(seconds) {
    return Math.round(seconds * 254016000000);
}

function checkImportSettings() {
    try {
        // This function helps diagnose import setting issues
        $.writeln("=== IMPORT SETTINGS DIAGNOSTIC ===");
        
        // Try to get current preferences (this may not work in all versions)
        if (typeof app.getAppPrefValue === 'function') {
            try {
                var stillDuration = app.getAppPrefValue("StillImageDefaultDuration");
                $.writeln("Current still image default duration: " + stillDuration + " frames");
            } catch (prefError) {
                $.writeln("Could not read StillImageDefaultDuration preference");
            }
        }
        
        $.writeln("Available black video creation methods:");
        $.writeln("- qe.project.newBlackVideo: " + (typeof qe !== 'undefined' && qe && qe.project && typeof qe.project.newBlackVideo === 'function'));
        $.writeln("- app.project.newBlackVideo: " + (typeof app.project.newBlackVideo === 'function'));
        $.writeln("- app.project.createColorMatte: " + (typeof app.project.createColorMatte === 'function'));
        $.writeln("================================");
    } catch (error) {
        $.writeln("Import settings diagnostic failed: " + error.toString());
    }
}

function timecodeToTicks(timecode, sequence) {
    try {
        var tcParts = timecode.split(':');
        if (tcParts.length !== 4) {
            throw new Error("Invalid timecode format: " + timecode);
        }
        
        var hours = parseInt(tcParts[0], 10);
        var minutes = parseInt(tcParts[1], 10);
        var seconds = parseInt(tcParts[2], 10);
        var frames = parseInt(tcParts[3], 10);
        
        var totalFrames = (hours * 3600 + minutes * 60 + seconds) * sequence.timebase + frames;
        var ticksPerSecond = 254016000000; // Premiere ticks per second
        var ticksPerFrame = ticksPerSecond / sequence.timebase;
        
        return Math.round(totalFrames * ticksPerFrame);
        
    } catch (error) {
        throw new Error("Timecode conversion failed: " + error.message);
    }
}

function getMogrtTemplatePath() {
    var extensionPath = $.fileName.substring(0, $.fileName.lastIndexOf('/'));
    extensionPath = extensionPath.substring(0, extensionPath.lastIndexOf('/'));
    return extensionPath + "/mogrt/BLANK_SLATE.mogrt";
}

function existsFile(path) {
    try {
        var file = new File(path);
        return file.exists;
    } catch (error) {
        return false;
    }
}

function importMogrtDirect(path) {
    try {
        var file = new File(path);
        if (!file.exists) {
            return null;
        }

        var root = app.project.rootItem;
        var importSuccess = app.project.importFiles([file.fsName], false, root, false);
        if (!importSuccess) {
            return null;
        }

        if (typeof findMogrtInProjectByName === 'function') {
            var baseName = file.displayName ? file.displayName : file.name;
            if (baseName && baseName.toUpperCase().indexOf('.MOGRT') !== -1) {
                baseName = baseName.substring(0, baseName.toUpperCase().lastIndexOf('.MOGRT'));
            }
            var located = findMogrtInProjectByName(baseName);
            if (located) {
                return located;
            }
        }

        var total = root.children.numItems;
        if (total > 0) {
            return root.children[total - 1];
        }
    } catch (error) {
        $.writeln('importMogrtDirect error: ' + error.toString());
    }
    return null;
}

function setClipMetadata(clip, key, value) {
    try {
        if (clip.setMetadataValue) {
            clip.setMetadataValue(key, value);
            return true;
        }
        return false;
    } catch (error) {
        return false;
    }
}

function getClipMetadata(clip, key) {
    try {
        if (clip.getMetadataValue) {
            return clip.getMetadataValue(key);
        }
        return null;
    } catch (error) {
        return null;
    }
}

$.writeln("Slate Builder ExtendScript loaded successfully");

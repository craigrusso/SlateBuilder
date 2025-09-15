var slateBuilderMetadata = "X-SlateBuilder";
var builtClips = [];

buildSlatesInTimeline = function(dataString) {
    try {
        // First check if we have a project open
        if (!app.project) {
            throw new Error("No project is open in Premiere Pro. Please open a project first.");
        }
        
        var data = JSON.parse(dataString);
        var parsedData = data.parsedData;
        
        app.beginUndoGroup("Build Slates");
        
        var sequence = ensureActiveSequence();
        if (!sequence) {
            throw new Error("Could not create or access sequence");
        }
        
        // Try to find MOGRT in project or use default path
        var mogrtPath = findMogrtInProject();
        if (!mogrtPath) {
            throw new Error("BLANK_SLATE.mogrt not found in project. Please import the MOGRT template first.");
        }
        
        builtClips = [];
        
        var slateItems = [];
        
        if (parsedData.type === 'csv') {
            slateItems = parsedData.items;
        } else if (parsedData.type === 'smart') {
            // Convert smart parsed data to items array
            for (var i = 0; i < parsedData.titles.length; i++) {
                slateItems.push({
                    title: parsedData.titles[i],
                    evs: parsedData.evs,
                    music: parsedData.music,
                    date: parsedData.date,
                    project: parsedData.project
                });
            }
        }
        
        for (var i = 0; i < slateItems.length; i++) {
            var slateStartTicks = getSlateStartTime(i);
            var slateDurationTicks = data.slateDuration * 254016000000;
            var blackStartTicks = getBlackStartTime(slateStartTicks, data.slateDuration);
            var blackDurationTicks = data.blackDuration * 254016000000;
            var pictureStartTicks = getPictureStartTime(i);
            
            var mogrtItem = findMogrtItem();
            if (!mogrtItem) {
                throw new Error("Could not find or import BLANK_SLATE.mogrt");
            }
            
            var trackIndex = 0;
            var videoTrack = sequence.videoTracks[trackIndex];
            if (!videoTrack) {
                throw new Error("No video track available");
            }
            
            var slateClip = videoTrack.insertClip(mogrtItem, slateStartTicks);
            if (slateClip) {
                slateClip.end = slateStartTicks + slateDurationTicks;
                slateClip.name = "SLATE - " + slateItems[i].title;
                
                setClipMetadata(slateClip, slateBuilderMetadata, "true");
                builtClips.push(slateClip);
                
                updateMOGRTProperties(slateClip, data, slateItems[i]);
                
                insertBlackVideo(sequence, blackStartTicks, blackDurationTicks, i);
                
                var markerName = "PICTURE START - " + ticksToTime(pictureStartTicks);
                createMarker(sequence, pictureStartTicks, markerName, true);
            }
        }
        
        app.endUndoGroup();
        
        return JSON.stringify({
            success: true,
            count: slateItems.length
        });
        
    } catch (error) {
        app.endUndoGroup();
        return JSON.stringify({
            success: false,
            error: error.toString()
        });
    }
}

function findMogrtInProject() {
    try {
        var rootItem = app.project.rootItem;
        return searchForMogrt(rootItem);
    } catch (error) {
        return null;
    }
}

function searchForMogrt(item) {
    for (var i = 0; i < item.children.numItems; i++) {
        var child = item.children[i];
        
        if (child.type === ProjectItemType.MOGRT && 
            child.name && 
            child.name.toUpperCase().indexOf("BLANK_SLATE") !== -1) {
            return child;
        }
        
        if (child.type === ProjectItemType.BIN) {
            var result = searchForMogrt(child);
            if (result) return result;
        }
    }
    return null;
}

function findMogrtItem() {
    var mogrt = findMogrtInProject();
    if (mogrt) {
        return mogrt;
    }
    
    // If not found, try to import from AE_SLATES folder
    try {
        var userFolder = Folder.myDocuments.parent;
        var mogrtFile = new File(userFolder.fullName + "/SynologyDrive/SCRIPTS/SLATE_BUILDER_EXTENSION/AE_SLATES/BLANK_SLATE.mogrt");
        if (mogrtFile.exists) {
            var importedItems = app.project.importFiles([mogrtFile.fsName], false, app.project.rootItem, false);
            if (importedItems && importedItems.length > 0) {
                return importedItems[0];
            }
        }
    } catch (error) {
        // Continue with error
    }
    
    return null;
}

function todayMDY() {
    var d = new Date();
    var mm = (d.getMonth() + 1).toString();
    var dd = d.getDate().toString();
    var yyyy = d.getFullYear().toString();
    return mm + "/" + dd + "/" + yyyy;
}

function updateMOGRTProperties(clip, data, slateItem) {
    try {
        if (clip.projectItem && clip.projectItem.type === ProjectItemType.MOGRT) {
            var mogrt = clip.projectItem;
            var components = clip.components;
            
            var dateText = slateItem.date ? slateItem.date : todayMDY();
            var projectName = slateItem.project || data.parsedData.project || "";
            var evsName = slateItem.evs || "";
            var musicCut = slateItem.music || "";
            var slateTitle = slateItem.title || "";
            var trtValue = data.parsedData.trt || "";
            
            for (var i = 0; i < components.numItems; i++) {
                var component = components[i];
                
                if (component.matchName === "AE.ADBE Motion Graphics Template") {
                    var properties = component.properties;
                    
                    for (var j = 0; j < properties.numItems; j++) {
                        var prop = properties[j];
                        var propName = prop.displayName.toUpperCase();
                        
                        try {
                            if (propName.indexOf("PROJECT") !== -1 && propName.indexOf("NAME") !== -1) {
                                prop.setValue(projectName, true);
                            } else if (propName.indexOf("EVS") !== -1 && propName.indexOf("NAME") !== -1) {
                                prop.setValue(evsName, true);
                            } else if (propName.indexOf("MUSIC") !== -1 && propName.indexOf("CUT") !== -1) {
                                prop.setValue(musicCut, true);
                            } else if (propName.indexOf("SLATE") !== -1 && propName.indexOf("TITLE") !== -1) {
                                prop.setValue(slateTitle, true);
                            } else if (propName.indexOf("DESCRIPTION") !== -1) {
                                prop.setValue(slateTitle, true);
                            } else if (propName.indexOf("DATE") !== -1) {
                                prop.setValue(dateText, true);
                            } else if (propName.indexOf("TRT") !== -1 && trtValue) {
                                prop.setValue(trtValue, true);
                            }
                        } catch (propError) {
                            // Continue if individual property update fails
                        }
                    }
                }
            }
        }
    } catch (error) {
        // Continue if MOGRT property update fails
    }
}

function insertBlackVideo(sequence, startTicks, durationTicks, slateIndex) {
    try {
        var blackVideoItem = findBlackVideo();
        if (!blackVideoItem) {
            return;
        }
        
        var videoTrack = sequence.videoTracks[0];
        var blackClip = videoTrack.insertClip(blackVideoItem, startTicks);
        
        if (blackClip) {
            blackClip.end = startTicks + durationTicks;
            blackClip.name = "BLACK - " + ticksToTime(startTicks);
            
            setClipMetadata(blackClip, slateBuilderMetadata, "true");
            builtClips.push(blackClip);
        }
        
    } catch (error) {
        // Continue if black video insertion fails
    }
}

function findBlackVideo() {
    try {
        var rootItem = app.project.rootItem;
        for (var i = 0; i < rootItem.children.numItems; i++) {
            var item = rootItem.children[i];
            if (item.name && item.name.toLowerCase().indexOf("black") !== -1) {
                return item;
            }
        }
        
        var blackItem = app.project.createNewBlackVideo(1920, 1080, 32, 29.97);
        if (blackItem) {
            blackItem.name = "Black Video";
            return blackItem;
        }
        
        return null;
    } catch (error) {
        return null;
    }
}

function setClipMetadata(clip, key, value) {
    try {
        if (clip.projectItem && clip.projectItem.setMetadataValue) {
            clip.projectItem.setMetadataValue(key, value);
        }
    } catch (error) {
        // Ignore metadata errors
    }
}

function undoSlatesBuild() {
    try {
        app.beginUndoGroup("Undo Slate Build");
        
        var sequence = app.project.activeSequence;
        if (!sequence) {
            throw new Error("No active sequence");
        }
        
        var removedCount = 0;
        
        for (var t = 0; t < sequence.videoTracks.numTracks; t++) {
            var track = sequence.videoTracks[t];
            var clipsToRemove = [];
            
            for (var c = 0; c < track.clips.numItems; c++) {
                var clip = track.clips[c];
                
                if (clip.name && (
                    clip.name.indexOf("SLATE -") === 0 || 
                    clip.name.indexOf("BLACK -") === 0
                )) {
                    clipsToRemove.push(clip);
                }
            }
            
            for (var i = clipsToRemove.length - 1; i >= 0; i--) {
                clipsToRemove[i].remove(false, true);
                removedCount++;
            }
        }
        
        var markersToRemove = [];
        for (var m = 0; m < sequence.markers.numMarkers; m++) {
            var marker = sequence.markers[m];
            if (marker.name && marker.name.indexOf("PICTURE START") === 0) {
                markersToRemove.push(marker);
            }
        }
        
        for (var i = 0; i < markersToRemove.length; i++) {
            markersToRemove[i].remove();
        }
        
        app.endUndoGroup();
        
        return JSON.stringify({
            success: true,
            removedCount: removedCount
        });
        
    } catch (error) {
        app.endUndoGroup();
        return JSON.stringify({
            success: false,
            error: error.toString()
        });
    }
}
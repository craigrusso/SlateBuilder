var slateBuilderMetadata = "X-SlateBuilder";
var builtClips = [];
var cachedMogrtPath = null;
var cachedBarsAndToneItem = null;
var barsAndToneMissingLogged = false;
var cachedBlackVideoItem = null; // Reset cache to force regeneration
var blackImportAttempted = false; // Track if we've already tried importing BLACK.png

function clearBlackVideoCache() {
    cachedBlackVideoItem = null;
    blackVideoMissingLogged = false;
    blackImportAttempted = false; // Reset import attempt flag
    $.writeln('Black video cache cleared - will regenerate with correct duration');
}
var qeDomEnabled = false;
var cachedExtensionPath = null;

function getActiveSequenceOrThrow() {
    if (!app.project || !app.project.activeSequence) {
        throw new Error("No active sequence available");
    }
    return app.project.activeSequence;
}

function ticksPerSecond() {
    return 254016000000;
}

function getSequenceFromContext(sequence) {
    if (sequence) {
        return sequence;
    }
    try {
        if (app && app.project && app.project.activeSequence) {
            return app.project.activeSequence;
        }
    } catch (_) {}
    return null;
}

function ensureSlateBuilderBin() {
    try {
        if (!app || !app.project || !app.project.rootItem) {
            return null;
        }
        var root = app.project.rootItem;
        var targetName = 'Slate Builder Assets';
        try {
            if (root.children && typeof root.children.numItems !== 'undefined') {
                for (var i = 0; i < root.children.numItems; i++) {
                    var child = root.children[i];
                    if (child && child.name === targetName) {
                        return child;
                    }
                }
            }
        } catch (_) {}

        if (root.createBin) {
            var bin = root.createBin(targetName);
            if (bin) {
                $.writeln('Created Slate Builder asset bin: ' + targetName);
                return bin;
            }
        }
        if (app.project.createBin) {
            var created = app.project.createBin(targetName);
            if (created) {
                $.writeln('Created Slate Builder asset bin via project.createBin');
                return created;
            }
        }
    } catch (binError) {
        $.writeln('ensureSlateBuilderBin error: ' + binError.toString());
    }
    return null;
}

function findProjectItemRecursive(projectItem, matcher) {
    if (!projectItem || !matcher) {
        return null;
    }

    try {
        if (matcher(projectItem)) {
            return projectItem;
        }
    } catch (_) {}

    try {
        if (projectItem.children && typeof projectItem.children.numItems !== 'undefined') {
            for (var i = 0; i < projectItem.children.numItems; i++) {
                var child = projectItem.children[i];
                var found = findProjectItemRecursive(child, matcher);
                if (found) {
                    return found;
                }
            }
        }
    } catch (_) {}

    return null;
}

function getSequenceVideoInfo(sequence) {
    var seq = getSequenceFromContext(sequence);
    var info = {
        width: 1920,
        height: 1080,
        pixelAspect: 1.0,
        frameRate: detectSequenceFrameRate(seq)
    };

    if (!seq) {
        return info;
    }

    try {
        if (typeof seq.frameSizeHorizontal !== 'undefined') {
            var horiz = Number(seq.frameSizeHorizontal);
            if (!isNaN(horiz) && horiz > 0) {
                info.width = Math.round(horiz);
            }
        }
        if (typeof seq.frameSizeVertical !== 'undefined') {
            var vert = Number(seq.frameSizeVertical);
            if (!isNaN(vert) && vert > 0) {
                info.height = Math.round(vert);
            }
        }
    } catch (_) {}

    try {
        if (seq.getSettings) {
            var settings = seq.getSettings();
            if (settings) {
                if (typeof settings.videoFrameWidth !== 'undefined') {
                    var settingWidth = Number(settings.videoFrameWidth);
                    if (!isNaN(settingWidth) && settingWidth > 0) {
                        info.width = Math.round(settingWidth);
                    }
                } else if (typeof settings.frameWidth !== 'undefined') {
                    var fallbackWidth = Number(settings.frameWidth);
                    if (!isNaN(fallbackWidth) && fallbackWidth > 0) {
                        info.width = Math.round(fallbackWidth);
                    }
                }

                if (typeof settings.videoFrameHeight !== 'undefined') {
                    var settingHeight = Number(settings.videoFrameHeight);
                    if (!isNaN(settingHeight) && settingHeight > 0) {
                        info.height = Math.round(settingHeight);
                    }
                } else if (typeof settings.frameHeight !== 'undefined') {
                    var fallbackHeight = Number(settings.frameHeight);
                    if (!isNaN(fallbackHeight) && fallbackHeight > 0) {
                        info.height = Math.round(fallbackHeight);
                    }
                }

                if (typeof settings.pixelAspectRatio !== 'undefined') {
                    var par = Number(settings.pixelAspectRatio);
                    if (!isNaN(par) && par > 0) {
                        info.pixelAspect = par;
                    }
                } else if (typeof settings.videoPixelAspect !== 'undefined') {
                    var parAlt = Number(settings.videoPixelAspect);
                    if (!isNaN(parAlt) && parAlt > 0) {
                        info.pixelAspect = parAlt;
                    }
                }

                if (typeof settings.frameRate === 'number' && settings.frameRate > 0) {
                    info.frameRate = settings.frameRate;
                }
            }
        }
    } catch (settingsError) {
        $.writeln('getSequenceVideoInfo settings error: ' + settingsError.toString());
    }

    if (!info.pixelAspect || info.pixelAspect <= 0) {
        info.pixelAspect = 1.0;
    }

    return info;
}

function detectSequenceFrameRate(sequence) {
    var seq = getSequenceFromContext(sequence);
    var fallbackRate = 30;
    if (!seq) {
        return fallbackRate;
    }

    try {
        var tb = Number(seq.timebase);
        var ticksPerSec = ticksPerSecond();
        if (!isNaN(tb) && tb > 0) {
            if (!isNaN(ticksPerSec) && ticksPerSec > 0) {
                var derived = ticksPerSec / tb;
                if (derived > 0.01 && derived < 1000) {
                    return derived;
                }
            }
            if (tb > 0 && tb < 1000) {
                return tb;
            }
        }
    } catch (_) {}

    try {
        if (seq.getSettings) {
            var settings = seq.getSettings();
            if (settings) {
                if (typeof settings.videoFrameRate === 'number' && settings.videoFrameRate > 0) {
                    return settings.videoFrameRate;
                }
                if (typeof settings.videoFrameRate === 'string') {
                    var parsedRate = Number(settings.videoFrameRate);
                    if (!isNaN(parsedRate) && parsedRate > 0) {
                        return parsedRate;
                    }
                }
                if (typeof settings.frameRate === 'number' && settings.frameRate > 0) {
                    return settings.frameRate;
                }
            }
        }
    } catch (_) {}

    return fallbackRate;
}

function stringIndicatesDropFrame(value) {
    if (typeof value === 'undefined' || value === null) {
        return false;
    }
    try {
        var str = String(value).toLowerCase();
        if (str.indexOf('drop') !== -1) {
            return true;
        }
        if (str.indexOf('df') !== -1) {
            return true;
        }
    } catch (_) {}
    return false;
}

function detectDropFrame(sequence, originalTimecode) {
    if (originalTimecode && originalTimecode.indexOf(';') !== -1) {
        return true;
    }

    var seq = getSequenceFromContext(sequence);
    if (!seq) {
        return false;
    }

    try {
        if (typeof seq.videoDisplayFormat !== 'undefined') {
            var format = seq.videoDisplayFormat;
            if (stringIndicatesDropFrame(format)) {
                return true;
            }
            if (typeof format === 'number') {
                if (format === 101 || format === 102 || format === 106 || format === 123) {
                    return true;
                }
            }
        }
    } catch (_) {}

    try {
        if (seq.displayFormat && stringIndicatesDropFrame(seq.displayFormat)) {
            return true;
        }
    } catch (_) {}

    try {
        if (seq.getSettings) {
            var settings = seq.getSettings();
            if (settings) {
                if (stringIndicatesDropFrame(settings.videoDisplayFormat) ||
                    stringIndicatesDropFrame(settings.timeDisplay) ||
                    stringIndicatesDropFrame(settings.dropFrame)) {
                    return true;
                }
                if (typeof settings.dropFrame === 'boolean') {
                    return settings.dropFrame;
                }
            }
        }
    } catch (_) {}

    return false;
}

function getFpsFrameCount(frameRate) {
    var rounded = Math.round(frameRate);
    if (rounded === 23) {
        rounded = 24;
    }
    if (rounded === 29) {
        rounded = 30;
    }
    if (rounded === 59) {
        rounded = 60;
    }
    if (rounded <= 0) {
        rounded = 30;
    }
    return rounded;
}

function framesFromTimecodeComponents(hours, minutes, seconds, frames, frameRate, dropFrame) {
    var frameRateCount = getFpsFrameCount(frameRate);
    var totalFrames = (hours * 3600 * frameRateCount) + (minutes * 60 * frameRateCount) + (seconds * frameRateCount) + frames;

    if (dropFrame && (Math.abs(frameRate - 29.97) < 0.02 || Math.abs(frameRate - 59.94) < 0.02)) {
        var dropFramesPerMinute = (Math.abs(frameRate - 29.97) < 0.02) ? 2 : 4;
        var minutesElapsed = hours * 60 + minutes;
        var droppedFrames = dropFramesPerMinute * (minutesElapsed - Math.floor(minutesElapsed / 10));
        totalFrames -= droppedFrames;
    }

    return totalFrames;
}

function componentsFromFrames(totalFrames, frameRate, dropFrame) {
    var frameRateCount = getFpsFrameCount(frameRate);
    var workingFrames = totalFrames;

    if (dropFrame && (Math.abs(frameRate - 29.97) < 0.02 || Math.abs(frameRate - 59.94) < 0.02)) {
        var dropFramesPerMinute = (Math.abs(frameRate - 29.97) < 0.02) ? 2 : 4;
        var framesPerMinute = (frameRateCount * 60) - dropFramesPerMinute;
        var framesPerTenMinutes = (frameRateCount * 600) - (dropFramesPerMinute * 9);

        var tenMinuteBlocks = Math.floor(workingFrames / framesPerTenMinutes);
        var remainingFrames = workingFrames % framesPerTenMinutes;

        workingFrames = tenMinuteBlocks * frameRateCount * 600;

        if (remainingFrames >= framesPerMinute) {
            var additionalMinutes = Math.floor((remainingFrames + dropFramesPerMinute) / (frameRateCount * 60));
            var frameInMinute = (remainingFrames + dropFramesPerMinute) % (frameRateCount * 60);
            workingFrames += additionalMinutes * frameRateCount * 60;
            if (additionalMinutes > 0 && frameInMinute < dropFramesPerMinute) {
                workingFrames += dropFramesPerMinute;
            } else {
                workingFrames += frameInMinute;
            }
        } else {
            workingFrames += remainingFrames;
        }
    }

    var hours = Math.floor(workingFrames / (frameRateCount * 3600));
    var minutes = Math.floor((workingFrames % (frameRateCount * 3600)) / (frameRateCount * 60));
    var seconds = Math.floor((workingFrames % (frameRateCount * 60)) / frameRateCount);
    var frames = workingFrames % frameRateCount;

    return {
        hours: hours,
        minutes: minutes,
        seconds: seconds,
        frames: frames
    };
}

function getSequenceZeroPointTicks(sequence) {
    var seq = getSequenceFromContext(sequence);
    if (!seq) {
        return 0;
    }
    
    // FIRST: Try direct access to sequence.zeroPoint as a string/number
    try {
        if (seq.zeroPoint !== null && seq.zeroPoint !== undefined) {
            var directValue = Number(seq.zeroPoint);
            if (!isNaN(directValue) && directValue > 0) {
                // Removed excessive debug logging
                return directValue;
            }
        }
    } catch (e) {
        $.writeln('Direct zeroPoint access failed: ' + e.toString());
    }

    function logCandidate(label, value) {
        try {
            var text;
            if (value === null || typeof value === 'undefined') {
                text = 'null';
            } else if (typeof value === 'object') {
                var summary = [];
                if (typeof value.ticks !== 'undefined') summary.push('ticks=' + value.ticks);
                if (typeof value.seconds !== 'undefined') summary.push('seconds=' + value.seconds);
                if (typeof value.timecode !== 'undefined') summary.push('timecode=' + value.timecode);
                if (summary.length === 0) {
                    summary.push('keys=' + Object.keys(value));
                }
                text = '{' + summary.join(',') + '}';
            } else {
                text = String(value);
            }
            $.writeln('ZeroPoint candidate [' + label + '] => ' + text);
        } catch (_) {}
    }

    function tryConvertToTicks(value, seqContext) {
        if (typeof value === 'undefined' || value === null) {
            return null;
        }
        try {
            if (typeof value === 'number') {
                if (Math.abs(value) > 1000000) {
                    return Math.round(value);
                }
                return Math.round(value * ticksPerSecond());
            }
            if (typeof value === 'string') {
                var trimmed = value.trim();
                if (!trimmed) {
                    return null;
                }
                var numericCandidate = Number(trimmed);
                if (!isNaN(numericCandidate)) {
                    if (Math.abs(numericCandidate) > 1000000) {
                        return Math.round(numericCandidate);
                    }
                    return Math.round(numericCandidate * ticksPerSecond());
                }
                try {
                    return rawTimecodeStringToTicks(trimmed, seqContext);
                } catch (_) {}
            }
            if (typeof value === 'object') {
                if (typeof value.ticks !== 'undefined') {
                    var t = Number(value.ticks);
                    if (!isNaN(t)) {
                        return t;
                    }
                }
                if (typeof value.seconds === 'number') {
                    return Math.round(value.seconds * ticksPerSecond());
                }
                if (typeof value.timecode === 'string') {
                    try {
                        return rawTimecodeStringToTicks(value.timecode, seqContext);
                    } catch (_) {}
                }
                if (typeof value.hours !== 'undefined' && typeof value.minutes !== 'undefined' && typeof value.seconds !== 'undefined' && typeof value.frames !== 'undefined') {
                    try {
                        var framesTotal = framesFromTimecodeComponents(value.hours, value.minutes, value.seconds, value.frames, detectSequenceFrameRate(seqContext), detectDropFrame(seqContext, null));
                        var tpf = ticksPerSecond() / detectSequenceFrameRate(seqContext);
                        if (tpf > 0) {
                            return Math.round(framesTotal * tpf);
                        }
                    } catch (_) {}
                }
            }
        } catch (_) {}
        return null;
    }

    try {
        if (seq.zeroPoint) {
            logCandidate('sequence.zeroPoint', seq.zeroPoint);
            var zeroPointTicks = tryConvertToTicks(seq.zeroPoint, seq);
            if (zeroPointTicks !== null) {
                return zeroPointTicks;
            }
        }
    } catch (_) {}

    try {
        if (seq.startTime) {
            logCandidate('sequence.startTime', seq.startTime);
            var startTicks = tryConvertToTicks(seq.startTime, seq);
            if (startTicks !== null) {
                return startTicks;
            }
        }
    } catch (_) {}

    try {
        if (seq.timecodeDisplayStart) {
            logCandidate('sequence.timecodeDisplayStart', seq.timecodeDisplayStart);
            var direct = tryConvertToTicks(seq.timecodeDisplayStart, seq);
            if (direct !== null) {
                return direct;
            }
        }
    } catch (_) {}

    try {
        if (seq.getSettings) {
            var settings = seq.getSettings();
            if (settings) {
                var displayStartCandidate = settings.videoDisplayStartTime;
                var zeroPointCandidate = settings.zeroPoint;
                logCandidate('settings.videoDisplayStartTime', displayStartCandidate);
                logCandidate('settings.zeroPoint', zeroPointCandidate);
                var convertedDisplay = tryConvertToTicks(displayStartCandidate, seq);
                if (convertedDisplay !== null) {
                    return convertedDisplay;
                }
                var convertedZero = tryConvertToTicks(zeroPointCandidate, seq);
                if (convertedZero !== null) {
                    return convertedZero;
                }
            }
        }
    } catch (_) {}

    try {
        if (typeof app !== 'undefined' && typeof app.enableQE === 'function') {
            try { app.enableQE(); } catch (_) {}
        }
        if (typeof qe !== 'undefined' && qe && qe.project && typeof qe.project.getActiveSequence === 'function') {
            var qeSeq = qe.project.getActiveSequence();
            if (qeSeq) {
                try {
                    if (typeof qeSeq.timecodeDisplayStart === 'function') {
                        var qeValueFunc = qeSeq.timecodeDisplayStart();
                        logCandidate('qe.timecodeDisplayStart()', qeValueFunc);
                        var qeTicks = tryConvertToTicks(qeValueFunc, seq);
                        if (qeTicks !== null) {
                            return qeTicks;
                        }
                    }
                } catch (_) {}
                try {
                    if (typeof qeSeq.startTime === 'function') {
                        var qeStart = qeSeq.startTime();
                        logCandidate('qe.startTime()', qeStart);
                        var qeStartTicks = tryConvertToTicks(qeStart, seq);
                        if (qeStartTicks !== null) {
                            return qeStartTicks;
                        }
                    }
                } catch (_) {}
                try {
                    if (typeof qeSeq.zeroPoint === 'function') {
                        var qeZero = qeSeq.zeroPoint();
                        logCandidate('qe.zeroPoint()', qeZero);
                        var qeZeroTicks = tryConvertToTicks(qeZero, seq);
                        if (qeZeroTicks !== null) {
                            return qeZeroTicks;
                        }
                    }
                } catch (_) {}
            }
        }
    } catch (_) {}

    return 0;
}

function getActiveSequenceTiming() {
    try {
        var sequence = getSequenceFromContext();
        if (!sequence) {
            return JSON.stringify({ success: false, error: 'No active sequence' });
        }

        var zeroPointTicks = getSequenceZeroPointTicks(sequence);
        var frameRate = detectSequenceFrameRate(sequence);
        var dropFrame = detectDropFrame(sequence, null);
        var ticksPerSec = ticksPerSecond();
        var ticksPerFrame = 0;
        if (frameRate && frameRate > 0) {
            ticksPerFrame = Math.round(ticksPerSec / frameRate);
        }

        function padTimeComponent(value, width) {
            var numeric = Number(value);
            if (isNaN(numeric) || numeric < 0) {
                numeric = 0;
            }
            var str = String(Math.floor(numeric));
            while (str.length < width) {
                str = '0' + str;
            }
            return str;
        }

        var ticksPerFrameExact = (frameRate && frameRate > 0) ? (ticksPerSec / frameRate) : (ticksPerSec / 30);
        if (ticksPerFrameExact <= 0) {
            ticksPerFrameExact = ticksPerSec / 30;
        }

        var totalFrames = Math.round(zeroPointTicks / ticksPerFrameExact);
        if (totalFrames < 0) {
            totalFrames = 0;
        }

        var components = componentsFromFrames(totalFrames, frameRate, dropFrame);
        var startHours = components.hours;
        var startMinutes = components.minutes;
        var startSeconds = components.seconds;
        var startFrames = components.frames;
        var startTimecode = padTimeComponent(startHours, 2) + ':' + padTimeComponent(startMinutes, 2) + ':' +
                             padTimeComponent(startSeconds, 2) + ':' + padTimeComponent(startFrames, 2);

        var displayTimecode = startTimecode;
        if (dropFrame && startTimecode) {
            displayTimecode = startTimecode.replace(/:/g, ';');
        }

        var diagnostics = {};
        try {
            diagnostics.sequenceZeroPoint = sequence.zeroPoint && sequence.zeroPoint.ticks ? Number(sequence.zeroPoint.ticks) : null;
        } catch (_) {}
        try {
            diagnostics.sequenceStartTime = sequence.startTime && sequence.startTime.ticks ? Number(sequence.startTime.ticks) : null;
        } catch (_) {}
        try {
            diagnostics.sequenceTimecodeDisplayStart = sequence.timecodeDisplayStart && sequence.timecodeDisplayStart.ticks ? Number(sequence.timecodeDisplayStart.ticks) : null;
        } catch (_) {}
        try {
            var settings = sequence.getSettings ? sequence.getSettings() : null;
            if (settings && typeof settings.videoDisplayStartTime !== 'undefined') {
                diagnostics.settingsVideoDisplayStartTime = settings.videoDisplayStartTime;
            }
            if (settings && typeof settings.videoFrameRate !== 'undefined') {
                diagnostics.settingsVideoFrameRate = settings.videoFrameRate;
            }
        } catch (_) {}

        return JSON.stringify({
            success: true,
            sequenceName: sequence.name || '',
            frameRate: frameRate,
            dropFrame: dropFrame,
            ticksPerSecond: ticksPerSec,
            ticksPerFrame: ticksPerFrame,
            zeroPointTicks: zeroPointTicks,
            sequenceStartTimecode: startTimecode,
            sequenceStartTimecodeDisplay: displayTimecode,
            defaultFirstSlateTimecode: displayTimecode || '00;59;50;00',
            diagnostics: diagnostics
        });
    } catch (error) {
        return JSON.stringify({ success: false, error: error.toString() });
    }
}

function rawTimecodeStringToTicks(timecode, sequence) {
    var sanitized = sanitizeTimecodeString(timecode);
    var parts = sanitized.split(':');
    if (parts.length !== 4) {
        throw new Error("Invalid timecode format: " + timecode);
    }

    var hours = parseInt(parts[0], 10);
    var minutes = parseInt(parts[1], 10);
    var seconds = parseInt(parts[2], 10);
    var frames = parseInt(parts[3], 10);

    if (isNaN(hours) || isNaN(minutes) || isNaN(seconds) || isNaN(frames)) {
        throw new Error("Timecode contains non-numeric values: " + timecode);
    }

    var frameRate = detectSequenceFrameRate(sequence);
    var dropFrame = detectDropFrame(sequence, timecode);
    var totalFrames = framesFromTimecodeComponents(hours, minutes, seconds, frames, frameRate, dropFrame);
    var ticksPerFrame = ticksPerSecond() / frameRate;
    if (ticksPerFrame <= 0) {
        ticksPerFrame = ticksPerSecond() / 30;
    }
    return Math.round(totalFrames * ticksPerFrame);
}

if (typeof ticksToTime !== 'function') {
    function ticksToTime(ticks) {
        var sequence = getSequenceFromContext();
        var zeroPointTicks = getSequenceZeroPointTicks(sequence);
        var frameRate = detectSequenceFrameRate(sequence);
        var dropFrame = detectDropFrame(sequence, null);

        var numericTicks = Number(ticks);
        if (isNaN(numericTicks)) {
            numericTicks = 0;
        }

        var displayTicks = numericTicks + zeroPointTicks;
        var ticksPerFrame = ticksPerSecond() / frameRate;
        if (ticksPerFrame <= 0) {
            ticksPerFrame = ticksPerSecond() / 30;
        }

        var totalFrames = Math.round(displayTicks / ticksPerFrame);
        if (totalFrames < 0) {
            totalFrames = 0;
        }

        var components = componentsFromFrames(totalFrames, frameRate, dropFrame);
        return padZero(components.hours) + ':' + padZero(components.minutes) + ':' +
               padZero(components.seconds) + ':' + padZero(components.frames);
    }
}

if (typeof padZero !== 'function') {
    function padZero(num) {
        return (num < 10) ? '0' + num : String(num);
    }
}

if (typeof createMarker !== 'function') {
    function createMarker(sequence, time, name, highlight) {
        try {
            if (!sequence || !sequence.markers || !sequence.markers.createMarker) {
                $.writeln('createMarker fallback: sequence markers API unavailable');
                return null;
            }
            var marker = sequence.markers.createMarker(time);
            marker.name = name || 'Generated Marker';
            marker.comments = 'Generated by Slate Builder';
            if (highlight && marker.setColorByIndex) {
                try {
                    marker.setColorByIndex(2);
                } catch (colorError) {
                    $.writeln('createMarker fallback: setColorByIndex failed: ' + colorError.toString());
                }
            }
            return marker;
        } catch (markerError) {
            $.writeln('createMarker fallback error: ' + markerError.toString());
            return null;
        }
    }
}

function sanitizeTimecodeString(timecode) {
    if (!timecode) {
        return "00:00:00:00";
    }
    var sanitized = String(timecode);
    if (sanitized.indexOf(';') !== -1) {
        sanitized = sanitized.replace(/;/g, ':');
    }
    return sanitized;
}

function normalizeDateString(value) {
    if (!value) {
        return '';
    }
    try {
        var parts = String(value).split(/[\/-]/);
        if (parts.length === 3) {
            var month = parts[0];
            var day = parts[1];
            var year = parts[2];
            if (year.length === 2) {
                year = '20' + year;
            }
            var mm = ('0' + parseInt(month, 10)).slice(-2);
            var dd = ('0' + parseInt(day, 10)).slice(-2);
            return mm + '/' + dd + '/' + year;
        }
    } catch (_) {}
    return String(value);
}

function findMogrtParamByNames(properties, names) {
    if (!properties || !names || names.length === 0) {
        return null;
    }
    for (var i = 0; i < names.length; i++) {
        var targetName = names[i];
        var param = null;
        try {
            if (properties.getParamForDisplayName) {
                param = properties.getParamForDisplayName(targetName);
            }
        } catch (e) {
            param = null;
        }
        if (!param) {
            try {
                for (var j = 0; j < properties.numItems; j++) {
                    var prop = properties[j];
                    if (prop && prop.displayName === targetName) {
                        param = prop;
                        break;
                    }
                }
            } catch (listError) {
                param = null;
            }
        }
        if (param) {
            return param;
        }
    }
    return null;
}

function applyTextUpdates(properties, mappings) {
    if (!properties || !mappings) {
        return;
    }
    for (var i = 0; i < mappings.length; i++) {
        var mapping = mappings[i];
        if (!mapping || typeof mapping.value === 'undefined') {
            continue;
        }
        
        // Apply dynamic scaling if text is too long
        var displayValue = mapping.value;
        if (mapping.maxLength && displayValue && displayValue.length > mapping.maxLength) {
            // DISABLED: Let AE expressions handle all scaling - no manual font size changes
            $.writeln('Text "' + displayValue + '" is ' + displayValue.length + ' chars - letting AE expression handle scaling');
            // Manual font scaling disabled to preserve AE auto-scaling expressions
        }
        
        try {
            var param = findMogrtParamByNames(properties, mapping.names || []);
            if (!param) {
                $.writeln('Parameter not found for names: ' + (mapping.names || []).join(', '));
                continue;
            }
            $.writeln('Found text parameter: ' + param.displayName + ' (target: ' + (mapping.names || []).join(',') + ')');
            try {
                // Set text exactly like a user would type it - no font size interference
                param.setValue(displayValue, true);
                $.writeln('Set ' + mapping.label + ' text: ' + displayValue);
                continue;
            } catch (directError) {
                $.writeln('Direct setValue failed for ' + param.displayName + ': ' + directError.toString());
            }

            try {
                var currentVal = param.getValue();
                if (typeof currentVal === 'string' && currentVal.indexOf('{') === 0) {
                    var jsonVal = JSON.parse(currentVal);
                    jsonVal.textEditValue = displayValue;
                    if (jsonVal.fontTextRunLength) {
                        jsonVal.fontTextRunLength = [displayValue.length];
                    }
                    param.setValue(JSON.stringify(jsonVal), true);
                    $.writeln('Set ' + mapping.label + ' via JSON: ' + displayValue);
                } else {
                    $.writeln('Current value not JSON for ' + param.displayName + '; skipping JSON approach.');
                }
            } catch (jsonError) {
                $.writeln('JSON update failed for ' + param.displayName + ': ' + jsonError.toString());
            }
        } catch (mappingError) {
            $.writeln('applyTextUpdates error: ' + mappingError.toString());
        }
    }
}

// Function removed - no longer forcing expression refresh
// Your AE expressions should work naturally when text is set

function setTrackItemTimeRange(clip, startTicks, endTicks) {
    try {
        if (!clip) {
            return;
        }
        if (clip.start && typeof clip.start === 'object' && typeof clip.start.ticks !== 'undefined') {
            var startTime = clip.start;
            startTime.ticks = startTicks;
            clip.start = startTime;
        }
        if (clip.end && typeof clip.end === 'object' && typeof clip.end.ticks !== 'undefined') {
            var endTime = clip.end;
            endTime.ticks = endTicks;
            clip.end = endTime;
        }
        if (clip.inPoint && typeof clip.inPoint === 'object' && typeof clip.inPoint.ticks !== 'undefined') {
            var inPoint = clip.inPoint;
            inPoint.ticks = 0;
            clip.inPoint = inPoint;
        }
        if (clip.outPoint && typeof clip.outPoint === 'object' && typeof clip.outPoint.ticks !== 'undefined') {
            var outPoint = clip.outPoint;
            outPoint.ticks = Math.max(0, endTicks - startTicks);
            clip.outPoint = outPoint;
        }
        if (clip.duration && typeof clip.duration === 'object' && typeof clip.duration.ticks !== 'undefined') {
            var duration = clip.duration;
            duration.ticks = Math.max(0, endTicks - startTicks);
            clip.duration = duration;
        }
    } catch (e) {
        $.writeln('setTrackItemTimeRange error: ' + e.toString());
    }
}

function parseTimecodeToTicks(sequence, timecode) {
    var seq = getSequenceFromContext(sequence);
    var offsetTicks = rawTimecodeStringToTicks(timecode, seq);
    var zeroPoint = getSequenceZeroPointTicks(seq);
    var baselineTicks = offsetTicks - zeroPoint;
    if (baselineTicks < 0) {
        baselineTicks = 0;
    }
    return baselineTicks;
}

function ensurePositiveNumber(value, fallback) {
    var num = Number(value);
    if (isNaN(num) || num <= 0) {
        return fallback;
    }
    return num;
}

function computeSlateTimings(sequence, count, options) {
    var timelineOptions = options || {};
    var firstTimecode = timelineOptions.startTimecode || "00:59:50:00";
    var intervalMinutes = ensurePositiveNumber(timelineOptions.intervalMinutes, 1);
    var slateSeconds = ensurePositiveNumber(timelineOptions.slateDurationSeconds, 5);

    var rawBlackSeconds = timelineOptions.blackDurationSeconds;
    var blackSeconds;
    if (typeof rawBlackSeconds === 'undefined' || rawBlackSeconds === null || rawBlackSeconds === '') {
        blackSeconds = 5;
    } else {
        var parsedBlack = Number(rawBlackSeconds);
        if (isNaN(parsedBlack) || parsedBlack < 0) {
            blackSeconds = 5;
        } else {
            blackSeconds = parsedBlack;
        }
    }

    var sequenceStartTicks = 0;
    if (typeof timelineOptions.zeroPointTicks === 'number' && isFinite(timelineOptions.zeroPointTicks)) {
        sequenceStartTicks = timelineOptions.zeroPointTicks;
        $.writeln('Using provided zeroPointTicks: ' + sequenceStartTicks);
    } else {
        sequenceStartTicks = getSequenceZeroPointTicks(sequence);
        $.writeln('Using sequence zero point: ' + sequenceStartTicks);
    }

    var requestedTicks = rawTimecodeStringToTicks(firstTimecode, sequence);
    var sequenceZeroPoint = getSequenceZeroPointTicks(sequence);
    $.writeln('DEBUG: firstTimecode=' + firstTimecode + ', requestedTicks=' + requestedTicks + ', sequenceZeroPoint=' + sequenceZeroPoint);
    
    // CORRECTED LOGIC: Position relative to sequence zero point
    // If user wants 00:59:50:00 and sequence starts at 00:59:50:00, position should be 0
    var firstSlateTicks = requestedTicks - sequenceZeroPoint;
    $.writeln('DEBUG: calculated firstSlateTicks=' + firstSlateTicks + ' (timeline position)');
    if (firstSlateTicks < 0) {
        firstSlateTicks = 0;
    }
    
    var frameRate = detectSequenceFrameRate(sequence);
    if (!frameRate || !isFinite(frameRate) || frameRate <= 0) {
        frameRate = 30;
    }

    var ticksPerFrameExact = ticksPerSecond() / frameRate;
    if (!isFinite(ticksPerFrameExact) || ticksPerFrameExact <= 0) {
        ticksPerFrameExact = ticksPerSecond() / 30;
        frameRate = 30;
    }

    var frameDurationTicks = Math.max(1, Math.round(ticksPerFrameExact));

    function secondsToFrameCount(seconds) {
        var numeric = Number(seconds);
        if (isNaN(numeric) || !isFinite(numeric)) {
            numeric = 0;
        }
        if (numeric <= 0) {
            return 1;
        }
        
        // For dropframe sequences, we need precise frame calculations
        var dropFrame = detectDropFrame(sequence, null);
        if (dropFrame && (Math.abs(frameRate - 29.97) < 0.02 || Math.abs(frameRate - 59.94) < 0.02)) {
            // Use exact frame count calculation for dropframe timecode
            var nominalFrameRate = (Math.abs(frameRate - 29.97) < 0.02) ? 30 : 60;
            var exactFrames = Math.round(numeric * nominalFrameRate);
            
            // For dropframe, ensure we have the exact number of frames for clean timing
            if (exactFrames <= 0) {
                exactFrames = 1;
            }
            $.writeln('secondsToFrameCount: ' + numeric + 's = ' + exactFrames + ' frames (dropframe=' + dropFrame + ', nominalRate=' + nominalFrameRate + ')');
            return exactFrames;
        } else {
            // Non-dropframe calculation
            var frames = Math.round(numeric * frameRate);
            if (frames <= 0) {
                frames = 1;
            }
            $.writeln('secondsToFrameCount: ' + numeric + 's = ' + frames + ' frames (non-dropframe, frameRate=' + frameRate + ')');
            return frames;
        }
    }

    var slateFrames = secondsToFrameCount(slateSeconds);
    var blackFrames = secondsToFrameCount(blackSeconds);
    
    // Precise frame calculation for 59.94 fps sequences  
    var dropFrame = detectDropFrame(sequence, null);
    if (Math.abs(frameRate - 59.9400599400599) < 0.001) {
        if (dropFrame) {
            // For 59.94 drop frame: calculate exact frames using timecode boundaries
            if (slateSeconds === 5) {
                // Calculate frames from 00:59:50:00 to 00:59:55:00
                var slateStartFrames = framesFromTimecodeComponents(0, 59, 50, 0, frameRate, dropFrame);
                var slateEndFrames = framesFromTimecodeComponents(0, 59, 55, 0, frameRate, dropFrame);
                slateFrames = slateEndFrames - slateStartFrames;
                $.writeln('59.94fps drop frame precision: Using ' + slateFrames + ' frames for 5-second slate duration (was ' + secondsToFrameCount(slateSeconds) + ')');
            }
            if (blackSeconds === 5) {
                // Calculate frames from 00:59:55:00 to 01:00:00:00
                var blackStartFrames = framesFromTimecodeComponents(0, 59, 55, 0, frameRate, dropFrame);
                var blackEndFrames = framesFromTimecodeComponents(1, 0, 0, 0, frameRate, dropFrame);
                blackFrames = blackEndFrames - blackStartFrames;
                $.writeln('59.94fps drop frame precision: Using ' + blackFrames + ' frames for 5-second black duration (was ' + secondsToFrameCount(blackSeconds) + ')');
            }
        } else {
            // For 59.94 non-drop frame: use 300 frames
            if (slateSeconds === 5) {
                slateFrames = 300; // Exact 5 seconds at 59.94 non-drop frame
                $.writeln('59.94fps non-drop frame precision: Using 300 frames for 5-second slate duration (was ' + secondsToFrameCount(slateSeconds) + ')');
            }
            if (blackSeconds === 5) {
                blackFrames = 300; // Exact 5 seconds for black to end at round timecode
                $.writeln('59.94fps non-drop frame precision: Using 300 frames for 5-second black duration (was ' + secondsToFrameCount(blackSeconds) + ')');
            }
        }
    } else {
        // Keep 302 frame override for testing other frame rates
        if (slateSeconds === 5) {
            slateFrames = 302;
            $.writeln('Override: Using 302 frames for 5-second slate duration (was ' + secondsToFrameCount(slateSeconds) + ')');
        }
        if (blackSeconds === 5) {
            blackFrames = 302;
            $.writeln('Override: Using 302 frames for 5-second black duration (was ' + secondsToFrameCount(blackSeconds) + ')');
        }
    }
    var intervalSeconds = intervalMinutes * 60;
    var intervalFrames = Math.round(intervalSeconds * frameRate);
    if (!isFinite(intervalFrames) || intervalFrames <= 0) {
        intervalFrames = slateFrames + blackFrames;
    }
    
    // Fix 59.94 fps interval math for drop frame timecode
    var dropFrame = detectDropFrame(sequence, null);
    if (Math.abs(frameRate - 59.9400599400599) < 0.001 && intervalMinutes === 1) {
        if (dropFrame) {
            // For drop frame, calculate exact frames between minute boundaries
            // From 00:59:50:00 to 01:00:50:00 should be exactly 1 minute in drop frame timecode
            var startTimecode = "00:59:50:00";
            var endTimecode = "01:00:50:00";
            var startFrames = framesFromTimecodeComponents(0, 59, 50, 0, frameRate, dropFrame);
            var endFrames = framesFromTimecodeComponents(1, 0, 50, 0, frameRate, dropFrame);
            intervalFrames = endFrames - startFrames;
            $.writeln('59.94fps drop frame correction: Using ' + intervalFrames + ' frames for 1-minute interval (calculated from timecode boundaries)');
        } else {
            // Non-drop frame 59.94: use exact calculation
            intervalFrames = 3600;
            $.writeln('59.94fps non-drop frame correction: Using 3600 frames for 1-minute interval (was ' + Math.round(60 * frameRate) + ')');
        }
    }
    if (intervalFrames < (slateFrames + blackFrames)) {
        $.writeln("Interval minutes too small for slate+black duration; extending spacing automatically.");
        intervalFrames = slateFrames + blackFrames;
    }

    var slateDurationTicks = frameDurationTicks * Math.max(1, slateFrames);
    var blackDurationTicks = frameDurationTicks * Math.max(1, blackFrames);
    var intervalFrameTotal = Math.max(slateFrames + blackFrames, intervalFrames);
    var intervalTicks = frameDurationTicks * intervalFrameTotal;
    
    // Debug logging for timing calculations
    $.writeln('=== TIMING CALCULATION DEBUG ===');
    $.writeln('Sequence: ' + (sequence ? sequence.name : 'Unknown'));
    $.writeln('Frame Rate: ' + frameRate + ', Drop Frame: ' + detectDropFrame(sequence, null));
    $.writeln('Slate Duration: ' + slateSeconds + 's = ' + slateFrames + ' frames');
    $.writeln('Black Duration: ' + blackSeconds + 's = ' + blackFrames + ' frames');
    $.writeln('Frame Duration Ticks: ' + frameDurationTicks);
    $.writeln('Slate Duration Ticks: ' + slateDurationTicks);
    $.writeln('Black Duration Ticks: ' + blackDurationTicks);
    $.writeln('Black Duration Check: ' + (blackDurationTicks / ticksPerSecond()) + ' seconds actual');
    $.writeln('================================');

    var placements = [];
    for (var i = 0; i < count; i++) {
        // Calculate exact timecode for each slate to avoid cumulative errors
        var targetSlateTimecode = calculateSlateTimecode(firstTimecode, i, intervalMinutes);
        var slateStart = rawTimecodeStringToTicks(targetSlateTimecode, sequence) - sequenceStartTicks;
        var blackStart = slateStart + slateDurationTicks;
        var blackEnd = blackStart + blackDurationTicks;
        $.writeln('Slate ' + (i + 1) + ' timing: slateStart=' + ticksToTime(slateStart) + ', blackStart=' + ticksToTime(blackStart) + ', blackEnd=' + ticksToTime(blackEnd) + ', interval=' + intervalMinutes + 'min');
        placements.push({
            slateStart: slateStart,
            blackStart: blackStart,
            blackEnd: blackEnd,
            contentStart: blackEnd
        });
    }

    return {
        placements: placements,
        slateDurationTicks: slateDurationTicks,
        blackDurationTicks: blackDurationTicks,
        zeroPointTicks: sequenceStartTicks,
        frameDurationTicks: frameDurationTicks,
        slateFrames: slateFrames,
        blackFrames: blackFrames,
        intervalFrames: intervalFrameTotal
    };
}

function calculateSlateTimecode(firstTimecode, slateIndex, intervalMinutes) {
    // Parse the first timecode
    var parts = firstTimecode.split(/[;:]/);
    var hours = parseInt(parts[0], 10);
    var minutes = parseInt(parts[1], 10);
    var seconds = parseInt(parts[2], 10);
    var frames = parseInt(parts[3], 10);
    
    // Calculate target time for this slate
    var totalMinutes = hours * 60 + minutes + (slateIndex * intervalMinutes);
    var targetHours = Math.floor(totalMinutes / 60);
    var targetMinutes = totalMinutes % 60;
    
    // Format back to timecode string (keep same frame and second)
    var targetTimecode = padZero(targetHours) + ';' + padZero(targetMinutes) + ';' + padZero(seconds) + ';' + padZero(frames);
    
    return targetTimecode;
}

function padZero(num) {
    return (num < 10 ? '0' : '') + num;
}

function fileExistsAtPath(path) {
    if (!path) {
        return false;
    }
    try {
        var file = new File(path);
        return file.exists;
    } catch (error) {
        return false;
    }
}

function resolveMogrtPath(preferredPath) {
    if (preferredPath && fileExistsAtPath(preferredPath)) {
        cachedMogrtPath = preferredPath;
        return preferredPath;
    }

    if (cachedMogrtPath && fileExistsAtPath(cachedMogrtPath)) {
        return cachedMogrtPath;
    }

    var discovered = discoverMogrtPathOnDisk();
    if (discovered) {
        cachedMogrtPath = discovered;
        return discovered;
    }

    return null;
}

function normalizeFsPath(path) {
    if (!path) {
        return path;
    }
    try {
        var file = new File(path);
        if (file.exists) {
            return file.fsName;
        }
        return file.fsName; // fsName may still be useful even if file not found
    } catch (error) {
        $.writeln('normalizeFsPath fallback for ' + path + ': ' + error.toString());
        try {
            return decodeURI(path);
        } catch (decodeError) {
            return path;
        }
    }
}

function discoverMogrtPathOnDisk() {
    var candidates = [];

    try {
        var extPath = getExtensionPath();
        if (extPath) {
            candidates.push(extPath + "/AE_SLATES/BLANK_SLATE.mogrt");
            candidates.push(extPath + "/mogrt/BLANK_SLATE.mogrt");
            candidates.push(extPath + "/assets/BLANK_SLATE.mogrt");
            candidates.push(extPath + "/../AE_SLATES/BLANK_SLATE.mogrt");
            candidates.push(extPath + "/../../AE_SLATES/BLANK_SLATE.mogrt");
        }
    } catch (extensionError) {
        $.writeln("Error while gathering extension paths: " + extensionError.toString());
    }

    var userLibraries = collectStandardMogrtCandidates();
    for (var i = 0; i < userLibraries.length; i++) {
        candidates.push(userLibraries[i]);
    }

    try {
        var userFolder = Folder.myDocuments ? Folder.myDocuments.parent : null;
        if (userFolder && userFolder.fullName) {
            candidates.push(userFolder.fullName + "/SynologyDrive/SCRIPTS/SLATE_BUILDER_EXTENSION/AE_SLATES/BLANK_SLATE.mogrt");
        }
    } catch (fallbackError) {
        $.writeln("Fallback path resolution error: " + fallbackError.toString());
    }

        for (var j = 0; j < candidates.length; j++) {
            var candidate = candidates[j];
            if (fileExistsAtPath(candidate)) {
                try {
                    var foundFile = new File(candidate);
                return foundFile.fsName;
            } catch (normalizeError) {
                $.writeln("Failed to normalise candidate path: " + normalizeError.toString());
                return candidate;
            }
        }
    }

    return null;
}

function collectStandardMogrtCandidates() {
    var paths = [];
    try {
        var userData = Folder.userData;
        if (userData && userData.fullName) {
            paths.push(userData.fullName + "/Adobe/Common/Motion Graphics Templates/BLANK_SLATE.mogrt");
        }
    } catch (userDataError) {
        $.writeln("userData lookup failed: " + userDataError.toString());
    }

    try {
        var documents = Folder.myDocuments;
        if (documents && documents.fullName) {
            paths.push(documents.fullName + "/Adobe/Essential Graphics/BLANK_SLATE.mogrt");
            paths.push(documents.fullName + "/Motion Graphics Templates/Local/BLANK_SLATE.mogrt");
        }
    } catch (docsError) {
        $.writeln("documents lookup failed: " + docsError.toString());
    }

    return paths;
}

function ensureVideoTrackAvailability(sequence, desiredIndex) {
    try {
        if (!sequence || !sequence.videoTracks) {
            return 0;
        }
        var currentCount = sequence.videoTracks.numTracks;
        if (currentCount === 0) {
            if (sequence.videoTracks.addTrack) {
                sequence.videoTracks.addTrack();
                currentCount = sequence.videoTracks.numTracks;
            }
        }
        while (desiredIndex >= sequence.videoTracks.numTracks) {
            if (sequence.videoTracks.addTrack) {
                sequence.videoTracks.addTrack();
            } else {
                desiredIndex = sequence.videoTracks.numTracks - 1;
                break;
            }
        }
        if (desiredIndex < 0) {
            desiredIndex = 0;
        }
        if (desiredIndex >= sequence.videoTracks.numTracks) {
            desiredIndex = sequence.videoTracks.numTracks - 1;
        }
    } catch (videoTrackError) {
        $.writeln("ensureVideoTrackAvailability error: " + videoTrackError.toString());
        desiredIndex = 0;
    }
    return desiredIndex;
}

function ensureAudioTrackAvailability(sequence, desiredIndex) {
    if (desiredIndex === -1) {
        return -1;
    }
    try {
        if (!sequence || !sequence.audioTracks) {
            return 0;
        }
        if (!sequence.audioTracks.numTracks || sequence.audioTracks.numTracks === 0) {
            if (sequence.audioTracks.addTrack) {
                sequence.audioTracks.addTrack();
            }
        }
        while (desiredIndex >= sequence.audioTracks.numTracks) {
            if (sequence.audioTracks.addTrack) {
                sequence.audioTracks.addTrack();
            } else {
                desiredIndex = sequence.audioTracks.numTracks - 1;
                break;
            }
        }
        if (desiredIndex < 0) {
            desiredIndex = 0;
        }
        if (desiredIndex >= sequence.audioTracks.numTracks) {
            desiredIndex = sequence.audioTracks.numTracks - 1;
        }
    } catch (audioTrackError) {
        $.writeln("ensureAudioTrackAvailability error: " + audioTrackError.toString());
        desiredIndex = 0;
    }
    if (desiredIndex < 0) {
        desiredIndex = 0;
    }
    return desiredIndex;
}

function attemptImportMGT(sequence, path, startTicks, videoTrackOffset, audioTrackOffset) {
    var ticksString = String(startTicks);
    try {
        var clip = sequence.importMGT(path, ticksString, videoTrackOffset, audioTrackOffset);
        if (clip) {
            return clip;
        }
    } catch (primaryError) {
        $.writeln("Primary importMGT failed: " + primaryError.toString());
    }

    try {
        $.writeln("Retrying importMGT with audioTrackOffset=0");
        var clipRetryAudio = sequence.importMGT(path, ticksString, videoTrackOffset, 0);
        if (clipRetryAudio) {
            return clipRetryAudio;
        }
    } catch (retryAudioError) {
        $.writeln("importMGT retry with audio=0 failed: " + retryAudioError.toString());
    }

    try {
        $.writeln("Retrying importMGT with audioTrackOffset=-1 (no audio)");
        var clipRetryNoAudio = sequence.importMGT(path, ticksString, videoTrackOffset, -1);
        if (clipRetryNoAudio) {
            return clipRetryNoAudio;
        }
    } catch (retryNoAudioError) {
        $.writeln("importMGT retry with audio=-1 failed: " + retryNoAudioError.toString());
    }

    return null;
}

function persistBuildLog(logLines) {
    try {
        if (!Folder || !File) {
            return null;
        }
        var documents = null;
        try {
            documents = Folder.myDocuments;
        } catch (_) {
            documents = null;
        }
        if (!documents || !documents.fullName) {
            return null;
        }

        var baseFolder = new Folder(documents.fullName + '/SlateBuilder');
        if (!baseFolder.exists) {
            try {
                baseFolder.create();
            } catch (createError) {
                $.writeln('persistBuildLog: failed to create folder (' + createError.toString() + ')');
                return null;
            }
        }

        var filePath = baseFolder.fullName + '/last-build-log.txt';
        var file = new File(filePath);
        file.encoding = 'UTF8';
        if (file.open('w')) {
            try {
                var text = Array.isArray(logLines) ? logLines.join('\n') : String(logLines);
                file.write(text);
            } finally {
                file.close();
            }
            return filePath;
        }
        return null;
    } catch (persistError) {
        $.writeln('persistBuildLog error: ' + persistError.toString());
        return null;
    }
}

buildSlatesInTimeline = function(dataString) {
    var originalWriteln = $.writeln;
    var logBuffer = [];
    $.writeln = function(message) {
        try {
            if (originalWriteln) {
                originalWriteln(message);
            }
        } catch (_) {
            // Ignore write failures
        }
        try {
            logBuffer.push(String(message));
        } catch (_) {
            // Ignore stringify failures
        }
    };

    var response;
    try {
        $.writeln("SlateBuilder::buildSlatesInTimeline v2025-09-19A (Fixed Black Duration)");
        
        // Clear black video cache to ensure we use updated logic with correct duration
        clearBlackVideoCache();
        
        // First check if we have a project open and an active sequence
        var activeSequence = getActiveSequenceOrThrow();

        var data = JSON.parse(dataString);
        var parsedData = data.parsedData;
        var providedMogrtPath = data.mogrtPath || null;
        
        // Note: app.beginUndoGroup is not supported in Premiere Pro ExtendScript
        
        var sequence = activeSequence;

        // Resolve MOGRT path without forcing Premiere to re-import it into the project bin
        $.writeln("Looking for MOGRT with path: " + (providedMogrtPath || "auto-detect"));
        var mogrtPath = resolveMogrtPath(providedMogrtPath);
        if (!mogrtPath) {
            throw new Error("BLANK_SLATE.mogrt not found on disk. Checked extension folders and user libraries.");
        }

        var mogrtDisplayName = mogrtPath;
        try {
            var mogrtFile = new File(mogrtPath);
            mogrtDisplayName = mogrtFile.displayName ? mogrtFile.displayName : mogrtFile.name;
        } catch (_) {
            // Leave mogrtDisplayName as path string if File fails
        }
        var mogrtPathFs = normalizeFsPath(mogrtPath);
        $.writeln("Using MOGRT at: " + mogrtPathFs + " (" + mogrtDisplayName + ")" +
                  ", exists=" + fileExistsAtPath(mogrtPath));

        if (!sequence.importMGT) {
            throw new Error("Sequence.importMGT is not available in this version of Premiere Pro.");
        }
        
        if (!sequence.videoTracks || sequence.videoTracks.numTracks === 0 || !sequence.videoTracks[0]) {
            throw new Error("No video track available");
        }

        var sequenceZeroPointTicks = 0;
        try {
            var seqFrameRate = detectSequenceFrameRate(sequence);
            var seqDrop = detectDropFrame(sequence, null);
            sequenceZeroPointTicks = getSequenceZeroPointTicks(sequence);
            $.writeln('MAIN DEBUG: getSequenceZeroPointTicks returned: ' + sequenceZeroPointTicks);
            
            // Fallback: if getSequenceZeroPointTicks returns 0, try to get sequence.zeroPoint directly
            $.writeln('MAIN DEBUG: Checking fallback conditions - sequenceZeroPointTicks=' + sequenceZeroPointTicks + ', sequence.zeroPoint=' + (sequence.zeroPoint ? 'exists' : 'null'));
            if (sequence.zeroPoint) {
                $.writeln('MAIN DEBUG: sequence.zeroPoint.ticks=' + sequence.zeroPoint.ticks);
            }
            if (sequenceZeroPointTicks === 0 && sequence.zeroPoint && sequence.zeroPoint.ticks) {
                sequenceZeroPointTicks = Number(sequence.zeroPoint.ticks);
                $.writeln('MAIN DEBUG: Using sequence.zeroPoint.ticks directly: ' + sequenceZeroPointTicks);
            } else if (sequenceZeroPointTicks === 0 && sequence.zeroPoint && typeof sequence.zeroPoint === 'number') {
                sequenceZeroPointTicks = Number(sequence.zeroPoint);
                $.writeln('MAIN DEBUG: Using sequence.zeroPoint as number: ' + sequenceZeroPointTicks);
            }
            $.writeln('Sequence diagnostics: timebase=' + sequence.timebase + ', fps=' + seqFrameRate + ', drop=' + seqDrop + ', zeroPointTicks=' + sequenceZeroPointTicks + ', videoDisplayFormat=' + sequence.videoDisplayFormat);
            try {
                if (sequence.startTime && typeof sequence.startTime.ticks !== 'undefined') {
                    $.writeln('Sequence startTime.ticks=' + sequence.startTime.ticks);
                }
            } catch (_) {}
            try {
                if (sequence.zeroPoint && typeof sequence.zeroPoint.ticks !== 'undefined') {
                    $.writeln('Sequence zeroPoint.ticks=' + sequence.zeroPoint.ticks);
                }
            } catch (_) {}
            try {
                if (sequence.getSettings) {
                    var seqSettings = sequence.getSettings();
                    if (seqSettings) {
                        var keys = [];
                        for (var key in seqSettings) {
                            try {
                                keys.push(key);
                            } catch (_) {}
                        }
                        if (keys.length > 0) {
                            $.writeln('Sequence settings keys: ' + keys.join(','));
                        }
                        if (seqSettings.videoDisplayStartTime) {
                            $.writeln('Settings.videoDisplayStartTime=' + seqSettings.videoDisplayStartTime);
                        }
                        if (seqSettings.zeroPoint) {
                            $.writeln('Settings.zeroPoint=' + seqSettings.zeroPoint);
                        }
                        if (seqSettings.dropFrame) {
                            $.writeln('Settings.dropFrame=' + seqSettings.dropFrame);
                        }
                    }
                }
            } catch (settingsDiagError) {
                $.writeln('Sequence settings diagnostics error: ' + settingsDiagError.toString());
            }
        } catch (diagError) {
            $.writeln('Sequence diagnostics error: ' + diagError.toString());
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
        
        var timelineSettings = data.timeline || {};
        var firstSlateTimecode = timelineSettings.startTimecode || timelineSettings.firstSlateTimecode || data.firstSlateTimecode || "00:59:50:00";
        var intervalMinutes = timelineSettings.intervalMinutes || data.intervalMinutes || 1;
        var slateSeconds = data.slateDuration || timelineSettings.slateDurationSeconds || 5;
        var blackSeconds = data.blackDuration || timelineSettings.blackDurationSeconds || 5;
        var videoTrackOffset = parseInt(timelineSettings.videoTrackOffset, 10);
        if (isNaN(videoTrackOffset) || videoTrackOffset < 0) {
            videoTrackOffset = 0;
        }
        var rawAudioOffset = (typeof timelineSettings.audioTrackOffset !== 'undefined') ? timelineSettings.audioTrackOffset : -1;
        var audioTrackOffset = parseInt(rawAudioOffset, 10);
        if (isNaN(audioTrackOffset)) {
            audioTrackOffset = -1;
        }

        videoTrackOffset = ensureVideoTrackAvailability(sequence, videoTrackOffset);
        audioTrackOffset = ensureAudioTrackAvailability(sequence, audioTrackOffset);

        var toneTrackIndex = ensureAudioTrackAvailability(sequence, audioTrackOffset === -1 ? 0 : audioTrackOffset);
        if (toneTrackIndex < 0) {
            toneTrackIndex = 0;
        }

        var placementPlan = computeSlateTimings(sequence, slateItems.length, {
            startTimecode: firstSlateTimecode,
            intervalMinutes: intervalMinutes,
            slateDurationSeconds: slateSeconds,
            blackDurationSeconds: blackSeconds,
            zeroPointTicks: sequenceZeroPointTicks
        });

        var frameDurationTicks = placementPlan.frameDurationTicks;
        if (!frameDurationTicks || frameDurationTicks <= 0) {
            var fallbackFrameRate = detectSequenceFrameRate(sequence);
            frameDurationTicks = Math.max(1, Math.round(ticksPerSecond() / fallbackFrameRate));
        }

        if (placementPlan.placements.length > 0) {
            $.writeln('Timeline placement plan: firstSlateTimecode=' + firstSlateTimecode + ', firstSlateTicks=' + placementPlan.placements[0].slateStart + ', slateDurationTicks=' + placementPlan.slateDurationTicks + ', blackDurationTicks=' + placementPlan.blackDurationTicks + ', zeroPointTicks=' + sequenceZeroPointTicks);
        } else {
            $.writeln('Timeline placement plan generated with no placements (count=0)');
        }

        for (var slateIndex = 0; slateIndex < slateItems.length; slateIndex++) {
            var placement = placementPlan.placements[slateIndex];
            var slateStartTicks = placement.slateStart;
            var slateDurationTicks = placementPlan.slateDurationTicks;
            var blackStartTicks = placement.blackStart;
            var blackDurationTicks = placementPlan.blackDurationTicks;
            var pictureStartTicks = placement.contentStart;

            $.writeln("Attempting to insert MOGRT at: " + ticksToTime(slateStartTicks) +
                      " (ticks=" + slateStartTicks + ", videoTrackOffset=" + videoTrackOffset +
                      ", audioTrackOffset=" + audioTrackOffset + ")");
            try {
                $.writeln("Sequence has " + (sequence.videoTracks ? sequence.videoTracks.numTracks : 0) + " video tracks and " +
                          (sequence.audioTracks ? sequence.audioTracks.numTracks : 0) + " audio tracks before import.");
            } catch (trackCountError) {
                $.writeln("Unable to read track counts: " + trackCountError.toString());
            }

            var slateClip = attemptImportMGT(sequence, mogrtPathFs, slateStartTicks, videoTrackOffset, audioTrackOffset);
            if (slateClip) {
                $.writeln("Successfully inserted clip: " + slateClip.name);
                
                slateClip.name = "SLATE - " + slateItems[slateIndex].title;
                setTrackItemTimeRange(slateClip, slateStartTicks, slateStartTicks + slateDurationTicks);
                
                $.writeln("Set clip duration and name. New name: " + slateClip.name);
                
                setClipMetadata(slateClip, slateBuilderMetadata, "true");
                builtClips.push(slateClip);

                $.writeln("About to update MOGRT properties for slate " + (slateIndex + 1));
                // diagnoseMOGRTClip(slateClip); // Disabled verbose diagnostics
                updateMOGRTProperties(slateClip, data, slateItems[slateIndex]);
                $.writeln("Finished updating MOGRT properties for slate " + (slateIndex + 1));

                // Insert 1-frame tone at slate start
                insertToneFrame(sequence, toneTrackIndex, slateStartTicks, frameDurationTicks, "TONE START - " + ticksToTime(slateStartTicks));
                // Put black video on the same track as MOGRTs (track 0)
                var blackVideoTrack = videoTrackOffset;
                $.writeln('About to call insertBlackVideo for slate ' + (slateIndex + 1) + ': blackStartTicks=' + blackStartTicks + ', blackDurationTicks=' + blackDurationTicks);
                insertBlackVideo(sequence, blackStartTicks, blackDurationTicks, slateIndex, slateStartTicks + slateDurationTicks, blackVideoTrack, frameDurationTicks);
                insertToneFrame(sequence, toneTrackIndex, slateStartTicks + slateDurationTicks - frameDurationTicks, frameDurationTicks, "TONE END - " + ticksToTime(slateStartTicks + slateDurationTicks));

                var markerName = "PICTURE START - " + ticksToTime(pictureStartTicks);
                createMarker(sequence, pictureStartTicks, markerName, true);
                $.writeln("Created marker: " + markerName);
            } else {
                $.writeln("Failed to insert MOGRT clip! (path=" + mogrtPathFs + ")");
                throw new Error("Failed to insert MOGRT clip for slate " + (slateIndex + 1));
            }
        }
        
        // Note: app.endUndoGroup is not supported in Premiere Pro ExtendScript
        
        var logFilePathSuccess = persistBuildLog(logBuffer);
        if (logFilePathSuccess) {
            logBuffer.push('Build log saved to: ' + logFilePathSuccess);
            persistBuildLog(logBuffer);
        }
        response = JSON.stringify({
            success: true,
            count: slateItems.length,
            log: logBuffer.join('\n')
        });
        
    } catch (error) {
        // Note: app.endUndoGroup is not supported in Premiere Pro ExtendScript
        logBuffer.push("ERROR: " + error.toString());
        var logFilePathFailure = persistBuildLog(logBuffer);
        if (logFilePathFailure) {
            logBuffer.push('Build log saved to: ' + logFilePathFailure);
            persistBuildLog(logBuffer);
        }
        response = JSON.stringify({
            success: false,
            error: error.toString(),
            log: logBuffer.join('\n')
        });
    } finally {
        $.writeln = originalWriteln;
    }

    return response;
}

function getExtensionPath() {
    if (cachedExtensionPath) {
        return cachedExtensionPath;
    }

    try {
        if (typeof File !== 'undefined' && $.fileName) {
            var scriptFile = new File($.fileName);
            if (scriptFile && scriptFile.exists) {
                var scriptFolder = scriptFile.parent;
                if (scriptFolder) {
                    var extensionFolder = scriptFolder.parent;
                    if (extensionFolder) {
                        var extensionFolderObj = new Folder(extensionFolder);
                        if (extensionFolderObj && extensionFolderObj.exists) {
                            cachedExtensionPath = extensionFolderObj.fsName;
                            return cachedExtensionPath;
                        }
                    }
                }
            }
        }
    } catch (scriptPathError) {
        $.writeln('getExtensionPath script reference error: ' + scriptPathError.toString());
    }

    try {
        // Direct path fallback - use known CEP extension location
        var knownPath = "/Users/craigrusso/Library/Application Support/Adobe/CEP/extensions/com.slatebuilder.panel";
        var testFolder = new Folder(knownPath);
        if (testFolder.exists) {
            cachedExtensionPath = testFolder.fullName || knownPath;
            return cachedExtensionPath;
        }

        // Alternative: Try to determine from common CEP extension locations
        var cepPaths = [
            Folder.userData.fullName + "/Adobe/CEP/extensions/com.slatebuilder.panel",
            "/Library/Application Support/Adobe/CEP/extensions/com.slatebuilder.panel",
            Folder.commonFiles.fullName + "/Adobe/CEP/extensions/com.slatebuilder.panel"
        ];

        for (var i = 0; i < cepPaths.length; i++) {
            testFolder = new Folder(cepPaths[i]);
            if (testFolder.exists) {
                cachedExtensionPath = testFolder.fullName;
                return cachedExtensionPath;
            }
        }

    } catch (fallbackError) {
        $.writeln('Error getting extension path: ' + fallbackError.toString());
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
        $.writeln("Updating MOGRT properties for clip: " + clip.name);
        
        var dateText = normalizeDateString(slateItem.date || data.parsedData.date || todayMDY());
        var slateTitle = slateItem.title || "";
        var projectName = slateItem.project || data.parsedData.project || "";
        var projectText = slateTitle || projectName;
        var evsName = slateItem.evs || data.parsedData.evs || "";
        var musicCut = slateItem.music || data.parsedData.music || "";
        var trtValue = slateItem.trt || data.parsedData.trt || "";
        
        $.writeln("Data to set - Title: " + slateTitle + ", Project: " + projectName + ", EVS: " + evsName + ", Music: " + musicCut + ", TRT: " + trtValue + ", Date: " + dateText);
        
        // Use the correct Premiere Pro 2025 API: getMGTComponent()
        if (clip.getMGTComponent) {
            $.writeln("Using getMGTComponent() method (Premiere Pro 2025 API)");
            
            var mgtComponent = clip.getMGTComponent();
            if (mgtComponent) {
                $.writeln("Successfully got MGT component");
                
                var properties = mgtComponent.properties;
                if (properties && properties.numItems > 0) {
                    $.writeln("MGT component has " + properties.numItems + " properties");
                    
                    // Verbose property listing disabled for cleaner logs
                    
                    // Set properties using getParamForDisplayName with dynamic scaling
                    applyTextUpdates(properties, [
                        { names: ["DATE"], value: dateText, label: "date" },
                        { names: ["PROJECT NAME"], value: projectText, label: "project/title", maxLength: 40 },
                        { names: ["EVS NAME"], value: evsName, label: "EVS name", maxLength: 30 },
                        { names: ["MUSIC CUT"], value: musicCut, label: "music cut", maxLength: 25 },
                        { names: ["TRT VALUE", "TRT"], value: trtValue, label: "TRT" }
                    ]);

                    $.writeln("=== LETTING AE EXPRESSIONS HANDLE ALL FONT SIZING ===");
                    
                } else {
                    $.writeln("MGT component has no properties - MOGRT may not have exposed parameters");
                }
            } else {
                $.writeln("getMGTComponent() returned null - this may not be a valid MOGRT");
            }
        } else {
            $.writeln("getMGTComponent method not available on this clip - falling back to legacy method");
            
            // Fallback to old method for compatibility
            if (clip.components && clip.components.numItems > 0) {
                $.writeln("Trying legacy component access...");
                for (var i = 0; i < clip.components.numItems; i++) {
                    var component = clip.components[i];
                    $.writeln("Component " + i + " matchName: " + component.matchName);
                    
                    if (component.matchName === "AE.ADBE Motion Graphics Template" || 
                        component.matchName.indexOf("Motion Graphics") !== -1) {
                        
                        $.writeln("Found legacy MOGRT component");
                        var properties = component.properties;
                        if (properties && properties.numItems > 0) {
                            $.writeln("Legacy MOGRT has " + properties.numItems + " properties");
                            // Legacy property setting code would go here if needed
                        }
                    }
                }
            }
        }
        
    } catch (error) {
        $.writeln("Error in updateMOGRTProperties: " + error.toString());
    }
}

function insertBlackVideo(sequence, startTicks, durationTicks, slateIndex, previousEndTicks, videoTrackIndex, frameDurationTicks) {
    try {
        $.writeln('insertBlackVideo called for slate ' + slateIndex + ': startTicks=' + startTicks + ' (' + ticksToTime(startTicks) + '), durationTicks=' + durationTicks);
        
        if (!durationTicks || durationTicks <= 0) {
            $.writeln('insertBlackVideo skipped: durationTicks invalid (' + durationTicks + ')');
            return;
        }
        var blackVideoItem = findBlackVideo(sequence);
        if (!blackVideoItem) {
            $.writeln('insertBlackVideo skipped: no black video item available');
            return;
        }
        
        var trackIndex = videoTrackIndex;
        if (typeof trackIndex === 'undefined' || trackIndex === null || trackIndex < 0) {
            trackIndex = 0;
        }
        if (!sequence.videoTracks || trackIndex >= sequence.videoTracks.numTracks) {
            trackIndex = ensureVideoTrackAvailability(sequence, trackIndex);
        }
        var videoTrack = sequence.videoTracks[trackIndex] || sequence.videoTracks[0];
        var startSeconds = startTicks / ticksPerSecond();
        $.writeln('Inserting black video at ' + ticksToTime(startTicks) + ' on video track ' + trackIndex + ' (startSeconds=' + startSeconds + ')');
        var blackClip = videoTrack.insertClip(blackVideoItem, startSeconds);

        if (blackClip) {
            blackClip.name = "BLACK - " + ticksToTime(startTicks);

            var enforcedRange = false;
            try {
                // Use the calculated durationTicks instead of hardcoded 5.0 seconds
                // This respects drop frame calculations for exact timing
                var clipEndTicks = startTicks + durationTicks;
                
                $.writeln('Setting BLACK clip duration: ' + durationTicks + ' ticks (' + (durationTicks / ticksPerSecond()) + ' seconds)');
                setTrackItemTimeRange(blackClip, startTicks, clipEndTicks);
                enforcedRange = true;
                $.writeln('Set black clip range: start=' + ticksToTime(startTicks) + ', end=' + ticksToTime(clipEndTicks) + ' (drop frame corrected)');
            } catch (rangeError) {
                $.writeln('Warning: Could not set black clip duration via ticks: ' + rangeError.toString());
                // Try fallback method
                try {
                    var exactEndSeconds = (startTicks / ticksPerSecond()) + 5.0;
                    if (blackClip.end && blackClip.end.seconds !== undefined) {
                        blackClip.end.seconds = exactEndSeconds;
                        $.writeln('Fallback: Set black clip end to exactly 5.0 seconds via seconds property');
                        enforcedRange = true;
                    }
                } catch (fallbackError) {
                    $.writeln('Fallback duration setting also failed: ' + fallbackError.toString());
                }
            }

            if (!enforcedRange) {
                try {
                    var durationSeconds = durationTicks / ticksPerSecond();
                    if (blackClip.duration && blackClip.duration.seconds !== undefined) {
                        blackClip.duration.seconds = durationSeconds;
                    } else if (blackClip.end && blackClip.start) {
                        var endSeconds = startSeconds + durationSeconds;
                        if (blackClip.end.seconds !== undefined) {
                            blackClip.end.seconds = endSeconds;
                        }
                    }
                } catch (durationError) {
                    $.writeln('Warning: Could not set black video duration: ' + durationError.toString());
                }
            }

            setClipMetadata(blackClip, slateBuilderMetadata, "true");
            builtClips.push(blackClip);
            $.writeln('Inserted black clip at ' + ticksToTime(startTicks) + ' durationTicks=' + durationTicks + ' on video track ' + trackIndex);
        }

    } catch (error) {
        // Continue if black video insertion fails
        $.writeln('insertBlackVideo error: ' + error.toString());
    }
}

function insertToneFrame(sequence, audioTrackIndex, startTicks, frameDurationTicks, label) {
    try {
        $.writeln('insertToneFrame called: ' + label + ' at ' + ticksToTime(startTicks) + ' (audioTrack=' + audioTrackIndex + ', duration=' + frameDurationTicks + ')');
        
        if (audioTrackIndex < 0 || !frameDurationTicks) {
            $.writeln('insertToneFrame skipped: invalid audioTrackIndex/frameDuration (' + audioTrackIndex + ', ' + frameDurationTicks + ')');
            return;
        }
        if (!sequence || !sequence.audioTracks || sequence.audioTracks.numTracks === 0) {
            $.writeln('insertToneFrame skipped: sequence has no audio tracks');
            return;
        }

        var toneItem = findToneAudioClip(sequence);
        if (!toneItem) {
            $.writeln('insertToneFrame skipped: tone.wav not found');
            return;
        }

        var trackIndex = audioTrackIndex;
        if (trackIndex >= sequence.audioTracks.numTracks) {
            trackIndex = ensureAudioTrackAvailability(sequence, trackIndex);
        }
        if (trackIndex < 0 || trackIndex >= sequence.audioTracks.numTracks) {
            trackIndex = 0;
        }
        var audioTrack = sequence.audioTracks[trackIndex];
        if (!audioTrack || !audioTrack.insertClip) {
            $.writeln('insertToneFrame skipped: audio track not available');
            return;
        }

        // Insert the tone item (this will insert both video and audio tracks by default)
        // We need to specifically target only the audio track
        var startSeconds = startTicks / ticksPerSecond();
        $.writeln('Attempting to insert tone audio-only at ' + ticksToTime(startTicks) + ' (startSeconds=' + startSeconds + ')');
        
        // Try to insert only on audio track - this may still insert video
        var toneClip = audioTrack.insertClip(toneItem, startSeconds);
        if (toneClip) {
            try {
                toneClip.name = label || ('TONE - ' + ticksToTime(startTicks));
            } catch (_) {}
            
            try {
                var endTicks = startTicks + Math.max(1, frameDurationTicks);
                setTrackItemTimeRange(toneClip, startTicks, endTicks);
            } catch (toneRangeError) {
                $.writeln('Warning: Could not enforce tone clip duration: ' + toneRangeError.toString());
            }
            
            // Metadata marker for cleanup/identification
            setClipMetadata(toneClip, slateBuilderMetadata, "true");
            builtClips.push(toneClip);
            $.writeln('Inserted 1-frame tone audio clip at ' + ticksToTime(startTicks) + ' on audio track ' + trackIndex);
        } else {
            $.writeln('Failed to insert tone clip at ' + ticksToTime(startTicks));
        }
    } catch (error) {
        $.writeln('insertToneFrame error: ' + error.toString());
    }
}

function findBlackVideo(sequence) {
    try {
        $.writeln('findBlackVideo() called - searching for BLACK.png');
        // Check if we already have a cached item that's still valid
        if (cachedBlackVideoItem) {
            try {
                if (cachedBlackVideoItem.name) {
                    $.writeln('Using cached black item: ' + cachedBlackVideoItem.name);
                    return cachedBlackVideoItem;
                }
            } catch (_) {
                cachedBlackVideoItem = null;
            }
        }

        // Search for existing black video items in project (including bins)
        var foundItem = findProjectItemRecursive(app.project.rootItem, function(item) {
            if (!item || !item.name) {
                return false;
            }
            var lower = item.name.toLowerCase();
            return (lower.indexOf('slate builder black') !== -1 || 
                    lower.indexOf('black video') !== -1 || 
                    lower.indexOf('black.png') !== -1);
        });
        
        if (foundItem) {
            $.writeln('Found existing black item: ' + foundItem.name);
            cachedBlackVideoItem = foundItem;
            blackVideoMissingLogged = false;
            return foundItem;
        }

        // Only try to import if we haven't already tried and failed
        if (!blackImportAttempted) {
            blackImportAttempted = true;
            var blackPngPath = '/Users/craigrusso/SynologyDrive/SCRIPTS/SLATE_BUILDER_EXTENSION/AE_SLATES/BLACK.png';
            $.writeln('Attempting to import BLACK.png from: ' + blackPngPath);
            var imported = importBlackPngFile(blackPngPath);
            if (imported) {
                cachedBlackVideoItem = imported;
                blackVideoMissingLogged = false;
                $.writeln('Successfully cached imported BLACK.png');
                return imported;
            } else {
                $.writeln('BLACK.png import failed - no item returned');
            }
        } else {
            $.writeln('BLACK.png import already attempted - skipping');
        }

        if (!blackVideoMissingLogged) {
            blackVideoMissingLogged = true;
            $.writeln('Could not import BLACK.png - black video clips will be skipped');
        }
    } catch (error) {
        $.writeln('findBlackVideo error: ' + error.toString());
    }
    return null;
}

function importBlackPngFile(blackPngPath) {
    try {
        if (!app || !app.project) {
            $.writeln('importBlackPngFile: app.project unavailable');
            return null;
        }

        var file = new File(blackPngPath);
        if (!file.exists) {
            $.writeln('importBlackPngFile: BLACK.png not found at ' + blackPngPath);
            return null;
        }

        var destinationBin = ensureSlateBuilderBin();
        var importTarget = destinationBin || app.project.rootItem;
        
        if (app.project.importFiles) {
            try {
                var beforeCount = (app.project.rootItem && app.project.rootItem.children) ? app.project.rootItem.children.numItems : 0;
                var importResult = app.project.importFiles([blackPngPath], true, importTarget, false);
                
                if (importResult) {
                    $.writeln('Import successful, searching for imported BLACK.png...');
                    
                    // Search recursively for the newly imported item
                    var importedItem = findProjectItemRecursive(app.project.rootItem, function(item) {
                        if (!item || !item.name) {
                            return false;
                        }
                        var lower = item.name.toLowerCase();
                        return lower.indexOf('black.png') !== -1;
                    });
                    
                    if (importedItem) {
                        try {
                            importedItem.name = 'Slate Builder Black PNG';
                        } catch (_) {}
                        $.writeln('Successfully imported BLACK.png: ' + importedItem.name + ' (timeline duration will be set on insertion)');
                        return importedItem;
                    } else {
                        $.writeln('Import reported success but could not find BLACK.png in project');
                    }
                } else {
                    $.writeln('importBlackPngFile: importFiles returned false');
                }
            } catch (importError) {
                $.writeln('importBlackPngFile import error: ' + importError.toString());
            }
        } else {
            $.writeln('importBlackPngFile: app.project.importFiles not available');
        }
    } catch (error) {
        $.writeln('importBlackPngFile error: ' + error.toString());
    }
    return null;
}

function createBlackVideoItem(sequence, desiredDurationSeconds) {
    try {
        if (!app || !app.project) {
            $.writeln('createBlackVideoItem: app.project unavailable');
            return null;
        }

        var seq = getSequenceFromContext(sequence);
        if (!seq) {
            $.writeln('createBlackVideoItem: sequence unavailable');
            return null;
        }

        var info = getSequenceVideoInfo(seq);
        var frameRate = detectSequenceFrameRate(seq);
        var targetName = 'Slate Builder Black Video v2';
        var rootItem = app.project.rootItem;
        var destinationBin = ensureSlateBuilderBin();
        
        // Use desired duration if provided, otherwise default to 10 seconds (long enough for any slate)
        var durationSeconds = (typeof desiredDurationSeconds === 'number' && desiredDurationSeconds > 0) ? desiredDurationSeconds : 10;
        
        // Use sequence resolution and settings
        var width = info.width;
        var height = info.height;
        var pixelAspectRatio = 1.0; // Square pixels
        $.writeln('createBlackVideoItem: creating ' + width + 'x' + height + ' (PAR=' + pixelAspectRatio + ') with duration=' + durationSeconds + ' seconds');

        // Try QE DOM API first (this was likely the working method in your setup)
        try {
            if (typeof app.enableQE === 'function' && !qeDomEnabled) {
                app.enableQE();
                qeDomEnabled = true;
            }
        } catch (qeEnableError) {
            $.writeln('app.enableQE error: ' + qeEnableError.toString());
        }

        if (typeof qe !== 'undefined' && qe && qe.project && typeof qe.project.newBlackVideo === 'function') {
            try {
                var beforeQECount = (rootItem && rootItem.children) ? rootItem.children.numItems : 0;
                var qeResult = qe.project.newBlackVideo(width, height, frameRate, pixelAspectRatio, durationSeconds);
                if (qeResult) {
                    var createdQE = extractProjectItemFromResult(null, rootItem, beforeQECount);
                    if (createdQE) {
                        try { createdQE.name = targetName; } catch (_) {}
                        finalizeBlackVideoItem(createdQE, destinationBin, targetName);
                        $.writeln('Generated black video via qe.project.newBlackVideo: ' + width + 'x' + height + ', PAR=' + pixelAspectRatio + ', duration=' + durationSeconds + 's');
                        return createdQE;
                    }
                }
            } catch (qeError) {
                $.writeln('qe.project.newBlackVideo error: ' + qeError.toString());
            }
        }

        // Try regular project API  
        if (typeof app.project.newBlackVideo === 'function') {
            try {
                var beforeCount = (rootItem && rootItem.children) ? rootItem.children.numItems : 0;
                var result = app.project.newBlackVideo(width, height, frameRate, pixelAspectRatio, durationSeconds, targetName);
                var created = extractProjectItemFromResult(result, rootItem, beforeCount);
                if (created) {
                    finalizeBlackVideoItem(created, destinationBin, targetName);
                    $.writeln('Generated black video via app.project.newBlackVideo: ' + width + 'x' + height + ', PAR=' + pixelAspectRatio + ', duration=' + durationSeconds + 's');
                    return created;
                }
            } catch (projectApiError) {
                $.writeln('app.project.newBlackVideo error: ' + projectApiError.toString());
            }
        }

        // Final fallback: createColorMatte (if available)
        if (typeof app.project.createColorMatte === 'function') {
            var beforeMatteCount = (rootItem && rootItem.children) ? rootItem.children.numItems : 0;
            try {
                var matteResult = app.project.createColorMatte(targetName, width, height, pixelAspectRatio, durationSeconds, 0, 0, 0);
                var matteItem = extractProjectItemFromResult(matteResult, rootItem, beforeMatteCount);
                if (matteItem) {
                    finalizeBlackVideoItem(matteItem, destinationBin, targetName);
                    $.writeln('Generated black video via createColorMatte: ' + width + 'x' + height + ', PAR=' + pixelAspectRatio + ', duration=' + durationSeconds + 's');
                    return matteItem;
                }
            } catch (matteError) {
                $.writeln('app.project.createColorMatte error: ' + matteError.toString());
            }
        }

        $.writeln('createBlackVideoItem: no creation method succeeded');
    } catch (error) {
        $.writeln('createBlackVideoItem error: ' + error.toString());
    }
    return null;
}

function extractProjectItemFromResult(result, rootItem, previousCount) {
    try {
        if (result && typeof result === 'object' && result.name) {
            return result;
        }
    } catch (_) {}

    if (rootItem && rootItem.children && typeof rootItem.children.numItems !== 'undefined') {
        var currentCount = rootItem.children.numItems;
        if (typeof previousCount === 'number' && currentCount > previousCount) {
            return rootItem.children[currentCount - 1];
        }
    }
    return null;
}

function finalizeBlackVideoItem(projectItem, destinationBin, targetName) {
    if (!projectItem) {
        return null;
    }
    try {
        if (targetName && projectItem.name !== targetName) {
            projectItem.name = targetName;
        }
    } catch (_) {}

    try {
        if (destinationBin && projectItem.moveBin) {
            projectItem.moveBin(destinationBin);
        }
    } catch (moveError) {
        $.writeln('Unable to move black video into Slate Builder bin: ' + moveError.toString());
    }

    return projectItem;
}

function findToneAudioClip(sequence) {
    if (cachedBarsAndToneItem) {
        try {
            if (cachedBarsAndToneItem.name && cachedBarsAndToneItem.mediaPath) {
                $.writeln('Using cached tone item: ' + cachedBarsAndToneItem.name);
                return cachedBarsAndToneItem;
            }
            $.writeln('Cached tone item is invalid, clearing cache');
        } catch (_) {
            $.writeln('Cached tone item access failed, clearing cache');
        }
        cachedBarsAndToneItem = null;
    }

    if (!app || !app.project || !app.project.rootItem) {
        return null;
    }

    var rootItem = app.project.rootItem;
    var destinationBin = ensureSlateBuilderBin();
    var targetName = 'Slate Builder Tone';

    function isToneItem(item) {
        if (!item || !item.name) {
            return false;
        }
        try {
            if (item.name === targetName) {
                return true;
            }
            var lower = item.name.toLowerCase();
            if (lower.indexOf('slate builder tone') !== -1) {
                return true;
            }
            if (lower.indexOf('tone') !== -1 && lower.indexOf('bar') === -1) {
                return true;
            }
        } catch (_) {}
        return false;
    }

    var existing = findProjectItemRecursive(rootItem, isToneItem);
    if (existing) {
        try {
            if (existing.name !== targetName) {
                existing.name = targetName;
            }
        } catch (_) {}
        try {
            if (destinationBin && existing.moveBin) {
                existing.moveBin(destinationBin);
            }
        } catch (toneMoveError) {
            $.writeln('Unable to move tone into Slate Builder bin: ' + toneMoveError.toString());
        }
        cachedBarsAndToneItem = existing;
        barsAndToneMissingLogged = false;
        $.writeln('Found existing Slate Builder Tone item in project');
        return existing;
    }

    try {
        var extensionPath = getExtensionPath();
        var possiblePaths = [];
        if (extensionPath) {
            possiblePaths.push(extensionPath + '/tone.wav');
            possiblePaths.push(extensionPath + '/assets/tone.wav');
            possiblePaths.push(extensionPath + '/../dist/com.slatebuilder.panel/tone.wav');
        }
        possiblePaths.push('/Users/craigrusso/Library/Application Support/Adobe/CEP/extensions/com.slatebuilder.panel/tone.wav');

        var validTonePath = null;
        for (var p = 0; p < possiblePaths.length; p++) {
            var candidate = possiblePaths[p];
            if (!candidate) {
                continue;
            }
            try {
                var candidateFile = new File(candidate);
                if (candidateFile.exists) {
                    validTonePath = candidateFile.fsName || candidate;
                    break;
                }
            } catch (_) {}
        }

        if (!validTonePath) {
            $.writeln('ERROR: tone.wav file not found');
            return null;
        }

        if (app.project.importFiles) {
            var importTarget = destinationBin || rootItem;
            var importResult = app.project.importFiles([validTonePath], true, importTarget, false);
            if (importResult) {
                var importedTone = findProjectItemRecursive(rootItem, isToneItem);
                if (importedTone) {
                    try {
                        importedTone.name = targetName;
                    } catch (_) {}
                    try {
                        if (destinationBin && importedTone.moveBin) {
                            importedTone.moveBin(destinationBin);
                        }
                    } catch (toneMoveErrorImport) {
                        $.writeln('Unable to move imported tone into Slate Builder bin: ' + toneMoveErrorImport.toString());
                    }
                    cachedBarsAndToneItem = importedTone;
                    barsAndToneMissingLogged = false;
                    $.writeln('Imported tone.wav into project');
                    return importedTone;
                }
                $.writeln('ERROR: Imported tone.wav but could not locate ProjectItem afterwards');
            } else {
                $.writeln('ERROR: importFiles returned false - import failed');
            }
        } else {
            $.writeln('ERROR: app.project.importFiles not available');
        }
    } catch (importError) {
        $.writeln('ERROR: tone.wav import error: ' + importError.toString());
    }

    if (!barsAndToneMissingLogged) {
        barsAndToneMissingLogged = true;
        $.writeln('Unable to find or import tone.wav; tone frames will be skipped.');
    }
    return null;
}

function setClipMetadata(clip, key, value) {
    try {
        if (clip.setMetadataValue) {
            clip.setMetadataValue(key, value);
            return;
        }
        if (clip.projectItem && clip.projectItem.setMetadataValue) {
            clip.projectItem.setMetadataValue(key, value);
        }
    } catch (error) {
        // Ignore metadata errors
    }
}

function getMogrtParam(properties, name) {
    if (!properties || !name) {
        return null;
    }
    try {
        if (properties.getParamForDisplayName) {
            var param = properties.getParamForDisplayName(name);
            if (param) {
                return param;
            }
        }
    } catch (error) {
        
    }
    try {
        if (typeof properties.getItemAt === 'function') {
            for (var i = 0; i < properties.numItems; i++) {
                var item = properties.getItemAt(i);
                if (item && item.displayName === name) {
                    return item;
                }
            }
        } else {
            for (var j = 0; j < properties.numItems; j++) {
                var entry = properties[j];
                if (entry && entry.displayName === name) {
                    return entry;
                }
            }
        }
    } catch (lookupError) {
        
    }
    return null;
}

function trySetParamValue(param, value) {
    if (!param) {
        return false;
    }
    try {
        if (param.canSetValue && !param.canSetValue()) {
            return false;
        }
    } catch (e) {
        
    }

    try {
        if (param.setValue) {
            // Some params require the second argument to indicate UI refresh
            var result = param.setValue(value, true);
            if (result !== false) {
                return true;
            }
        }
    } catch (primary) {
        try {
            if (param.setValue) {
                param.setValue(value);
                return true;
            }
        } catch (secondary) {
            
        }
    }

    try {
        if (param.setValueAtTime) {
            param.setValueAtTime(0, value);
            return true;
        }
    } catch (timeError) {
        
    }
    return false;
}

function trySetMediaParam(param, file) {
    if (!param || !file) {
        return false;
    }
    try {
        if (param.replaceWithMediaPath) {
            param.replaceWithMediaPath(file.fsName);
            return true;
        }
    } catch (replacePathError) {
        
    }

    try {
        if (param.replaceMedia) {
            param.replaceMedia(file);
            return true;
        }
    } catch (replaceError) {
        
    }

    try {
        if (param.setValue) {
            param.setValue(file.fsName);
            return true;
        }
    } catch (setValueError) {
        
    }

    try {
        if (param.setValue) {
            param.setValue(file);
            return true;
        }
    } catch (setFileError) {
        
    }

    return false;
}


function diagnoseMOGRTClip(clip) {
    try {
        $.writeln("=== MOGRT CLIP DIAGNOSIS ===");
        $.writeln("Clip name: " + clip.name);
        $.writeln("Clip type: " + (typeof clip.mediaType !== 'undefined' ? clip.mediaType : 'unknown'));
        
        // Test getMGTComponent method (Premiere Pro 2025 API)
        if (clip.getMGTComponent) {
            $.writeln("✅ getMGTComponent method available (Premiere Pro 2025 API)");
            var mgtComponent = clip.getMGTComponent();
            if (mgtComponent) {
                $.writeln("✅ Successfully got MGT component");
                var properties = mgtComponent.properties;
                if (properties) {
                    $.writeln("MGT component has " + properties.numItems + " properties:");
                    for (var i = 0; i < properties.numItems; i++) {
                        var prop = properties[i];
                        try {
                            $.writeln("  Property " + i + ": '" + prop.displayName + "' = '" + prop.getValue() + "'");
                        } catch (e) {
                            $.writeln("  Property " + i + ": '" + prop.displayName + "' = [getValue error: " + e + "]");
                        }
                    }
                    
                    // Test getParamForDisplayName if available
                    if (properties.getParamForDisplayName) {
                        $.writeln("✅ getParamForDisplayName method available");
                        var testNames = ["Project Name", "EVS Name", "Slate Title", "Description", "Date"];
                        for (var j = 0; j < testNames.length; j++) {
                            var testParam = properties.getParamForDisplayName(testNames[j]);
                            if (testParam) {
                                $.writeln("  Found parameter: " + testNames[j]);
                            }
                        }
                    } else {
                        $.writeln("❌ getParamForDisplayName method not available");
                    }
                } else {
                    $.writeln("❌ MGT component has no properties");
                }
            } else {
                $.writeln("❌ getMGTComponent returned null - this may not be a valid MOGRT");
            }
        } else {
            $.writeln("❌ getMGTComponent method not available on this clip");
        }
        
        $.writeln("--- Legacy Component Analysis ---");
        if (clip.projectItem) {
            $.writeln("ProjectItem name: " + clip.projectItem.name);
            $.writeln("ProjectItem type: " + (typeof clip.projectItem.type !== 'undefined' ? clip.projectItem.type : 'undefined'));
        }
        
        if (clip.components) {
            $.writeln("Clip has " + clip.components.numItems + " legacy components:");
            for (var i = 0; i < clip.components.numItems; i++) {
                var comp = clip.components[i];
                $.writeln("  Component " + i + ":");
                $.writeln("    matchName: " + comp.matchName);
                $.writeln("    displayName: " + (comp.displayName || 'none'));
                
                if (comp.properties) {
                    $.writeln("    Has " + comp.properties.numItems + " properties:");
                    for (var j = 0; j < comp.properties.numItems; j++) {
                        var prop = comp.properties[j];
                        $.writeln("      Property " + j + ":");
                        $.writeln("        displayName: " + (prop.displayName || 'none'));
                        $.writeln("        matchName: " + (prop.matchName || 'none'));
                        try {
                            $.writeln("        value: " + prop.getValue());
                        } catch (e) {
                            $.writeln("        value: [access error: " + e + "]");
                        }
                    }
                } else {
                    $.writeln("    No properties");
                }
            }
        } else {
            $.writeln("Clip has no legacy components");
        }
        
        $.writeln("=== END DIAGNOSIS ===");
        
    } catch (error) {
        $.writeln("Error in diagnoseMOGRTClip: " + error.toString());
    }
}

function undoSlatesBuild() {
    try {
        // Note: app.beginUndoGroup is not supported in Premiere Pro ExtendScript
        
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
        
        // Note: app.endUndoGroup is not supported in Premiere Pro ExtendScript
        
        return JSON.stringify({
            success: true,
            removedCount: removedCount
        });
        
    } catch (error) {
        // Note: app.endUndoGroup is not supported in Premiere Pro ExtendScript
        return JSON.stringify({
            success: false,
            error: error.toString()
        });
    }
}

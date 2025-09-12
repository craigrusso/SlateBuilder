var timeUtils = {
  todayMDY: function(){
    var d=new Date();
    return (d.getMonth()+1)+"/"+d.getDate()+"/"+d.getFullYear();
  },
  // Minimal helpers; use sequence timebase for exact frames in buildSlates.jsx
  tcToFrames: function(tc, fps){ 
    // Convert timecode string like "00:01:30:15" to frames
    var parts = tc.split(":");
    if (parts.length !== 4) return 0;
    var h = parseInt(parts[0], 10) || 0;
    var m = parseInt(parts[1], 10) || 0;
    var s = parseInt(parts[2], 10) || 0;
    var f = parseInt(parts[3], 10) || 0;
    return (h * 3600 + m * 60 + s) * fps + f;
  },
  framesToTc: function(fr, fps){ 
    // Convert frames to timecode string
    var totalSeconds = Math.floor(fr / fps);
    var frames = fr % fps;
    var hours = Math.floor(totalSeconds / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return pad(hours) + ":" + pad(minutes) + ":" + pad(seconds) + ":" + pad(frames);
  }
};

/**
 * Parse CSV text into array of arrays
 * @param {string} csvText - Raw CSV text
 * @returns {Array<Array<string>>} Array of rows, each row is array of cells
 */
function csvRows(csvText) {
  try {
    $.writeln("csvRows: Starting with text length: " + (csvText ? csvText.length : 0));
    if (!csvText || typeof csvText !== 'string') {
      $.writeln("csvRows: Invalid input - not a string");
      return [];
    }
    
    var lines = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    $.writeln("csvRows: Split into " + lines.length + " lines");
    var rows = [];
    
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line.trim()) continue; // Skip empty lines
      
      var row = [];
      var currentCell = '';
      var inQuotes = false;
      
      for (var j = 0; j < line.length; j++) {
        var char = line.charAt(j);
        
        if (char === '"') {
          if (inQuotes && j + 1 < line.length && line.charAt(j + 1) === '"') {
            // Escaped quote
            currentCell += '"';
            j++; // Skip next quote
          } else {
            // Toggle quote state
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          // End of cell
          row.push(currentCell.trim());
          currentCell = '';
        } else {
          currentCell += char;
        }
      }
      
      // Add the last cell
      row.push(currentCell.trim());
      rows.push(row);
    }
  
    $.writeln("csvRows: Returning " + rows.length + " rows");
    return rows;
    
  } catch (error) {
    $.writeln("csvRows: Error occurred: " + String(error));
    throw error;
  }
}
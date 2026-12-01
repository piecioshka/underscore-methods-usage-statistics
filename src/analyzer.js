'use strict';

var fs = require('fs');
var unique = require('./collection');
var files = require('./files');
var source = require('./source');
var options = require('./options');

var REPORT_LIMIT = 100;

// Files are read and scanned in Node, without the system `grep`: comments and
// string literals have to be removed per file before counting, the file count
// needs every scanned file (not only the matching lines), and the tool works
// the same on every system (also on Windows and with grep variants like ugrep).

// Counts the underscore calls in one file. Returns the number of calls, or -1
// for a binary file (which is not scanned).
function scanFile(file) {
    var buffer = fs.readFileSync(file);

    if (files.isBinary(buffer)) {
        return -1;
    }

    var text = buffer.toString('utf8');
    var code = files.isCode(file) ? source.maskSource(text, { markup: files.isMarkup(file) }) : text;
    var calls = source.findCalls(code);

    calls.forEach(function (name) {
        unique.increase(name);
    });

    return calls.length;
}

// Scans the given paths (files and directories) and fills the collection.
// `callback(error, summary)` gets `{ scanned, matched, methods }`: the number
// of scanned files, of files with at least one call and of distinct methods
// (before the report is cut to the top 100).
function analyze(paths, analyzeOptions, callback) {
    if (typeof analyzeOptions === 'function') {
        callback = analyzeOptions;
        analyzeOptions = {};
    }

    var list = [].concat(paths);
    var extensions = (analyzeOptions && analyzeOptions.extensions) || files.DEFAULT_EXTENSIONS;
    var onWarning = analyzeOptions && analyzeOptions.onWarning;

    setImmediate(function () {
        var summary = { scanned: 0, matched: 0, methods: 0 };

        try {
            files.collectFiles(list, extensions, onWarning).forEach(function (file) {
                var calls = scanFile(file);

                if (calls >= 0) {
                    summary.scanned++;
                }
                if (calls > 0) {
                    summary.matched++;
                }
            });
        } catch (error) {
            return callback(error);
        }

        unique.sort();
        summary.methods = unique.list.length;
        unique.cut(REPORT_LIMIT);
        callback(null, summary);
    });
}

module.exports = {
    analyze: analyze,
    setup: function (parsed) {
        parsed = parsed || options.parseArgs(process.argv.slice(2));

        analyze(parsed.paths, {
            extensions: parsed.extensions,
            onWarning: function (message) {
                console.error('Warning: ' + message);
            }
        }, function (error, summary) {
            if (error) {
                console.error(error.message);
                process.exitCode = 1;
                return;
            }

            unique.print(summary);
        });
    }
};

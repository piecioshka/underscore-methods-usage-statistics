'use strict';

var execFile = require('child_process').execFile;
var unique = require('./collection');

// `_.name` followed by a call `(` or a property access `.` (e.g. `_.map.call`),
// not preceded by an identifier character (so `foo_.bar()` is not counted).
var GREP_PATTERN = '(^|[^[:alnum:]_$])_\\.[[:alpha:]_$][[:alnum:]_$]*[[:space:]]*[(.]';
var METHOD_PATTERN = /_\.([A-Za-z_$][\w$]*)/;
var options = { maxBuffer: 1024 * 5000 };

function grepArgs(loadPath) {
    return [
        '-R', // recursive
        '-I', // skip binary files
        '-o', // print every match on its own line
        '-E', // extended regular expressions
        '--exclude-dir=node_modules',
        '--exclude-dir=.git',
        '-e', GREP_PATTERN,
        '--', loadPath
    ];
}

// Parses `grep -o` output (`<file>:<match>` per line) and counts methods.
// Returns the number of distinct files with at least one match.
function parse(lines) {
    var files = {};

    lines.forEach(function (line) {
        // The match never contains `:`, the file name might.
        var separator = line.lastIndexOf(':');

        if (separator === -1) {
            return;
        }

        var match = line.slice(separator + 1).match(METHOD_PATTERN);

        if (match === null) {
            return;
        }

        files[line.slice(0, separator)] = true;
        unique.increase(match[1]);
    });

    return Object.keys(files).length;
}

function analyze(loadPath, callback) {
    execFile('grep', grepArgs(loadPath), options, function (error, output, stderr) {
        // grep exits with 1 when nothing matched; that is an empty report.
        if (error && error.code !== 1) {
            return callback(new Error(String(stderr || error.message).trim()));
        }

        var filesCount = parse(String(output || '').split('\n'));

        unique.sort();
        unique.cut(100);
        callback(null, filesCount);
    });
}

module.exports = {
    parse: parse,
    analyze: analyze,
    grepArgs: grepArgs,
    setup: function () {
        var loadPath = process.argv[2] || process.cwd();

        analyze(loadPath, function (error, filesCount) {
            if (error) {
                console.error(error.message);
                process.exitCode = 1;
                return;
            }

            unique.print(filesCount);
        });
    }
};

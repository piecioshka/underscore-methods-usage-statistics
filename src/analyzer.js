'use strict';

var execFile = require('child_process').execFile;
var unique = require('./collection');

// `_.name` followed by a call `(` or a property access `.` (e.g. `_.map.call`),
// not preceded by an identifier character (so `foo_.bar()` is not counted).
// grep only selects the lines with at least one call; the calls are counted in
// Node with METHOD_PATTERN. Counting with `grep -o` lost nested calls such as
// `_.filter(_.map(x, f), g)`, because the first match consumed the `(` that has
// to precede the next `_.`. The lookbehind does not consume anything.
var GREP_PATTERN = '(^|[^[:alnum:]_$])_\\.[[:alpha:]_$][[:alnum:]_$]*[[:space:]]*[(.]';
var METHOD_PATTERN = /(?<![\w$])_\.([A-Za-z_$][\w$]*)\s*[(.]/g;
// Whole lines are printed now (minified files have long ones).
var options = { maxBuffer: 1024 * 1024 * 100 };

function grepArgs(loadPath) {
    return [
        '-R', // recursive
        '-I', // skip binary files
        '-H', // always print the file name
        '--null', // end the file name with a NUL byte (names may contain `:`)
        '-E', // extended regular expressions
        '--exclude-dir=node_modules',
        '--exclude-dir=.git',
        '-e', GREP_PATTERN,
        '--', loadPath
    ];
}

// Parses `grep -H --null` output (`<file>\0<line>` per line) and counts every
// method call in each line. Returns the number of distinct files with at least
// one call.
function parse(lines) {
    var files = {};

    lines.forEach(function (line) {
        var separator = line.indexOf('\0');

        if (separator === -1) {
            return;
        }

        var file = line.slice(0, separator);
        var text = line.slice(separator + 1);
        var match;

        METHOD_PATTERN.lastIndex = 0;

        while ((match = METHOD_PATTERN.exec(text)) !== null) {
            files[file] = true;
            unique.increase(match[1]);
        }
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

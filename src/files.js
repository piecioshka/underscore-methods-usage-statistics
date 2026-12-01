'use strict';

var fs = require('fs');
var path = require('path');

// Code files scanned by default. Underscore is called from JavaScript and
// TypeScript, and from <script> blocks in HTML, Vue and Svelte files.
var DEFAULT_EXTENSIONS = [
    'js', 'mjs', 'cjs', 'jsx',
    'ts', 'mts', 'cts', 'tsx',
    'vue', 'svelte', 'html', 'htm'
];
var MARKUP_EXTENSIONS = ['vue', 'svelte', 'html', 'htm'];
var SKIPPED_DIRECTORIES = ['node_modules', '.git'];
// Like `grep -I`: a NUL byte in the first 8000 bytes means a binary file.
var BINARY_PROBE_SIZE = 8000;

function extensionOf(file) {
    return path.extname(file).slice(1).toLowerCase();
}

// Comments and strings are removed only in these files; in other files (e.g.
// `.ejs` templates or Markdown added with `--ext`) every match is counted,
// because their syntax is not JavaScript.
function isCode(file) {
    return DEFAULT_EXTENSIONS.indexOf(extensionOf(file)) !== -1;
}

function isMarkup(file) {
    return MARKUP_EXTENSIONS.indexOf(extensionOf(file)) !== -1;
}

function isBinary(buffer) {
    return buffer.subarray(0, BINARY_PROBE_SIZE).includes(0);
}

// Lists the files to scan for the given paths. A directory is walked
// recursively (skipping `node_modules` and `.git`) and only files with one of
// `extensions` are taken. A file given directly is taken whatever its
// extension. Every file is listed once, also when paths overlap. Throws for a
// path that does not exist; `onWarning` gets directories that cannot be read.
function collectFiles(paths, extensions, onWarning) {
    var seen = {};
    var files = [];

    function add(file) {
        var key = fs.realpathSync(file);

        if (!seen[key]) {
            seen[key] = true;
            files.push(file);
        }
    }

    function walk(dir) {
        var entries;

        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch (error) {
            if (onWarning) {
                onWarning(dir + ': ' + error.message);
            }
            return;
        }

        entries.sort(function (a, b) {
            return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
        });

        entries.forEach(function (entry) {
            var file = path.join(dir, entry.name);
            var isFile = entry.isFile();

            if (entry.isDirectory()) {
                if (SKIPPED_DIRECTORIES.indexOf(entry.name) === -1) {
                    walk(file);
                }
                return;
            }

            // Symbolic links to files are followed; links to directories are
            // not, so a link cycle cannot loop forever.
            if (entry.isSymbolicLink()) {
                try {
                    isFile = fs.statSync(file).isFile();
                } catch (error) {
                    isFile = false;
                }
            }

            if (isFile && extensions.indexOf(extensionOf(entry.name)) !== -1) {
                add(file);
            }
        });
    }

    paths.forEach(function (loadPath) {
        var stats;

        try {
            stats = fs.statSync(loadPath);
        } catch (error) {
            throw new Error(loadPath + ': No such file or directory');
        }

        if (stats.isDirectory()) {
            walk(loadPath);
        } else {
            add(loadPath);
        }
    });

    return files;
}

module.exports = {
    DEFAULT_EXTENSIONS: DEFAULT_EXTENSIONS,
    collectFiles: collectFiles,
    isBinary: isBinary,
    isCode: isCode,
    isMarkup: isMarkup
};

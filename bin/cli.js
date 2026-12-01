#!/usr/bin/env node

var options = require('../src/options');
var files = require('../src/files');

var parsed;

try {
    parsed = options.parseArgs(process.argv.slice(2));
} catch (error) {
    console.error(error.message);
    console.error('Try --help for usage.');
    process.exit(2);
}

if (parsed.help) {
    console.log([
        'Usage: underscore-methods-usage-statistics [options] [path...]',
        '',
        '  Display statistics of Underscore.js methods used in a codebase.',
        '',
        'Arguments:',
        '  path    Files and directories to scan (default: current directory).',
        '          Directories are scanned recursively; the report covers all paths.',
        '',
        'Options:',
        '  --ext <list>   Comma-separated file extensions to scan in directories',
        '                 (default: ' + files.DEFAULT_EXTENSIONS.join(',') + ').',
        '  -h, --help     Show this help and exit.',
        '  -v, --version  Show the version and exit.',
        '',
        'Examples:',
        '  underscore-methods-usage-statistics ./src',
        '  underscore-methods-usage-statistics --ext js,ejs ./src ./views'
    ].join('\n'));
    process.exit(0);
}

if (parsed.version) {
    console.log(require('../package.json').version);
    process.exit(0);
}

require('../src/analyzer').setup(parsed);

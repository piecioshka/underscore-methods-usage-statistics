'use strict';

var files = require('./files');

function usageError(message) {
    var error = new Error(message);
    error.code = 'USAGE';
    return error;
}

// Turns `js,.TS, vue` into ['js', 'ts', 'vue'].
function parseExtensions(value) {
    var list = String(value || '').split(',').map(function (item) {
        return item.trim().replace(/^\.+/, '').toLowerCase();
    }).filter(Boolean);

    if (!list.length) {
        throw usageError('Option --ext needs a list of extensions, e.g. --ext js,ts');
    }

    return list;
}

// Parses command line arguments. Throws an error with `code: 'USAGE'` for an
// unknown option or a missing option value.
function parseArgs(args) {
    var result = { help: false, version: false, paths: [], extensions: null };
    var onlyPaths = false;

    for (var i = 0; i < args.length; i++) {
        var arg = args[i];

        if (onlyPaths || arg === '-' || arg[0] !== '-') {
            result.paths.push(arg);
        } else if (arg === '--') {
            onlyPaths = true;
        } else if (arg === '-h' || arg === '--help') {
            result.help = true;
        } else if (arg === '-v' || arg === '--version') {
            result.version = true;
        } else if (arg === '--ext') {
            if (i + 1 >= args.length) {
                throw usageError('Option --ext needs a list of extensions, e.g. --ext js,ts');
            }
            result.extensions = (result.extensions || []).concat(parseExtensions(args[++i]));
        } else if (arg.indexOf('--ext=') === 0) {
            result.extensions = (result.extensions || []).concat(parseExtensions(arg.slice(6)));
        } else {
            throw usageError('Unknown option: ' + arg);
        }
    }

    if (!result.paths.length) {
        result.paths.push(process.cwd());
    }
    if (!result.extensions) {
        result.extensions = files.DEFAULT_EXTENSIONS.slice();
    }

    return result;
}

module.exports = {
    parseArgs: parseArgs
};

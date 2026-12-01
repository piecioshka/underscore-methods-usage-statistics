'use strict';

// `_.name` followed by a call `(` or a property access `.` (e.g. `_.map.call`),
// not preceded by an identifier character (so `foo_.bar()` is not counted).
// The lookbehind does not consume anything, so nested calls such as
// `_.filter(_.map(x, f), g)` count both methods.
var METHOD_PATTERN = /(?<![\w$])_\.([A-Za-z_$][\w$]*)\s*[(.]/g;

// After these characters a `/` starts a regular expression, not a division.
var REGEX_AFTER_CHAR = '(,=:[!&|?{};+-*%~^';
var REGEX_AFTER_WORD = [
    'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void',
    'throw', 'case', 'do', 'else', 'yield', 'await'
];

function isIdentifierChar(char) {
    return /[\w$]/.test(char);
}

// Returns the index of the `/` that closes a regular expression literal
// starting at `start`, or -1 when there is none on the same line.
function findRegexEnd(source, start) {
    var inClass = false;

    for (var i = start + 1; i < source.length; i++) {
        var char = source[i];

        if (char === '\n' || char === '\r') {
            return -1;
        }
        if (char === '\\') {
            i++;
        } else if (char === '[') {
            inClass = true;
        } else if (char === ']') {
            inClass = false;
        } else if (char === '/' && !inClass) {
            return i;
        }
    }

    return -1;
}

// Replaces comments and the contents of string, template and regular
// expression literals with spaces, so only code is left. Newlines are kept,
// so the positions of the remaining code do not change. Expressions inside
// template literals (`${...}`) are code and are kept.
//
// It is a small tokenizer, not a parser. Limitations:
// - a `/` is a regular expression when it follows an operator, an opening
//   bracket, `;`, `}` or a keyword like `return`; otherwise it is a division,
//   so e.g. `a = {} / 2`, `if (x) /re/.test(y)` or `x = ++/re/.lastIndex`
//   are guessed wrong (a regex literal that is not closed on its line is
//   always taken as a division),
// - `'` and `"` strings end at the end of the line, so an apostrophe in
//   markup text (`don't`) hides at most the rest of its line,
// - with `markup: true` (HTML, Vue, Svelte) `<!-- -->` comments are removed,
//   but the markup itself is tokenized like code.
function maskSource(source, options) {
    var markup = Boolean(options && options.markup);
    var output = source.split('');
    // Each open template expression `${` keeps its own `{}` depth.
    var templateDepths = [];
    var lastChar = '';
    var lastWord = '';
    var i = 0;

    function mask(from, to) {
        for (var k = from; k < to; k++) {
            if (output[k] !== '\n' && output[k] !== '\r') {
                output[k] = ' ';
            }
        }
    }

    // Skips a template literal body from `i` (after the opening backtick).
    // Returns true when it stopped at `${`.
    function readTemplate() {
        var start = i;

        while (i < source.length) {
            var char = source[i];

            if (char === '\\') {
                i += 2;
            } else if (char === '`') {
                mask(start, i);
                i++;
                return false;
            } else if (char === '$' && source[i + 1] === '{') {
                mask(start, i);
                i += 2;
                templateDepths.push(0);
                return true;
            } else {
                i++;
            }
        }

        mask(start, source.length);
        return false;
    }

    while (i < source.length) {
        var char = source[i];
        var next = source[i + 1];

        if (char === '/' && next === '/') {
            var lineEnd = source.indexOf('\n', i);
            lineEnd = lineEnd === -1 ? source.length : lineEnd;
            mask(i, lineEnd);
            i = lineEnd;
        } else if (char === '/' && next === '*') {
            var blockEnd = source.indexOf('*/', i + 2);
            blockEnd = blockEnd === -1 ? source.length : blockEnd + 2;
            mask(i, blockEnd);
            i = blockEnd;
        } else if (markup && source.startsWith('<!--', i)) {
            var markupEnd = source.indexOf('-->', i + 4);
            markupEnd = markupEnd === -1 ? source.length : markupEnd + 3;
            mask(i, markupEnd);
            i = markupEnd;
        } else if (char === '"' || char === '\'') {
            var start = i + 1;
            i = start;
            while (i < source.length && source[i] !== char && source[i] !== '\n') {
                i += source[i] === '\\' ? 2 : 1;
            }
            mask(start, Math.min(i, source.length));
            i++;
            lastChar = char;
            lastWord = '';
        } else if (char === '`') {
            i++;
            if (!readTemplate()) {
                lastChar = '`';
                lastWord = '';
            } else {
                lastChar = '{';
                lastWord = '';
            }
        } else if (char === '/' &&
            (lastChar === '' || REGEX_AFTER_CHAR.indexOf(lastChar) !== -1 ||
                REGEX_AFTER_WORD.indexOf(lastWord) !== -1) &&
            findRegexEnd(source, i) !== -1) {
            var regexEnd = findRegexEnd(source, i);
            mask(i + 1, regexEnd);
            i = regexEnd + 1;
            lastChar = '/';
            lastWord = '';
        } else if (char === '{' && templateDepths.length) {
            templateDepths[templateDepths.length - 1]++;
            lastChar = char;
            lastWord = '';
            i++;
        } else if (char === '}' && templateDepths.length &&
            templateDepths[templateDepths.length - 1] === 0) {
            // End of a template expression: back to the template body.
            templateDepths.pop();
            i++;
            if (!readTemplate()) {
                lastChar = '`';
                lastWord = '';
            }
        } else {
            if (char === '}' && templateDepths.length) {
                templateDepths[templateDepths.length - 1]--;
            }
            if (isIdentifierChar(char)) {
                var wordEnd = i;
                while (wordEnd < source.length && isIdentifierChar(source[wordEnd])) {
                    wordEnd++;
                }
                lastWord = source.slice(i, wordEnd);
                lastChar = source[wordEnd - 1];
                i = wordEnd;
            } else {
                if ((char === '+' || char === '-') && next === char) {
                    // `a++ / 2`: after a postfix `++`/`--` comes a division.
                    lastChar = ')';
                    lastWord = '';
                    i++;
                } else if (!/\s/.test(char)) {
                    lastChar = char;
                    lastWord = '';
                }
                i++;
            }
        }
    }

    return output.join('');
}

// Returns the names of every `_.name` call or property access in code.
function findCalls(code) {
    var names = [];
    var match;

    METHOD_PATTERN.lastIndex = 0;

    while ((match = METHOD_PATTERN.exec(code)) !== null) {
        names.push(match[1]);
    }

    return names;
}

module.exports = {
    maskSource: maskSource,
    findCalls: findCalls
};

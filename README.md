# underscore-methods-usage-statistics

[![cli-available](https://badgen.net/static/cli/available/?icon=terminal)](#cli)
[![node version](https://img.shields.io/node/v/underscore-methods-usage-statistics.svg)](https://www.npmjs.com/package/underscore-methods-usage-statistics)
[![npm version](https://badge.fury.io/js/underscore-methods-usage-statistics.svg)](https://badge.fury.io/js/underscore-methods-usage-statistics)
[![downloads count](https://img.shields.io/npm/dt/underscore-methods-usage-statistics.svg)](https://www.npmjs.com/package/underscore-methods-usage-statistics)
[![size](https://packagephobia.com/badge?p=underscore-methods-usage-statistics)](https://packagephobia.com/result?p=underscore-methods-usage-statistics)
[![license](https://img.shields.io/npm/l/underscore-methods-usage-statistics.svg)](https://piecioshka.mit-license.org)
[![github-ci](https://github.com/piecioshka/underscore-methods-usage-statistics/actions/workflows/ci.yml/badge.svg)](https://github.com/piecioshka/underscore-methods-usage-statistics/actions/workflows/ci.yml)

🔨 Display statistics of Underscore.js methods.

![](demo/underscore-methods-usage-statistics.gif)

Scan the code files of a project for every Underscore.js method call and display a ranking of the methods with the number of calls.

- Every call (`_.map(`) and property access (`_.map.call`) is counted, also many in one line and nested ones (`_.filter(_.map(x, f), g)` counts both `filter` and `map`).
- Only code files are scanned in directories: `.js`, `.mjs`, `.cjs`, `.jsx`, `.ts`, `.mts`, `.cts`, `.tsx`, `.vue`, `.svelte`, `.html`, `.htm`. Change the list with `--ext` (e.g. `--ext js,ejs` for Underscore templates). A file given directly as an argument is scanned whatever its extension.
- In code files with the default extensions, comments (`//`, `/* */`, and `<!-- -->` in HTML, Vue and Svelte files) and the contents of string and regular expression literals are not counted, so `"_.map(x)"` in a string is skipped. Expressions inside template literals (`` `${_.map(x)}` ``) are code and are counted. Files with other extensions (added with `--ext` or given directly) are counted as they are.
- Directories `node_modules` and `.git`, binary files and symbolic links to directories are skipped.
- Pure Node.js, no system `grep` needed, so it works the same on Linux, macOS and Windows.

> [!NOTE]
> Comments and strings are removed by a small tokenizer, not a full JavaScript parser. A `/` is taken as a regular expression when it follows an operator, an opening bracket, `;`, `}` or a keyword like `return`, otherwise as a division, so rare code like `a = {} / 2` or `if (x) /re/.test(y)` can be read wrong. Quotes in HTML text (`don't`) can hide the rest of that line.

![](https://underscorejs.org/docs/images/underscore.png)

## CLI

Installation:

```bash
npm install -g underscore-methods-usage-statistics
```

```bash
underscore-methods-usage-statistics ~/projects/sample-project/
```

```bash
underscore-methods-usage-statistics [options] [path...]
```

Give any number of files and directories (default: the current directory); the report covers all of them, and a file reached by many paths is counted once.

Options:

- `--ext <list>` - comma-separated extensions to scan in directories (replaces the default list; may be repeated),
- `-h, --help` - show the usage,
- `-v, --version` - print the version.

The last line says in how many of the scanned files at least one call was found. The report lists up to 100 methods, by the number of calls (methods with the same number of calls in alphabetical order); when there are more, it says how many were left out. A missing path ends with exit code 1, an unknown option with exit code 2.

```
Report: Underscore.js methods usage statistics:
 - 25 assert
 - 8 extend
 - 8 isObject
 - 7 defaults
 - 7 findWhere
 - 7 isEmpty
 - 6 isFunction
 - 4 isBoolean
 - 3 bindAll
 - 3 find
 - 3 has
 - 3 isString
 - 3 reject
 - 3 result
 - 3 size
 - 3 sortBy
 - 2 every
 - 1 contains
 - 1 each
 - 1 isArray
 - 1 isNull
 - 1 isUndefined
 - 1 pluck
 - 1 unique

Found calls in 48 of 123 files.
```

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2015

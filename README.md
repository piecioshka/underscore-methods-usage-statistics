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

All idea is to grep files with simple regular expression to find all instances of any underscore method called.
Display simple report after process completed.

Every call (`_.map(`) and property access (`_.map.call`) is counted, also many in one line and nested ones (`_.filter(_.map(x, f), g)` counts both `filter` and `map`). Directories `node_modules` and `.git` and binary files are skipped.

![](https://underscorejs.org/docs/images/underscore.png)

## CLI

Installation:

```bash
npm install -g underscore-methods-usage-statistics
```

```bash
underscore-methods-usage-statistics ~/projects/sample-project/
```

Options: `-h, --help` shows the usage, `-v, --version` prints the version.

```
Report: Underscore.js methods usage statistics:
 - 25 assert
 - 8 extend
 - 8 isObject
 - 7 isEmpty
 - 7 defaults
 - 7 findWhere
 - 6 isFunction
 - 4 isBoolean
 - 3 reject
 - 3 sortBy
 - 3 find
 - 3 has
 - 3 size
 - 3 result
 - 3 bindAll
 - 3 isString
 - 2 every
 - 1 unique
 - 1 pluck
 - 1 isArray
 - 1 isUndefined
 - 1 contains
 - 1 each
 - 1 isNull

Analyze 123 files.
```

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2015

'use strict';

var path = require('path');
var analyzer = require('../../../src/analyzer');
var source = require('../../../src/source');
var childProcess = require('child_process');

var fs = require('fs');

var fixtures = path.join(__dirname, '..', 'fixtures');
var tmpRoot = path.join(__dirname, '..', '..', '..', 'tmp');

// Copies the fixture project to tmp/ and adds a node_modules directory there,
// so the "skip node_modules" case does not depend on a committed node_modules.
function createProjectWithNodeModules() {
    fs.mkdirSync(tmpRoot, { recursive: true });
    var dir = fs.mkdtempSync(path.join(tmpRoot, 'project-'));
    fs.cpSync(path.join(fixtures, 'project'), dir, { recursive: true });
    var lib = path.join(dir, 'node_modules', 'underscore');
    fs.mkdirSync(lib, { recursive: true });
    fs.writeFileSync(path.join(lib, 'index.js'), '_.zip(a, b);\n');
    return dir;
}

function counts(summary) {
    var result = {};
    summary.list.forEach(function (item) {
        result[item.value] = item.quantity;
    });
    return result;
}

describe('General', function () {
    it('should be an object', function () {
        expect(analyzer).toEqual(jasmine.any(Object));
        expect(analyzer.setup).toEqual(jasmine.any(Function));
        expect(analyzer.analyze).toEqual(jasmine.any(Function));
    });

    it('should count nested calls in one line', function () {
        expect(source.findCalls('_.filter(_.map(x, f), g);')).toEqual(['filter', 'map']);
    });

    it('should keep the code and newlines when masking comments and strings', function () {
        var code = 'a(/* x */ "y", `z ${_.map(b)}`); // c\nd();';
        var masked = source.maskSource(code);

        expect(masked.length).toEqual(code.length);
        expect(masked.split('\n').length).toEqual(2);
        expect(source.findCalls(masked)).toEqual(['map']);
        expect(masked).toContain('d();');
    });

    it('should take a slash after a postfix increment as a division', function () {
        expect(source.findCalls(source.maskSource('a++ / 2; _.map(b); c / 3;'))).toEqual(['map']);
    });

    it('should remove HTML comments only in markup files', function () {
        expect(source.findCalls(source.maskSource('<!-- _.map(a) -->', { markup: true }))).toEqual([]);
        expect(source.findCalls(source.maskSource('<!-- _.map(a) -->'))).toEqual(['map']);
    });

    it('should count every nested and chained call in a project', function (done) {
        analyzer.analyze(path.join(fixtures, 'nested'), function (error, summary) {
            expect(error).toBe(null);
            expect(counts(summary)).toEqual({
                filter: 1,
                map: 1,
                chain: 2,
                keys: 1,
                first: 1,
                sortBy: 1,
                uniq: 1,
                size: 1
            });
            expect(summary.matched).toEqual(1);
            expect(summary.scanned).toEqual(1);
            done();
        });
    });

    it('should count every call, also many in one line', function (done) {
        analyzer.analyze(path.join(fixtures, 'project'), function (error, summary) {
            expect(error).toBe(null);
            // `_.identity` is passed as a reference, not called, so it is skipped.
            expect(counts(summary)).toEqual({ map: 2, each: 1, property: 1, size: 1 });
            expect(summary.matched).toEqual(2);
            expect(summary.scanned).toEqual(2);
            done();
        });
    });

    it('should not count identifiers ending with an underscore', function (done) {
        analyzer.analyze(path.join(fixtures, 'project'), function (error, summary) {
            expect(counts(summary).bar).toBeUndefined();
            expect(counts(summary).a).toBeUndefined();
            done();
        });
    });

    it('should skip node_modules', function (done) {
        var dir = createProjectWithNodeModules();
        analyzer.analyze(dir, function (error, summary) {
            fs.rmSync(dir, { recursive: true, force: true });
            expect(counts(summary).zip).toBeUndefined();
            expect(counts(summary).map).toEqual(2);
            done();
        });
    });

    it('should return an empty report when nothing matches', function (done) {
        analyzer.analyze(path.join(fixtures, 'empty'), function (error, summary) {
            expect(error).toBe(null);
            expect(summary.list).toEqual([]);
            expect(summary.matched).toEqual(0);
            expect(summary.scanned).toEqual(1);
            done();
        });
    });

    it('should not add the results of a previous call', function (done) {
        var dir = path.join(fixtures, 'project');

        analyzer.analyze(dir, function (error, first) {
            expect(error).toBe(null);
            analyzer.analyze(dir, function (secondError, second) {
                expect(secondError).toBe(null);
                expect(counts(second)).toEqual({ map: 2, each: 1, property: 1, size: 1 });
                expect(second.list).toEqual(first.list);
                expect(second.list).not.toBe(first.list);
                done();
            });
        });
    });

    it('should keep independent results of calls running at the same time', function (done) {
        var pending = 2;
        var results = {};

        function finish(name) {
            return function (error, summary) {
                expect(error).toBe(null);
                results[name] = counts(summary);
                if (--pending === 0) {
                    expect(results.project).toEqual({ map: 2, each: 1, property: 1, size: 1 });
                    expect(results.empty).toEqual({});
                    done();
                }
            };
        }

        analyzer.analyze(path.join(fixtures, 'project'), finish('project'));
        analyzer.analyze(path.join(fixtures, 'empty'), finish('empty'));
    });

    it('should order methods by calls, then ties by name', function (done) {
        fs.mkdirSync(tmpRoot, { recursive: true });
        var dir = fs.mkdtempSync(path.join(tmpRoot, 'ties-'));
        fs.writeFileSync(path.join(dir, 'a.js'), '_.zip(a); _.extend(a); _.map(a); _.map(b); _.each(c);\n');

        analyzer.analyze(dir, function (error, summary) {
            fs.rmSync(dir, { recursive: true, force: true });
            expect(error).toBe(null);
            expect(summary.list).toEqual([
                { value: 'map', quantity: 2 },
                { value: 'each', quantity: 1 },
                { value: 'extend', quantity: 1 },
                { value: 'zip', quantity: 1 }
            ]);
            done();
        });
    });

    it('should print the version with --version and -v', function () {
        var cli = path.join(__dirname, '..', '..', '..', 'bin', 'cli.js');
        var version = require('../../../package.json').version;

        ['--version', '-v'].forEach(function (flag) {
            var output = childProcess.execFileSync(process.execPath, [cli, flag], { encoding: 'utf8' });
            expect(output.trim()).toEqual(version);
        });
    });

    it('should return an error for a missing directory', function (done) {
        analyzer.analyze(path.join(fixtures, 'missing'), function (error) {
            expect(error).toEqual(jasmine.any(Error));
            done();
        });
    });
});

'use strict';

var path = require('path');
var analyzer = require('../../../src/analyzer');
var collection = require('../../../src/collection');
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

function counts() {
    var result = {};
    collection.list.forEach(function (item) {
        result[item.value] = item.quantity;
    });
    return result;
}

describe('General', function () {
    beforeEach(function () {
        collection.list.length = 0;
    });

    afterEach(function () {
        collection.list.length = 0;
    });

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
            expect(counts()).toEqual({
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
            expect(counts()).toEqual({ map: 2, each: 1, property: 1, size: 1 });
            expect(summary.matched).toEqual(2);
            expect(summary.scanned).toEqual(2);
            done();
        });
    });

    it('should not count identifiers ending with an underscore', function (done) {
        analyzer.analyze(path.join(fixtures, 'project'), function () {
            expect(counts().bar).toBeUndefined();
            expect(counts().a).toBeUndefined();
            done();
        });
    });

    it('should skip node_modules', function (done) {
        var dir = createProjectWithNodeModules();
        analyzer.analyze(dir, function () {
            fs.rmSync(dir, { recursive: true, force: true });
            expect(counts().zip).toBeUndefined();
            expect(counts().map).toEqual(2);
            done();
        });
    });

    it('should return an empty report when nothing matches', function (done) {
        analyzer.analyze(path.join(fixtures, 'empty'), function (error, summary) {
            expect(error).toBe(null);
            expect(collection.list).toEqual([]);
            expect(summary.matched).toEqual(0);
            expect(summary.scanned).toEqual(1);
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

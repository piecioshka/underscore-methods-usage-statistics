'use strict';

var path = require('path');
var analyzer = require('../../../src/analyzer');
var collection = require('../../../src/collection');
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
    var originalExecFile;

    beforeEach(function () {
        originalExecFile = childProcess.execFile;
        collection.list.length = 0;
    });

    afterEach(function () {
        childProcess.execFile = originalExecFile;
        collection.list.length = 0;
    });

    it('should be an object', function () {
        expect(analyzer).toEqual(jasmine.any(Object));
        expect(analyzer.setup).toEqual(jasmine.any(Function));
        expect(analyzer.parse).toEqual(jasmine.any(Function));
        expect(analyzer.analyze).toEqual(jasmine.any(Function));
    });

    it('should parse grep output into underscore method statistics', function () {
        var files = analyzer.parse([
            'lib/demo.js: _.map(',
            'lib/demo.js: _.filter(',
            'lib/other.js:_.map(',
            ''
        ]);

        expect(counts()).toEqual({ map: 2, filter: 1 });
        expect(files).toEqual(2);
    });

    it('should keep a colon in the file name', function () {
        var files = analyzer.parse(['a:b.js:_.each(', 'a:b.js: _.each(']);

        expect(counts()).toEqual({ each: 2 });
        expect(files).toEqual(1);
    });

    it('should pass the path to grep as a literal operand', function () {
        var args = analyzer.grepArgs('-src');

        expect(args.indexOf('-e')).toBeGreaterThan(-1);
        expect(args[args.length - 2]).toEqual('--');
        expect(args[args.length - 1]).toEqual('-src');
    });

    it('should count every call, also many in one line', function (done) {
        analyzer.analyze(path.join(fixtures, 'project'), function (error, files) {
            expect(error).toBe(null);
            // `_.identity` is passed as a reference, not called, so it is skipped.
            expect(counts()).toEqual({ map: 2, each: 1, property: 1, size: 1 });
            expect(files).toEqual(2);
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
        analyzer.analyze(path.join(fixtures, 'empty'), function (error, files) {
            expect(error).toBe(null);
            expect(collection.list).toEqual([]);
            expect(files).toEqual(0);
            done();
        });
    });

    it('should return an error for a missing directory', function (done) {
        analyzer.analyze(path.join(fixtures, 'missing'), function (error) {
            expect(error).toEqual(jasmine.any(Error));
            done();
        });
    });
});

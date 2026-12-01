'use strict';

var path = require('path');
var fs = require('fs');
var childProcess = require('child_process');

var root = path.join(__dirname, '..', '..', '..');
var cli = path.join(root, 'bin', 'cli.js');
var tmpRoot = path.join(root, 'tmp');

// Builds a project in tmp/ from a { 'relative/path': 'content' } map.
function createProject(tree) {
    fs.mkdirSync(tmpRoot, { recursive: true });
    var dir = fs.mkdtempSync(path.join(tmpRoot, 'scan-'));
    Object.keys(tree).forEach(function (name) {
        var file = path.join(dir, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, tree[name]);
    });
    return dir;
}

function run(args) {
    var result = childProcess.spawnSync(process.execPath, [cli].concat(args), { encoding: 'utf8' });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

// Parses the " - N name" lines of the report.
function report(stdout) {
    var result = {};
    stdout.split('\n').forEach(function (line) {
        var match = /^ - (\d+) (\S+)$/.exec(line);
        if (match) {
            result[match[2]] = Number(match[1]);
        }
    });
    return result;
}

describe('CLI scanning', function () {
    var dirs = [];

    function project(tree) {
        var dir = createProject(tree);
        dirs.push(dir);
        return dir;
    }

    afterEach(function () {
        dirs.forEach(function (dir) {
            fs.rmSync(dir, { recursive: true, force: true });
        });
        dirs = [];
    });

    it('should skip line and block comments', function () {
        var dir = project({
            'a.js': [
                '// _.reduce(x)',
                '/* _.pluck(a)',
                '   _.where(b) */',
                '_.map(a); // _.each(b)',
                '/** @see _.some(x) */ _.filter(c);'
            ].join('\n')
        });

        var result = run([dir]);

        expect(result.status).toEqual(0);
        expect(report(result.stdout)).toEqual({ map: 1, filter: 1 });
    });

    it('should not count calls inside string literals', function () {
        var dir = project({
            'a.js': [
                'var s = "_.map(x)";',
                "var t = '_.each(y) // not a comment';",
                'var u = `_.find(z) ${_.size(list)}`;',
                'var url = "http://example.com"; _.keys(o);'
            ].join('\n')
        });

        var result = run([dir]);

        expect(report(result.stdout)).toEqual({ size: 1, keys: 1 });
    });

    it('should not treat comment markers inside regex literals as comments', function () {
        var dir = project({
            'a.js': [
                'var re = /\\/\\/ _.map(/g; _.each(a);',
                'var x = a / b; _.size(c); // _.keys(d) / 2'
            ].join('\n')
        });

        var result = run([dir]);

        expect(report(result.stdout)).toEqual({ each: 1, size: 1 });
    });

    it('should skip Markdown and other non-code files by default', function () {
        var dir = project({
            'README.md': 'Use `_.debounce(fn)`.\n',
            'notes.txt': '_.throttle(fn)\n',
            'a.js': '_.map(a);\n',
            'b.ts': '_.each(b);\n',
            'c.vue': '<template><!-- _.uniq(x) --></template>\n<script>_.find(c);</script>\n'
        });

        var result = run([dir]);

        expect(report(result.stdout)).toEqual({ map: 1, each: 1, find: 1 });
        expect(result.stdout).toContain('Found calls in 3 of 3 files.');
    });

    it('should scan only the extensions given with --ext', function () {
        var dir = project({
            'a.js': '_.map(a);\n',
            'b.ejs': '<% _.each(list, f) %>\n',
            'c.md': 'Use `_.debounce(fn)` // with _.throttle(fn)\n'
        });

        // Files outside the default code list are counted as they are, without
        // removing comments and strings (their syntax is not JavaScript).
        expect(report(run(['--ext', 'ejs,.md', dir]).stdout)).toEqual({ each: 1, debounce: 1, throttle: 1 });
        expect(report(run(['--ext=js', dir]).stdout)).toEqual({ map: 1 });
    });

    it('should merge the report of many directories and files', function () {
        var first = project({ 'a.js': '_.map(a);\n', 'lib/b.js': '_.map(b);\n' });
        var second = project({ 'c.js': '_.each(c);\n', 'd.js': 'var none = 1;\n' });
        var third = project({ 'e.md': '_.uniq(e);\n' });

        var result = run([first, second, path.join(third, 'e.md')]);

        expect(result.status).toEqual(0);
        // A file named explicitly is scanned whatever its extension.
        expect(report(result.stdout)).toEqual({ map: 2, each: 1, uniq: 1 });
        expect(result.stdout).toContain('Found calls in 4 of 5 files.');
    });

    it('should count a file once when paths overlap', function () {
        var dir = project({ 'a.js': '_.map(a);\n' });

        var result = run([dir, path.join(dir, 'a.js'), dir]);

        expect(report(result.stdout)).toEqual({ map: 1 });
        expect(result.stdout).toContain('Found calls in 1 of 1 files.');
    });

    it('should report scanned files and files with calls', function () {
        var dir = project({
            'a.js': '_.map(a);\n',
            'b.js': 'var b = 1;\n',
            'c.js': '// _.map(c)\n',
            'node_modules/x/index.js': '_.zip(a);\n',
            '.git/hooks/h.js': '_.zip(b);\n',
            'bin.js': Buffer.from([0x5f, 0x2e, 0x6d, 0x61, 0x70, 0x28, 0x00, 0x29])
        });

        var result = run([dir]);

        expect(report(result.stdout)).toEqual({ map: 1 });
        expect(result.stdout).toContain('Found calls in 1 of 3 files.');
    });

    it('should say when the report is cut to the top 100 methods', function () {
        var code = '';
        for (var i = 0; i < 105; i++) {
            code += '_.method' + i + '();\n';
        }
        var dir = project({ 'a.js': code });

        var result = run([dir]);

        expect(Object.keys(report(result.stdout)).length).toEqual(100);
        expect(result.stdout).toContain('Showing the top 100 of 105 methods.');
    });

    it('should fail with exit code 1 for a missing path', function () {
        var dir = project({ 'a.js': '_.map(a);\n' });

        var result = run([dir, path.join(dir, 'missing')]);

        expect(result.status).toEqual(1);
        expect(result.stderr).toContain('missing');
        expect(result.stdout).toEqual('');
    });

    it('should reject an unknown option with exit code 2', function () {
        var result = run(['--bogus']);

        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('--bogus');
    });

    it('should reject --ext without a value', function () {
        expect(run(['--ext']).status).toEqual(2);
        expect(run(['--ext=']).status).toEqual(2);
    });

    it('should accept a path starting with a dash after --', function () {
        var dir = project({ '-src/a.js': '_.map(a);\n' });

        var result = childProcess.spawnSync(process.execPath, [cli, '--', '-src'], { cwd: dir, encoding: 'utf8' });

        expect(result.status).toEqual(0);
        expect(report(result.stdout)).toEqual({ map: 1 });
    });
});

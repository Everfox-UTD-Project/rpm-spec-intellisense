import * as assert from 'assert';
import { addToTable, MacroTable, parseMacros, parseSpecDefinitions } from '../../macros';

suite('parseMacros', () => {
    test('parses simple one-line definitions', () => {
        const [definition] = parseMacros('%custom_dir /opt/demo', '/m');

        assert.strictEqual(definition.name, 'custom_dir');
        assert.strictEqual(definition.body, '/opt/demo');
        assert.strictEqual(definition.line, 1);
        assert.strictEqual(definition.params, undefined);
    });

    test('includes comment lines above the definition in the excerpt', () => {
        const [definition] = parseMacros('# A comment\n%a 1', '/m');

        assert.strictEqual(definition.excerpt, '# A comment\n%a 1');
        assert.strictEqual(definition.line, 2);
    });

    test('joins lines ending in a backslash', () => {
        const text = '%build_all \\\n    make \\\n    install\n%next 1';
        const [first, second] = parseMacros(text, '/m');

        assert.strictEqual(first.body, 'make \n    install');
        assert.strictEqual(first.line, 1);
        assert.strictEqual(first.excerpt.split('\n').length, 3);
        assert.strictEqual(second.name, 'next');
        assert.strictEqual(second.line, 4);
    });

    test('an escaped backslash at the end of a line does not continue it', () => {
        const definitions = parseMacros('%a one\\\\\n%b two', '/m');

        assert.deepStrictEqual(definitions.map(d => d.name), ['a', 'b']);
    });

    test('parses parameterised macros', () => {
        const [withOptions, withoutOptions] = parseMacros('%greet(n:) Hello %1\n%plain() x', '/m');

        assert.strictEqual(withOptions.name, 'greet');
        assert.strictEqual(withOptions.params, 'n:');
        assert.strictEqual(withOptions.body, 'Hello %1');
        assert.strictEqual(withoutOptions.params, '');
    });

    test('keeps reading while a %{ block is open', () => {
        const text = '%lua_demo %{lua:\nif x then\n  local t = { x = 1 }\nend\n}\n%after 1';
        const [lua, after] = parseMacros(text, '/m');

        assert.strictEqual(lua.body.split('\n').length, 5);
        assert.strictEqual(after.name, 'after');
        assert.strictEqual(after.line, 6);
    });
});

suite('addToTable', () => {
    test('within a file the last definition wins', () => {
        const table: MacroTable = new Map();
        addToTable(table, parseMacros('%a first\n%a second', '/m'));

        assert.deepStrictEqual(table.get('a')!.map(d => d.body), ['second', 'first']);
    });

    test('earlier files keep priority over later files', () => {
        const table: MacroTable = new Map();
        addToTable(table, parseMacros('%a high', '/high'));
        addToTable(table, parseMacros('%a low', '/low'));

        assert.deepStrictEqual(table.get('a')!.map(d => d.source), ['/high', '/low']);
    });
});

suite('parseSpecDefinitions', () => {
    const spec = [
        'Name:    hello',
        'Version: 1.0',
        'Source0: https://example.com/hello-%{version}.tar.gz',
        '%global commit abc123',
        '%if 0%{?fedora}',
        '%define flavour fedora',
        '%else',
        '%define flavour other',
        '%endif',
        '%package devel',
        'Summary: not the main summary',
        'Name: not-a-tag-macro-here',
        '%define late value'
    ].join('\n');

    const definitions = parseSpecDefinitions(spec, 'untitled:spec');
    const byName = (name: string) => definitions.filter(d => d.name === name);

    test('preamble tags define macros', () => {
        assert.strictEqual(byName('name')[0].body, 'hello');
        assert.strictEqual(byName('name')[0].origin, 'tag');
        assert.strictEqual(byName('version')[0].body, '1.0');
        assert.strictEqual(byName('SOURCE0')[0].body, '%{_sourcedir}/hello-%{version}.tar.gz');
    });

    test('tags after the first section are ignored', () => {
        assert.strictEqual(byName('name').length, 1);
        assert.strictEqual(byName('summary').length, 0);
    });

    test('%define and %global are parsed, including inside %if blocks', () => {
        assert.strictEqual(byName('commit')[0].body, 'abc123');
        assert.deepStrictEqual(byName('flavour').map(d => d.body), ['fedora', 'other']);
        assert.strictEqual(byName('late')[0].line, 13);
    });
});
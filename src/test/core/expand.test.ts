import * as assert from 'assert';
import { expandMacros, MacroLookup } from '../../expand';
import { MacroDefinition } from '../../macros';

function lookupFrom(bodies: Record<string, string>, params: Record<string, string> = {}): MacroLookup {
    return name => {
        if (!(name in bodies)) {
            return undefined;
        }
        const definition: MacroDefinition = {
            name, body: bodies[name], params: params[name], excerpt: '', source: '/m', line: 1, origin: 'file'
        };
        return definition;
    };
}

suite('expandMacros', () => {
    const lookup = lookupFrom({
        _prefix: '/usr',
        _exec_prefix: '%{_prefix}',
        _bindir: '%{_exec_prefix}/bin',
        loop_a: '%{loop_b}',
        loop_b: '%{loop_a}',
        greet: 'Hello %1'
    }, { greet: '' });

    test('expands nested references', () => {
        assert.deepStrictEqual(expandMacros('%{_bindir}', lookup), { text: '/usr/bin', complete: true });
        assert.deepStrictEqual(expandMacros('%_bindir/x', lookup), { text: '/usr/bin/x', complete: true });
    });

    test('handles conditional forms', () => {
        assert.strictEqual(expandMacros('a%{?_prefix}b', lookup).text, 'a/usrb');
        assert.strictEqual(expandMacros('a%{?missing}b', lookup).text, 'ab');
        assert.strictEqual(expandMacros('%{?_prefix:yes}', lookup).text, 'yes');
        assert.strictEqual(expandMacros('%{!?_prefix:yes}', lookup).text, '');
        assert.strictEqual(expandMacros('%{!?missing:%{_prefix}}', lookup).text, '/usr');
    });

    test('turns %% into %', () => {
        assert.strictEqual(expandMacros('100%% %%{_prefix}', lookup).text, '100% %{_prefix}');
    });

    test('leaves unknown macros, shell and expressions unexpanded', () => {
        assert.deepStrictEqual(expandMacros('%{missing}/x', lookup), { text: '%{missing}/x', complete: false });
        assert.deepStrictEqual(expandMacros('%(date)', lookup), { text: '%(date)', complete: false });
        assert.deepStrictEqual(expandMacros('%[1 + 2]', lookup), { text: '%[1 + 2]', complete: false });
        assert.deepStrictEqual(expandMacros('%{getenv:HOME}', lookup), { text: '%{getenv:HOME}', complete: false });
    });

    test('does not expand parameterised macros', () => {
        assert.deepStrictEqual(expandMacros('%greet', lookup), { text: '%greet', complete: false });
    });

    test('stops on cycles', () => {
        const result = expandMacros('%{loop_a}', lookup);

        assert.strictEqual(result.complete, false);
        assert.strictEqual(result.text, '%{loop_a}');
    });
});
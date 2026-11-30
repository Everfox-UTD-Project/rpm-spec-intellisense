import * as assert from 'assert';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { builtinDefinitions } from '../../builtins';
import { definitions, MacroTable } from '../../macros';
import { SourceOptions } from '../../macroSources';
import { reloadDefinitions } from '../../reload';

suite('Macro reload', () => {
    let workspacePath: string;
    let previousDefinitions: MacroTable;

    function options(...entries: string[]): SourceOptions {
        return {
            configured: entries.map(entry => ({ entry, workspacePath })),
            workspaceFiles: [],
            workspaceFirst: true,
            systemMacros: false
        };
    }

    suiteSetup(async () => {
        workspacePath = await fs.mkdtemp(path.join(os.tmpdir(), 'rpm-reload-'));
        await fs.writeFile(path.join(workspacePath, 'macros.demo'), '%demo old value\n%_bindir /opt/bin');
    });

    setup(() => {
        previousDefinitions = new Map(definitions);
    });

    teardown(() => {
        definitions.clear();
        for (const [name, list] of previousDefinitions) {
            definitions.set(name, list);
        }
    });

    suiteTeardown(async () => {
        await fs.rm(workspacePath, { recursive: true });
    });

    test('an older reload cannot restore sources after they are cleared', async () => {
        // The file read is still pending when the empty source list is loaded.
        const olderReload = reloadDefinitions(() => options('macros.demo'));
        assert.deepStrictEqual(await reloadDefinitions(() => options()), []);

        assert.strictEqual(await olderReload, undefined);
        assert.strictEqual(definitions.has('demo'), false);
    });

    test('an older reload is discarded even if it finishes last', async () => {
        let release = () => {};
        const blocked = new Promise<void>(resolve => {
            release = resolve;
        });
        const olderReload = reloadDefinitions(async () => {
            await blocked;
            return options('macros.demo');
        });

        assert.deepStrictEqual(await reloadDefinitions(() => options()), []);
        release();

        assert.strictEqual(await olderReload, undefined);
        assert.strictEqual(definitions.has('demo'), false);
    });

    test('an older failed reload does not return a stale warning', async () => {
        const olderReload = reloadDefinitions(() => options('missing.macros'));
        assert.deepStrictEqual(await reloadDefinitions(() => options()), []);

        assert.strictEqual(await olderReload, undefined);
    });

    test('an error is reported by the latest reload only', async () => {
        const fail = async (): Promise<SourceOptions> => {
            throw new Error('search failed');
        };
        const olderReload = reloadDefinitions(fail);
        assert.deepStrictEqual(await reloadDefinitions(() => options()), []);

        assert.strictEqual(await olderReload, undefined);
        await assert.rejects(reloadDefinitions(fail), /search failed/);
    });

    test('the latest reload still returns failures and loads valid sources', async () => {
        const failures = await reloadDefinitions(() => options('missing.macros', 'macros.demo'));

        assert.deepStrictEqual(failures?.map(failure => failure.entry), ['missing.macros']);
        assert.strictEqual(definitions.get('demo')?.[0].body, 'old value');
    });

    test('built-ins are below file definitions', async () => {
        await reloadDefinitions(() => options('macros.demo'));

        assert.deepStrictEqual(definitions.get('_bindir')?.map(definition => definition.origin), ['file', 'builtin']);
        assert.deepStrictEqual(definitions.get('_prefix')?.map(definition => definition.origin), ['builtin']);

        // Loading must not change the built-in table itself
        assert.strictEqual(builtinDefinitions.get('_bindir')?.length, 1);
    });
});

import * as assert from 'assert';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { definitions, loadMacros, MacroTable } from '../../macros';

suite('Macro reload ordering', () => {
    let workspacePath: string;
    let previousDefinitions: MacroTable;

    suiteSetup(async () => {
        workspacePath = await fs.mkdtemp(path.join(os.tmpdir(), 'rpm-reload-'));
        await fs.writeFile(path.join(workspacePath, 'macros.demo'), '%demo old value');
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
        await fs.rm(path.join(workspacePath, 'macros.demo'));
        await fs.rmdir(workspacePath);
    });

    test('an older reload cannot restore sources after they are cleared', async () => {
        // The file read is still pending when the empty source list is loaded.
        const olderReload = loadMacros(['macros.demo'], workspacePath);
        assert.deepStrictEqual(await loadMacros([], workspacePath), []);

        const olderResult = await olderReload;
        assert.strictEqual(definitions.size, 0);
        assert.strictEqual(olderResult, undefined);
    });

    test('an older failed reload does not return a stale warning', async () => {
        const olderReload = loadMacros(['missing.macros'], workspacePath);
        assert.deepStrictEqual(await loadMacros([], workspacePath), []);

        assert.strictEqual(await olderReload, undefined);
        assert.strictEqual(definitions.size, 0);
    });

    test('the latest reload still returns failures and loads valid sources', async () => {
        const failures = await loadMacros(['missing.macros', 'macros.demo'], workspacePath);

        assert.strictEqual(failures?.length, 1);
        assert.strictEqual(definitions.get('demo')?.[0].body, 'old value');
    });
});

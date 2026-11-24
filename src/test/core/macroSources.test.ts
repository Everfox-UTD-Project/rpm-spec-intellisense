import * as assert from 'assert';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { collectSourceFiles, expandPathVariables, expandSourceEntry } from '../../macroSources';

suite('expandPathVariables', () => {
    const context = { workspacePath: '/ws', homeDir: '/home/me', env: { RPM_DIR: '/opt/rpm' } };

    test('expands home, workspace and environment variables', () => {
        assert.strictEqual(expandPathVariables('~/m', context), '/home/me/m');
        assert.strictEqual(expandPathVariables('${workspaceFolder}/m', context), '/ws/m');
        assert.strictEqual(expandPathVariables('${userHome}/m', context), '/home/me/m');
        assert.strictEqual(expandPathVariables('${env:RPM_DIR}/m', context), '/opt/rpm/m');
        assert.strictEqual(expandPathVariables('$RPM_DIR/m', context), '/opt/rpm/m');
    });

    test('reports unset variables', () => {
        assert.throws(() => expandPathVariables('$NOPE/m', context), /NOPE is not set/);
        assert.throws(() => expandPathVariables('${workspaceFolder}/m', {}), /requires an open workspace/);
    });
});

suite('expandSourceEntry and collectSourceFiles', () => {
    let root: string;

    suiteSetup(async () => {
        root = await fs.mkdtemp(path.join(os.tmpdir(), 'rpm-macros-'));
        await fs.mkdir(path.join(root, 'macros.d'));
        await fs.writeFile(path.join(root, 'macros.d', 'macros.a'), '%a 1');
        await fs.writeFile(path.join(root, 'macros.d', 'macros.b'), '%b 1');
        await fs.writeFile(path.join(root, 'macros.d', 'README'), 'not macros');
        await fs.writeFile(path.join(root, 'macros.top'), '%top 1');
    });

    suiteTeardown(async () => {
        await fs.rm(root, { recursive: true, force: true });
    });

    test('a file entry returns that file', async () => {
        assert.deepStrictEqual(await expandSourceEntry('macros.top', { workspacePath: root }), [path.join(root, 'macros.top')]);
    });

    test('a directory loads its macros.* files, later names first', async () => {
        const files = await expandSourceEntry('macros.d', { workspacePath: root });
        assert.deepStrictEqual(files.map(file => path.basename(file)), ['macros.b', 'macros.a']);
    });

    test('a wildcard matches file names', async () => {
        const files = await expandSourceEntry('macros.d/macros.*', { workspacePath: root });
        assert.strictEqual(files.length, 2);
    });

    test('missing paths give readable errors', async () => {
        await assert.rejects(expandSourceEntry('nope', { workspacePath: root }), /Not found/);
        await assert.rejects(expandSourceEntry('macros.d/x.*', { workspacePath: root }), /No files match/);
        await assert.rejects(expandSourceEntry('*/macros', { workspacePath: root }), /only supported in the file name/);
    });

    test('orders configured, workspace and system sources and removes duplicates', async () => {
        const top = path.join(root, 'macros.top');
        const result = await collectSourceFiles({
            configured: [{ entry: 'macros.top', workspacePath: root }, { entry: 'missing', workspacePath: root }],
            workspaceFiles: [top, path.join(root, 'macros.d', 'macros.a')],
            workspaceFirst: true,
            systemMacros: false
        });

        assert.deepStrictEqual(result.files.map(file => path.basename(file.path)), ['macros.top', 'macros.a']);
        assert.strictEqual(result.files[0].entry, 'macros.top');
        assert.deepStrictEqual(result.failures.map(failure => failure.entry), ['missing']);
    });
});
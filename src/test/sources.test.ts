import * as assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as vscode from 'vscode';

// These tests run with examples/ as the workspace folder
suite('Macro source loading', () => {
    let workspacePath: string;
    let document: vscode.TextDocument;

    suiteSetup(async () => {
        const extension = vscode.extensions.all.find(item =>
            item.packageJSON.name === 'rpm-spec-intellisense'
        );

        assert.ok(extension);
        await extension.activate();

        const folder = vscode.workspace.workspaceFolders?.[0];
        assert.ok(folder);
        workspacePath = folder.uri.fsPath;

        document = await vscode.workspace.openTextDocument({
            language: 'rpm-spec',
            content: '%{demo}\n%{it_discovered}\n%{_prefix}\n%{_bindir}'
        });
    });

    async function definitionFiles(line: number): Promise<string[]> {
        const locations = await vscode.commands.executeCommand<vscode.Location[]>(
            'vscode.executeDefinitionProvider',
            document.uri,
            new vscode.Position(line, 3)
        );
        return locations.map(location => path.basename(location.uri.fsPath));
    }

    async function hoverText(line: number): Promise<string> {
        const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
            'vscode.executeHoverProvider',
            document.uri,
            new vscode.Position(line, 3)
        );
        return hovers.flatMap(hover => hover.contents.map(content =>
            typeof content === 'string' ? content : content.value
        )).join('\n');
    }

    test('configured sources load in the listed order', async () => {
        assert.match(await hoverText(0), /macros\.override[\s\S]*Also defined[\s\S]*macros\.demo/);
    });

    test('macro files in the workspace are discovered, except in node_modules', async () => {
        const file = path.join(workspacePath, 'macros.it_test');
        const modules = path.join(workspacePath, 'node_modules');

        try {
            await fs.writeFile(file, '%it_discovered yes');
            await fs.mkdir(modules);
            await fs.writeFile(path.join(modules, 'macros.it_excluded'), '%it_discovered no');
            await vscode.commands.executeCommand('rpmSpec.reloadMacros');

            assert.deepEqual(await definitionFiles(1), ['macros.it_test']);
        } finally {
            await fs.rm(file, { force: true });
            await fs.rm(modules, { recursive: true, force: true });
        }
    });

    test('built-ins are available but have no location', async () => {
        assert.deepEqual(await definitionFiles(2), []);
        assert.match(await hoverText(2), /built-in/);
    });

    test('a macro overriding a built-in lists the built-in once', async () => {
        const text = await hoverText(3);

        assert.equal(text.match(/built-in/g)?.length, 1);
        assert.match(text, /macros\.demo/);
    });

    test('a missing source does not prevent the others from loading', async function () {
        // Writing settings can be slow
        this.timeout(20000);

        const config = vscode.workspace.getConfiguration('rpmSpec');
        const before = config.inspect<string[]>('macroSources')?.workspaceValue;

        try {
            await config.update('macroSources', ['no/such/file', 'macros.demo'], vscode.ConfigurationTarget.Workspace);
            await vscode.commands.executeCommand('rpmSpec.reloadMacros');

            // macros.override is still found by workspace discovery, below the configured file
            assert.match(await hoverText(0), /macros\.demo[\s\S]*Also defined[\s\S]*macros\.override/);
        } finally {
            await config.update('macroSources', before, vscode.ConfigurationTarget.Workspace);
            await vscode.commands.executeCommand('rpmSpec.reloadMacros');
        }
    });
});

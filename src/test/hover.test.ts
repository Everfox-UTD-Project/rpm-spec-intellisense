import * as assert from 'node:assert/strict';
import * as vscode from 'vscode';

suite('Macro hover', () => {
    test('reports an unresolved macro reference', async () => {
        const extension = vscode.extensions.all.find(item =>
            item.packageJSON.name === 'rpm-spec-intellisense'
        );

        assert.ok(extension);
        await extension.activate();

        const document = await vscode.workspace.openTextDocument({
            language: 'rpm-spec',
            content: '%{?rpm_spec_test_missing_macro}\nName: demo'
        });
        const macroHovers = await vscode.commands.executeCommand<vscode.Hover[]>(
            'vscode.executeHoverProvider',
            document.uri,
            new vscode.Position(0, 5)
        );
        const contents = macroHovers.flatMap(hover => hover.contents.map(content =>
            typeof content === 'string' ? content : content.value
        ));
        // VS Code escapes spaces when text is added to the hover.
        const message = contents.join('\n').replace(/&nbsp;|\u00a0/g, ' ');

        assert.match(message, /Definition not found for/);

        const tagHovers = await vscode.commands.executeCommand<vscode.Hover[]>(
            'vscode.executeHoverProvider',
            document.uri,
            new vscode.Position(1, 2)
        );

        assert.deepEqual(tagHovers, []);
    });
});

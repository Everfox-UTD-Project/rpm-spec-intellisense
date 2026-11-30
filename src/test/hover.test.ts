import * as assert from 'node:assert/strict';
import * as vscode from 'vscode';
import { findDefinitions } from '../definition';

async function activate(): Promise<void> {
    const extension = vscode.extensions.all.find(item =>
        item.packageJSON.name === 'rpm-spec-intellisense'
    );

    assert.ok(extension);
    await extension.activate();
}

function openSpec(content: string): Thenable<vscode.TextDocument> {
    return vscode.workspace.openTextDocument({ language: 'rpm-spec', content });
}

async function hoverAt(document: vscode.TextDocument, line: number, character: number): Promise<string | undefined> {
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
        'vscode.executeHoverProvider',
        document.uri,
        new vscode.Position(line, character)
    );

    if (hovers.length === 0) {
        return undefined;
    }

    // VS Code escapes spaces when text is added to the hover.
    return hovers.flatMap(hover => hover.contents.map(content =>
        typeof content === 'string' ? content : content.value
    )).join('\n').replace(/&nbsp;| /g, ' ');
}

// Change a hover setting for the duration of one test
async function withSetting(name: string, value: boolean, run: () => Promise<void>): Promise<void> {
    const config = vscode.workspace.getConfiguration('rpmSpec');

    try {
        await config.update(name, value, vscode.ConfigurationTarget.Global);
        await run();
    } finally {
        await config.update(name, undefined, vscode.ConfigurationTarget.Global);
    }
}

suite('Macro hover', () => {
    suiteSetup(activate);

    test('reports an unresolved macro reference', async () => {
        const document = await openSpec('%{?rpm_spec_test_missing_macro}\nName: demo');

        assert.match(await hoverAt(document, 0, 5) ?? '', /Definition not found/);
        assert.equal(await hoverAt(document, 1, 2), undefined);
    });

    test('works on every reference form', async () => {
        const document = await openSpec([
            '%global it_value 42',
            '%it_value',
            '%{it_value}',
            '%{?it_value}',
            '%{?it_value:text}',
            '%{!?it_value:text}',
            '%{?it_missing:%{it_value}}'
        ].join('\n'));

        for (const [line, character] of [[1, 2], [2, 4], [3, 5], [4, 5], [5, 6], [6, 18]]) {
            assert.match(await hoverAt(document, line, character) ?? '', /%it_value[\s\S]*Expands to:[\s\S]*42/, `line ${line}`);
        }
    });

    test('expands nested macros and says when the expansion is incomplete', async () => {
        const document = await openSpec([
            '%global it_full %{it_inner}/x',
            '%global it_inner /opt',
            '%global it_shell %(date)',
            '%global it_unknown %{it_no_such_macro}',
            '%global it_self %{?it_self}x',
            '%define it_params(n:) hello %1',
            '%{it_full}',
            '%{it_shell}',
            '%{it_unknown}',
            '%{it_self}',
            '%{it_params}'
        ].join('\n'));

        assert.match(await hoverAt(document, 6, 3) ?? '', /Expands to:\s*```text\s*\/opt\/x\s*```/);
        assert.match(await hoverAt(document, 7, 3) ?? '', /incomplete[\s\S]*%\(date\)/);
        assert.match(await hoverAt(document, 8, 3) ?? '', /incomplete[\s\S]*%\{it_no_such_macro\}/);
        assert.match(await hoverAt(document, 9, 3) ?? '', /incomplete[\s\S]*```text\s*%\{it_self\}x\s*```/);

        const params = await hoverAt(document, 10, 3) ?? '';
        assert.match(params, /Takes parameters/);
        assert.doesNotMatch(params, /Expands to/);
    });

    test('links to the source as file:line', async () => {
        const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders![0].uri, 'example.spec');
        const document = await vscode.workspace.openTextDocument(uri);
        const lines = document.getText().split(/\r?\n/);

        const demo = lines.findIndex(line => line.includes('%{demo}'));
        assert.match(
            await hoverAt(document, demo, lines[demo].indexOf('%{demo}') + 3) ?? '',
            /\[macros\.override:\d+\]\(file:\/\/\/[^)]*macros\.override#L\d+\)/
        );
    });

    test('shows built-ins with their description', async () => {
        const document = await openSpec('%{_prefix}');

        assert.match(await hoverAt(document, 0, 3) ?? '', /built-in[\s\S]*Installation prefix[\s\S]*Expands to:[\s\S]*\/usr/);
    });

    test('unsaved edits in the document take priority over macro files', async () => {
        const document = await openSpec('%{demo}');
        assert.match(await hoverAt(document, 0, 3) ?? '', /Hello from the override file/);

        const edit = new vscode.WorkspaceEdit();
        edit.insert(document.uri, new vscode.Position(0, 0), '%global demo local value\n');
        assert.ok(await vscode.workspace.applyEdit(edit));

        assert.match(await hoverAt(document, 1, 3) ?? '', /local value[\s\S]*Also defined in:[\s\S]*macros\.override[\s\S]*macros\.demo/);
    });

    test('shows nothing for sections, directives and escaped percent signs', async () => {
        const document = await openSpec(['%prep', '%if 1', '%endif', '%%{demo}', '%{dnl demo}', '%files', '%doc README'].join('\n'));

        for (const [line, character] of [[0, 2], [1, 1], [2, 2], [3, 1], [3, 4], [4, 3], [5, 2], [6, 2]]) {
            assert.equal(await hoverAt(document, line, character), undefined, `line ${line}`);
        }
    });

    test('showNotFound controls the hover for unknown macros', async () => {
        const document = await openSpec('%{it_no_such_macro}\n%{demo}');

        await withSetting('hover.showNotFound', false, async () => {
            assert.equal(await hoverAt(document, 0, 4), undefined);
            assert.ok(await hoverAt(document, 1, 3));
        });
        await withSetting('hover.showNotFound', true, async () => {
            assert.match(await hoverAt(document, 0, 4) ?? '', /Definition not found/);
        });
    }).timeout(20000);

    test('hover.enabled turns every hover off', async () => {
        const document = await openSpec('%{it_no_such_macro}\n%{demo}');

        await withSetting('hover.enabled', false, async () => {
            assert.equal(await hoverAt(document, 0, 4), undefined);
            assert.equal(await hoverAt(document, 1, 3), undefined);
        });
    }).timeout(20000);
});

suite('Go to Definition', () => {
    suiteSetup(activate);

    // Calls the provider directly: the VS Code command may sort locations by file
    function definitionsAt(document: vscode.TextDocument, line: number, character: number): [string, number][] {
        return (findDefinitions(document, new vscode.Position(line, character)) ?? [])
            .map(location => [location.uri.path.split('/').pop()!, location.range.start.line]);
    }

    test('returns every definition, highest priority first', async () => {
        const document = await openSpec('%global demo local\n%demo');
        const result = definitionsAt(document, 1, 2);

        assert.equal(result[0][1], 0);
        assert.deepEqual(result.slice(1).map(([file]) => file), ['macros.override', 'macros.demo']);
    });

    test('finds preamble tags', async () => {
        const document = await openSpec('Summary: x\nName: demo-package\n%{name}');

        assert.deepEqual(definitionsAt(document, 2, 3).map(([, line]) => line), [1]);
    });

    test('built-ins, keywords and plain text have no location', async () => {
        const document = await openSpec('%{_prefix}\n%prep\ntext');

        assert.deepEqual(definitionsAt(document, 0, 3), []);
        assert.deepEqual(definitionsAt(document, 1, 2), []);
        assert.deepEqual(definitionsAt(document, 2, 2), []);
    });
});

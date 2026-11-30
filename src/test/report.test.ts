import * as assert from 'node:assert/strict';
import * as vscode from 'vscode';
import { reportReload, reportReloadError } from '../report';

suite('Error reporting', () => {
    const originalWarning = vscode.window.showWarningMessage;
    let warnings: { message: string; buttons: string[] }[];
    let answer: string | undefined;
    let lines: string[];
    let shown: number;

    const log = {
        appendLine: (line: string) => {
            lines.push(line);
        },
        show: () => {
            shown++;
        }
    };

    setup(() => {
        warnings = [];
        lines = [];
        shown = 0;
        answer = undefined;
        vscode.window.showWarningMessage = (async (message: string, ...buttons: string[]) => {
            warnings.push({ message, buttons });
            return answer;
        }) as unknown as typeof vscode.window.showWarningMessage;
    });

    teardown(() => {
        vscode.window.showWarningMessage = originalWarning;
    });

    test('logs every failure and shows one warning', async () => {
        await reportReload(log, [
            { entry: 'no/such', message: 'Not found: /ws/no/such' },
            { entry: 'secret', message: 'Permission denied: /ws/secret' }
        ]);

        const text = lines.join('\n');
        assert.match(text, /no\/such: Not found: \/ws\/no\/such/);
        assert.match(text, /secret: Permission denied: \/ws\/secret/);
        assert.deepEqual(warnings, [
            { message: '2 RPM macro sources could not be loaded.', buttons: ['Show Log'] }
        ]);
        assert.equal(shown, 0);
    });

    test('the Show Log button opens the log', async () => {
        answer = 'Show Log';
        await reportReload(log, [{ entry: 'no/such', message: 'Not found' }]);

        assert.equal(shown, 1);
    });

    test('a reload without failures does not warn', async () => {
        await reportReload(log, []);

        assert.deepEqual(warnings, []);
    });

    test('a failed reload is logged and reported', async () => {
        await reportReloadError(log, new Error('search failed'));

        assert.match(lines.join('\n'), /search failed/);
        assert.equal(warnings.length, 1);
    });

    test('the commands are registered', async () => {
        const commands = await vscode.commands.getCommands(true);

        assert.ok(commands.includes('rpmSpec.showLog'));
        assert.ok(commands.includes('rpmSpec.reloadMacros'));
        await vscode.commands.executeCommand('rpmSpec.showLog');
    });

    test('a missing configured source produces one warning', async function () {
        // Writing settings can be slow
        this.timeout(20000);

        const config = vscode.workspace.getConfiguration('rpmSpec');
        const before = config.inspect<string[]>('macroSources')?.workspaceValue;

        try {
            await config.update('macroSources', ['no/such/file'], vscode.ConfigurationTarget.Workspace);

            // Wait for the reload that the settings change starts, then count an explicit one
            await vscode.commands.executeCommand('rpmSpec.reloadMacros');
            warnings = [];
            await vscode.commands.executeCommand('rpmSpec.reloadMacros');

            assert.deepEqual(warnings.map(warning => warning.message), ['1 RPM macro source could not be loaded.']);
        } finally {
            await config.update('macroSources', before, vscode.ConfigurationTarget.Workspace);
            await vscode.commands.executeCommand('rpmSpec.reloadMacros');
        }
    });
});

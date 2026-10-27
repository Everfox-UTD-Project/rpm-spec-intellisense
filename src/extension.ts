// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import * as path from 'node:path';
import { registerHover } from './hover';
import { loadMacros } from './macros';
import { registerDefinition } from './definition';

// Get the macro source path from the extension configuration 
function configuredSourcePath(): string {
    const sourcePath = vscode.workspace
        .getConfiguration('rpmSpec')
        .get<string>('macroSource', '');

    if (!path.isAbsolute(sourcePath)) {
        throw new Error(
            'Set rpmSpec.macroSource to an absolute macro file path.'
        );
    }

    return sourcePath;
}

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export async function activate(context: vscode.ExtensionContext): Promise<void> {
	context.subscriptions.push(registerHover(), registerDefinition());

	// Load macro definitions from the configured source file (just one for now)
    try {
		await loadMacros(configuredSourcePath());
    } catch (error) {
        console.error('Failed to load macro definitions:', error);
        void vscode.window.showWarningMessage(
            'Could not load the macro file.'
        );
    }

	// Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('Congratulations, your extension "rpm-spec-intellisense" is now active!');

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const disposable = vscode.commands.registerCommand('rpmSpec.reloadMacros', async () => {
        try {
			await loadMacros(configuredSourcePath());
            void vscode.window.showInformationMessage(
                'RPM macro definitions reloaded.'
            );
        } catch (error) {
            console.error('Failed to reload macro definitions:', error);
            void vscode.window.showWarningMessage(
                'Could not reload macro definitions.'
            );
        }
	});
	context.subscriptions.push(disposable);

    // Watch for changes to the macro source setting and reload macros when it changes
    context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(async event => {
        // VS Code reports all setting changes. Only respond to our source setting.
        if (!event.affectsConfiguration('rpmSpec.macroSource')) {
            return;
        }

        try {
            await loadMacros(configuredSourcePath());
            vscode.window.setStatusBarMessage('RPM macro definitions reloaded.', 3000);
        } catch (error) {
            console.error('Failed to reload macro definitions:', error);
            void vscode.window.showWarningMessage(
                'Could not load the configured macro file.'
            );
        }
    })
);
}

// This method is called when your extension is deactivated
export function deactivate() {}

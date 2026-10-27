// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { registerHover } from './hover';
import { loadMacros } from './macros';
import { registerDefinition } from './definition';

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export async function activate(context: vscode.ExtensionContext): Promise<void> {
	context.subscriptions.push(registerHover(), registerDefinition());

	// Load macro definitions from the demo file for now
	const sourcePath = context.asAbsolutePath('examples/macros.demo');

    try {
        await loadMacros(sourcePath);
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
            await loadMacros(sourcePath);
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
}

// This method is called when your extension is deactivated
export function deactivate() {}

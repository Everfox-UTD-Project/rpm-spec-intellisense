// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import * as path from 'node:path';
import { registerHover } from './hover';
import { loadMacros } from './macros';
import { registerDefinition } from './definition';

// Get the macro source path from the extension configuration 
function configuredSourcePaths(): string[] {
    return vscode.workspace
        .getConfiguration('rpmSpec')
        .get<string[]>('macroSources', []);
}

// Shared macro definitions reload coordinator for startup, command, and settings changes.
async function reloadConfiguredMacros(): Promise<void> {
    try {
        const failures = await loadMacros(configuredSourcePaths());

        if (failures.length > 0) {
            console.warn('Macro source failures:\n' + failures.join('\n'));
            void vscode.window.showWarningMessage(
                `${failures.length} macro source(s) could not be loaded. See the Debug Console.`
            );
        } else {
            vscode.window.setStatusBarMessage(
                'RPM macro definitions reloaded.',
                3000
            );
        }
    } catch (error) {
        console.error('Failed to reload macro definitions:', error);
        void vscode.window.showWarningMessage(
            'Could not reload macro definitions.'
        );
    }
}

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export async function activate(context: vscode.ExtensionContext): Promise<void> {
    // Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('Congratulations, your extension "rpm-spec-intellisense" is now active!');

    // Load macro definitions from the configured source files
    await reloadConfiguredMacros();
    
    // Register hover and definition providers
	context.subscriptions.push(registerHover(), registerDefinition());

    // Register reload command for users to manually reload macro definitions
	context.subscriptions.push(
        vscode.commands.registerCommand('rpmSpec.reloadMacros', reloadConfiguredMacros
    ));

    // Watch for changes to the macro source setting and reload macros when it changes
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(async event => {
            if (event.affectsConfiguration('rpmSpec.macroSources')) {
                await reloadConfiguredMacros();
            }
        })
    );
}

// This method is called when your extension is deactivated
export function deactivate() {}

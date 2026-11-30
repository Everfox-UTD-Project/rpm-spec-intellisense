import * as vscode from 'vscode';
import { registerHover } from './hover';
import { loadMacros } from './macros';
import { registerDefinition } from './definition';
import { registerCompletion } from './completion';
import { registerMacroFileWatchers } from './macroWatchers';

let activeWatchers: vscode.Disposable[] = [];

// Get the macro source path from the extension configuration 
function configuredSourcePaths(): string[] {
    return vscode.workspace
        .getConfiguration('rpmSpec')
        .get<string[]>('macroSources', []);
}

// Shared macro definitions reload coordinator for startup, command, and settings changes
async function reloadConfiguredMacros(): Promise<void> {
    try {
        // Integration layer passes the workspace path to the macro loader so that relative paths can be resolved
        const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

        const failures = await loadMacros(
            configuredSourcePaths(),
            workspacePath
        );

        if (failures === undefined) {
            return;
        }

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

// Recreate file watchers whenever the configured macro source list changes
async function refreshMacroWatchers(context: vscode.ExtensionContext): Promise<void> {
    for (const disposable of activeWatchers) {
        disposable.dispose();
    }
    activeWatchers = [];

    const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    activeWatchers = await registerMacroFileWatchers(
        context,
        configuredSourcePaths(),
        'rpmSpec.reloadMacros',
        { workspacePath }
    );
}

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export async function activate(context: vscode.ExtensionContext): Promise<void> {
    // Use the console to output diagnostic information (console.log) and errors (console.error)
    // Load macro definitions from the configured source files
    await reloadConfiguredMacros();
    await refreshMacroWatchers(context);
    
    // Register hover, definition, and completion providers
    context.subscriptions.push(
        registerHover(),
        registerDefinition(),
        registerCompletion()
    );
    // Register reload command for users to manually reload macro definitions
	context.subscriptions.push(
        vscode.commands.registerCommand('rpmSpec.reloadMacros', reloadConfiguredMacros
    ));

    // Watch for changes to the macro source setting and reload macros when it changes
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(async event => {
            if (event.affectsConfiguration('rpmSpec.macroSources')) {
                await reloadConfiguredMacros();
                await refreshMacroWatchers(context);
            }
        })
    );
}

// This method is called when your extension is deactivated
export function deactivate() {}

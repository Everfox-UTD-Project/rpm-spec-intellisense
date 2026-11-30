import * as vscode from 'vscode';
import { registerHover } from './hover';
import { registerDefinition } from './definition';
import { registerCompletion } from './completion';
import { registerMacroFileWatchers } from './macroWatchers';
import { ConfiguredSource, configuredSources, orderWorkspaceFiles, SourceOptions } from './macroSources';
import { reloadDefinitions } from './reload';

// Settings that decide which macro files are loaded, and in which order
const SOURCE_SETTINGS = ['rpmSpec.macroSources', 'rpmSpec.workspaceFirst', 'rpmSpec.systemMacros'];

let activeWatchers: vscode.Disposable[] = [];

// The macroSources entries that apply to each workspace folder, in folder order.
// Without an open folder, only entries from the user settings apply.
function configuredMacroSources(): ConfiguredSource[] {
    const folders = vscode.workspace.workspaceFolders ?? [];
    const scopes = folders.length > 0 ? folders : [undefined];

    return scopes.flatMap(folder => configuredSources(
        vscode.workspace.getConfiguration('rpmSpec', folder?.uri).inspect('macroSources') ?? {},
        vscode.workspace.isTrusted,
        folder?.uri.scheme === 'file' ? folder.uri.fsPath : undefined
    ));
}

// Macro files found in the workspace, grouped in workspace folder order
async function findWorkspaceFiles(): Promise<string[]> {
    const uris = await vscode.workspace.findFiles('**/{.rpmmacros,macros.*}', '**/node_modules/**');

    return (vscode.workspace.workspaceFolders ?? []).flatMap(folder => orderWorkspaceFiles(
        uris
            .filter(uri => uri.scheme === 'file'
                && vscode.workspace.getWorkspaceFolder(uri)?.index === folder.index)
            .map(uri => uri.fsPath)
    ));
}

async function sourceOptions(): Promise<SourceOptions> {
    const config = vscode.workspace.getConfiguration('rpmSpec');

    return {
        configured: configuredMacroSources(),
        workspaceFiles: await findWorkspaceFiles(),
        workspaceFirst: config.get<boolean>('workspaceFirst', true),
        systemMacros: config.get<boolean>('systemMacros', true)
    };
}

// Shared macro definitions reload coordinator for startup, command, and settings changes
async function reloadConfiguredMacros(): Promise<void> {
    try {
        const failures = await reloadDefinitions(sourceOptions);

        // A newer reload has started and will report its own result
        if (failures === undefined) {
            return;
        }

        if (failures.length > 0) {
            console.warn('Macro source failures:\n'
                + failures.map(failure => `${failure.entry}: ${failure.message}`).join('\n'));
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

    for (const { entry, workspacePath } of configuredMacroSources()) {
        activeWatchers.push(...await registerMacroFileWatchers(
            context,
            [entry],
            'rpmSpec.reloadMacros',
            { workspacePath }
        ));
    }
}

// This method is called when your extension is activated
export async function activate(context: vscode.ExtensionContext): Promise<void> {
    const reloadSources = async () => {
        await reloadConfiguredMacros();
        await refreshMacroWatchers(context);
    };

    // Register everything before the first load, so that features are available
    // and no change is missed while macro files are still being read
    context.subscriptions.push(
        registerHover(),
        registerDefinition(),
        registerCompletion(),
        // Let users reload macro definitions manually
        vscode.commands.registerCommand('rpmSpec.reloadMacros', reloadConfiguredMacros),
        // Reload when anything that decides the macro sources changes
        vscode.workspace.onDidChangeConfiguration(async event => {
            if (SOURCE_SETTINGS.some(setting => event.affectsConfiguration(setting))) {
                await reloadSources();
            }
        }),
        vscode.workspace.onDidChangeWorkspaceFolders(reloadSources),
        vscode.workspace.onDidGrantWorkspaceTrust(reloadSources)
    );

    await reloadSources();
}

// This method is called when your extension is deactivated
export function deactivate() {}

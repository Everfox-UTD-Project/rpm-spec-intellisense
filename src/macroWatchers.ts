import * as path from 'node:path';
import * as vscode from 'vscode';
import { expandSourceEntry, type PathContext } from './macroSources';

export async function registerMacroFileWatchers(
    context: vscode.ExtensionContext,
    rawPaths: string[],
    commandId: string,
    pathContext: PathContext = {}
): Promise<vscode.Disposable[]> {
    const disposables: vscode.Disposable[] = [];
    const watchedKeys = new Set<string>();

    for (const rawPath of rawPaths) {
        let expandedPaths: string[];
        try {
            expandedPaths = await expandSourceEntry(rawPath, pathContext);
        } catch (error) {
            console.warn(`Skipping macro watcher for "${rawPath}":`, error);
            continue;
        }

        for (const filePath of expandedPaths) {
            const key = path.normalize(filePath);
            if (watchedKeys.has(key)) {
                continue;
            }
            watchedKeys.add(key);

            const dirUri = vscode.Uri.file(path.dirname(filePath));
            const fileName = path.basename(filePath);
            const pattern = new vscode.RelativePattern(dirUri, fileName);

            const watcher = vscode.workspace.createFileSystemWatcher(
                pattern,
                true,  // ignoreCreateEvents
                false, // ignoreChangeEvents
                true   // ignoreDeleteEvents
            );

            const changeSubscription = watcher.onDidChange((uri) => {
                void vscode.commands.executeCommand(commandId, uri);
            });

            disposables.push(watcher, changeSubscription);
        }
    }

    context.subscriptions.push(...disposables);
    return disposables;
}
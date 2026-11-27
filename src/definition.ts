import * as vscode from 'vscode';
import { definitions } from './macros';

// Register navigation from macro references to their definitions.
// Allows users to Ctrl/Cmd+Click or F12 on a macro reference to jump to its definition.
export function registerDefinition(): vscode.Disposable {
    return vscode.languages.registerDefinitionProvider(['rpm-spec', 'rpm-macros'], {
        provideDefinition(document, position) {
            const range = document.getWordRangeAtPosition(
                position,
                /%\{\??[A-Za-z_]\w*\}/
            );

            if (!range) {
                return undefined;
            }

            const name = document.getText(range)
                .replace(/^%\{\??/, '')
                .replace(/\}$/, '');

            const definition = definitions.get(name)?.[0];

            if (!definition) {
                return undefined;
            }

            // Our Core layer stores one-based lines; VS Code positions are zero-based.
            return new vscode.Location(
                vscode.Uri.file(definition.source),
                new vscode.Position(definition.line - 1, 0)
            );
        }
    });
}
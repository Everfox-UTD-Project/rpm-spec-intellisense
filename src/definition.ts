import * as vscode from 'vscode';
import { findReferenceAt } from './references';
import { allDefinitions, definitionUri } from './lookup';

// Register navigation from macro references to their definitions.
// Allows users to Ctrl/Cmd+Click or F12 on a macro reference to jump to its definition.
export function registerDefinition(): vscode.Disposable {
    return vscode.languages.registerDefinitionProvider(['rpm-spec', 'rpm-macros'], {
        provideDefinition: findDefinitions
    });
}

// Every location that defines the macro at a position, highest priority first
export function findDefinitions(document: vscode.TextDocument, position: vscode.Position): vscode.Location[] | undefined {
    const reference = findReferenceAt(document.lineAt(position).text, position.character);

    if (!reference) {
        return undefined;
    }

    // Built-in macros have no file to open
    return allDefinitions(document, reference.name)
        .filter(definition => definition.origin !== 'builtin')
        // Our Core layer stores one-based lines; VS Code positions are zero-based.
        .map(definition => new vscode.Location(
            definitionUri(definition),
            new vscode.Position(definition.line - 1, 0)
        ));
}

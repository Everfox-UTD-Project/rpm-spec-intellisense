import * as vscode from 'vscode';
import { addToTable, definitions, MacroDefinition, MacroTable, parseSpecDefinitions } from './macros';
import { MacroLookup } from './expand';

// Definitions from the open spec file, re-parsed only when the document changes.
// Using the document text (not the file on disk) includes unsaved edits.
const documentCache = new WeakMap<vscode.TextDocument, { version: number; table: MacroTable }>();

function documentDefinitions(document: vscode.TextDocument): MacroTable {
    if (document.languageId !== 'rpm-spec') {
        return new Map();
    }

    const cached = documentCache.get(document);

    if (cached && cached.version === document.version) {
        return cached.table;
    }

    const table: MacroTable = new Map();
    addToTable(table, parseSpecDefinitions(document.getText(), document.uri.toString()));
    documentCache.set(document, { version: document.version, table });

    return table;
}

// Every definition of a name, highest priority first:
// the open spec file, then the loaded table (macro files, then built-ins)
export function allDefinitions(document: vscode.TextDocument, name: string): MacroDefinition[] {
    return [
        ...(documentDefinitions(document).get(name) ?? []),
        ...(definitions.get(name) ?? [])
    ];
}

// The winning definition of every known name
export function winningDefinitions(document: vscode.TextDocument): Map<string, MacroDefinition> {
    const winners = new Map<string, MacroDefinition>();

    for (const table of [documentDefinitions(document), definitions]) {
        for (const [name, list] of table) {
            if (!winners.has(name)) {
                winners.set(name, list[0]);
            }
        }
    }

    return winners;
}

export function lookupFor(document: vscode.TextDocument): MacroLookup {
    return name => allDefinitions(document, name)[0];
}

// Spec-file definitions store the document URI; macro-file definitions store a file path
export function definitionUri(definition: MacroDefinition): vscode.Uri {
    return definition.origin === 'spec' || definition.origin === 'tag'
        ? vscode.Uri.parse(definition.source)
        : vscode.Uri.file(definition.source);
}

function fileAndLine(definition: MacroDefinition): string {
    return `${vscode.workspace.asRelativePath(definitionUri(definition))}:${definition.line}`;
}

// Plain-text description of where a definition came from
export function sourceLabel(definition: MacroDefinition): string {
    switch (definition.origin) {
        case 'builtin':
            return 'built-in RPM macro';
        case 'tag':
            return `${fileAndLine(definition)} (preamble tag)`;
        default:
            return fileAndLine(definition);
    }
}

// Markdown description with a link that opens the definition
export function sourceLink(definition: MacroDefinition): string {
    if (definition.origin === 'builtin') {
        return definition.body
            ? '_built-in RPM macro (typical value; your system may differ)_'
            : '_built-in RPM macro_';
    }

    const target = definitionUri(definition).with({ fragment: `L${definition.line}` });
    // File names may contain characters that mean something in Markdown
    const label = sourceLabel(definition).replace(/[\\`*_{}[\]<>]/g, '\\$&');

    return `[${label}](${target.toString()})`;
}

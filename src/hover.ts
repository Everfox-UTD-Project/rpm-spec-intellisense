import * as vscode from 'vscode';
import { findReferenceAt } from './references';
import { expandMacros } from './expand';
import { allDefinitions, lookupFor, sourceLink } from './lookup';
import { MacroDefinition } from './macros';

// Longest "also defined in" list to show before summarising the rest
const MAX_OTHERS = 5;

// Register the hover provider and return its cleanup handle
export function registerHover(): vscode.Disposable {
    return vscode.languages.registerHoverProvider(['rpm-spec', 'rpm-macros'], {
        // VS Code calls this method when it requests hover information
        provideHover(document, position) {
            const settings = vscode.workspace.getConfiguration('rpmSpec.hover', document);

            if (!settings.get<boolean>('enabled', true)) {
                return undefined;
            }

            // Handles %name, %{name}, %{?name}, %{?name:text}, %{!?name:text} and nested references
            const reference = findReferenceAt(document.lineAt(position).text, position.character);

            if (!reference) {
                return undefined;
            }

            const range = new vscode.Range(position.line, reference.start, position.line, reference.end);
            const [winner, ...others] = allDefinitions(document, reference.name);

            // This is a macro reference, but we have no definition for it
            if (!winner) {
                if (!settings.get<boolean>('showNotFound', true)) {
                    return undefined;
                }

                const content = new vscode.MarkdownString(`Definition not found for \`%${reference.name}\`.\n\n`);
                content.appendMarkdown('Check the `rpmSpec.macroSources` setting, or run **RPM Spec: Reload Macros**.');
                return new vscode.Hover(content, range);
            }

            return new vscode.Hover(definitionContent(document, winner, others), range);
        }
    });
}

// The winning definition, its expanded value, and where else the macro is defined
function definitionContent(
    document: vscode.TextDocument,
    winner: MacroDefinition,
    others: MacroDefinition[]
): vscode.MarkdownString {
    const content = new vscode.MarkdownString(`\`%${winner.name}\` — ${sourceLink(winner)}\n\n`);

    if (winner.description) {
        content.appendMarkdown(`${winner.description}\n\n`);
    }

    appendExpansion(content, document, winner);

    if (winner.excerpt) {
        content.appendMarkdown('\n\nDefinition:\n');
        content.appendCodeblock(
            winner.excerpt,
            winner.origin === 'spec' || winner.origin === 'tag' ? 'rpm-spec' : 'rpm-macros'
        );
    }

    if (others.length > 0) {
        const lines = others.slice(0, MAX_OTHERS).map(definition => `- ${sourceLink(definition)}`);

        if (others.length > MAX_OTHERS) {
            lines.push(`- and ${others.length - MAX_OTHERS} more`);
        }
        content.appendMarkdown(`\n\nAlso defined in:\n\n${lines.join('\n')}`);
    }

    return content;
}

function appendExpansion(
    content: vscode.MarkdownString,
    document: vscode.TextDocument,
    definition: MacroDefinition
): void {
    if (definition.params !== undefined) {
        content.appendMarkdown('Takes parameters, so its value depends on how it is called.\n\n');
        return;
    }
    if (!definition.body) {
        // Built-ins without a typical value have nothing to expand
        if (definition.origin !== 'builtin') {
            content.appendMarkdown('Expands to nothing.\n\n');
        }
        return;
    }

    // Expanding the reference rather than the body also stops a macro that refers to itself
    const expansion = expandMacros(`%{${definition.name}}`, lookupFor(document));

    content.appendMarkdown(expansion.complete ? 'Expands to:\n' : 'Expands to (incomplete, some parts cannot be expanded):\n');
    content.appendCodeblock(expansion.text, 'text');
}

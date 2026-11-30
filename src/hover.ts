import * as vscode from 'vscode';
import { findReferenceAt } from './references';
import { expandMacros } from './expand';
import { allDefinitions, lookupFor, sourceLink } from './lookup';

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
            const [winner, ...overridden] = allDefinitions(document, reference.name);
            const content = new vscode.MarkdownString();

            // This is a macro reference, but we have no definition for it
            if (!winner) {
                if (!settings.get<boolean>('showNotFound', true)) {
                    return undefined;
                }

                content.appendMarkdown(`\`%${reference.name}\`: definition not found in the loaded macro sources.\n\n`);
                content.appendMarkdown('Check the `rpmSpec.macroSources` setting, or run **RPM Spec: Reload Macros**.');
                return new vscode.Hover(content, range);
            }

            content.appendMarkdown(`\`%${winner.name}\` — ${sourceLink(winner)}\n\n`);

            if (winner.description) {
                content.appendMarkdown(`${winner.description}\n\n`);
            }
            if (winner.excerpt) {
                const language = winner.origin === 'spec' || winner.origin === 'tag' ? 'rpm-spec' : 'rpm-macros';
                content.appendCodeblock(winner.excerpt, language);
            }

            // Show the fully expanded value when it differs from the raw body
            if (winner.params === undefined && winner.body) {
                const expansion = expandMacros(winner.body, lookupFor(document));

                if (expansion.text !== winner.body) {
                    content.appendMarkdown(expansion.complete ? 'Expands to:' : 'Expands to (partly):');
                    content.appendCodeblock(expansion.text, 'text');
                }
            }

            if (overridden.length > 0) {
                content.appendMarkdown('\n\nAlso defined (overridden) in:\n\n');
                content.appendMarkdown(overridden.map(definition => `- ${sourceLink(definition)}`).join('\n'));
            }

            return new vscode.Hover(content, range);
        }
    });
}

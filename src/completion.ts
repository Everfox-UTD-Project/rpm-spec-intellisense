import * as vscode from 'vscode';
import { definitions } from './macros';

// Register macro-name completion for spec and macro files
export function registerCompletion(): vscode.Disposable {
    return vscode.languages.registerCompletionItemProvider(['rpm-spec', 'rpm-macros'],
        {
            provideCompletionItems(document, position) {
                const line = document.lineAt(position).text;
                const beforeCursor = line.slice(0, position.character);

                // Match an unfinished reference, capturing only its name prefix
                // Examples: %{, %{cust, %{?, %{?cust
                const macroPrefix = beforeCursor.match(/%\{\??([A-Za-z_]\w*|)$/);

                if (!macroPrefix) {
                    return [];
                }

                // Replace the name only, preserving %{ or %{?
                const start = position.character - macroPrefix[1].length;

                // Include the remaining name when completing in the middle of one
                const afterCursor = line.slice(position.character);
                const suffix = afterCursor.match(/^\w*/)?.[0] ?? '';
                const end = position.character + suffix.length;

                // The range to be replaced by the completion item
                const range = new vscode.Range(
                    position.line, start,
                    position.line, end
                );

                // We supply relevant candidates; VS Code filters and ranks them against the typed text
                const items: vscode.CompletionItem[] = [];

                for (const [name, [definition]] of definitions) {
                    const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Variable);

                    item.range = range;
                    item.insertText = name + (line[end] === '}' ? '' : '}');
                    item.detail = definition.origin === 'builtin'
                        ? 'built-in'
                        : `${definition.source}:${definition.line}`;
                    item.documentation = new vscode.MarkdownString()
                        .appendCodeblock(definition.body, 'text');

                    items.push(item);
                }

                return items;
            }
        },
        '%', '{', '?'  // Trigger characters for completion: %{ and %{?
    );
}
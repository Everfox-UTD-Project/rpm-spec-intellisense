import * as vscode from 'vscode';
import { definitions } from './macros';

// Register the hover provider and return its cleanup handle
export function registerHover(): vscode.Disposable {
    return vscode.languages.registerHoverProvider(['rpm-spec', 'rpm-macros'], {
        // VS Code calls this method when it requests hover information
        provideHover(document, position) {
            const range = document.getWordRangeAtPosition(
                position,
                /%\{\??[A-Za-z_]\w*\}/  // Match %{macro} or %{?macro} (? makes it a conditional macro)
            );

            if (!range) {
                return undefined;
            }

            // Remove "%{" from the beginning and "}" from the end
            const reference = document.getText(range);
            const name = reference
                .replace(/^%\{\??/, '') // Remove "%{" or "%{?" from the beginning
                .replace(/\}$/, '');    // Remove "}" from the end

            const definition = definitions.get(name);

            // This is a macro reference, but we have no definition for it
            if (definition === undefined) {
                return undefined;
            }

            // Display the macro name, its definition, and the source file and line number where it was defined
            const content = new vscode.MarkdownString();

            content.appendText(name);
            content.appendCodeblock(definition.body, 'text');
            content.appendText(`${definition.source}:${definition.line}`);

            return new vscode.Hover(content, range);
        }
    });
}
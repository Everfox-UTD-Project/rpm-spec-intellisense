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

            const definition = definitions.get(name)?.[0];
            const definition = definitions.get(name);
            const content = new vscode.MarkdownString();

            // This is a macro reference, but we have no definition for it
            if (definition === undefined) {
                content.appendText(`Definition not found for ${reference}.`);
                return new vscode.Hover(content, range);
            }

            // Display the code excerpt and the source file and line number in the hover tooltip
            content.appendText(`${definition.source}:${definition.line}`);
            content.appendCodeblock(definition.excerpt, 'rpm-macros');

            return new vscode.Hover(content, range);
        }
    });
}

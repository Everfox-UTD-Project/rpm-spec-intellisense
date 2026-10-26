import * as vscode from 'vscode';

// Register the hover provider and return its cleanup handle
export function registerHover(): vscode.Disposable {
  return vscode.languages.registerHoverProvider('rpm-spec', {
    // VS Code calls this method when it requests hover information.
    provideHover() {
      return new vscode.Hover('RPM hover is working.');
    }
  });
}
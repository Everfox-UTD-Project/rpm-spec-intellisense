// Core Macro Management: Read macro source files from configured paths
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

// Resolve relative paths against the workspace; absolute paths work independently
// TODO: tilde expansion for user home directory (e.g., ~/macros), 
//       workspace-folder variable expansion (${workspaceFolder}/macros),
//       and maybe environment variable expansion (e.g., $HOME/macros)
export function resolveMacroPath(
    filePath: string,
    workspacePath?: string
): string {
    if (!filePath.trim()) {
        throw new Error('Macro source paths must not be empty.');
    }

    if (path.isAbsolute(filePath)) {
        return filePath;
    }

    if (!workspacePath) {
        throw new Error('Relative macro source paths require an open workspace folder.');
    }

    return path.resolve(workspacePath, filePath);
}

export async function readMacroSource(filePath: string): Promise<string> {
    if (!path.isAbsolute(filePath)) {
        throw new Error('Macro source paths must be absolute.');
    }

    return fs.readFile(filePath, 'utf8');
}
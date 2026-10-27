// Core Macro Management: Read macro source files from configured paths
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export async function readMacroSource(filePath: string): Promise<string> {
    if (!path.isAbsolute(filePath)) {
        throw new Error('Macro source paths must be absolute.');
    }

    return fs.readFile(filePath, 'utf8');
}
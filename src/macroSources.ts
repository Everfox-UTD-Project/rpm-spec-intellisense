// Core Macro Management: Read macro source files from configured paths
import * as fs from 'node:fs/promises';

export async function readMacroSource(filePath: string): Promise<string> {
    return fs.readFile(filePath, 'utf8');
}
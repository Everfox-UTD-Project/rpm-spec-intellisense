// Core Macro Management: Parse macro definitions from text
import { readMacroSource } from './macroSources';

export interface MacroDefinition {
    body: string;
    source: string;
    line: number;
}

export const definitions = new Map<string, MacroDefinition>();

// Read and parse a source, then update the shared definitions.
export async function loadMacros(filePath: string): Promise<void> {
    const text = await readMacroSource(filePath);
    const parsed = parseMacros(text, filePath);

    definitions.clear();

    for (const [name, definition] of parsed) {
        definitions.set(name, definition);
    }
}

// Parse the given text for macro definitions and return a map of macro names to their definition.
// Expects lines in the format: %macro_name macro_body with one definition per line. 
// Lines that do not match this format are ignored.
export function parseMacros(text: string, sourcePath: string): Map<string, MacroDefinition> {
    const definitions = new Map<string, MacroDefinition>();
    const lines = text.split(/\r?\n/);

    for (const [index, line] of lines.entries()) {
        // Group 1 is the macro name; group 2 is its body.
        const match = line.match(/^%([A-Za-z_]\w*)[ \t]+(.+)$/);

        if (!match) {
            continue;
        }

        const name = match[1];
        const body = match[2];

        definitions.set(name, {
            body: body,
            source: sourcePath,
            line: index + 1
        });
    }

    return definitions;
}
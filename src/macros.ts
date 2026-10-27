// Core Macro Management: Parse macro definitions from text
import { readMacroSource } from './macroSources';

export const definitions = new Map<string, string>();

// Read and parse a source, then update the shared definitions.
export async function loadMacros(filePath: string): Promise<void> {
    const text = await readMacroSource(filePath);
    const parsed = parseMacros(text);

    definitions.clear();

    for (const [name, value] of parsed) {
        definitions.set(name, value);
    }
}

// Parse the given text for macro definitions and return a map of macro names to their values.
// Expects lines in the format: %macro_name macro_value with one definition per line. 
// Lines that do not match this format are ignored.
export function parseMacros(text: string): Map<string, string> {
    const definitions = new Map<string, string>();

    for (const line of text.split(/\r?\n/)) {
        // Group 1 is the macro name; group 2 is its value.
        const match = line.match(/^%([A-Za-z_]\w*)[ \t]+(.+)$/);

        if (!match) {
            continue;
        }

        const name = match[1];
        const value = match[2];

        definitions.set(name, value);
    }

    return definitions;
}
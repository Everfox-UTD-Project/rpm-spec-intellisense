// Core Macro Management: Parse macro definitions from text
import { readMacroSource, resolveMacroPath } from './macroSources';

export interface MacroDefinition {
    body: string;
    excerpt: string;
    source: string;
    line: number;
}

// Shared collection of macro definitions, keyed by macro name
export const definitions = new Map<string, MacroDefinition>();

// Load sources in priority order, update the shared definitions, then return any inidvidual failures
export async function loadMacros(filePaths: string[], workspacePath?: string): Promise<string[]> {    
    // Use a temporary map to accumulate definitions from all sources, preserving priority, 
    // while leaving the shared definitions map unchanged until all sources have been processed.
    const next = new Map<string, MacroDefinition>();
    const failures: string[] = [];

    for (const filePath of filePaths) {
        try {
            const resolvedPath = resolveMacroPath(filePath, workspacePath);
            const text = await readMacroSource(resolvedPath);
            const parsed = parseMacros(text, resolvedPath);

            for (const [name, definition] of parsed) {
                // Preserve definitions supplied by an earlier, higher-priority file
                if (!next.has(name)) {
                    next.set(name, definition);
                }
            }
        } catch (error) {
            const message = error instanceof Error
                ? error.message
                : String(error);

            failures.push(`${filePath}: ${message}`);
        }
    }

    // Replace the shared collection after all sources have been attempted
    definitions.clear();

    for (const [name, definition] of next) {
        definitions.set(name, definition);
    }

    return failures;
}

// Parse the given text for macro definitions and return a map of macro names to their definition.
// Expects lines in the format: %macro_name macro_body with one definition per line. 
// Lines that do not match this format are ignored.
export function parseMacros(text: string, sourcePath: string): Map<string, MacroDefinition> {
    const definitions = new Map<string, MacroDefinition>();
    const lines = text.split(/\r?\n/);

    for (const [index, line] of lines.entries()) {
        // Group 1 is the macro name; group 2 is its body
        const match = line.match(/^%([A-Za-z_]\w*)[ \t]+(.+)$/);

        if (!match) {
            continue;
        }

        const name = match[1];
        const body = match[2];

        // Include consecutive comment lines directly above the definition
        let excerptStart = index;
        while (
            excerptStart > 0 &&
            /^[ \t]*#/.test(lines[excerptStart - 1])
        ) {
            excerptStart--;
        }
        const excerpt = lines.slice(excerptStart, index + 1).join('\n');

        definitions.set(name, {
            body: body,
            excerpt: excerpt,
            source: sourcePath,
            line: index + 1
        });
    }

    return definitions;
}
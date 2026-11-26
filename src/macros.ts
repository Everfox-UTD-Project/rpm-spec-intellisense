import { readMacroSource, SourceFailure, SourceFile } from './macroSources';
import * as nodePath from 'node:path';
import { sectionHeader } from './specKeywords';

// Where a definition came from:
// file    - a macro file (.rpmmacros, macros.*)
// spec    - a %define or %global line in the open spec file
// tag     - a preamble tag that implicitly defines a macro, e.g. Name: defines %{name}
// builtin - the bundled table of standard RPM macros
export type MacroOrigin = 'file' | 'spec' | 'tag' | 'builtin';

export interface MacroDefinition {
    name: string;
    body: string;
    // Option string of a parameterised macro: "n:" for %greet(n:), "" for %greet().
    // Undefined for ordinary macros.
    params?: string;
    excerpt: string;
    // File path for 'file' definitions, document URI for 'spec' and 'tag', empty for 'builtin'
    source: string;
    // One-based line of the first line of the definition (0 for built-ins)
    line: number;
    origin: MacroOrigin;
    description?: string;
}

// Every definition of each macro name, highest priority first
export type MacroTable = Map<string, MacroDefinition[]>;

// Shared collection of macro definitions loaded from macro files
export const definitions: MacroTable = new Map();

export interface LoadResult {
    table: MacroTable;
    failures: SourceFailure[];
}

// Read and parse files in priority order. Does not touch the shared collection,
// so the caller can discard the result if a newer reload has started meanwhile.
export async function buildMacroTable(files: SourceFile[]): Promise<LoadResult> {
    const table: MacroTable = new Map();
    const failures: SourceFailure[] = [];

    for (const file of files) {
        try {
            const text = await readMacroSource(file.path);
            addToTable(table, parseMacros(text, file.path));
        } catch (error) {
            failures.push({ entry: file.entry, message: `${file.path}: ${errorMessage(error)}` });
        }
    }

    return { table, failures };
}

// Replace the shared collection with a newly built table
export function replaceDefinitions(next: MacroTable): void {
    definitions.clear();

    for (const [name, list] of next) {
        definitions.set(name, list);
    }
}

// Add one source's definitions below everything already in the table.
// Within a source the last definition wins, so later definitions are added first.
export function addToTable(table: MacroTable, parsed: MacroDefinition[]): void {
    for (const definition of [...parsed].reverse()) {
        const list = table.get(definition.name);

        if (list) {
            list.push(definition);
        } else {
            table.set(definition.name, [definition]);
        }
    }
}

// %name body, or %name(options) body
const MACRO_FILE_DEFINITION = /^%([A-Za-z_]\w*)(?:\(([^)]*)\))?[ \t]+(.*)$/;

// %define name body, %global name body, with optional (options)
const SPEC_DEFINITION = /^[ \t]*%(?:define|global)[ \t]+([A-Za-z_]\w*)(?:\(([^)]*)\))?[ \t]+(.*)$/;

// Preamble tags that RPM turns into macros of the same (lower-case) name
const TAG_MACRO = /^(Name|Version|Release|Epoch|Summary|License|URL)[ \t]*:[ \t]*(.*?)[ \t]*$/i;

// SourceN: and PatchN: define %{SOURCEN} and %{PATCHN} as the file's path in %{_sourcedir}
const SOURCE_TAG = /^(Source|Patch)(\d*)[ \t]*:[ \t]*(.*?)[ \t]*$/i;

// Parse the text of a macro file and return its definitions in file order
export function parseMacros(text: string, sourcePath: string): MacroDefinition[] {
    return parseDefinitions(text.split(/\r?\n/), sourcePath, MACRO_FILE_DEFINITION, 'file');
}

// Parse the %define/%global lines and implicit tag macros of a spec file, in file order.
// Definitions inside %if blocks are all included, since the condition is not evaluated.
export function parseSpecDefinitions(text: string, sourcePath: string): MacroDefinition[] {
    const lines = text.split(/\r?\n/);

    return [
        ...parseDefinitions(lines, sourcePath, SPEC_DEFINITION, 'spec'),
        ...parseTagMacros(lines, sourcePath)
    ].sort((a, b) => a.line - b.line);
}

function parseDefinitions(
    lines: string[],
    sourcePath: string,
    pattern: RegExp,
    origin: MacroOrigin
): MacroDefinition[] {
    const result: MacroDefinition[] = [];

    for (let index = 0; index < lines.length; index++) {
        const match = lines[index].match(pattern);

        if (!match) {
            continue;
        }

        const [, name, params, firstBody] = match;
        const { body, lastIndex } = readBody(lines, index, firstBody);

        result.push({
            name,
            body,
            params,
            excerpt: excerptFor(lines, index, lastIndex),
            source: sourcePath,
            line: index + 1,
            origin
        });

        // Continuation lines belong to this definition, so skip them
        index = lastIndex;
    }

    return result;
}

// Collect a definition body that may continue onto following lines, either because
// a line ends with a backslash or because a %{ or %( opened on it is not closed yet.
// This is the same rule RPM uses when reading macro files.
function readBody(lines: string[], startIndex: number, firstBody: string): { body: string; lastIndex: number } {
    const parts: string[] = [];
    const nesting = { braces: 0, parens: 0 };
    let index = startIndex;
    let current = firstBody;

    for (;;) {
        const continued = endsWithContinuation(current);
        const content = continued ? current.slice(0, -1) : current;

        updateNesting(content, nesting);
        parts.push(content);

        const open = nesting.braces > 0 || nesting.parens > 0;

        if ((!continued && !open) || index + 1 >= lines.length) {
            break;
        }

        index++;
        current = lines[index];
    }

    return { body: parts.join('\n').trim(), lastIndex: index };
}

// True when a line ends with an odd number of backslashes (an even number is escaped backslashes)
function endsWithContinuation(line: string): boolean {
    const trailing = line.match(/\\*$/)?.[0].length ?? 0;
    return trailing % 2 === 1;
}

// Track open %{ and %( blocks. Plain braces only count once inside such a block.
function updateNesting(text: string, nesting: { braces: number; parens: number }): void {
    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (char === '%') {
            const next = text[i + 1];

            if (next === '{') {
                nesting.braces++;
                i++;
            } else if (next === '(') {
                nesting.parens++;
                i++;
            } else if (next === '%') {
                i++;
            }
        } else if (char === '{' && nesting.braces > 0) {
            nesting.braces++;
        } else if (char === '}' && nesting.braces > 0) {
            nesting.braces--;
        } else if (char === '(' && nesting.parens > 0) {
            nesting.parens++;
        } else if (char === ')' && nesting.parens > 0) {
            nesting.parens--;
        }
    }
}

// The definition's lines, plus any comment lines directly above it
function excerptFor(lines: string[], firstIndex: number, lastIndex: number): string {
    let excerptStart = firstIndex;

    while (excerptStart > 0 && /^[ \t]*#/.test(lines[excerptStart - 1])) {
        excerptStart--;
    }

    return lines.slice(excerptStart, lastIndex + 1).join('\n');
}

// Tags only define macros in the main package's preamble, before the first section
function parseTagMacros(lines: string[], sourcePath: string): MacroDefinition[] {
    const result: MacroDefinition[] = [];

    for (const [index, line] of lines.entries()) {
        if (sectionHeader(line) !== undefined) {
            break;
        }

        const tag = line.match(TAG_MACRO);
        const source = line.match(SOURCE_TAG);
        let name: string;
        let body: string;

        if (tag && tag[2]) {
            name = tag[1].toLowerCase();
            body = tag[2];
        } else if (source && source[3]) {
            name = source[1].toUpperCase() + (source[2] || '0');
            body = `%{_sourcedir}/${source[3].split('/').pop()}`;
        } else {
            continue;
        }

        result.push({
            name,
            body,
            excerpt: line,
            source: sourcePath,
            line: index + 1,
            origin: 'tag'
        });
    }

    return result;
}

export function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

// ---------------------------------------------------------------------------
// TEMPORARY (Phase 1 only): keeps the current extension.ts compiling and working.
// Person 4 deletes this function in Phase 2 when extension.ts switches to
// collectSourceFiles + buildMacroTable + LatestOnly.
// ---------------------------------------------------------------------------
let latestReload = 0;

// Undefined means a newer reload started, so the caller should not show a notification.
export async function loadMacros(filePaths: string[], workspacePath?: string): Promise<string[] | undefined> {
    const reload = ++latestReload;
    const files: SourceFile[] = [];
    const failures: string[] = [];

    for (const entry of filePaths) {
        if (!entry.trim()) {
            failures.push(`${entry}: Macro source paths must not be empty.`);
        } else if (nodePath.isAbsolute(entry)) {
            files.push({ path: entry, entry });
        } else if (workspacePath) {
            files.push({ path: nodePath.resolve(workspacePath, entry), entry });
        } else {
            failures.push(`${entry}: Relative macro source paths require an open workspace folder.`);
        }
    }

    const result = await buildMacroTable(files);

    // Only the latest request can replace definitions or report failures.
    if (reload !== latestReload) {
        return undefined;
    }

    replaceDefinitions(result.table);

    return [...failures, ...result.failures.map(failure => failure.message)];
}

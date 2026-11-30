import { DIRECTIVES, NON_MACRO_KEYWORDS } from './specKeywords';

export interface MacroReference {
    name: string;
    start: number;
    end: number;
}

// %% (an escaped percent sign), %{flags name ...}, or %flags name
const REFERENCE = /%%|%\{([!?]*)([A-Za-z_]\w*)|%([!?]*)([A-Za-z_]\w*)/g;

// Directives are never macros, even in braces, e.g. %{dnl comment}. Other keywords can be:
// %{license} is the value of the License tag.
const DIRECTIVE_NAMES = new Set(DIRECTIVES.map(directive => directive.name));

// Every macro reference in the line, including references nested inside others
export function findReferences(line: string): MacroReference[] {
    const references: MacroReference[] = [];

    for (const match of line.matchAll(REFERENCE)) {
        const start = match.index;

        if (match[0] === '%%') {
            continue;
        }

        if (match[2] !== undefined) {
            if (DIRECTIVE_NAMES.has(match[2])) {
                continue;
            }

            const close = findClose(line, start + 1);
            const end = close < 0 ? start + match[0].length : close + 1;

            references.push({ name: match[2], start, end });
        } else if (!NON_MACRO_KEYWORDS.has(match[4])) {
            references.push({ name: match[4], start, end: start + match[0].length });
        }
    }

    return references;
}

export function findReferenceAt(line: string, character: number): MacroReference | undefined {
    let best: MacroReference | undefined;

    for (const reference of findReferences(line)) {
        if (reference.start <= character && character < reference.end) {
            if (!best || reference.end - reference.start < best.end - best.start) {
                best = reference;
            }
        }
    }

    return best;
}

const CLOSING: Record<string, string> = { '{': '}', '(': ')', '[': ']' };

// Index of the bracket that closes the one at openIndex, or -1 if it is not closed
export function findClose(text: string, openIndex: number): number {
    const open = text[openIndex];
    const close = CLOSING[open];
    let depth = 0;

    for (let i = openIndex; i < text.length; i++) {
        if (text[i] === open) {
            depth++;
        } else if (text[i] === close) {
            depth--;

            if (depth === 0) {
                return i;
            }
        }
    }

    return -1;
}
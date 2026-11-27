// Core: Expand macro references using the loaded definitions, without running anything
import { MacroDefinition } from './macros';
import { findClose } from './references';

export type MacroLookup = (name: string) => MacroDefinition | undefined;

export interface Expansion {
    text: string;
    complete: boolean;
}

// Recursion limit, so deep or runaway definitions cannot hang the hover
const MAX_DEPTH = 32;

const FUNCTIONS = new Set([
    'expand', 'lua', 'echo', 'warn', 'error', 'verbose', 'quote', 'shrink', 'getenv',
    'dirname', 'basename', 'suffix', 'url2path', 'u2p', 'uncompress', 'getncpus',
    'getconfdir', 'exists', 'defined', 'undefined', 'with', 'without', 'load',
    'len', 'lower', 'upper', 'rep', 'reverse', 'sub', 'gsub', 'shescape', 'macrobody', 'span'
]);

// %(shell) and %[expression] are never evaluated: that would run code from the files being edited.
export function expandMacros(text: string, lookup: MacroLookup): Expansion {
    const expander = new Expander(lookup);
    const result = expander.expand(text, 0);

    return { text: result, complete: expander.complete };
}

class Expander {
    complete = true;
    private readonly active = new Set<string>();

    constructor(private readonly lookup: MacroLookup) {}

    expand(text: string, depth: number): string {
        let out = '';
        let i = 0;

        while (i < text.length) {
            const percent = text.indexOf('%', i);

            if (percent < 0) {
                out += text.slice(i);
                break;
            }

            out += text.slice(i, percent);
            const next = text[percent + 1];

            if (next === '%') {
                out += '%';
                i = percent + 2;
                continue;
            }

            if (next === '{' || next === '(' || next === '[') {
                const close = findClose(text, percent + 1);

                if (close < 0) {
                    this.complete = false;
                    out += text.slice(percent);
                    break;
                }

                const whole = text.slice(percent, close + 1);

                if (next === '{') {
                    out += this.expandBraced(text.slice(percent + 2, close), whole, depth);
                } else {
                    this.complete = false;
                    out += whole;
                }

                i = close + 1;
                continue;
            }

            const simple = /^([!?]*)([A-Za-z_]\w*)/.exec(text.slice(percent + 1));

            if (simple) {
                const literal = '%' + simple[0];

                out += simple[1].includes('?')
                    ? this.expandConditional(simple[1], simple[2], undefined, depth)
                    : this.expandName(simple[2], literal, depth);

                i = percent + literal.length;
                continue;
            }

            if (/^[0-9*#-]/.test(text.slice(percent + 1))) {
                this.complete = false;
            }

            out += '%';
            i = percent + 1;
        }

        return out;
    }

    private expandBraced(inner: string, whole: string, depth: number): string {
        const match = /^([!?]*)([A-Za-z_]\w*)(?:(:)([\s\S]*))?$/.exec(inner);

        if (!match) {
            this.complete = false;
            return whole;
        }

        const [, flags, name, colon, argument] = match;

        if (flags.includes('?')) {
            return this.expandConditional(flags, name, colon ? argument : undefined, depth);
        }

        if (colon) {
            this.complete = false;
            return whole;
        }

        return this.expandName(name, whole, depth);
    }

    // %{?name}, %{?name:text}, %{!?name:text}
    private expandConditional(flags: string, name: string, text: string | undefined, depth: number): string {
        const defined = this.lookup(name) !== undefined;
        const negated = flags.includes('!');

        if (text !== undefined) {
            return defined !== negated ? this.expand(text, depth) : '';
        }

        return defined && !negated ? this.expandName(name, `%{${name}}`, depth) : '';
    }

    private expandName(name: string, literal: string, depth: number): string {
        const definition = this.lookup(name);

        const expandable = definition !== undefined
            && !FUNCTIONS.has(name)
            && definition.params === undefined
            && !(definition.origin === 'builtin' && definition.body === '')
            && !this.active.has(name)
            && depth < MAX_DEPTH;

        if (!expandable) {
            this.complete = false;
            return literal;
        }

        this.active.add(name);
        const value = this.expand(definition.body, depth + 1);
        this.active.delete(name);

        return value;
    }
}
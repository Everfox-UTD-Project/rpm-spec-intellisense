import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

export interface SourceFile {
    path: string;
    entry: string;
}

export interface SourceFailure {
    entry: string;
    message: string;
}

export interface PathContext {
    workspacePath?: string;
    homeDir?: string;
    env?: Record<string, string | undefined>;
}

export const SYSTEM_MACRO_PATHS = [
    '~/.config/rpm/macros',
    '~/.rpmmacros',
    '/etc/rpm/macros',
    '/etc/rpm/macros.*',
    '/usr/lib/rpm/redhat/macros',
    '/usr/lib/rpm/macros.d/macros.*',
    '/usr/lib/rpm/macros'
];

export function expandPathVariables(filePath: string, context: PathContext = {}): string {
    const home = context.homeDir ?? os.homedir();
    const env = context.env ?? process.env;
    let result = filePath.trim();

    if (result === '~' || result.startsWith('~/') || result.startsWith('~\\')) {
        result = home + result.slice(1);
    }

    return result.replace(/\$\{([^}]+)\}|\$([A-Za-z_]\w*)/g, (_whole, braced?: string, bare?: string) => {
        const name = braced ?? bare ?? '';

        if (name === 'workspaceFolder') {
            if (!context.workspacePath) {
                throw new Error('${workspaceFolder} requires an open workspace folder.');
            }
            return context.workspacePath;
        }
        if (name === 'userHome') {
            return home;
        }

        const variable = name.startsWith('env:') ? name.slice(4) : name;
        const value = env[variable];

        if (value === undefined) {
            throw new Error(`Environment variable ${variable} is not set.`);
        }
        return value;
    });
}

export function resolveMacroPath(filePath: string, context: PathContext = {}): string {
    if (!filePath.trim()) {
        throw new Error('Macro source paths must not be empty.');
    }

    const expanded = expandPathVariables(filePath, context);

    if (path.isAbsolute(expanded)) {
        return path.normalize(expanded);
    }

    if (!context.workspacePath) {
        throw new Error('Relative macro source paths require an open workspace folder.');
    }

    return path.resolve(context.workspacePath, expanded);
}

export async function expandSourceEntry(entry: string, context: PathContext = {}): Promise<string[]> {
    const resolved = resolveMacroPath(entry, context);
    const directory = path.dirname(resolved);
    const fileName = path.basename(resolved);

    if (hasWildcard(directory)) {
        throw new Error('Wildcards are only supported in the file name, e.g. /etc/rpm/macros.*');
    }

    if (hasWildcard(fileName)) {
        const pattern = wildcardToRegExp(fileName);
        const matches = await regularFiles(directory, name => pattern.test(name));

        if (matches.length === 0) {
            throw new Error(`No files match ${resolved}`);
        }
        return matches;
    }

    const stat = await statOrExplain(resolved);

    if (stat.isDirectory()) {
        const matches = await regularFiles(resolved, name => name.startsWith('macros.'));

        if (matches.length === 0) {
            throw new Error(`Directory contains no macros.* files: ${resolved}`);
        }
        return matches;
    }

    return [resolved];
}

export interface ConfiguredSource {
    entry: string;
    // Folder that relative entries and ${workspaceFolder} refer to
    workspacePath?: string;
}

// The values a setting has at each level, as reported by VS Code. The types are
// unknown because settings files can contain anything.
export interface SettingLevels {
    defaultValue?: unknown;
    globalValue?: unknown;
    workspaceValue?: unknown;
    workspaceFolderValue?: unknown;
}

// The macroSources entries that apply to one workspace folder. Values from the
// workspace itself are ignored unless it is trusted.
export function configuredSources(
    levels: SettingLevels,
    trusted: boolean,
    workspacePath?: string
): ConfiguredSource[] {
    const value = (trusted ? levels.workspaceFolderValue ?? levels.workspaceValue : undefined)
        ?? levels.globalValue
        ?? levels.defaultValue
        ?? [];

    // Accept a single value in place of a list. Entries that are not strings are
    // kept as text, so that they are reported as missing files.
    const entries: unknown[] = Array.isArray(value) ? value : [value];

    return entries.map(entry => ({ entry: String(entry), workspacePath }));
}

// Sort one folder's macro files by priority: .rpmmacros files first, then macros.*
// files with later names first, as in a macro directory.
export function orderWorkspaceFiles(files: string[]): string[] {
    const rank = (file: string) => path.basename(file) === '.rpmmacros' ? 0 : 1;

    return [...files].sort((a, b) => rank(a) - rank(b) || (a < b ? 1 : a > b ? -1 : 0));
}

export interface SourceOptions {
    configured: ConfiguredSource[];
    workspaceFiles: string[];
    workspaceFirst: boolean;
    systemMacros: boolean;
    homeDir?: string;
    env?: Record<string, string | undefined>;
}

export async function collectSourceFiles(options: SourceOptions): Promise<{ files: SourceFile[]; failures: SourceFailure[] }> {
    const failures: SourceFailure[] = [];
    const configured: SourceFile[] = [];

    for (const { entry, workspacePath } of options.configured) {
        try {
            const files = await expandSourceEntry(entry, { workspacePath, homeDir: options.homeDir, env: options.env });
            configured.push(...files.map(file => ({ path: file, entry })));
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);

            // The same entry can apply to several workspace folders; report it once
            if (!failures.some(failure => failure.entry === entry && failure.message === message)) {
                failures.push({ entry, message });
            }
        }
    }

    const workspace = options.workspaceFiles.map(file => ({ path: file, entry: file }));
    const system: SourceFile[] = [];

    if (options.systemMacros && process.platform !== 'win32') {
        for (const entry of SYSTEM_MACRO_PATHS) {
            try {
                const files = await expandSourceEntry(entry, { homeDir: options.homeDir, env: options.env });
                system.push(...files.map(file => ({ path: file, entry })));
            } catch {
                // Ignore missing system files (normal on some distributions, containers, or macOS)
            }
        }
    }

    const ordered = options.workspaceFirst
        ? [...configured, ...workspace, ...system]
        : [...configured, ...system, ...workspace];

    const seen = new Set<string>();
    const files = ordered.filter(file => {
        const key = pathKey(file.path);

        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });

    return { files, failures };
}

export async function readMacroSource(filePath: string): Promise<string> {
    if (!path.isAbsolute(filePath)) {
        throw new Error('Macro source paths must be absolute.');
    }

    try {
        return await fs.readFile(filePath, 'utf8');
    } catch (error) {
        throw explain(error, filePath);
    }
}

async function regularFiles(directory: string, filter: (name: string) => boolean): Promise<string[]> {
    let entries;

    try {
        entries = await fs.readdir(directory, { withFileTypes: true });
    } catch (error) {
        throw explain(error, directory);
    }

    return entries
        .filter(entry => entry.isFile() && filter(entry.name))
        .map(entry => entry.name)
        .sort()
        .reverse()
        .map(name => path.join(directory, name));
}

async function statOrExplain(filePath: string) {
    try {
        return await fs.stat(filePath);
    } catch (error) {
        throw explain(error, filePath);
    }
}

function explain(error: unknown, filePath: string): Error {
    const code = (error as NodeJS.ErrnoException)?.code;

    if (code === 'ENOENT') {
        return new Error(`Not found: ${filePath}`);
    }
    if (code === 'EACCES' || code === 'EPERM') {
        return new Error(`Permission denied: ${filePath}`);
    }
    if (code === 'EISDIR') {
        return new Error(`Expected a file but found a directory: ${filePath}`);
    }
    return error instanceof Error ? error : new Error(String(error));
}

function hasWildcard(text: string): boolean {
    return /[*?]/.test(text);
}

function wildcardToRegExp(pattern: string): RegExp {
    const escaped = pattern
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/\?/g, '.');

    return new RegExp(`^${escaped}$`);
}

function pathKey(filePath: string): string {
    const normalized = path.normalize(filePath);
    return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}
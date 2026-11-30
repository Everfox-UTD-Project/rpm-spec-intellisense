// Core: Load macro definitions from every source, letting the latest reload win
import { builtinDefinitions } from './builtins';
import { addToTable, buildMacroTable, replaceDefinitions } from './macros';
import { collectSourceFiles, SourceFailure, SourceOptions } from './macroSources';

// Reloads are numbered so that a finished one can tell whether it is still the latest
let latestReload = 0;

// Gather the source options, load the files and replace the shared definitions.
// Returns the sources that failed, or undefined when a newer reload started meanwhile:
// the result, including any error, is then discarded and nothing should be reported.
export async function reloadDefinitions(
    getOptions: () => SourceOptions | Promise<SourceOptions>
): Promise<SourceFailure[] | undefined> {
    const reload = ++latestReload;

    try {
        const collected = await collectSourceFiles(await getOptions());
        const { table, failures } = await buildMacroTable(collected.files);

        if (reload !== latestReload) {
            return undefined;
        }

        // Built-ins go below all file sources
        addToTable(table, [...builtinDefinitions.values()].flat());
        replaceDefinitions(table);

        return [...collected.failures, ...failures];
    } catch (error) {
        if (reload !== latestReload) {
            return undefined;
        }
        throw error;
    }
}

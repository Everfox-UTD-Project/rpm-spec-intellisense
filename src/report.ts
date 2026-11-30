import * as vscode from 'vscode';
import { errorMessage } from './macros';
import { SourceFailure } from './macroSources';

const SHOW_LOG = 'Show Log';

// The parts of the "RPM Spec" output channel that reporting needs
export type Log = Pick<vscode.OutputChannel, 'appendLine' | 'show'>;

// Record the outcome of a reload. Every failure goes to the log, followed by one warning for all of them.
export async function reportReload(log: Log, failures: SourceFailure[]): Promise<void> {
    if (failures.length === 0) {
        log.appendLine(`${timestamp()} Macro definitions reloaded.`);
        vscode.window.setStatusBarMessage('RPM macro definitions reloaded.', 3000);
        return;
    }

    log.appendLine(`${timestamp()} Macro definitions reloaded. Sources that could not be loaded:`);

    for (const failure of failures) {
        log.appendLine(`  ${failure.entry || '(empty entry)'}: ${failure.message}`);
    }

    await warn(log, failures.length === 1
        ? '1 RPM macro source could not be loaded.'
        : `${failures.length} RPM macro sources could not be loaded.`);
}

// Record a reload that failed as a whole, leaving the previous definitions in place
export async function reportReloadError(log: Log, error: unknown): Promise<void> {
    log.appendLine(`${timestamp()} Could not reload macro definitions: ${errorMessage(error)}`);
    await warn(log, 'Could not reload RPM macro definitions.');
}

// Resolves once the user has answered or dismissed the warning
async function warn(log: Log, message: string): Promise<void> {
    if (await vscode.window.showWarningMessage(message, SHOW_LOG) === SHOW_LOG) {
        log.show();
    }
}

function timestamp(): string {
    return `[${new Date().toLocaleTimeString()}]`;
}

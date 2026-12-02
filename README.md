# RPM Spec IntelliSense

## Setup and debugging

1. Open the repository root in VS Code. Use a VS Code version compatible with `engines.vscode` in `package.json` (currently `^1.140.0`), with Node.js and npm installed.
2. Run `npm ci` to install dependencies.
3. Press **F5** using the **Run Extension** configuration. Alternatively, select it in Run and Debug and click the play button.
4. A second VS Code window, the **Extension Development Host**, opens with `examples/` as its workspace. This is where our extension runs.
5. Open `example.spec` in that second window and confirm the language mode is **RPM Spec** (appears in bottom right).

The launch task runs `npm run watch`, compiling initially and recompiling saved TypeScript changes. Restart the debug session after changing extension code or manifest contributions. If it still runs old code, close the Development Host and launch again.

The root `.vscode/` configures development/debugging. `examples/.vscode/settings.json` configures the demo workspace.

## What works

- .spec and macro file syntax highlighting
- Hover on `%name`, `%{name}`, `%{?name}`, and conditional references, showing definitions, source locations, and expanded values
- Go to Definition for those references, including multiple matching definitions
- Multiline and parameterized definitions, built-in RPM macros, and local spec definitions (including unsaved edits) in hover and navigation
- Basic macro-name completion inside `%{...}` and `%{?...}`, including partial names and closing-brace handling
- Multiple explicitly configured macro files, with absolute or workspace-relative paths
- Loading at activation, manual reload, and automatic reload when the source setting changes
- Skipping inaccessible sources while loading the remaining files

## Source settings

The demo workspace already contains:

```json
{
  "rpmSpec.macroSources": [
    "macros.override",
    "macros.demo"
  ]
}
```

Entries can be files, directories containing `macros.*`, or filename wildcards such as `/etc/rpm/macros.*`. Paths support `~`, `${workspaceFolder}`, `${userHome}`, and `${env:NAME}`. Relative paths use the applicable workspace folder, including in multi-root workspaces. In the Development Host this is `examples/`. Absolute paths also work without a workspace.

Earlier files have higher priority. Within a file, the last definition of a name wins.

Workspace `.rpmmacros` and `macros.*` files and standard system RPM macro files are discovered automatically. Configured sources come first; `rpmSpec.workspaceFirst` controls workspace versus system priority, and `rpmSpec.systemMacros` enables system loading (unavailable on Windows). Both default to `true`. In untrusted workspaces, workspace-configured source paths are ignored in favor of User settings.

To change the list through the Settings UI, use the **Workspace** tab in the Development Host and search for `rpmSpec.macroSources`. The demo sets this value in the workspace `settings.json`, so it overrides the User value unless that workspace entry is removed.

Run **RPM Spec: Reload Macros** from the Command Palette. Source-setting changes and edits to existing configured source files reload automatically; discovered files and file creation/deletion are not watched. Success appears briefly in the status bar; failures show a warning. Use **RPM Spec: Show Log** for details.

`rpmSpec.hover.enabled` and `rpmSpec.hover.showNotFound` control hover and unknown-macro messages; both default to `true`. Expansion is partial: parameterized macros, shell commands, and expressions are not evaluated. Bundled built-in values are typical values and may differ from your system.

## Checks

- `npm run compile` — compile TypeScript.
- `npm run lint` — lint source files.
- `npm run compile && npm run test:unit` — run core unit tests.
- `npm test` — compile, lint, and run tests in VS Code.

## Where code belongs

| Layer | File | Responsibility |
| --- | --- | --- |
| Integration | `src/extension.ts` | Activation, settings, provider/command registration, reload coordination, notifications |
| Integration | `src/hover.ts` | Recognize hovered references and format VS Code hover results |
| Integration | `src/definition.ts` | Turn reference lookups into VS Code navigation locations |
| Integration | `src/completion.ts` | Identify basic completion context and create VS Code suggestions |
| Core | `src/macros.ts` | Parse definitions, maintain the shared collection, and apply source precedence |
| Core | `src/macroSources.ts` | Resolve source paths and read files |
| Integration | `syntaxes/`, `package.json` | Declare grammars, language configuration, settings, and commands |

Core does not import `vscode`.

## Remaining work

### Must haves

- UC1: Review highlighting coverage and extend grammars to cover missing constructs. Also add relevant test files.
  - [Official RPM spec docs](https://rpm.org/docs/latest/manual/spec.html)
  - [RPM's parser](https://github.com/rpm-software-management/rpm/blob/master/build/parseSpec.cc)
  - [Vim's RPM spec highlighting](https://github.com/vim/vim/blob/master/runtime/syntax/spec.vim)
  - can also check other RPM spec extension implementations
- UC3: context-aware section/tag/directive completion
- UC4: indicate invalid/inaccessible paths in the Settings UI

### Nice to haves

- reload on changes to discovered macro files and on source file creation/deletion
- analyze macro definitions in the open spec file
  - include local `%define`/`%global` declarations in completion, including unsaved edits

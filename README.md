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
- Hover on `%{name}` and `%{?name}` showing the loaded macro body, source file, and line
- Go to Definition for those references
- Basic macro-name completion inside `%{...}` and `%{?...}`, including partial names and closing-brace handling
- Multiple explicitly configured macro files, with absolute or workspace-relative paths
- Loading at activation, manual reload, and automatic reload when the source setting changes
- Skipping inaccessible sources while loading the remaining files; an empty result clears the previous definitions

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

Relative paths use the open workspace folder (or first folder in multi-root workspaces). In the Development Host this is `examples/`. Absolute paths also work without a workspace.

Earlier files have higher priority. Within a file, the last definition of a name wins. The parser currently supports only simple one-line definitions such as:

```spec
%custom_dir /opt/demo
```

To change the list through the Settings UI, use the **Workspace** tab in the Development Host and search for `rpmSpec.macroSources`. The demo sets this value in the workspace `settings.json`, so it overrides the User value unless that workspace entry is removed.

Saving a macro file does **not** reload it automatically. Run **RPM Spec: Reload Macros** from the Command Palette. Source-setting changes reload automatically. Success appears briefly in the status bar; failures show a warning with details in the debugging window's Debug Console.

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

- Extend parsing beyond simple `%name body`
  - multi-line definitions using `\`
  -  macros with parameters like `%greet() Hello %1`
  - we should ask sponsors for some sample .spec and macro files as examples of what would like to see work
- Support additional macro-reference forms in hover and navigation
  e.g., `%demo`, `%{?demo:text}`, and `%{!?demo:text}`
- UC1: Review highlighting coverage and extend grammars to cover missing constructs. Also add relevant test files.
  - [Official RPM spec docs](https://rpm.org/docs/latest/manual/spec.html)
  - [RPM's parser](https://github.com/rpm-software-management/rpm/blob/master/build/parseSpec.cc)
  - [Vim's RPM spec highlighting](https://github.com/vim/vim/blob/master/runtime/syntax/spec.vim)
  - can also check other RPM spec extension implementations
- UC2: unknown macro hover "definition not found" message
- UC3: context-aware section/tag/directive completion
- UC4: indicate invalid/inaccessible paths in the Settings UI
- UC5: source discovery and ordering for workspace files, project-specific files, system RPM directories, and custom paths. Currently every source is an explicitly listed file; directories and glob patterns are not supported.
- how to handle overlapping reloads? -> Ensure the latest reload request wins; discard older results and notifications
  - e.g.,  
    A starts  
    B starts → A is now outdated  
    A finishes → discard A’s result  
    B finishes → publish B’s result  

### Nice to haves
- probably should add some tests
- path expansion (tilde, workspace folder, env variable expansion)
- trigger reload when any macro source files change
- Hover and navigation should show all possible definitions if more than one
- multi-root workspaces
- analyze macro definitions in the open spec file
  - include local `%define`/`%global` declarations in hover, navigation, and completion, including unsaved edits
  - how to handle definitions inside conditional blocks? probably just show all
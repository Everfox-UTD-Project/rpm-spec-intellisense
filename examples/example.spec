# RPM Spec IntelliSense

Name:       rpm-spec-demo
Version:    1.1
Release:    1%{?dist}
Summary:    A short tour of RPM Spec IntelliSense
License:    MIT

%global demo_label Preview
%global demo_install_dir %{custom_dir}/%{name}

%prep
%autosetup

%build
echo "Building %{name}"

%install
mkdir -p %{buildroot}%{_bindir}

%files
%{_bindir}/rpm-spec-demo

%description
# 1. HOVER + NAVIGATION
# Hover demo: override wins; "Also defined in" links to the base definition.
# F12 / Go to Definition shows both files.
Configured greeting: %{demo}
# Hover a built-in for its description and typical value; it has no source file.
Standard prefix: %{_prefix}
# Remove "macros.override" from macroSources in .vscode/settings.json and save.
# Hover demo again: "Hello from a macro file" now wins from macros.demo.
# macros.override is still discovered, but below explicitly configured sources.
# Restore "macros.override" FIRST in the list and save; its greeting wins again.

# 2. RICH DEFINITIONS
# Hover each reference: nested expansion, multiline body, and parameters.
Install directory: %{demo_install_dir}
Multiline message: %{demo_message}
Parameterized greeting: %{demo_greet}
# Bare references work too.
%demo

# 3. COMPLETION
# Press Ctrl+Space (Trigger Suggest) to see suggestions. Tab to accept.
%{

# 4. LIVE LOCAL DEFINITIONS
# Hover demo_label, change Preview above to Release WITHOUT saving, hover again.
Local label: %{demo_label}
# Go to Definition on name jumps to the Name tag.
Package name: %{name}

# 5. DISCOVERY + LIVE RELOAD
# workspace_note is discovered from macros.workspace, not explicitly configured.
# Open macros.override, change /opt/demo to /srv/demo, save, then hover here.
# The configured source reloads automatically. Restore /opt/demo and save.
Workspace discovery: %{workspace_note}
Watched path: %{custom_dir}

# 6. DIAGNOSTICS
# Hover this unknown name for "Definition not found".
Missing macro: %{demo_missing}
# In .vscode/settings.json, append "missing-demo-file" to macroSources and save.
# Show Log on the warning lists the failure; hover demo still works.
# Remove the missing entry, save, then run RPM Spec: Reload Macros to finish.

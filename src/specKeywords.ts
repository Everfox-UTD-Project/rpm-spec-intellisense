export interface Keyword {
    name: string;
    description: string;
    snippet?: string;
}

export const SCRIPT_SECTIONS: Keyword[] = [
    { name: 'prep', description: 'Unpack the sources and apply patches.' },
    { name: 'generate_buildrequires', description: 'Print additional build dependencies, one per line.' },
    { name: 'conf', description: 'Configure the sources (RPM 4.18 and later).' },
    { name: 'build', description: 'Compile the software.' },
    { name: 'install', description: 'Install the files into %{buildroot}.' },
    { name: 'check', description: 'Run the test suite.' },
    { name: 'clean', description: 'Clean up after the build (not needed in modern RPM).' },
    { name: 'pre', description: 'Scriptlet run before the package is installed.' },
    { name: 'post', description: 'Scriptlet run after the package is installed.' },
    { name: 'preun', description: 'Scriptlet run before the package is removed.' },
    { name: 'postun', description: 'Scriptlet run after the package is removed.' },
    { name: 'pretrans', description: 'Scriptlet run at the start of the install transaction.' },
    { name: 'posttrans', description: 'Scriptlet run at the end of the install transaction.' },
    { name: 'preuntrans', description: 'Scriptlet run at the start of the removal transaction (RPM 4.20 and later).' },
    { name: 'postuntrans', description: 'Scriptlet run at the end of the removal transaction (RPM 4.20 and later).' },
    { name: 'verifyscript', description: 'Scriptlet run by rpm --verify.' },
    { name: 'triggerprein', description: 'Trigger run before another package is installed.' },
    { name: 'triggerin', description: 'Trigger run after another package is installed.' },
    { name: 'triggerun', description: 'Trigger run before another package is removed.' },
    { name: 'triggerpostun', description: 'Trigger run after another package is removed.' },
    { name: 'filetriggerin', description: 'File trigger run after matching files are installed.' },
    { name: 'filetriggerun', description: 'File trigger run before matching files are removed.' },
    { name: 'filetriggerpostun', description: 'File trigger run after matching files are removed.' },
    { name: 'transfiletriggerin', description: 'File trigger run once per transaction after installation.' },
    { name: 'transfiletriggerun', description: 'File trigger run once per transaction before removal.' },
    { name: 'transfiletriggerpostun', description: 'File trigger run once per transaction after removal.' }
];

export const OTHER_SECTIONS: Keyword[] = [
    { name: 'package', description: 'Start a subpackage.', snippet: 'package ${1:name}' },
    { name: 'description', description: 'Long description of the package.' },
    { name: 'files', description: 'List the files that belong to the package.' },
    { name: 'changelog', description: 'Package change history.' },
    { name: 'sourcelist', description: 'List of sources, one per line (alternative to Source tags).' },
    { name: 'patchlist', description: 'List of patches, one per line (alternative to Patch tags).' }
];

export const SECTIONS: Keyword[] = [...SCRIPT_SECTIONS, ...OTHER_SECTIONS];

export const DIRECTIVES: Keyword[] = [
    { name: 'if', description: 'Conditional block.', snippet: 'if ${1:condition}\n$0\n%endif' },
    { name: 'ifarch', description: 'Block used only on the listed architectures.', snippet: 'ifarch ${1:x86_64}\n$0\n%endif' },
    { name: 'ifnarch', description: 'Block used on all but the listed architectures.', snippet: 'ifnarch ${1:x86_64}\n$0\n%endif' },
    { name: 'ifos', description: 'Block used only on the listed operating systems.' },
    { name: 'ifnos', description: 'Block used on all but the listed operating systems.' },
    { name: 'elif', description: 'Else-if branch of a conditional.' },
    { name: 'elifarch', description: 'Else-if branch testing the architecture.' },
    { name: 'elifos', description: 'Else-if branch testing the operating system.' },
    { name: 'else', description: 'Else branch of a conditional.' },
    { name: 'endif', description: 'End of a conditional block.' },
    { name: 'define', description: 'Define a macro (expanded lazily, scoped).', snippet: 'define ${1:name} ${2:value}' },
    { name: 'global', description: 'Define a macro (expanded immediately, global).', snippet: 'global ${1:name} ${2:value}' },
    { name: 'undefine', description: 'Remove a macro definition.' },
    { name: 'include', description: 'Include another file in the spec.' },
    { name: 'dnl', description: 'Comment that is discarded without macro expansion.' }
];

export const FILE_DIRECTIVES: Keyword[] = [
    { name: 'doc', description: 'Mark files as documentation.' },
    { name: 'license', description: 'Mark files as license texts.' },
    { name: 'dir', description: 'Own a directory without its contents.' },
    { name: 'config', description: 'Mark files as configuration.', snippet: 'config(noreplace) ' },
    { name: 'ghost', description: 'Own a file that is not shipped in the package.' },
    { name: 'attr', description: 'Set mode, user and group.', snippet: 'attr(${1:0644},${2:root},${3:root}) ' },
    { name: 'defattr', description: 'Set default attributes for the following files.', snippet: 'defattr(${1:-},${2:root},${3:root},${4:-})' },
    { name: 'verify', description: 'Choose which attributes rpm --verify checks.' },
    { name: 'exclude', description: 'Leave files out of the package.' },
    { name: 'lang', description: 'Mark files as belonging to a language.' },
    { name: 'docdir', description: 'Mark a directory as a documentation directory.' },
    { name: 'artifact', description: 'Mark files as build artifacts.' },
    { name: 'readme', description: 'Mark files as README files.' },
    { name: 'caps', description: 'Set POSIX file capabilities.' }
];

export const PREAMBLE_TAGS: Keyword[] = [
    { name: 'Name', description: 'Package name. Also defines %{name}.' },
    { name: 'Version', description: 'Upstream version. Also defines %{version}.' },
    { name: 'Release', description: 'Package release, usually ending in %{?dist}. Also defines %{release}.' },
    { name: 'Epoch', description: 'Version override for ordering. Also defines %{epoch}.' },
    { name: 'Summary', description: 'One-line description.' },
    { name: 'License', description: 'License of the packaged software, as an SPDX expression.' },
    { name: 'URL', description: 'Upstream project URL.' },
    { name: 'BugURL', description: 'Where to report bugs.' },
    { name: 'Source0', description: 'Source archive. Also defines %{SOURCE0}.' },
    { name: 'Patch0', description: 'Patch file. Also defines %{PATCH0}.' },
    { name: 'BuildArch', description: 'Build architecture, e.g. noarch.' },
    { name: 'ExclusiveArch', description: 'Build only on these architectures.' },
    { name: 'ExcludeArch', description: 'Never build on these architectures.' },
    { name: 'BuildRequires', description: 'Package needed to build this one.' },
    { name: 'Requires', description: 'Package needed at run time.' },
    { name: 'Requires(pre)', description: 'Package needed by the %pre scriptlet.' },
    { name: 'Requires(post)', description: 'Package needed by the %post scriptlet.' },
    { name: 'Provides', description: 'Capability this package provides.' },
    { name: 'Conflicts', description: 'Package that cannot be installed alongside this one.' },
    { name: 'Obsoletes', description: 'Package this one replaces.' },
    { name: 'Recommends', description: 'Weak run-time dependency, installed by default.' },
    { name: 'Suggests', description: 'Weak run-time dependency, not installed by default.' },
    { name: 'Supplements', description: 'Reverse Recommends.' },
    { name: 'Enhances', description: 'Reverse Suggests.' },
    { name: 'BuildConflicts', description: 'Package that must not be installed while building.' },
    { name: 'Group', description: 'Package group (obsolete in most distributions).' },
    { name: 'Vendor', description: 'Organisation that built the package.' },
    { name: 'Packager', description: 'Person or team that maintains the package.' },
    { name: 'Prefix', description: 'Relocatable install prefix.' },
    { name: 'AutoReqProv', description: 'Turn automatic dependency generation on or off.' },
    { name: 'VCS', description: 'Version control location of the packaged sources.' }
];

export const NON_MACRO_KEYWORDS = new Set(
    [...SECTIONS, ...DIRECTIVES, ...FILE_DIRECTIVES].map(keyword => keyword.name)
);

const SCRIPT_SECTION_NAMES = new Set(SCRIPT_SECTIONS.map(section => section.name));

const SECTION_LINE = new RegExp(`^%(${SECTIONS.map(section => section.name).join('|')})\\b`);

// Name of the section a line starts, if it is a section header
export function sectionHeader(line: string): string | undefined {
    return line.match(SECTION_LINE)?.[1];
}

export type SpecContext = 'preamble' | 'script' | 'files' | 'description' | 'changelog' | 'list';

export function contextAt(linesBefore: string[]): SpecContext {
    for (let index = linesBefore.length - 1; index >= 0; index--) {
        const section = sectionHeader(linesBefore[index]);

        if (section === undefined) {
            continue;
        }
        if (section === 'package') {
            return 'preamble';
        }
        if (SCRIPT_SECTION_NAMES.has(section)) {
            return 'script';
        }
        if (section === 'files' || section === 'description' || section === 'changelog') {
            return section;
        }
        return 'list';
    }

    return 'preamble';
}
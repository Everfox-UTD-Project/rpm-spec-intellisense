// Values are typical for Fedora/RHEL on x86_64; other distributions differ.
import { addToTable, MacroDefinition, MacroTable } from './macros';

interface Builtin {
    name: string;
    value?: string;
    description: string;
}

const BUILTINS: Builtin[] = [
    { name: '_prefix', value: '/usr', description: 'Installation prefix.' },
    { name: '_exec_prefix', value: '%{_prefix}', description: 'Prefix for architecture-dependent files.' },
    { name: '_bindir', value: '%{_exec_prefix}/bin', description: 'User executables.' },
    { name: '_sbindir', value: '%{_exec_prefix}/sbin', description: 'System administration executables.' },
    { name: '_libdir', value: '%{_prefix}/lib64', description: 'Libraries (lib64 on 64-bit systems, lib otherwise).' },
    { name: '_libexecdir', value: '%{_exec_prefix}/libexec', description: 'Programs run by other programs.' },
    { name: '_datadir', value: '%{_prefix}/share', description: 'Architecture-independent data.' },
    { name: '_includedir', value: '%{_prefix}/include', description: 'C header files.' },
    { name: '_sysconfdir', value: '/etc', description: 'Configuration files.' },
    { name: '_localstatedir', value: '/var', description: 'Variable data.' },
    { name: '_sharedstatedir', value: '/var/lib', description: 'Shared variable data.' },
    { name: '_rundir', value: '/run', description: 'Runtime data.' },
    { name: '_mandir', value: '%{_datadir}/man', description: 'Manual pages.' },
    { name: '_infodir', value: '%{_datadir}/info', description: 'Info pages.' },
    { name: '_docdir', value: '%{_datadir}/doc', description: 'Documentation.' },
    { name: '_unitdir', value: '/usr/lib/systemd/system', description: 'systemd unit files.' },
    { name: '_tmppath', value: '/var/tmp', description: 'Temporary directory used during builds.' },
    { name: '_topdir', value: '%{getenv:HOME}/rpmbuild', description: 'Top of the build tree.' },
    { name: '_builddir', value: '%{_topdir}/BUILD', description: 'Where sources are unpacked and built.' },
    { name: '_sourcedir', value: '%{_topdir}/SOURCES', description: 'Where Source and Patch files are found.' },
    { name: '_specdir', value: '%{_topdir}/SPECS', description: 'Where spec files are kept.' },
    { name: '_rpmdir', value: '%{_topdir}/RPMS', description: 'Where binary packages are written.' },
    { name: '_srcrpmdir', value: '%{_topdir}/SRPMS', description: 'Where source packages are written.' },
    { name: 'buildroot', description: 'Staging directory that %install copies files into.' },

    // Build environment
    { name: '_arch', description: 'Target architecture, e.g. x86_64.' },
    { name: '_isa', description: 'Architecture suffix for dependencies, e.g. (x86-64).' },
    { name: 'dist', description: 'Distribution tag appended to Release, e.g. .fc41 or .el9.' },
    { name: 'optflags', description: 'Compiler optimisation flags for the distribution.' },
    { name: '_smp_mflags', description: 'Parallel make flags, e.g. -j8.' },

    // Common build steps
    { name: 'setup', description: 'Unpack the sources. Options: -q quiet, -n directory name, -c create directory.' },
    { name: 'autosetup', description: 'Unpack the sources and apply all patches. Options: -p strip level, -n directory name.' },
    { name: 'autopatch', description: 'Apply all patches. Option: -p strip level.' },
    { name: 'patch', description: 'Apply one patch, e.g. %patch -P 0 -p1.' },
    { name: 'configure', description: 'Run ./configure with the standard directory options.' },
    { name: 'make_build', description: 'Run make with the parallel build flags.' },
    { name: 'make_install', description: 'Run make install with DESTDIR=%{buildroot}.' },
    { name: 'cmake', description: 'Configure a CMake project with the standard options.' },
    { name: 'cmake_build', description: 'Build a CMake project.' },
    { name: 'cmake_install', description: 'Install a CMake project into %{buildroot}.' },
    { name: 'meson', description: 'Configure a Meson project with the standard options.' },
    { name: 'meson_build', description: 'Build a Meson project.' },
    { name: 'meson_install', description: 'Install a Meson project into %{buildroot}.' },
    { name: 'find_lang', description: 'Find translation files and write them to NAME.lang for %files -f.' },

    // Macro functions
    { name: 'expand', description: 'Expand the argument twice: %{expand:...}.' },
    { name: 'lua', description: 'Run embedded Lua code: %{lua:...}.' },
    { name: 'getenv', description: 'Value of an environment variable: %{getenv:HOME}.' },
    { name: 'with', description: 'True if a build conditional is enabled: %{with tests}.' },
    { name: 'without', description: 'True if a build conditional is disabled: %{without tests}.' },
    { name: 'bcond', description: 'Declare a build conditional with a default: %bcond tests 1.' },
    { name: 'bcond_with', description: 'Declare a build conditional that is off by default.' },
    { name: 'bcond_without', description: 'Declare a build conditional that is on by default.' },
    { name: 'basename', description: 'File name part of a path: %{basename:/a/b.c}.' },
    { name: 'dirname', description: 'Directory part of a path: %{dirname:/a/b.c}.' },
    { name: 'quote', description: 'Quote the argument so it is passed as one argument.' },
    { name: 'shrink', description: 'Trim and collapse whitespace in the argument.' },
    { name: 'echo', description: 'Print the argument to standard error.' },
    { name: 'warn', description: 'Print the argument as a warning.' },
    { name: 'error', description: 'Print the argument as an error and stop.' }
];

export const builtinDefinitions: MacroTable = new Map();

addToTable(builtinDefinitions, BUILTINS.map((builtin): MacroDefinition => ({
    name: builtin.name,
    body: builtin.value ?? '',
    excerpt: builtin.value === undefined ? '' : `%${builtin.name} ${builtin.value}`,
    source: '',
    line: 0,
    origin: 'builtin',
    description: builtin.description
})));
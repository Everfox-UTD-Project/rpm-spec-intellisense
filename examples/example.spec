Name:       rpm-spec-demo
Version:    1.0
Release:    1%{?dist}
Summary:    Hello World
License:    MIT
-

# Hover over these: %{demo}
%{_bindir}
%{buildroot}
%{custom_dir}
%{override_only}

# Intellisense
# | is where to put cursor
# Press Ctrl+Space to see suggestions. Tab to accept.
%{|
%{cust|
%{?cust|}
%{cust|om_dir}

# Sections for context-aware completion
%global my_macro testing

%description
A short RPM spec example.

%install
mkdir -p %{buildroot}%{_bindir}
echo %{custom_dir}

%prep
%autosetup

%build
echo "Building package"

%files
%{_bindir}/example

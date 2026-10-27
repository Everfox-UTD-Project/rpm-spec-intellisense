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

# Intellisense: try typing %{cust then Ctrl+Space.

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

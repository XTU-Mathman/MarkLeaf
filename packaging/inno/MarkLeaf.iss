#ifndef AppVersion
  #define AppVersion "0.4.0"
#endif
#ifndef SourceDir
  #define SourceDir "..\..\desktop\bin\Release\net8.0-windows\win-x64\publish"
#endif
#ifndef OutputDir
  #define OutputDir "..\..\dist-installer"
#endif

[Setup]
AppId={{8D6B4F6B-3E67-4B8E-9C41-90F4D7D8C5B1}
AppName=MarkLeaf
AppVersion={#AppVersion}
AppVerName=MarkLeaf {#AppVersion}
AppPublisher=XTU-Mathman
AppPublisherURL=https://github.com/XTU-Mathman/MarkLeaf
AppSupportURL=https://github.com/XTU-Mathman/MarkLeaf/issues
AppUpdatesURL=https://github.com/XTU-Mathman/MarkLeaf/releases
DefaultDirName={autopf}\MarkLeaf
DefaultGroupName=MarkLeaf
DisableProgramGroupPage=yes
LicenseFile=..\..\LICENSE
OutputDir={#OutputDir}
OutputBaseFilename=MarkLeaf-v{#AppVersion}-win-x64-setup
SetupIconFile=..\..\desktop\Assets\markleaf.ico
UninstallDisplayIcon={app}\MarkLeaf.exe
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
ChangesAssociations=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut / 创建桌面快捷方式"; GroupDescription: "Additional tasks:"; Flags: unchecked
Name: "contextmenu"; Description: "Add 'Read with MarkLeaf' to Explorer context menu / 添加右键“用 MarkLeaf 阅读”"; GroupDescription: "Windows Explorer integration:"
Name: "fileassoc"; Description: "Register MarkLeaf in 'Open with' for .md / .markdown files / 注册 .md 打开方式"; GroupDescription: "Windows Explorer integration:"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\MarkLeaf"; Filename: "{app}\MarkLeaf.exe"
Name: "{autodesktop}\MarkLeaf"; Filename: "{app}\MarkLeaf.exe"; Tasks: desktopicon

[Registry]
; Explorer context menu (per-user HKCU, automatically cleaned up on uninstall)
Root: HKCU; Subkey: "Software\Classes\SystemFileAssociations\.md\shell\MarkLeaf"; ValueType: string; ValueName: ""; ValueData: "用 MarkLeaf 阅读"; Tasks: contextmenu; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\SystemFileAssociations\.md\shell\MarkLeaf"; ValueType: string; ValueName: "Icon"; ValueData: """{app}\MarkLeaf.exe"",0"; Tasks: contextmenu
Root: HKCU; Subkey: "Software\Classes\SystemFileAssociations\.md\shell\MarkLeaf\command"; ValueType: string; ValueName: ""; ValueData: """{app}\MarkLeaf.exe"" ""%1"""; Tasks: contextmenu

Root: HKCU; Subkey: "Software\Classes\SystemFileAssociations\.markdown\shell\MarkLeaf"; ValueType: string; ValueName: ""; ValueData: "用 MarkLeaf 阅读"; Tasks: contextmenu; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\SystemFileAssociations\.markdown\shell\MarkLeaf"; ValueType: string; ValueName: "Icon"; ValueData: """{app}\MarkLeaf.exe"",0"; Tasks: contextmenu
Root: HKCU; Subkey: "Software\Classes\SystemFileAssociations\.markdown\shell\MarkLeaf\command"; ValueType: string; ValueName: ""; ValueData: """{app}\MarkLeaf.exe"" ""%1"""; Tasks: contextmenu

; ProgID + OpenWithProgids association (per-user HKCU, cleaned up on uninstall)
Root: HKCU; Subkey: "Software\Classes\MarkLeaf.Markdown"; ValueType: string; ValueName: ""; ValueData: "Markdown 文档"; Tasks: fileassoc; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\MarkLeaf.Markdown"; ValueType: string; ValueName: "FriendlyTypeName"; ValueData: "Markdown 文档"; Tasks: fileassoc
Root: HKCU; Subkey: "Software\Classes\MarkLeaf.Markdown\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: """{app}\MarkLeaf.exe"",0"; Tasks: fileassoc
Root: HKCU; Subkey: "Software\Classes\MarkLeaf.Markdown\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\MarkLeaf.exe"" ""%1"""; Tasks: fileassoc
Root: HKCU; Subkey: "Software\Classes\.md\OpenWithProgids"; ValueType: string; ValueName: "MarkLeaf.Markdown"; ValueData: ""; Tasks: fileassoc; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\Classes\.markdown\OpenWithProgids"; ValueType: string; ValueName: "MarkLeaf.Markdown"; ValueData: ""; Tasks: fileassoc; Flags: uninsdeletevalue

[Run]
Filename: "{app}\MarkLeaf.exe"; Description: "Launch MarkLeaf / 立即启动 MarkLeaf"; Flags: nowait postinstall skipifsilent

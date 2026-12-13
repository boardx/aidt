#define MyAppName "AIDT 七步工作坊"
#define MyAppVersion "2.2.75"
#define MyAppPublisher "中国传媒大学设计思维学院 · Powered by WorkspaceX"
#define MyAppExeName "aidt-launcher.exe"

[Setup]
AppId={{8E7C4A2B-6F1D-4E93-B2C5-1D9A7E6F3C01}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\AIDT
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
OutputDir=..\output\aidt-windows
OutputBaseFilename=AIDT-Setup-{#MyAppVersion}-x64
SetupIconFile=..\public\assets\logo-icon.ico
UninstallDisplayIcon={app}\public\assets\logo-icon.ico
Compression=lzma2/normal
SolidCompression=yes
LZMANumBlockThreads=4
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
DisableProgramGroupPage=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\sdcpp-runtime\*"; DestDir: "{app}\sdcpp-runtime"; Flags: ignoreversion recursesubdirs createallsubdirs restartreplace skipifsourcedoesntexist
Source: "..\speech-output\*"; DestDir: "{app}\speech-output"; Flags: ignoreversion recursesubdirs createallsubdirs skipifsourcedoesntexist
Source: "..\dist\*"; DestDir: "{app}\dist"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\public\*"; DestDir: "{app}\public"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\voice\*"; DestDir: "{app}\voice"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\image-engine\*"; DestDir: "{app}\image-engine"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\rust-server\target\release\aidt-server.exe"; DestDir: "{app}\runtime"; Flags: ignoreversion
Source: "..\rust-server\target\release\aidt-launcher.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\forma-runtime\forma.exe"; DestDir: "{app}\runtime"; Flags: ignoreversion skipifsourcedoesntexist
Source: "..\ollama-runtime\*"; DestDir: "{app}\ollama-runtime"; Flags: ignoreversion recursesubdirs createallsubdirs restartreplace
Source: "..\stt-runtime\*"; DestDir: "{app}\stt-runtime"; Flags: ignoreversion recursesubdirs createallsubdirs restartreplace skipifsourcedoesntexist
Source: "aidt-launcher.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "AIDT.vbs"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\public\assets\logo-icon.ico"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\public\assets\logo-icon.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{sys}\taskkill.exe"; Parameters: "/F /IM aidt-server.exe"; Flags: runhidden; RunOnceId: "StopAidtServer"

[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
begin
  // Stop running aidt-server.exe & bundled ollama.exe for clean in-place upgrade; user models & workshops in %APPDATA%\AIDT and %USERPROFILE%\.ollama are untouched
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM aidt-server.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM ollama.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Result := '';
end;

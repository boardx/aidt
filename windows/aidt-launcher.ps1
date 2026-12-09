$ErrorActionPreference = "SilentlyContinue"

$AppDir = $PSScriptRoot
if (-not $AppDir) {
    $AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path
}

$Port = 13456
$Url = "http://127.0.0.1:$Port"
$HealthUrl = "$Url/api/health"

$ImagePythonDir = Join-Path $AppDir "python-runtime"
if (Test-Path (Join-Path $ImagePythonDir "python.exe")) {
    $env:AIDT_IMAGE_PYTHON = Join-Path $ImagePythonDir "python.exe"
    $env:Path = "$ImagePythonDir;$env:Path"
}
$env:AIDT_PORT = "$Port"
$env:AIDT_DATA_DIR = Join-Path $env:APPDATA "AIDT\Workshops"
$env:AIDT_OUTPUT_DIR = Join-Path $env:APPDATA "AIDT\Output"
$env:AIDT_MODELS_DIR = Join-Path $env:APPDATA "AIDT\Models"

$BundledOllama = Join-Path $AppDir "ollama-runtime\ollama.exe"
if (Test-Path $BundledOllama) {
    $env:AIDT_OLLAMA_BIN = $BundledOllama
}
$BundledStt = Join-Path $AppDir "stt-runtime"
if (Test-Path $BundledStt) {
    $env:AIDT_STT_RUNTIME = $BundledStt
}
$BundledForma = Join-Path $AppDir "runtime\forma.exe"
if (Test-Path $BundledForma) {
    $env:AIDT_FORMA_BIN = $BundledForma
}

foreach ($d in @($env:AIDT_DATA_DIR, $env:AIDT_OUTPUT_DIR, $env:AIDT_MODELS_DIR)) {
    if (-not (Test-Path $d)) {
        New-Item -ItemType Directory -Force -Path $d | Out-Null
    }
}

function Test-AidtHealth {
    try {
        $resp = Invoke-WebRequest -Uri $HealthUrl -UseBasicParsing -TimeoutSec 2
        return ($resp.StatusCode -eq 200)
    } catch {
        return $false
    }
}

function Test-PortListening {
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $iar = $tcp.BeginConnect("127.0.0.1", $Port, $null, $null)
        $connected = $iar.AsyncWaitHandle.WaitOne(250, $false)
        if ($connected -and $tcp.Connected) {
            $tcp.EndConnect($iar)
            $tcp.Close()
            return $true
        }
        $tcp.Close()
        return $false
    } catch {
        return $false
    }
}

if (-not (Test-PortListening)) {
    $ServerExe = Join-Path $AppDir "runtime\aidt-server.exe"
    if (Test-Path $ServerExe) {
        Start-Process -FilePath $ServerExe -WorkingDirectory $AppDir -WindowStyle Hidden
    }
}

# Wait up to 30 seconds for the server to become healthy
for ($i = 0; $i -lt 120; $i++) {
    if (Test-AidtHealth) {
        break
    }
    Start-Sleep -Milliseconds 250
}

# Prefer Microsoft Edge app mode for a clean desktop window, fallback to default browser
$EdgeCandidates = @(
    "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    (Join-Path $env:LOCALAPPDATA "Microsoft\Edge\Application\msedge.exe")
)

$EdgePath = $null
foreach ($cand in $EdgeCandidates) {
    if ($cand -and (Test-Path $cand)) {
        $EdgePath = $cand
        break
    }
}

if (-not $EdgePath) {
    $cmd = Get-Command msedge.exe -ErrorAction SilentlyContinue
    if ($cmd) {
        $EdgePath = $cmd.Source
    }
}

if ($EdgePath) {
    Start-Process -FilePath $EdgePath -ArgumentList "--app=$Url"
} else {
    Start-Process $Url
}

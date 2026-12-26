# Zana PowerShell profile. Put machine-specific additions in ~/.profile.local.ps1.
if (Test-Path "$HOME\.local\bin") {
    $env:PATH = "$HOME\.local\bin;$env:PATH"
}

if (Get-Command mise -ErrorAction SilentlyContinue) {
    (& mise activate pwsh) | Out-String | Invoke-Expression
}

if (Get-Command lsd -ErrorAction SilentlyContinue) {
    Remove-Item Alias:ls -ErrorAction SilentlyContinue
    function global:ls { lsd -la @args }
}

function mkcd {
    param([Parameter(Position = 0)][string]$Path)
    if (-not $Path) { Write-Error 'usage: mkcd directory'; return }
    New-Item -ItemType Directory -Force -Path $Path | Out-Null
    Set-Location -LiteralPath $Path
}

$zanaLocal = Join-Path $HOME '.profile.local.ps1'
if (Test-Path -LiteralPath $zanaLocal -PathType Leaf) {
    . $zanaLocal
}

$zanaProjects = Join-Path $HOME '.config\zana\snippets\projects.ps1'
if (Test-Path -LiteralPath $zanaProjects -PathType Leaf) {
    . $zanaProjects
}

$zanaMiseCompletion = Join-Path $env:LOCALAPPDATA 'PowerShell\completions\mise.ps1'
if ($env:LOCALAPPDATA -and (Test-Path -LiteralPath $zanaMiseCompletion -PathType Leaf)) {
    . $zanaMiseCompletion
}

if (Get-Command starship -ErrorAction SilentlyContinue) {
    (& starship init powershell) | Out-String | Invoke-Expression
}

if ($env:REX_BIN_DIR) {
    $env:PATH = "$env:REX_BIN_DIR;$env:PATH"
}

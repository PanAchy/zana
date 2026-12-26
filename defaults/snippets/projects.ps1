# Bookmarked Git checkouts for cd. Existing cd aliases and functions take priority.
$zanaCd = Get-Command cd -ErrorAction SilentlyContinue
if ($zanaCd) {
    if ($zanaCd.CommandType -eq 'Alias' -and $zanaCd.Definition -eq 'Set-Location') {
        Remove-Item Alias:cd -Force
    } else {
        return
    }
}
Remove-Variable zanaCd -ErrorAction SilentlyContinue

function global:cd {
    [CmdletBinding()]
    param([Parameter(Position = 0, ValueFromRemainingArguments = $true)][string[]]$Path)
    $bookmark = $Path.Count -eq 1 -and $Path[0] -and $Path[0] -notmatch '^[-+./\\]' -and $Path[0] -notmatch '[\\/]' -and
        -not (Test-Path -LiteralPath $Path[0]) -and
        (Test-Path -LiteralPath "$HOME\.config\zana\repos.json" -PathType Leaf)
    if (-not $bookmark) {
        if ($Path.Count -eq 0) { Set-Location } else { Set-Location @Path }
        return
    }

    $name = $Path[0]
    try {
        Set-Location -LiteralPath $name -ErrorAction Stop
        return
    } catch {}

    $runtime = $null
    if (Get-Command mise -ErrorAction SilentlyContinue) {
        $offline = $env:MISE_OFFLINE
        $env:MISE_OFFLINE = '1'
        try {
            $runtime = (& mise -C $HOME which node 2>$null | Select-Object -First 1)
        } finally {
            if ($null -eq $offline) { Remove-Item Env:MISE_OFFLINE -ErrorAction SilentlyContinue }
            else { $env:MISE_OFFLINE = $offline }
        }
    }
    if (-not $runtime) { $runtime = 'node' }

    $destination = & $runtime "$HOME\.config\zana\repos.mts" resolve $name 2>$null
    if ($LASTEXITCODE -eq 0 -and $destination) {
        Set-Location -LiteralPath $destination
    } else {
        try { Set-Location -LiteralPath $name -ErrorAction Stop } catch { $PSCmdlet.WriteError($_) }
    }
}

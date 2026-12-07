param([switch]$Launch)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$entry = Join-Path $PSScriptRoot 'Console.ps1'
$power = Join-Path $PSHOME 'powershell.exe'
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$shell = New-Object -ComObject WScript.Shell
$specs = @(
    @{ Name = '星界冒險錄 - 自主開發控制台.lnk'; Mode = 'Console'; Style = 1 }
    @{ Name = '星界冒險錄 - 啟動 Codex.lnk'; Mode = 'Codex'; Style = 1 }
)
foreach ($spec in $specs) {
    $file = Join-Path $desktop $spec.Name
    $arguments = '-NoProfile -Sta -File "{0}" -Mode {1}' -f $entry, $spec.Mode
    $link = $shell.CreateShortcut($file)
    if ((Test-Path -LiteralPath $file) -and ($link.TargetPath -ne $power -or $link.Arguments -ne $arguments)) {
        throw "已有同名捷徑：$file"
    }
    $link.TargetPath = $power
    $link.Arguments = $arguments
    $link.WorkingDirectory = $root
    $link.WindowStyle = $spec.Style
    $link.Description = $spec.Name.Replace('.lnk', '')
    $link.Save()
    $actual = $shell.CreateShortcut($file)
    if ($actual.TargetPath -ne $power -or $actual.Arguments -ne $arguments -or $actual.WorkingDirectory -ne $root) {
        throw "捷徑驗證失敗：$file"
    }
    Write-Output $file
}
if ($Launch) { Start-Process -FilePath (Join-Path $desktop $specs[0].Name) }
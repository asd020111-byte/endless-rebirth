param([ValidateSet('Console','Codex','Boot','Verify')][string]$Mode = 'Console')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$state = Join-Path $root '.dev-queue\desktop'
trap {
    if (Test-Path -LiteralPath $state) {
        [IO.File]::WriteAllText((Join-Path $state 'launch-error.txt'), ($_ | Out-String) + $_.ScriptStackTrace)
    }
    throw $_
}
$worker = Join-Path $PSScriptRoot 'worker.mjs'
$power = Join-Path $PSHOME 'powershell.exe'
$utf8 = [Text.UTF8Encoding]::new($false)
$OutputEncoding = $utf8
[Console]::OutputEncoding = $utf8

function Find-App($Name, $Candidates) {
    $command = Get-Command $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($command -and $command.Source -notlike '*\Microsoft\WindowsApps\python*.exe') { return $command.Source }
    foreach ($candidate in $Candidates) {
        if ($candidate -and (Test-Path -LiteralPath $candidate -PathType Leaf)) { return $candidate }
    }
}
$node = Find-App 'node.exe' @("$env:ProgramFiles\nodejs\node.exe")
$git = Find-App 'git.exe' @("$env:ProgramFiles\Git\cmd\git.exe")
$codex = Find-App 'codex.exe' @((Get-ChildItem "$env:APPDATA\npm\node_modules\@openai\codex\node_modules\@openai\codex-win*\vendor\*\bin\codex.exe" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName))
$comfyApp = Join-Path $env:LOCALAPPDATA 'Programs\Comfy Desktop\Comfy Desktop.exe'
$comfyPython = Join-Path $env:LOCALAPPDATA 'Comfy-Desktop\ComfyUI-Installs\ComfyUI\standalone-env\python.exe'
$python = Find-App 'python.exe' @($comfyPython, "$env:USERPROFILE\Documents\ComfyUI\.venv\Scripts\python.exe")
if ($python) {
    & $python --version 2>$null | Out-Null
    if ($LASTEXITCODE) { $python = $null }
}
if (!$env:PLAYWRIGHT_BROWSERS_PATH -and (Test-Path (Join-Path $env:LOCALAPPDATA 'ms-playwright'))) {
    $env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $env:LOCALAPPDATA 'ms-playwright'
}
$smi = Find-App 'nvidia-smi.exe'
$comfy = if ($env:ASTRAL_COMFY_URL) { $env:ASTRAL_COMFY_URL } else { 'http://127.0.0.1:8188' }
foreach ($app in @($node, $git)) {
    if ($app) { $env:Path = (Split-Path $app) + ';' + $env:Path }
}
if ($codex) { $env:ASTRAL_CODEX = $codex }
if ($Mode -eq 'Codex') {
    if (!$codex) { throw '找不到 Codex CLI。' }
    Set-Location -LiteralPath $root
    & $codex
    exit $LASTEXITCODE
}
if ($Mode -eq 'Verify') {
    if (!$node -or !$git -or !$codex) { throw '缺少 Node.js、Git 或 Codex。' }
    & $node --check $worker
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    & $node (Join-Path $root 'tools\dev-queue.mjs') check
    exit $LASTEXITCODE
}

New-Item -ItemType Directory -Path (Join-Path $state 'requests') -Force | Out-Null
function Set-Flag([string]$Name, [bool]$Value) {
    $file = Join-Path $state $Name
    if ($Value) { [IO.File]::WriteAllText($file, '', $utf8) }
    elseif (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
}
function Get-Status {
    try {
        $value = Get-Content -LiteralPath (Join-Path $state 'status.json') -Encoding UTF8 -Raw | ConvertFrom-Json
        if ($value -and !(Get-Process -Id $value.pid -ErrorAction SilentlyContinue)) {
            $value.mode = '已停止'
            $value.game = ''
        }
        return $value
    } catch { return $null }
}
function Start-Worker([switch]$Resume) {
    if (!$node -or !$git) { throw '需要可執行的 Node.js 與 Git。' }
    $existing = Get-Status
    if ($existing -and $existing.mode -like '停止中*') { throw '正在收尾，請等背景工作停止。' }
    if ($Resume) { Set-Flag 'pause' $false }
    if ($existing -and $existing.mode -ne '已停止') { return }
    Set-Flag 'stop' $false
    Start-Process -FilePath $node -ArgumentList ('"{0}"' -f $worker) -WorkingDirectory $root -WindowStyle Hidden
}
function Submit-Job([string]$Kind) {
    $stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $file = '{0}-{1}-{2}.job' -f $stamp, ([guid]::NewGuid().ToString('N')), $Kind
    [IO.File]::WriteAllText((Join-Path $state ('requests\' + $file)), '', $utf8)
}
if ($Mode -eq 'Boot') { Start-Worker; exit }

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()
$mutex = [Threading.Mutex]::new($false, 'Local\AstralAdventureDevConsoleV2')
try { $owner = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $owner = $true }
if (!$owner) { $mutex.Dispose(); exit }

$form = [Windows.Forms.Form]::new()
$form.Text = '星界冒險錄｜自主開發控制台 V2.0'
$form.Size = [Drawing.Size]::new(1110, 750)
$form.MinimumSize = [Drawing.Size]::new(950, 630)
$form.StartPosition = 'CenterScreen'
$form.Font = [Drawing.Font]::new('Microsoft JhengHei UI', 10)
$form.BackColor = [Drawing.Color]::FromArgb(241, 244, 249)
$layout = [Windows.Forms.TableLayoutPanel]::new()
$layout.ColumnCount = 1
$layout.RowCount = 5
$layout.Dock = 'Fill'
$layout.Padding = [Windows.Forms.Padding]::new(12)
foreach ($height in @(120, 118, 58, 26)) {
    [void]$layout.RowStyles.Add([Windows.Forms.RowStyle]::new('Absolute', $height))
}
[void]$layout.RowStyles.Add([Windows.Forms.RowStyle]::new('Percent', 100))
$tabs = [Windows.Forms.TabControl]::new()
$tabs.Dock = 'Fill'
$form.Controls.Add($tabs)
$homePage = [Windows.Forms.TabPage]::new('開發首頁')
$advanced = [Windows.Forms.TabPage]::new('進階工具與日誌')
$tabs.TabPages.Add($homePage)
$tabs.TabPages.Add($advanced)
$advanced.Controls.Add($layout)
$buttons = [Windows.Forms.FlowLayoutPanel]::new()
$buttons.Dock = 'Fill'
$layout.Controls.Add($buttons, 0, 0)
function Button($Caption, [scriptblock]$Action) {
    $button = [Windows.Forms.Button]::new()
    $button.Text = $Caption
    $button.AutoSize = $true
    $button.MinimumSize = [Drawing.Size]::new(108, 38)
    $button.Tag = $Action
    $button.Add_Click({
        param($sender, $eventArgs)
        try { & $sender.Tag }
        catch { [void][Windows.Forms.MessageBox]::Show($form, $_.Exception.Message, '控制台錯誤') }
    })
    $buttons.Controls.Add($button)
}
function Info([int]$Row) {
    $label = [Windows.Forms.Label]::new()
    $label.Dock = 'Fill'
    $label.AutoEllipsis = $true
    $layout.Controls.Add($label, 0, $Row)
    return $label
}
$health = Info 1
$progress = Info 2
$heading = Info 3
$heading.Text = '即時日誌（最新 180 行）'
$log = [Windows.Forms.RichTextBox]::new()
$log.Dock = 'Fill'
$log.ReadOnly = $true
$log.BackColor = [Drawing.Color]::FromArgb(25, 35, 53)
$log.ForeColor = [Drawing.Color]::FromArgb(225, 235, 250)
$log.DetectUrls = $false
$layout.Controls.Add($log, 0, 4)

$script:healthCounter = 0
Button '啟動／繼續' { Start-Worker -Resume }
Button '暫停派工' { Set-Flag 'pause' $true }
Button '停止（收尾）' { Set-Flag 'stop' $true }
Button '加入美術佇列' { Start-Worker; Submit-Job 'art' }
Button '開啟 ComfyUI' {
    if (!(Test-Path -LiteralPath $comfyApp)) { throw '找不到本機 Comfy Desktop。' }
    Start-Process -FilePath $comfyApp
}
Button 'Playwright 測試' { Start-Worker; Submit-Job 'test' }
Button '開啟驗收遊戲' { Start-Worker; Submit-Job 'game' }
Button '動畫預覽' { Start-Worker; Submit-Job 'preview' }
Button '同步 GitHub 議題' { Start-Worker; Submit-Job 'sync' }
Button '開發錯誤重試' { Start-Worker; Submit-Job 'retry' }
Button '開啟 Codex' { Start-Process -FilePath $power -ArgumentList ('-NoProfile -File "{0}" -Mode Codex' -f $PSCommandPath) -WorkingDirectory $root }
Button '紀錄與議題' { Start-Process -FilePath 'explorer.exe' -ArgumentList ('"{0}"' -f $state) }
Button '任務與版本' {
    $queue = & $node (Join-Path $root 'tools\dev-queue.mjs') status
    $versions = & $git -C $root --no-optional-locks log -8 --oneline
    $history = & $node (Join-Path $root 'tools\dev-queue.mjs') history
    $report = Join-Path $state 'task-status.txt'
    [IO.File]::WriteAllLines($report, [string[]](@('任務') + $queue + '版本' + $versions + '開發紀錄' + $history), $utf8)
    Start-Process -FilePath 'notepad.exe' -ArgumentList ('"{0}"' -f $report)
}
function Toggle($Caption, [bool]$Checked) {
    $control = [Windows.Forms.CheckBox]::new()
    $control.Text = $Caption
    $control.AutoSize = $true
    $control.Margin = [Windows.Forms.Padding]::new(6, 14, 4, 4)
    $control.Checked = $Checked
    $buttons.Controls.Add($control)
    return $control
}
$auto = Toggle '自動開發' (Test-Path -LiteralPath (Join-Path $state 'auto-code'))
$auto.Add_CheckedChanged({ Set-Flag 'auto-code' $auto.Checked })
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'AstralAdventureDev.lnk'
$boot = Toggle '登入後啟動' (Test-Path -LiteralPath $startup)
$boot.Add_Click({
    try {
        $link = (New-Object -ComObject WScript.Shell).CreateShortcut($startup)
        $arguments = '-NoProfile -WindowStyle Hidden -File "{0}" -Mode Boot' -f $PSCommandPath
        if ((Test-Path -LiteralPath $startup) -and ($link.TargetPath -ne $power -or $link.Arguments -ne $arguments)) {
            throw '登入啟動捷徑同名，請確認現有捷徑。'
        }
        if ($boot.Checked) {
            $link.TargetPath = $power
            $link.Arguments = $arguments
            $link.WorkingDirectory = $root
            $link.Save()
        } elseif (Test-Path -LiteralPath $startup) { Remove-Item -LiteralPath $startup }
    } catch {
        $boot.Checked = Test-Path -LiteralPath $startup
        [void][Windows.Forms.MessageBox]::Show($form, $_.Exception.Message, '登入啟動設定')
    }
})

$timer = [Windows.Forms.Timer]::new()
. (Join-Path $PSScriptRoot 'Dashboard.ps1')
$timer.Interval = 1200
$timer.Add_Tick({
    $current = Get-Status
    if (!$current) { $progress.Text = '背景程序尚未啟動' }
    else {
        $progress.Text = @(
            "狀態　$($current.mode)　　等待 $($current.pending) 筆"
            "開發　$($current.code)"
            "美術　$($current.art)　　工具　$($current.utility)"
        ) -join [Environment]::NewLine
    }
    $logFile = Join-Path $state 'console.log'
    if (Test-Path -LiteralPath $logFile) {
        $tail = (Get-Content -LiteralPath $logFile -Encoding UTF8 -Tail 180 -ErrorAction SilentlyContinue) -join [Environment]::NewLine
        if ($tail -ne $log.Text) {
            $log.Text = $tail
            $log.SelectionStart = $log.TextLength
            $log.ScrollToCaret()
        }
    }
    if ($script:healthCounter++ % 5 -eq 0) {
        Refresh-Dashboard
        $gpu = if ($smi) { (& $smi --query-gpu=name,temperature.gpu,utilization.gpu,memory.used,memory.total --format=csv,noheader 2>$null) -join ' | ' } else { '未偵測' }
        try {
            $reply = Invoke-RestMethod -Uri ($comfy.TrimEnd('/') + '/system_stats') -TimeoutSec 1
            $comfyLabel = '已連線 ' + $reply.system.comfyui_version
        } catch { $comfyLabel = $(if (Test-Path -LiteralPath $comfyApp) {'已安裝，API 未連線 '} else {'API 未連線 '}) + $comfy }
        $health.Text = @(
            "專案　$root"
            "Codex　$(if ($codex) {'已偵測'} else {'未找到'})　 Node.js　$(if ($node) {'已偵測'} else {'未找到'})　 Git　$(if ($git) {'已偵測'} else {'未找到'})　 Python　$(if ($python) {'已偵測'} else {'未找到可執行版本'})"
            "ComfyUI　$comfyLabel"
            "GPU（型號、溫度 °C、使用率、已用顯存、總顯存）　$gpu"
        ) -join [Environment]::NewLine
    }
})
$form.Add_Shown({
    [IO.File]::WriteAllText((Join-Path $state 'window.json'), (@{ pid = $PID; title = $form.Text } | ConvertTo-Json -Compress), $utf8)
    $timer.Start()
})
try { [void]$form.ShowDialog() }
finally {
    $timer.Dispose()
    $form.Dispose()
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}

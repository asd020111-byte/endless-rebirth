$homeLayout = [Windows.Forms.TableLayoutPanel]::new()
$homeLayout.Dock = 'Fill'
$homeLayout.ColumnCount = 1
$homeLayout.Padding = [Windows.Forms.Padding]::new(16)
$homePage.Controls.Add($homeLayout)
foreach ($height in @(32,66,50,36)) {
    [void]$homeLayout.RowStyles.Add([Windows.Forms.RowStyle]::new('Absolute', $height))
}
[void]$homeLayout.RowStyles.Add([Windows.Forms.RowStyle]::new('Percent', 100))
[void]$homeLayout.RowStyles.Add([Windows.Forms.RowStyle]::new('Absolute', 90))
$summary = [Windows.Forms.Label]::new()
$summary.Dock = 'Fill'
$homeLayout.Controls.Add($summary,0,0)
$nextStep = [Windows.Forms.Label]::new()
$nextStep.Dock = 'Fill'
$nextStep.AutoEllipsis = $true
$nextStep.BackColor = [Drawing.Color]::FromArgb(227,240,234)
$nextStep.Padding = [Windows.Forms.Padding]::new(10,6,10,4)
$homeLayout.Controls.Add($nextStep,0,1)
$actions = [Windows.Forms.FlowLayoutPanel]::new()
$actions.Dock = 'Fill'
$homeLayout.Controls.Add($actions,0,2)
function Home-Action($caption, [scriptblock]$operation) {
    $b = [Windows.Forms.Button]::new()
    $b.AutoSize = $true
    $b.Text = $caption
    $b.Tag = $operation
    $b.Add_Click({
        param($sender,$eventArgs)
        try { & $sender.Tag }
        catch { [void][Windows.Forms.MessageBox]::Show($form,$_.Exception.Message,'操作未完成') }
    })
    $actions.Controls.Add($b)
}
Home-Action '繼續自動開發' {
    if (!$codex) { throw '請先在進階工具確認本機 Codex。' }
    Start-Worker -Resume
    $auto.Checked = $true
    $nextStep.Text = '已啟用自動開發，正在讀取開發佇列。'
}
Home-Action '暫停開發' { Set-Flag 'pause' $true; $nextStep.Text = '已要求暫停派工。' }
Home-Action '開啟遊戲驗收' { Start-Worker; Submit-Job 'game'; $nextStep.Text = '正在開啟驗收遊戲。' }
Home-Action '檢查遊戲是否正常' { Start-Worker; Submit-Job 'test'; $nextStep.Text = '已加入遊戲測試。' }
Home-Action '預覽角色動畫' { Start-Worker; Submit-Job 'preview'; $nextStep.Text = '正在開啟角色動畫。' }
$section = [Windows.Forms.ComboBox]::new()
$section.DropDownStyle = 'DropDownList'
$section.Width = 300
[void]$section.Items.AddRange(@('開發進度','專案企劃與美術基準','決策與驗收紀錄','今日開發摘要','近七日開發摘要','版本紀錄'))
$section.SelectedIndex = 0
$homeLayout.Controls.Add($section,0,3)
$details = [Windows.Forms.RichTextBox]::new()
$details.Dock = 'Fill'
$details.ReadOnly = $true
$details.BackColor = [Drawing.Color]::White
$homeLayout.Controls.Add($details,0,4)
$entry = [Windows.Forms.TableLayoutPanel]::new()
$entry.Dock = 'Fill'
$entry.ColumnCount = 3
foreach ($width in @(130,-1,110)) {
    if ($width -lt 0) { [void]$entry.ColumnStyles.Add([Windows.Forms.ColumnStyle]::new('Percent',100)) }
    else { [void]$entry.ColumnStyles.Add([Windows.Forms.ColumnStyle]::new('Absolute',$width)) }
}
$homeLayout.Controls.Add($entry,0,5)
$kind = [Windows.Forms.ComboBox]::new()
$kind.DropDownStyle = 'DropDownList'
[void]$kind.Items.AddRange(@('下一步','決策','問題','待決策','驗收通過','驗收待修','企劃','美術基準'))
$kind.SelectedIndex = 0
$entry.Controls.Add($kind,0,0)
$draft = [Windows.Forms.TextBox]::new()
$draft.Multiline = $true
$draft.ScrollBars = 'Vertical'
$draft.Dock = 'Fill'
$draft.AccessibleName = '輸入要保存的專案紀錄'
$entry.Controls.Add($draft,1,0)
$keep = [Windows.Forms.Button]::new()
$keep.Text = '儲存紀錄'
$keep.AutoSize = $true
$entry.Controls.Add($keep,2,0)
$memoryTool = Join-Path $PSScriptRoot 'project-memory.mjs'
function Show-Section {
    if (!$script:overview) { return }
    $view = $script:overview
    $body = switch ($section.SelectedIndex) {
        0 { $view.progress; ''; '最近的開發紀錄'; $view.recent }
        1 { $view.rules; ''; $view.art }
        2 { if ($view.journal) { $view.journal } else { '尚無紀錄。可在下方寫入第一筆。' } }
        3 { $view.daily }
        4 { $view.weekly }
        5 { $view.versions }
    }
    $value = ($body -join [Environment]::NewLine) -replace '(?<!\r)\n', [Environment]::NewLine
    if ($details.Text -ne $value) { $details.Text = $value }
}
$section.Add_SelectedIndexChanged({ Show-Section })
function Refresh-Dashboard {
    try {
        $json = & $node $memoryTool
        if ($LASTEXITCODE) { throw '讀取任務或專案記憶失敗。' }
        $script:overview = $json | ConvertFrom-Json
        $s = Get-Status
        $mode = if ($s) { $s.mode } else { '尚未啟動派工' }
        $summary.Text = $script:overview.summary + '　　 背景工作：' + $mode
        $message = $script:overview.next
        if (!$codex) { $message += '　自動開發需要本機 Codex，請查看進階工具。' }
        if ($s -and $s.mode -ne '已停止') {
            foreach ($line in @($s.code,$s.art,$s.utility)) {
                if ($line -match '錯誤|基線缺少|退避|非正常|等待本機|等待重試|執行中') { $message = $line; break }
            }
        }
        $nextStep.Text = '下一步' + [Environment]::NewLine + $message
        Show-Section
    } catch { $nextStep.Text = '無法讀取進度：' + $_.Exception.Message }
}
$keep.Add_Click({
    try {
        if ([string]::IsNullOrWhiteSpace($draft.Text)) { $draft.Focus(); return }
        $draft.Text | & $node $memoryTool add $kind.SelectedItem
        if ($LASTEXITCODE) { throw '寫入失敗，輸入內容已保留。' }
        $draft.Clear()
        $section.SelectedIndex = 2
        Refresh-Dashboard
    } catch { [void][Windows.Forms.MessageBox]::Show($form,$_.Exception.Message,'儲存紀錄') }
})
Refresh-Dashboard

# 建立「每 10 天更新預售屋資料」的 Windows 排程，建好後立刻停用（等擁有者同意才啟動）。
# 啟動：Enable-ScheduledTask -TaskName 'PresaleDataRefresh10d'    停用：Disable-ScheduledTask -TaskName 'PresaleDataRefresh10d'
$root = Split-Path -Parent $PSScriptRoot
$py = (Get-Command python).Source
$act = New-ScheduledTaskAction -Execute $py -Argument "-X utf8 -I `"$root\scripts\run_all.py`"" -WorkingDirectory $root
$trg = New-ScheduledTaskTrigger -Daily -DaysInterval 10 -At 3:17am
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskName 'PresaleDataRefresh10d' -Action $act -Trigger $trg -Settings $set -Description '預售屋資料每10天更新（內政部實價登錄）。預設停用。' -Force | Out-Null
Disable-ScheduledTask -TaskName 'PresaleDataRefresh10d' | Out-Null
Get-ScheduledTask -TaskName 'PresaleDataRefresh10d' | Select-Object TaskName, State

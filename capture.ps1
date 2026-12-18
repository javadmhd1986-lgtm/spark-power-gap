param([string]$OutputFolder = (Join-Path $PSScriptRoot 'fresh'))
$ErrorActionPreference = 'Stop'
$null = New-Item -ItemType Directory -Path $OutputFolder -Force
$target = (Get-Item -LiteralPath $OutputFolder).FullName
foreach ($file in 'recording.json','replay.json') {
  if (Test-Path -LiteralPath (Join-Path $target $file)) { throw 'Choose a new empty output folder to preserve the earlier capture.' }
}
$timer = [System.Diagnostics.Stopwatch]::StartNew()
$readings = @(foreach ($sample in 1..12) {
  $next = 1000 * ($sample - 1) - $timer.ElapsedMilliseconds
  if ($next -gt 0) { Start-Sleep -Milliseconds $next }
  $battery = @(Get-CimInstance -Namespace root/wmi -ClassName BatteryStatus)
  if ($battery.Count -ne 1) { throw 'This prototype requires one battery.' }
  $b = $battery[0]
  [pscustomobject]@{
    sample = $sample
    elapsedMs = $timer.ElapsedMilliseconds
    online = $b.PowerOnline
    charging = $b.Charging
    discharging = $b.Discharging
    capacity = $b.RemainingCapacity
    chargeRate = $b.ChargeRate
    dischargeRate = $b.DischargeRate
  }
})
$replay = @($readings | Where-Object {$_.sample -lt 4 -or $_.sample -gt 8})
foreach ($item in @(@{name='recording';rows=$readings},@{name='replay';rows=$replay})) {
  $outfile = Join-Path $target ($item.name + '.json')
  $json = ConvertTo-Json -InputObject $item.rows -Depth 3
  [System.IO.File]::WriteAllText($outfile,$json)
}
Write-Output "Recorded 12 readings and a controlled replay."

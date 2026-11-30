# Measures CPU, memory and GPU-engine utilisation of a running RaceOrbit
# instance (app process + its WebView2 processes) over a sampling window.
# Usage: powershell -File scripts/measure-process.ps1 [-Seconds 10]
param([int]$Seconds = 10)

$procs = Get-CimInstance Win32_Process | Where-Object {
  $_.Name -eq 'raceorbit.exe' -or ($_.Name -eq 'msedgewebview2.exe' -and $_.CommandLine -like '*app.raceorbit.desktop*')
}
if (-not $procs) { Write-Error 'RaceOrbit is not running'; exit 1 }
$ids = @($procs.ProcessId)

function Get-CpuMs($ids) {
  $sum = 0.0
  foreach ($p in Get-Process -Id $ids -ErrorAction SilentlyContinue) { $sum += $p.TotalProcessorTime.TotalMilliseconds }
  $sum
}

$gpuCounters = $ids | ForEach-Object { "\GPU Engine(pid_$($_)_*engtype_3D)\Utilization Percentage" }
$cpu0 = Get-CpuMs $ids
$gpuSamples = Get-Counter -Counter $gpuCounters -SampleInterval 1 -MaxSamples $Seconds -ErrorAction SilentlyContinue
$cpu1 = Get-CpuMs $ids

$cores = (Get-CimInstance Win32_ComputerSystem).NumberOfLogicalProcessors
$cpuPctMachine = ($cpu1 - $cpu0) / ($Seconds * 1000) / $cores * 100
$cpuPctOneCore = ($cpu1 - $cpu0) / ($Seconds * 1000) * 100

# Sum 3D-engine utilisation per sample across processes/adapters, then average.
$gpu3d = 0
if ($gpuSamples) {
  $perSample = $gpuSamples | ForEach-Object { ($_.CounterSamples | Measure-Object CookedValue -Sum).Sum }
  $gpu3d = ($perSample | Measure-Object -Average).Average
}

$mem = Get-Process -Id $ids -ErrorAction SilentlyContinue
'processes        : {0}' -f $ids.Count
'CPU (machine)    : {0:N1} %  ({1} logical cores)' -f $cpuPctMachine, $cores
'CPU (one core)   : {0:N1} %' -f $cpuPctOneCore
'GPU 3D engine    : {0:N1} %' -f $gpu3d
'Private memory   : {0:N0} MB' -f (($mem | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB)
'Working set      : {0:N0} MB' -f (($mem | Measure-Object WorkingSet64 -Sum).Sum / 1MB)

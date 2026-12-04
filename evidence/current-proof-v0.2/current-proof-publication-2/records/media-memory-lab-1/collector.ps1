$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

function IsoStart($process) { return $process.StartTime.ToUniversalTime().ToString('o') }
function Send-Json($value) { [Console]::WriteLine(($value | ConvertTo-Json -Depth 16 -Compress)) }

while ($null -ne ($line = [Console]::ReadLine())) {
  try {
    $request = $line | ConvertFrom-Json
    if ($request.op -eq 'quit') { Send-Json @{id=$request.id;status='bye'}; break }
    if ($request.op -ne 'sample') { throw 'Unsupported bridge operation' }
    $started = [DateTime]::UtcNow.ToString('o')
    $known = @($request.known)
    $cdp = @($request.cdpProcesses)
    $enumerationSucceeded = $true
    $enumerationError = $null
    try {
      # Deliberately exclude command lines, executable paths, users and unrelated counters.
      $inventory = @(Get-CimInstance -ClassName Win32_Process -Property ProcessId,ParentProcessId,Name,CreationDate | Select-Object ProcessId,ParentProcessId,Name,CreationDate)
    } catch { $inventory=@(); $enumerationSucceeded=$false; $enumerationError=$_.Exception.GetType().FullName }
    $inventoryByPid = @{}
    foreach ($entry in $inventory) { $inventoryByPid[[string]$entry.ProcessId] = $entry }
    $selected = @{}
    $reasons = @{}
    function Select-Owned([int]$processId, [string]$reason) {
      $key=[string]$processId
      $selected[$key]=$true
      if (-not $reasons.ContainsKey($key)) { $reasons[$key]=@() }
      $reasons[$key] += $reason
    }
    foreach ($item in $cdp) { Select-Owned ([int]$item.id) ('cdp:'+[string]$item.type) }
    # Previously owned identities may survive with a reparented/missing root. Never adopt a reused PID.
    foreach ($item in $known) {
      try {
        $process=[Diagnostics.Process]::GetProcessById([int]$item.pid)
        if ((IsoStart $process) -eq [string]$item.startUtc) { Select-Owned ([int]$item.pid) 'previous-owned-identity' }
        $process.Dispose()
      } catch { }
    }
    if ($request.rootPid) {
      $rootKnown=@($known | Where-Object { [int]$_.pid -eq [int]$request.rootPid })
      if ($rootKnown.Count -eq 0) { Select-Owned ([int]$request.rootPid) 'root' }
      elseif ($selected.ContainsKey([string]$request.rootPid)) { Select-Owned ([int]$request.rootPid) 'root' }
    }
    # Expand only from owned parents. Creation ordering guards against old children of a reused parent PID.
    $changed=$true
    while ($changed) {
      $changed=$false
      foreach ($entry in $inventory) {
        $key=[string]$entry.ProcessId; $parentKey=[string]$entry.ParentProcessId
        if (-not $selected.ContainsKey($key) -and $selected.ContainsKey($parentKey) -and $inventoryByPid.ContainsKey($parentKey)) {
          $parent=$inventoryByPid[$parentKey]
          if ($entry.CreationDate -and $parent.CreationDate -and $entry.CreationDate -ge $parent.CreationDate) {
            Select-Owned ([int]$entry.ProcessId) 'owned-descendant'; $changed=$true
          }
        }
      }
    }
    $rows=@(); $identitiesSeen=@{}
    foreach ($key in @($selected.Keys | Sort-Object {[int]$_})) {
      $processId=[int]$key; $entry=$inventoryByPid[$key]
      $row=[ordered]@{pid=$processId;startUtc=$null;identity=$null;parentPid=$null;name=$null;creationTimeUtc=$null;ownership=@($reasons[$key]);status=$null;privateBytes=$null;workingSetBytes=$null;sampledAtUtc=[DateTime]::UtcNow.ToString('o');errorType=$null}
      if ($entry) {
        $row.parentPid=[int]$entry.ParentProcessId; $row.name=[string]$entry.Name
        if ($entry.CreationDate) { $row.creationTimeUtc=$entry.CreationDate.ToUniversalTime().ToString('o') }
      }
      try {
        $process=[Diagnostics.Process]::GetProcessById($processId)
        $process.Refresh()
        $row.startUtc=IsoStart $process
        $row.identity=([string]$processId)+'@'+$row.startUtc
        if ($process.HasExited) { $row.status='exited-during-read' }
        else { $row.privateBytes=[long]$process.PrivateMemorySize64; $row.workingSetBytes=[long]$process.WorkingSet64; $row.status='alive' }
        $process.Dispose()
        $identitiesSeen[$row.identity]=$true
      } catch [ArgumentException] { $row.status='missing' }
      catch [InvalidOperationException] { $row.status='exited-during-read'; $row.errorType=$_.Exception.GetType().FullName }
      catch [ComponentModel.Win32Exception] { $row.status='denied'; $row.errorType=$_.Exception.GetType().FullName }
      catch { $row.status='unreadable'; $row.errorType=$_.Exception.GetType().FullName }
      $rows += [pscustomobject]$row
    }
    # Explicitly account for every previously observed identity, even after browser.close or PID reuse.
    foreach ($item in $known) {
      $identity=([string]$item.pid)+'@'+[string]$item.startUtc
      if ($identitiesSeen.ContainsKey($identity)) { continue }
      $status='missing'; $errorType=$null
      try {
        $process=[Diagnostics.Process]::GetProcessById([int]$item.pid)
        $process.Refresh()
        if ((IsoStart $process) -ne [string]$item.startUtc) { $status='identity-reused' }
        elseif ($process.HasExited) { $status='exited-during-read' }
        else { $status='unaccounted-alive' }
        $process.Dispose()
      } catch [ArgumentException] { $status='missing' }
      catch [InvalidOperationException] { $status='exited-during-read' }
      catch [ComponentModel.Win32Exception] { $status='denied'; $errorType=$_.Exception.GetType().FullName }
      catch { $status='unreadable'; $errorType=$_.Exception.GetType().FullName }
      $rows += [pscustomobject]@{pid=[int]$item.pid;startUtc=[string]$item.startUtc;identity=$identity;parentPid=$null;name=$null;creationTimeUtc=$null;ownership=@('previous-owned-identity');status=$status;privateBytes=$null;workingSetBytes=$null;sampledAtUtc=[DateTime]::UtcNow.ToString('o');errorType=$errorType}
    }
    Send-Json @{id=$request.id;status='sample';phase=$request.phase;startedAtUtc=$started;finishedAtUtc=[DateTime]::UtcNow.ToString('o');enumerationMethod='Local Win32_Process CIM PID/parent/name/creation only';enumerationSucceeded=$enumerationSucceeded;enumerationError=$enumerationError;currentOwnedPids=@($selected.Keys | ForEach-Object {[int]$_} | Sort-Object);rows=@($rows)}
    # Drop the unfiltered enumeration before reading the next request. It is never serialized or persisted.
    $inventory=$null; $inventoryByPid=$null
  } catch { Send-Json @{id=$request.id;status='bridge-error';errorType=$_.Exception.GetType().FullName;message=$_.Exception.Message} }
}

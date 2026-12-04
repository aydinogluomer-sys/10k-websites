$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

function IsoStart($process) { return $process.StartTime.ToUniversalTime().ToString('o') }
function Send-Json($value) { [Console]::WriteLine(($value | ConvertTo-Json -Depth 16 -Compress)) }
function ExceptionDetails($record) {
  $chain=@(); $exception=$record.Exception
  while($exception) { $chain += $exception.GetType().FullName; $exception=$exception.InnerException }
  return @{exceptionType=$record.Exception.GetType().FullName;exceptionBaseType=$record.Exception.GetBaseException().GetType().FullName;exceptionChain=@($chain)}
}
function ConfirmDeparture([int]$processId) {
  $result=[ordered]@{startedAtUtc=[DateTime]::UtcNow.ToString('o');finishedAtUtc=$null;lookupStage='get-process-by-id';status=$null;startUtc=$null;exitObserved=$false;exceptionType=$null;exceptionBaseType=$null;exceptionChain=@()}
  $process=$null
  try {
    $process=[Diagnostics.Process]::GetProcessById($processId)
    $result.lookupStage='refresh'; $process.Refresh()
    $result.lookupStage='read-start-time'; $result.startUtc=IsoStart $process
    $result.lookupStage='read-has-exited'
    if($process.HasExited) { $result.status='confirmed-exited';$result.exitObserved=$true }
    else { $result.status='alive-after-read' }
  } catch [ArgumentException] { $result.status='missing-at-lookup';$details=ExceptionDetails $_;foreach($key in $details.Keys){$result[$key]=$details[$key]} }
  catch [ComponentModel.Win32Exception] { $result.status='denied';$details=ExceptionDetails $_;foreach($key in $details.Keys){$result[$key]=$details[$key]} }
  catch [InvalidOperationException] { $result.status='unconfirmed-exit';$details=ExceptionDetails $_;foreach($key in $details.Keys){$result[$key]=$details[$key]} }
  catch { $result.status='unreadable';$details=ExceptionDetails $_;foreach($key in $details.Keys){$result[$key]=$details[$key]} }
  finally { $result.finishedAtUtc=[DateTime]::UtcNow.ToString('o');if($process){$process.Dispose()} }
  return [pscustomobject]$result
}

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
    $enumerationStartedAtUtc=[DateTime]::UtcNow.ToString('o')
    try {
      # Deliberately exclude command lines, executable paths, users and unrelated counters.
      $inventory = @(Get-CimInstance -ClassName Win32_Process -Property ProcessId,ParentProcessId,Name,CreationDate | Select-Object ProcessId,ParentProcessId,Name,CreationDate)
    } catch { $inventory=@(); $enumerationSucceeded=$false; $enumerationError=$_.Exception.GetType().FullName }
    $enumerationFinishedAtUtc=[DateTime]::UtcNow.ToString('o')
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
      $row=[ordered]@{pid=$processId;startUtc=$null;identity=$null;parentPid=$null;name=$null;creationTimeUtc=$null;cimIdentity=$null;ownership=@($reasons[$key]);status=$null;privateBytes=$null;workingSetBytes=$null;sampledAtUtc=[DateTime]::UtcNow.ToString('o');readStartedAtUtc=$null;readFinishedAtUtc=$null;lookupStage='get-process-by-id';exitObserved=$false;errorType=$null;exceptionType=$null;exceptionBaseType=$null;exceptionChain=@();terminalConfirmation=$null}
      if ($entry) {
        $row.parentPid=[int]$entry.ParentProcessId; $row.name=[string]$entry.Name
        if ($entry.CreationDate) { $row.creationTimeUtc=$entry.CreationDate.ToUniversalTime().ToString('o');$row.cimIdentity=([string]$processId)+'@'+$row.creationTimeUtc }
      }
      $row.readStartedAtUtc=[DateTime]::UtcNow.ToString('o');$process=$null
      try {
        $process=[Diagnostics.Process]::GetProcessById($processId)
        $row.lookupStage='refresh';$process.Refresh()
        $row.lookupStage='read-start-time'
        $row.startUtc=IsoStart $process
        $row.identity=([string]$processId)+'@'+$row.startUtc
        if($entry -and $entry.CreationDate -and ([DateTime]::Parse($row.startUtc).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.ffffff'Z'")) -ne $entry.CreationDate.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.ffffff'Z'")) { $row.lookupStage='compare-start-to-cim';$row.status='identity-mismatch' }
        else {
          $row.lookupStage='read-has-exited'
          if ($process.HasExited) { $row.status='exited-during-read';$row.exitObserved=$true }
          else { $row.lookupStage='read-private-bytes';$row.privateBytes=[long]$process.PrivateMemorySize64;$row.lookupStage='read-working-set';$row.workingSetBytes=[long]$process.WorkingSet64;$row.status='alive';$row.lookupStage='completed' }
        }
      } catch [ArgumentException] { $row.status='missing';$details=ExceptionDetails $_;foreach($field in $details.Keys){$row[$field]=$details[$field]};$row.errorType=$details.exceptionType }
      catch [InvalidOperationException] { $row.status='exited-during-read';$details=ExceptionDetails $_;foreach($field in $details.Keys){$row[$field]=$details[$field]};$row.errorType=$details.exceptionType }
      catch [ComponentModel.Win32Exception] { $row.status='denied';$details=ExceptionDetails $_;foreach($field in $details.Keys){$row[$field]=$details[$field]};$row.errorType=$details.exceptionType }
      catch { $row.status='unreadable';$details=ExceptionDetails $_;foreach($field in $details.Keys){$row[$field]=$details[$field]};$row.errorType=$details.exceptionType }
      finally { $row.readFinishedAtUtc=[DateTime]::UtcNow.ToString('o');if($process){$process.Dispose()} }
      if($row.identity){$identitiesSeen[$row.identity]=$true}
      # One bounded second lookup corroborates a selected CIM-observed terminal departure.
      # Permission/unreadable statuses are never converted to terminal departures.
      if($entry -and $row.cimIdentity -and $row.status -in @('missing','exited-during-read')) { $row.terminalConfirmation=ConfirmDeparture $processId }
      $rows += [pscustomobject]$row
    }
    # Explicitly account for every previously observed identity, even after browser.close or PID reuse.
    foreach ($item in $known) {
      $identity=([string]$item.pid)+'@'+[string]$item.startUtc
      if ($identitiesSeen.ContainsKey($identity)) { continue }
      $status='missing';$errorType=$null;$exceptionType=$null;$exceptionBaseType=$null;$exceptionChain=@();$lookupStage='get-process-by-id';$exitObserved=$false;$readStartedAtUtc=[DateTime]::UtcNow.ToString('o');$process=$null
      try {
        $process=[Diagnostics.Process]::GetProcessById([int]$item.pid)
        $lookupStage='refresh';$process.Refresh();$lookupStage='read-start-time'
        if ((IsoStart $process) -ne [string]$item.startUtc) { $status='identity-reused' }
        else { $lookupStage='read-has-exited';if ($process.HasExited) { $status='exited-during-read';$exitObserved=$true } else { $status='unaccounted-alive' } }
      } catch [ArgumentException] { $status='missing';$details=ExceptionDetails $_;$exceptionType=$details.exceptionType;$exceptionBaseType=$details.exceptionBaseType;$exceptionChain=$details.exceptionChain;$errorType=$exceptionType }
      catch [InvalidOperationException] { $status='exited-during-read';$details=ExceptionDetails $_;$exceptionType=$details.exceptionType;$exceptionBaseType=$details.exceptionBaseType;$exceptionChain=$details.exceptionChain;$errorType=$exceptionType }
      catch [ComponentModel.Win32Exception] { $status='denied';$details=ExceptionDetails $_;$exceptionType=$details.exceptionType;$exceptionBaseType=$details.exceptionBaseType;$exceptionChain=$details.exceptionChain;$errorType=$exceptionType }
      catch { $status='unreadable';$details=ExceptionDetails $_;$exceptionType=$details.exceptionType;$exceptionBaseType=$details.exceptionBaseType;$exceptionChain=$details.exceptionChain;$errorType=$exceptionType }
      finally { $readFinishedAtUtc=[DateTime]::UtcNow.ToString('o');if($process){$process.Dispose()} }
      $rows += [pscustomobject]@{pid=[int]$item.pid;startUtc=[string]$item.startUtc;identity=$identity;parentPid=$null;name=$null;creationTimeUtc=$null;cimIdentity=$null;ownership=@('previous-owned-identity');status=$status;privateBytes=$null;workingSetBytes=$null;sampledAtUtc=$readStartedAtUtc;readStartedAtUtc=$readStartedAtUtc;readFinishedAtUtc=$readFinishedAtUtc;lookupStage=$lookupStage;exitObserved=$exitObserved;errorType=$errorType;exceptionType=$exceptionType;exceptionBaseType=$exceptionBaseType;exceptionChain=@($exceptionChain);terminalConfirmation=$null}
    }
    Send-Json @{id=$request.id;status='sample';phase=$request.phase;startedAtUtc=$started;finishedAtUtc=[DateTime]::UtcNow.ToString('o');enumerationMethod='Local Win32_Process CIM PID/parent/name/creation only';enumerationStartedAtUtc=$enumerationStartedAtUtc;enumerationFinishedAtUtc=$enumerationFinishedAtUtc;enumerationSucceeded=$enumerationSucceeded;enumerationError=$enumerationError;currentOwnedPids=@($selected.Keys | ForEach-Object {[int]$_} | Sort-Object);rows=@($rows)}
    # Drop the unfiltered enumeration before reading the next request. It is never serialized or persisted.
    $inventory=$null; $inventoryByPid=$null
  } catch { Send-Json @{id=$request.id;status='bridge-error';errorType=$_.Exception.GetType().FullName;message=$_.Exception.Message} }
}

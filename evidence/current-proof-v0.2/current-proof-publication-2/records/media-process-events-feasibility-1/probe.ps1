$ErrorActionPreference='Stop'
$probeDir=Split-Path -Parent $PSCommandPath
$reportPath=Join-Path $probeDir 'report.json'
if(Test-Path -LiteralPath $reportPath){throw 'One probe already retained; no retry authorized'}
function JsonFile($path,$value){[IO.File]::WriteAllText($path,($value|ConvertTo-Json -Depth 18)+[Environment]::NewLine,(New-Object Text.UTF8Encoding($false)))}
function IsoNow {return [DateTime]::UtcNow.ToString('o')}
function BaseType($record){return $record.Exception.GetBaseException().GetType().FullName}
$preparationPath=Join-Path $probeDir 'preparation.json'
$preparation=Get-Content -LiteralPath $preparationPath -Raw|ConvertFrom-Json
foreach($preparedInput in $preparation.inputs){if((Get-FileHash -LiteralPath $preparedInput.path -Algorithm SHA256).Hash.ToLowerInvariant() -ne $preparedInput.sha256){throw 'Prospective identity drift; stop before subscription'}}
$clock=[Diagnostics.Stopwatch]::StartNew()
$controllerPid=$PID
$controllerActiveFromUtc=IsoNow
$startId='OwnedChildStart-'+[Guid]::NewGuid().ToString('N')
$stopId='OwnedChildStop-'+[Guid]::NewGuid().ToString('N')
$ids=@($startId,$stopId)
$queries=@{
  $startId="SELECT ProcessID,ParentProcessID,ProcessName,TIME_CREATED FROM Win32_ProcessStartTrace WHERE ParentProcessID=$controllerPid";
  $stopId="SELECT ProcessID,ParentProcessID,ProcessName,TIME_CREATED,ExitStatus FROM Win32_ProcessStopTrace WHERE ParentProcessID=$controllerPid"
}
$registered=@();$events=@();$issues=@();$registrations=@();$child=$null;$childPid=$null;$actualExit=$null;$childElapsedMs=$null;$readyUtc=$null;$readyMonotonicMs=$null;$requestUtc=$null;$childExitedUtc=$null;$stage='registration';$filterMismatchCount=0;$preChildEventCount=0
$cleanup=[ordered]@{unregisterResults=@();remainingSubscribers=$null;remainingQueuedEvents=$null;childExited=$null;childDisposed=$false;errors=@()}
JsonFile (Join-Path $probeDir 'controller-before-subscription.json') @{controllerPid=$controllerPid;controllerName='powershell.exe';controllerActiveFromUtc=$controllerActiveFromUtc;preparationSha256=(Get-FileHash -LiteralPath $preparationPath -Algorithm SHA256).Hash.ToLowerInvariant();permission='require_escalated read-only owned local event observation; no privileges enabled';subscriptionAttempts=1;childStartsAuthorized=1}
function DrainOwnedEvents {
  foreach($source in $ids){
    foreach($queued in @(Get-Event -SourceIdentifier $source -ErrorAction SilentlyContinue)){
      $newEvent=$queued.SourceEventArgs.NewEvent
      $parent=[uint32]$newEvent.CimInstanceProperties['ParentProcessID'].Value
      if($parent -ne $controllerPid){$script:filterMismatchCount++;Remove-Event -EventIdentifier $queued.EventIdentifier;continue}
      $timeValue=$newEvent.CimInstanceProperties['TIME_CREATED'].Value
      $fileTime=[uint64]$timeValue
      $generated=[DateTime]::FromFileTimeUtc([long]$fileTime)
      $receipt=$queued.TimeGenerated.ToUniversalTime()
      $kind=if($source -eq $startId){'start'}else{'stop'}
      $exitStatus=$null
      if($kind -eq 'stop'){$exitStatus=[uint32]$newEvent.CimInstanceProperties['ExitStatus'].Value}
      $row=[pscustomobject]@{kind=$kind;pid=[uint32]$newEvent.CimInstanceProperties['ProcessID'].Value;parentPid=$parent;name=[string]$newEvent.CimInstanceProperties['ProcessName'].Value;
        eventTimeCreatedFileTimeDecimal=$fileTime.ToString([Globalization.CultureInfo]::InvariantCulture);eventGeneratedUtcDerived=$generated.ToString('o');receiptUtc=$receipt.ToString('o');dequeuedAtUtc=IsoNow;dequeuedMonotonicMs=$clock.Elapsed.TotalMilliseconds;generationToReceiptMs=($receipt-$generated).TotalMilliseconds;stopExitStatus=$exitStatus}
      $script:events += $row
      Remove-Event -EventIdentifier $queued.EventIdentifier
    }
  }
}
try{
  foreach($source in $ids){
    $before=IsoNow
    Register-CimIndicationEvent -Namespace 'root/cimv2' -Query $queries[$source] -SourceIdentifier $source -OperationTimeoutSec 5|Out-Null
    $registered += $source
    $registrations += @{kind=if($source -eq $startId){'start'}else{'stop'};requestedAtUtc=$before;returnedAtUtc=IsoNow;temporarySubscriberPresent=(@(Get-EventSubscriber -SourceIdentifier $source -ErrorAction SilentlyContinue).Count -eq 1)}
  }
  if(@($registrations|Where-Object {-not $_.temporarySubscriberPresent}).Count){throw 'Temporary registration readiness absent'}
  Start-Sleep -Milliseconds 500
  DrainOwnedEvents
  $preChildEventCount=$events.Count
  if($preChildEventCount -ne 0 -or $filterMismatchCount -ne 0){throw 'Unexpected event before controlled child; stop without spawning'}
  $readyUtc=IsoNow;$readyMonotonicMs=$clock.Elapsed.TotalMilliseconds
  JsonFile (Join-Path $probeDir 'subscription-ready.json') @{controllerPid=$controllerPid;readyUtc=$readyUtc;readyMonotonicMs=$readyMonotonicMs;temporarySubscriberCount=$registered.Count;registrations=$registrations;preChildEventCount=$preChildEventCount}
  $stage='child-start'
  $info=New-Object Diagnostics.ProcessStartInfo
  $info.FileName=$preparation.nodeExecutable
  $info.Arguments='"'+(Join-Path $probeDir 'child.mjs')+'"'
  $info.UseShellExecute=$false;$info.CreateNoWindow=$true;$info.WorkingDirectory=$probeDir
  $child=New-Object Diagnostics.Process;$child.StartInfo=$info
  $requestUtc=IsoNow;$requestMonotonicMs=$clock.Elapsed.TotalMilliseconds
  if(-not $child.Start()){throw 'Owned controlled child did not start'}
  $childPid=$child.Id
  JsonFile (Join-Path $probeDir 'child-started.json') @{controllerPid=$controllerPid;expectedChildPid=$childPid;expectedName='node.exe';childStartRequestedAtUtc=$requestUtc;childStartRequestedMonotonicMs=$requestMonotonicMs;expectedExitCode=17;startedAfterReady=($requestMonotonicMs -ge $readyMonotonicMs)}
  $stage='child-exit'
  if(-not $child.WaitForExit(3000)){throw 'Owned child exceeded wait bound'}
  $childExitedUtc=IsoNow;$actualExit=$child.ExitCode;$childElapsedMs=$clock.Elapsed.TotalMilliseconds-$requestMonotonicMs
  $stage='event-drain'
  $deadline=$requestMonotonicMs+10000;$pairSeenAt=$null
  do{
    DrainOwnedEvents
    if(@($events|Where-Object {$_.pid -eq $childPid -and $_.kind -eq 'start'}).Count -ge 1 -and @($events|Where-Object {$_.pid -eq $childPid -and $_.kind -eq 'stop'}).Count -ge 1){if($null -eq $pairSeenAt){$pairSeenAt=$clock.Elapsed.TotalMilliseconds}}
    if($null -ne $pairSeenAt -and $clock.Elapsed.TotalMilliseconds-$pairSeenAt -ge 500){break}
    Start-Sleep -Milliseconds 25
  }while($clock.Elapsed.TotalMilliseconds -lt $deadline)
  DrainOwnedEvents
  $stage='gate'
  $starts=@($events|Where-Object {$_.kind -eq 'start' -and $_.pid -eq $childPid -and $_.parentPid -eq $controllerPid -and $_.name -ieq 'node.exe'})
  $stops=@($events|Where-Object {$_.kind -eq 'stop' -and $_.pid -eq $childPid -and $_.parentPid -eq $controllerPid -and $_.name -ieq 'node.exe'})
  if($starts.Count -ne 1 -or $stops.Count -ne 1 -or $events.Count -ne 2 -or $filterMismatchCount){$issues += 'Missing/duplicate/unmatched/filtered lifecycle pair'}
  if($actualExit -ne 17){$issues += 'Actual child exit does not match expected17'}
  if($childElapsedMs -ge 1000){$issues += 'Controlled child was not sub-second'}
  foreach($row in $events){
    if($row.generationToReceiptMs -lt 0 -or $row.generationToReceiptMs -gt 3000){$issues += 'Event delivery delay/clock ambiguity exceeds prospective gate'}
    if([DateTime]::Parse($row.eventGeneratedUtcDerived).ToUniversalTime() -lt [DateTime]::Parse($requestUtc).ToUniversalTime()){ $issues += 'Event generation predates this child request; lifetime cannot be borrowed' }
    if([DateTime]::Parse($row.receiptUtc).ToUniversalTime() -lt [DateTime]::Parse($readyUtc).ToUniversalTime() -or $row.dequeuedMonotonicMs -gt $deadline+50){$issues += 'Event receipt/drain falls outside ready bounded interval'}
  }
  if($starts.Count -eq 1 -and $stops.Count -eq 1){
    if([uint64]$starts[0].eventTimeCreatedFileTimeDecimal -ge [uint64]$stops[0].eventTimeCreatedFileTimeDecimal){$issues += 'Event-generation start/stop order is ambiguous'}
    if([DateTime]::Parse($starts[0].receiptUtc).ToUniversalTime() -gt [DateTime]::Parse($stops[0].receiptUtc).ToUniversalTime()){$issues += 'Start/stop receipt order is ambiguous'}
    if($stops[0].stopExitStatus -ne $actualExit){$issues += 'Stop exit status differs from actual child exit'}
  }
}catch{$issues += 'Capability operation failed';$failure=@{stage=$stage;exceptionType=$_.Exception.GetType().FullName;exceptionBaseType=BaseType $_;hresult=$_.Exception.HResult;atUtc=IsoNow}}
finally{
  foreach($source in $ids){
    try{if(@(Get-EventSubscriber -SourceIdentifier $source -ErrorAction SilentlyContinue).Count){Unregister-Event -SourceIdentifier $source -ErrorAction Stop};$cleanup.unregisterResults += @{kind=if($source -eq $startId){'start'}else{'stop'};unregisteredAtUtc=IsoNow;remaining=@(Get-EventSubscriber -SourceIdentifier $source -ErrorAction SilentlyContinue).Count}}
    catch{$cleanup.errors += @{stage='unregister';exceptionType=$_.Exception.GetType().FullName;exceptionBaseType=BaseType $_}}
    foreach($queued in @(Get-Event -SourceIdentifier $source -ErrorAction SilentlyContinue)){Remove-Event -EventIdentifier $queued.EventIdentifier -ErrorAction SilentlyContinue}
  }
  $cleanup.remainingSubscribers=0;$cleanup.remainingQueuedEvents=0
  foreach($source in $ids){$cleanup.remainingSubscribers += @(Get-EventSubscriber -SourceIdentifier $source -ErrorAction SilentlyContinue).Count;$cleanup.remainingQueuedEvents += @(Get-Event -SourceIdentifier $source -ErrorAction SilentlyContinue).Count}
  if($child){try{if(-not $child.HasExited){$child.Kill();$child.WaitForExit(5000)|Out-Null};$cleanup.childExited=$child.HasExited;if($child.HasExited){$actualExit=$child.ExitCode};$child.Dispose();$cleanup.childDisposed=$true}catch{$cleanup.errors += @{stage='owned-child-cleanup';exceptionType=$_.Exception.GetType().FullName;exceptionBaseType=BaseType $_}}}
  if($cleanup.remainingSubscribers -ne 0 -or $cleanup.remainingQueuedEvents -ne 0 -or $cleanup.errors.Count -or ($child -and -not $cleanup.childExited)){$issues += 'Owned subscription/child cleanup incomplete'}
  $after=@($preparation.inputs|ForEach-Object {@{path=$_.path;sha256=(Get-FileHash -LiteralPath $_.path -Algorithm SHA256).Hash.ToLowerInvariant();matches=((Get-FileHash -LiteralPath $_.path -Algorithm SHA256).Hash.ToLowerInvariant() -eq $_.sha256)}})
  if(@($after|Where-Object {-not $_.matches}).Count){$issues += 'Prepared source identity changed'}
  $status=if($issues.Count -eq 0){'CAPABILITY_PASS'}else{'CAPABILITY_FAIL'}
  JsonFile $reportPath @{status=$status;scope='One direct-child local process-event permission/delivery capability only';startedAtUtc=$controllerActiveFromUtc;finishedAtUtc=IsoNow;controllerPid=$controllerPid;readyUtc=$readyUtc;readyMonotonicMs=$readyMonotonicMs;registrations=$registrations;expectedChildPid=$childPid;expectedName='node.exe';childStartRequestedAtUtc=$requestUtc;childExitedObservedAtUtc=$childExitedUtc;childElapsedMs=$childElapsedMs;expectedExitCode=17;actualExitCode=$actualExit;events=$events;filterMismatchCount=$filterMismatchCount;issues=$issues;failure=$failure;cleanup=$cleanup;afterIdentities=$after;memoryBytesMeasured=$false;processStartTimeMeasured=$false;chromeCoverageProven=$false;pollingReportsUnchanged=$true;secondProbeAuthorized=$false}
  Write-Output ($status+' '+$reportPath)
}
if($issues.Count){exit 1}

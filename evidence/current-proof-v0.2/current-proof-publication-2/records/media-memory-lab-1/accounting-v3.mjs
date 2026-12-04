export const accountingVersion='v3-evidenced-terminal-departure-only';
const validTime=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
const time=value=>Date.parse(value);
export function microsecondIdentityTime(value){
  const match=typeof value==='string'&&value.match(/^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)\.(\d{1,7})Z$/);
  return match?`${match[1]}.${match[2].padEnd(6,'0').slice(0,6)}Z`:null;
}
export function corroboratedCimIdentity(row,counters){
  return counters.enumerationSucceeded===true&&Number.isInteger(row.pid)&&row.pid>0&&Number.isInteger(row.parentPid)&&row.parentPid>0
    &&typeof row.name==='string'&&row.name.length>0&&validTime(row.creationTimeUtc)
    &&row.cimIdentity===`${row.pid}@${row.creationTimeUtc}`
    &&validTime(counters.enumerationStartedAtUtc)&&validTime(counters.enumerationFinishedAtUtc)
    &&time(row.creationTimeUtc)<=time(counters.enumerationFinishedAtUtc)
    &&time(counters.enumerationStartedAtUtc)<=time(counters.enumerationFinishedAtUtc);
}
export function isEvidencedTerminalDeparture(row,counters){
  if(!corroboratedCimIdentity(row,counters)||!validTime(row.readStartedAtUtc)||!validTime(row.readFinishedAtUtc)
    ||time(row.readStartedAtUtc)<time(counters.enumerationFinishedAtUtc)||time(row.readFinishedAtUtc)<time(row.readStartedAtUtc))return false;
  const missing=row.status==='missing'&&row.lookupStage==='get-process-by-id'&&row.exceptionBaseType==='System.ArgumentException';
  const exited=row.status==='exited-during-read'&&((row.exitObserved===true&&row.lookupStage==='read-has-exited'&&row.exceptionBaseType===null)
    ||(row.exceptionBaseType==='System.InvalidOperationException'&&['refresh','read-start-time','read-has-exited','read-private-bytes','read-working-set'].includes(row.lookupStage)));
  if(!missing&&!exited)return false;
  if(row.startUtc&&microsecondIdentityTime(row.startUtc)!==microsecondIdentityTime(row.creationTimeUtc))return false;
  const confirmation=row.terminalConfirmation;
  if(!confirmation||!validTime(confirmation.startedAtUtc)||!validTime(confirmation.finishedAtUtc)
    ||time(confirmation.startedAtUtc)<time(row.readFinishedAtUtc)||time(confirmation.finishedAtUtc)<time(confirmation.startedAtUtc))return false;
  const confirmedMissing=confirmation.status==='missing-at-lookup'&&confirmation.lookupStage==='get-process-by-id'&&confirmation.exceptionBaseType==='System.ArgumentException';
  const confirmedExited=confirmation.status==='confirmed-exited'&&confirmation.lookupStage==='read-has-exited'&&confirmation.exceptionBaseType===null
    &&confirmation.exitObserved===true&&microsecondIdentityTime(confirmation.startUtc)!==null
    &&microsecondIdentityTime(confirmation.startUtc)===microsecondIdentityTime(row.creationTimeUtc);
  return confirmedMissing||confirmedExited;
}
export function classifyAccounting({counters,cdpProcesses=[],cdpError=null}){
  const rows=counters.rows??[],current=new Set(counters.currentOwnedPids??[]);
  const terminalRows=rows.filter(row=>isEvidencedTerminalDeparture(row,counters));
  const terminal=new Set(terminalRows);
  const accountedTerminal=row=>terminal.has(row)||(['missing','exited-during-read'].includes(row.status)&&validTime(row.startUtc)
    &&terminalRows.some(observed=>observed.pid===row.pid&&microsecondIdentityTime(row.startUtc)===microsecondIdentityTime(observed.creationTimeUtc)));
  const aliveRows=rows.filter(row=>row.status==='alive');
  const incompleteRows=rows.filter(row=>['denied','unreadable','unaccounted-alive','identity-mismatch'].includes(row.status)
    ||(current.has(row.pid)&&row.status!=='alive'&&!accountedTerminal(row))
    ||(current.has(row.pid)&&row.status==='alive'&&(!corroboratedCimIdentity(row,counters)||!validTime(row.startUtc)
      ||row.identity!==`${row.pid}@${row.startUtc}`||microsecondIdentityTime(row.startUtc)!==microsecondIdentityTime(row.creationTimeUtc)
      ||!Number.isSafeInteger(row.privateBytes)||row.privateBytes<0||!Number.isSafeInteger(row.workingSetBytes)||row.workingSetBytes<0)));
  const cdpUnaccounted=cdpProcesses.filter(p=>!aliveRows.some(row=>row.pid===p.id)&&!terminalRows.some(row=>row.pid===p.id));
  return{accountingVersion,accountingComplete:counters.enumerationSucceeded===true&&!cdpError&&!incompleteRows.length&&!cdpUnaccounted.length,
    incompleteRows:incompleteRows.map(row=>({pid:row.pid,status:row.status,lookupStage:row.lookupStage??null,exceptionType:row.exceptionType??null,exceptionBaseType:row.exceptionBaseType??null})),
    cdpUnaccounted,terminalDepartures:terminalRows.map(row=>({pid:row.pid,cimIdentity:row.cimIdentity,status:row.status,lookupStage:row.lookupStage,exceptionType:row.exceptionType,exceptionBaseType:row.exceptionBaseType,readFinishedAtUtc:row.readFinishedAtUtc,confirmation:row.terminalConfirmation,
      counterValue:'NOT_OBSERVED_NOT_ZERO',limitation:'A terminal lifecycle transition was observed; its transient allocation peak was not measured.'}))};
}

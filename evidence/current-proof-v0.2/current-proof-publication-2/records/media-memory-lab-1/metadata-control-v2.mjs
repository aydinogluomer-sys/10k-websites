// Optional diagnostic isolation and cleanup sampling shared with the offline control-flow probe.
export async function captureEnvironment({cdp,base,onMandatory,onFinal}) {
  const mandatory={...base,actualBrowserVersion:await cdp.send('Browser.getVersion')};
  await onMandatory(mandatory);
  let diagnostic;
  try { diagnostic={status:'AVAILABLE',observedAtUtc:new Date().toISOString(),value:await cdp.send('Browser.getBrowserCommandLine')}; }
  catch(error) { diagnostic={status:'UNAVAILABLE',observedAtUtc:new Date().toISOString(),error:String(error)}; }
  const environment={...mandatory,actualCommandLine:diagnostic.status==='AVAILABLE'?diagnostic.value:null,browserCommandLineDiagnostic:diagnostic};
  await onFinal(environment);
  return environment;
}
export async function postCloseObservations({count,sample,delay,onError,cadenceMs}) {
  for(let i=0;i<count;i++) {
    try { await sample(); } catch(error) { onError(error); }
    if(i<count-1)await delay(cadenceMs);
  }
}

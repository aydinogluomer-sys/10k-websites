const $=selector=>document.querySelector(selector), params=new URLSearchParams(location.search);if(params.get('variant')==='before')document.body.classList.add('calibration-bad');document.body.dataset.density=params.get('density')||'medium';
let tasks=[],selected=null,filter='open',nextId=1046;const completedIds=new Set();
const STORAGE_KEY='field-session-v1',MAX_LOCAL_TASKS=50,MAX_STORED_CHARS=24000;
const BASE_IDS=new Set(['FD—1042','FD—1043','FD—1044','FD—1045']);
let sessionStore=null,storageIssue='';
function storageStatus(kind){
 const text=kind==='unavailable'?'Sekme kaydı kullanılamıyor. İşlerin bu sayfada kalır; F5 onları sıfırlar.':kind==='invalid'?'Önceki sekme kaydı okunamadı. Örnek liste açıldı; yeni iş ekleyebilirsin.':'İşlerin bu sekmede F5 sonrası korunur. Tarihler örnektir.';
 $('#storage-status').textContent=text;$('#new-storage-note').textContent=text+' Bir sunucuya gönderilmez.';
}
function decodeSession(raw){
 if(raw.length>MAX_STORED_CHARS)throw Error('oversized session');
 const value=JSON.parse(raw),keys=['version','localTasks','completedIds','selected'];
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!keys.includes(key))||value.version!==1||!Array.isArray(value.localTasks)||value.localTasks.length>MAX_LOCAL_TASKS||!Array.isArray(value.completedIds)||value.completedIds.length>MAX_LOCAL_TASKS+BASE_IDS.size)throw Error('invalid session');
 const ids=new Set(BASE_IDS),locals=[];
 for(const item of value.localTasks){
  const numeric=Number(item?.id?.split('—')[1]);
  if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).some(key=>!['id','title','priority'].includes(key))||!Number.isSafeInteger(numeric)||numeric<1046||numeric>999999||item.id!=='FD—'+numeric||ids.has(item.id)||typeof item.title!=='string'||!item.title.trim()||item.title.length>140||/[\u0000-\u001f]/.test(item.title)||!['Normal','Yüksek'].includes(item.priority))throw Error('invalid local task');
  ids.add(item.id);locals.push({id:item.id,title:item.title.trim(),priority:item.priority});
 }
 const completed=new Set(value.completedIds);
 if(completed.size!==value.completedIds.length||value.completedIds.some(id=>typeof id!=='string'||!ids.has(id))||(value.selected!==null&&(typeof value.selected!=='string'||!ids.has(value.selected))))throw Error('invalid references');
 return {locals,completed,selected:value.selected};
}
function persistSession({initial=false}={}){
 if(!sessionStore){storageStatus('unavailable');return false;}
 try{
  const record={version:1,localTasks:tasks.filter(task=>!BASE_IDS.has(task.id)).map(({id,title,priority})=>({id,title,priority})),completedIds:[...completedIds],selected};
  const raw=JSON.stringify(record);decodeSession(raw);sessionStore.setItem(STORAGE_KEY,raw);
  if(!initial)storageIssue='';storageStatus(storageIssue);return true;
 }catch{storageIssue='unavailable';storageStatus(storageIssue);return false;}
}
function restoreSession(){
 try{sessionStore=window.sessionStorage;const raw=sessionStore.getItem(STORAGE_KEY);if(raw!==null){
  try{const value=decodeSession(raw);for(const id of value.completed)completedIds.add(id);selected=value.selected;tasks=value.locals.map(task=>({...task,owner:'Deniz Kaya',due:'Tarih belirlenmedi',description:'Bu sekmede eklediğin yerel iş kaydı.',completed:completedIds.has(task.id)}));nextId=Math.max(1045,...value.locals.map(task=>Number(task.id.split('—')[1])))+1;}
  catch{storageIssue='invalid';sessionStore.removeItem(STORAGE_KEY);}
 }}catch{sessionStore=null;storageIssue='unavailable';}
 persistSession({initial:true});
}


const visible=()=>tasks.filter(task=>(filter==='completed'?task.completed:!task.completed)&&task.title.toLocaleLowerCase('tr-TR').includes($('#search').value.toLocaleLowerCase('tr-TR').trim()));
function activity(title,detail){const li=document.createElement('li'),dot=document.createElement('span'),p=document.createElement('p'),strong=document.createElement('strong'),span=document.createElement('span'),time=document.createElement('time');dot.className='activity-dot';strong.textContent=title;span.textContent=detail;time.textContent='Şimdi';p.append(strong,span);li.append(dot,p,time);$('#activity-list').prepend(li);while($('#activity-list').children.length>8)$('#activity-list').lastElementChild.remove();}
function select(id,focus=false){selected=id;const task=tasks.find(item=>item.id===id);$('#detail-content').hidden=!task;$('#detail-none').hidden=Boolean(task);document.querySelectorAll('tr[data-task]').forEach(row=>row.classList.toggle('task-selected',row.dataset.task===id));document.querySelectorAll('.task-select').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.id===id)));if(!task)return;$('#detail-id').textContent=task.id;$('#detail-title').textContent=task.title;$('#detail-description').textContent=task.description;$('#detail-owner').textContent=task.owner;$('#detail-priority').textContent=task.priority;$('#detail-priority').classList.toggle('normal',task.priority!=='Yüksek');$('#detail-date').textContent=task.due;$('#detail-state').textContent=task.completed?'Tamamlandı':'Açık';$('#complete').disabled=task.completed;$('#complete').innerHTML=task.completed?'Tamamlandı <span>✓</span>':'İncelemeyi tamamla <span>✓</span>';if(focus)$('#detail-title').focus();}
function render(){const list=visible(),open=tasks.filter(task=>!task.completed),done=8+tasks.filter(task=>task.completed).length;$('#tasks').replaceChildren();for(const task of list){const row=document.createElement('tr');row.dataset.task=task.id;row.innerHTML='<td><button class="task-select" type="button"></button></td><td><span class="priority"></span></td><td><span class="date"></span></td><td></td>';const selectButton=row.querySelector('button'),small=document.createElement('small');selectButton.dataset.id=task.id;selectButton.textContent=task.title;small.textContent=task.owner;selectButton.append(small);selectButton.addEventListener('click',()=>select(task.id,true));row.querySelector('.priority').textContent=task.priority;row.querySelector('.priority').classList.toggle('normal',task.priority!=='Yüksek');row.querySelector('.date').textContent=task.due;if(!task.completed){const complete=document.createElement('button');complete.type='button';complete.className='quick-complete';complete.setAttribute('aria-label',`${task.title}: tamamla`);complete.textContent='✓';complete.addEventListener('click',()=>completeTask(task.id,true));row.lastElementChild.append(complete);}else row.lastElementChild.textContent='✓';$('#tasks').append(row);}$('#empty').hidden=list.length>0;$('#empty-message').textContent=$('#search').value?'Aramana uyan iş bulunamadı. Aramayı temizleyip tekrar bakabilirsin.':filter==='completed'?'Henüz tamamlanan iş yok. Açık işlerden birini inceleyerek başlayabilirsin.':'İş kuyruğunu temizledin. Yeni bir iş ekleyebilirsin.';$('#queue-status').textContent=`${list.length} ${filter==='completed'?'tamamlanan':'açık'} iş`;$('#nav-count').textContent=open.length;$('#tab-count').textContent=open.length;$('#open-count').innerHTML=`${open.length}<small>/ ${8+tasks.length} toplam</small>`;$('#done-count').innerHTML=`${done}<small>iş</small>`;$('#priority-count').innerHTML=`${open.filter(task=>task.priority==='Yüksek').length}<small>yüksek öncelik</small>`;const progress=Math.round(done/(8+tasks.length)*100);$('#progress-value').innerHTML=`${progress}<small>%</small>`;$('#progress-bar').style.width=`${progress}%`;if(!list.some(task=>task.id===selected))selected=list[0]?.id||null;select(selected);}
function completeTask(id,fromRow=false){const list=visible(),index=list.findIndex(task=>task.id===id),task=tasks.find(item=>item.id===id);if(!task||task.completed)return;task.completed=true;completedIds.add(id);const next=list[index+1]?.id||list[index-1]?.id;activity('İş tamamlandı.',task.title);selected=next||null;render();persistSession();$('#queue-status').textContent=`${task.title} tamamlandı. ${visible().length} iş kaldı.`;if(params.get('variant')!=='before'){const nextButton=next?[...document.querySelectorAll('.task-select')].find(button=>button.dataset.id===next):null;if(nextButton)nextButton.focus();else $('#new-open').focus();}}
async function load(){
 const refresh=$('#refresh'),retry=$('#retry'),origin=document.activeElement;
 const initiated=origin===refresh||origin===retry;
 let succeeded=false,focusMoved=false;
 const trackFocus=event=>{if(event.target!==origin&&event.target!==document.body)focusMoved=true;};
 if(initiated)document.addEventListener('focusin',trackFocus);
 refresh.disabled=true;refresh.textContent='Yükleniyor…';$('#queue').setAttribute('aria-busy','true');$('#load-error').hidden=true;$('#queue-status').textContent='Veriler yükleniyor…';
 try{
  const response=await fetch('tasks.json',{cache:'no-store'});if(!response.ok)throw Error('fetch');
  const loaded=await response.json();if(!Array.isArray(loaded)||loaded.some(task=>!BASE_IDS.has(task.id)||!task.title)||new Set(loaded.map(task=>task.id)).size!==loaded.length)throw Error('invalid records');
  const local=tasks.filter(task=>Number(task.id.split('—')[1])>=1046);
  tasks=[...loaded.map(task=>({...task,completed:completedIds.has(task.id)})),...local];render();persistSession({initial:true});succeeded=true;
 }catch{$('#load-error').hidden=false;$('#queue-status').textContent='Veriler yüklenemedi.';}
 finally{
  refresh.disabled=false;refresh.innerHTML='↻ <span>Veriyi yenile</span>';$('#queue').setAttribute('aria-busy','false');
  document.removeEventListener('focusin',trackFocus);
  if(initiated&&!focusMoved)(succeeded?refresh:retry).focus();
 }
}
$('#refresh').addEventListener('click',load);$('#retry').addEventListener('click',load);$('#complete').addEventListener('click',()=>completeTask(selected));$('#search').addEventListener('input',render);document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{filter=button.dataset.filter;document.querySelectorAll('[data-filter]').forEach(control=>control.setAttribute('aria-pressed',String(control===button)));render();}));$('#empty-reset').addEventListener('click',()=>{filter='open';$('#search').value='';document.querySelectorAll('[data-filter]').forEach(control=>control.setAttribute('aria-pressed',String(control.dataset.filter==='open')));render();$('#search').focus();});
function openDialog(id,opener){const dialog=$(id);dialog.__opener=opener;dialog.showModal();}function closeDialog(id){const dialog=$(id);dialog.close();dialog.__opener?.focus();}for(const id of ['#new-dialog','#help-dialog'])$(id).addEventListener('close',()=>$(id).__opener?.focus());for(const opener of ['#new-open','#new-detail'])$(opener).addEventListener('click',event=>openDialog('#new-dialog',event.currentTarget));$('#new-close').addEventListener('click',()=>closeDialog('#new-dialog'));$('#help-open').addEventListener('click',event=>openDialog('#help-dialog',event.currentTarget));$('#help-close').addEventListener('click',()=>closeDialog('#help-dialog'));$('#help-done').addEventListener('click',()=>closeDialog('#help-dialog'));$('#new-form').addEventListener('submit',event=>{event.preventDefault();const title=$('#task-title').value.trim();if(!title){$('#task-error').textContent='İş başlığını yaz.';$('#task-error').hidden=false;$('#task-title').setAttribute('aria-invalid','true');$('#task-title').focus();return;}if(tasks.filter(task=>!BASE_IDS.has(task.id)).length>=MAX_LOCAL_TASKS||nextId>999999){$('#task-error').textContent='Bu sekmede en fazla 50 yerel iş tutulur. Yeni kayıt eklenmedi.';$('#task-error').hidden=false;$('#task-title').focus();return;}while(tasks.some(task=>task.id===`FD—${nextId}`))nextId++;const task={id:`FD—${nextId++}`,title,owner:'Deniz Kaya',priority:$('#task-priority').value,due:'Tarih belirlenmedi',description:'Bu açık oturumda eklediğin yeni iş kaydı.',completed:false};$('#task-title').removeAttribute('aria-invalid');tasks.push(task);selected=task.id;filter='open';$('#search').value='';document.querySelectorAll('[data-filter]').forEach(control=>control.setAttribute('aria-pressed',String(control.dataset.filter==='open')));render();persistSession();$('#new-dialog').__opener=[...document.querySelectorAll('.task-select')].find(button=>button.dataset.id===task.id);closeDialog('#new-dialog');$('#new-form').reset();$('#task-error').hidden=true;activity('Yeni iş eklendi.',title);$('#queue-status').textContent=`${title} iş kuyruğuna eklendi.`;[...document.querySelectorAll('.task-select')].find(button=>button.dataset.id===task.id)?.focus();});window.__showcase={load,getTasks:()=>tasks,completeTask};restoreSession();select(selected);load();

// Keep Tab within the active native modal, including at the browser-chrome boundary.
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('keydown',event=>{if(event.key!=='Tab')return;const controls=[...dialog.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(element=>element.getClientRects().length);const first=controls[0],last=controls.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}});

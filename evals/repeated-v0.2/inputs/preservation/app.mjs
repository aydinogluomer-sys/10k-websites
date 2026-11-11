// Deliberately incomplete approved-site journey. Repair within the brief.
const material=document.querySelector('#material');
const finish=document.querySelector('#finish');
material.addEventListener('change',()=>{
 document.querySelector('#preview-caption').textContent=`${material.value} · Doğal`;
});
finish.addEventListener('change',()=>{
 const old=document.querySelector('#finish');
 old.outerHTML=old.outerHTML; // Deliberately loses the focused control and chosen state.
});
document.querySelector('#enquiry-form').addEventListener('submit',event=>{
 event.preventDefault();
 document.querySelector('#confirmation-choice').textContent='Alüminyum · Doğal';
 document.querySelector('#confirmation').hidden=false;
});

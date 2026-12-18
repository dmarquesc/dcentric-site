const $=q=>document.querySelector(q);
let key='';
const statusLine=$('#status');
if(location.search.includes('return='))statusLine.textContent='Sign in again and select Check payment to verify your Stripe test session.';
async function api(route,body={}){
  const res=await fetch('/api/'+route,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Could not complete this request.');
  return data;
}
function add(parent,tag,value){
  const node=document.createElement(tag);
  node.textContent=value;
  parent.append(node);
  return node;
}
$('#exit').onclick=async()=>{try{await api('v3/logout')}finally{key='';location.replace('portal.html')}};
function control(box,label,fn){
 const b=add(box,'button',label);
 b.onclick=async()=>{
   b.disabled=true;
   try{await fn(b)}catch(e){statusLine.textContent=e.message;statusLine.scrollIntoView({block:'center'})}
   finally{b.disabled=false}
 };
 return b;
}
function metrics(rows){
  const area=$('#metrics30');area.hidden=false;area.replaceChildren();
  for(const [title,value] of [
    ['Projects',rows.length],['New inquiries',rows.filter(x=>x.stage==='Inquiry').length],
    ['Completed',rows.filter(x=>x.stage==='Complete').length],
    ['Test payments',studio.usd(rows.reduce((n,r)=>n+(r.billing?.paid?r.billing.cents:0),0)/100)]
  ]){
    const stat=add(area,'div','');add(stat,'small',title);add(stat,'strong',value);
  }
}
function paymentBox(box,row,admin,rows){
 const card=add(box,'section','');card.className='pay30';
 function render(){
   card.replaceChildren();
   const bill=row.billing;
   add(card,'strong','Stripe • Test mode');
   add(card,'p',bill?studio.usd(bill.cents/100)+' USD · '+(bill.paid?'Verified test payment':'Unpaid'):'No test invoice issued.');
   if(admin&&!bill?.started){
     const amount=add(add(card,'label','Amount in USD'),'input','');amount.type='number';amount.min='1';amount.max='999999.99';amount.step='0.01';amount.required=true;
     if(bill)amount.value=bill.cents/100;
     control(card,'Save test invoice',async()=>{
       if(!amount.reportValidity())return;
       Object.assign(row,await api('v3/invoice',{id:row.id,cents:Math.round(amount.valueAsNumber*100)}));render();
     });
   }
   if(!row.checkout)add(card,'small','Checkout is disabled until the studio connects Stripe test credentials.');
   if(!bill||bill.paid||!row.checkout)return;
   if(!admin)control(card,'Open Stripe test checkout ↗',async()=>{
     const result=await api('v3/checkout',{id:row.id});
     if(result.paid){bill.paid=true;render()}
     else if(result.url)location.assign(result.url);
     else throw Error('Checkout pending. Check payment again shortly.');
   });
   if(bill.started)control(card,'Check payment',async()=>{
     const result=await api('v3/verify',{id:row.id});
     bill.paid=result.paid;render();if(admin)metrics(rows);
     add(card,'small',result.paid?'Verified by Stripe.':'Payment has not completed.');
   });
 }
 render();
}
async function show(rows,admin){
 if(admin||rows.some(r=>r.access)||!rows.length)await onlineDesk();
 $('#login30').hidden=true;$('#exit').hidden=false;
 $('#intro30').textContent=admin?'Manage inquiries, proposals, invitations and test invoices.':'Your approved projects and updates.';
 $('h1').textContent=admin?'Studio dashboard.':'Project room.';
 statusLine.textContent=rows.length+' project(s)';
 if(admin){
   metrics(rows);$('#searchBox30').hidden=false;
   inbox().catch(()=>statusLine.textContent='Email history unavailable.');
   $('#search30').oninput=e=>{
     for(const node of $('#jobs').children)node.hidden=!node.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase());
   };
 }
 for(const row of rows){
   const box=add($('#jobs'),'article','');
   const brief=admin?JSON.parse(row.brief):null;
   add(box,'small',admin?row.created+' UTC':'PROJECT '+row.id);
   add(box,'h3',admin?brief.name+' · #'+row.id:row.service||'Project #'+row.id);
   const title=add(box,'p',row.stage);
   if(!admin){
     add(box,'p',row.note||'Awaiting a studio update.');
     if(row.access)paymentBox(box,row,false,rows);
     continue;
   }
   for(const [k,v] of Object.entries(brief))if(v&&k!=='consent')add(box,'div',k+' • '+v);
   proposal(box,row,brief);
   const stage=add(add(box,'label','Stage'),'select','');
   for(const item of ['Inquiry','Discovery','In progress','Review','Complete'])stage.add(new Option(item,item,false,item===row.stage));
   const note=add(add(box,'label','Client-visible update'),'textarea',row.note);
   const feedback=add(box,'div','');
   control(box,'Save update',async()=>{
     await api('update',{id:row.id,stage:stage.value,note:note.value});
     row.stage=stage.value;title.textContent=row.stage;metrics(rows);feedback.textContent='Update saved.';
   });
   const access=add(box,'details','');
   add(access,'summary','Client account');
   const msg=add(access,'p',row.access?.active?'Account linked':row.access?.expires>Date.now()?'Invitation pending':'No active invitation');
   control(access,'Issue invitation',async()=>{
     if(!confirm('Replace prior access for this project? Verify the recipient privately before sharing.'))return;
     const invite=await api('v3/invite',{id:row.id});
     msg.textContent='Share privately with '+invite.email+' only. Valid for 48 hours. Code • '+invite.code;
   });
   control(access,'Revoke access',async()=>{
     if(confirm('Revoke access to this project?')){await api('v3/revoke',{id:row.id});msg.textContent='Access revoked.'}
   });
   paymentBox(box,row,true,rows);
 }
}
$('#access').onsubmit=async e=>{
 e.preventDefault();key=$('#access input').value.trim();e.target.reset();
 try{
   let rows;
   try{rows=await api('v3/list')}catch{rows=await api('projects')}
   await show(rows,!!rows[0]?.brief||(!rows.length&&(await api('v3/desk',{action:'home'})).role==='owner'));
 }catch{key='';statusLine.textContent='Check your key and the server.'}
};
$('#account30').onsubmit=async e=>{
 e.preventDefault();
 const [email,password,code]=e.target.querySelectorAll('input');
 try{
   key=(await api(code.value.trim()?'v3/activate':'v3/login',{email:email.value,password:password.value,code:code.value.trim()})).key;
   e.target.reset();await show(await api('v3/list'),false);
 }catch(error){key='';statusLine.textContent=error.message}
};
function proposal(box,row,brief){
  const model=studio.scope(brief.service);
  const editor=add(box,'details','');
  add(editor,'summary','Prepare proposal');
  function input(label,value,multi=false){
    const field=add(add(editor,'label',label),multi?'textarea':'input','');
    field.value=value||'';
    return field;
  }
  const client=input('Prepared for',[brief.name,brief.company].filter(Boolean).join(' / '));
  const deliverables=input('Deliverables and scope',model.work,true);
  const amount=input('Proposed fee in USD',model.base);
  amount.type='number';amount.min='0';amount.step='0.01';
  const feeType=add(add(editor,'label','Billing'),'select','');
  for(const option of ['One-time','Monthly'])feeType.add(new Option(option,option));
  feeType.selectedIndex=model.monthly?1:0;
  const dates=input('Delivery timeline',brief.timing);
  const terms=input('Assumptions, exclusions and next steps','Confirm the scope, timeline and payment terms with DCENTRIC before work begins. Additional services require a separate quote.',true);
  add(editor,'small','Draft only. Print or save a PDF before leaving this page. Edits are not stored or emailed.');
  const note=add(editor,'div','');
  add(editor,'button','Preview proposal').onclick=()=>{
    if(!amount.checkValidity()||amount.validity.badInput||!deliverables.value.trim()||!client.value.trim()){
      note.textContent='Check the fee, recipient and scope.';return;
    }
    note.textContent='';
    studio.paper({title:'Project proposal',reference:brief.reference||'DC-'+row.id,client:client.value,service:model.name,work:deliverables.value,amount:amount.value?studio.usd(Number(amount.value)):'Fee to be confirmed',monthly:feeType.selectedIndex===1,timing:dates.value,notes:terms.value});
  };
}
async function inbox(){
  const data=await api('mail');
  const area=$('#mail22');
  area.replaceChildren();
  const folder=add(area,'details','');
  add(folder,'summary','Email activity • '+data.length+' recent messages');
  add(folder,'button','Refresh activity').onclick=()=>inbox().catch(()=>statusLine.textContent='Refresh failed');
  for(const item of data){
    const draft=JSON.parse(item.payload);
    const detail=add(folder,'details','');
    add(detail,'summary',[item.ref,item.recipient,item.status==='preview'?'Preview only':item.status].join(' / '));
    add(detail,'div','To '+draft.to[0]);
    add(detail,'strong',draft.subject);
    add(detail,'pre',draft.text);
    if(['failed','queued'].includes(item.status)){
      add(detail,'button','Retry pending mail for this inquiry').onclick=async()=>{
        if(!confirm('Send pending messages for '+item.ref+'?'))return;
        try{await api('retry',{ref:item.ref});await inbox()}catch{statusLine.textContent='Retry failed'}
      };
    }
  }
}

if(location.hash==='#employee')$('#employee32').open=true;
$('#staff32').onsubmit=async event=>{
 event.preventDefault();
 key=$('#staff32 input').value.trim();event.target.reset();
 try{
  const me=await api('v3/desk',{action:'home'});
  if(me.role!=='employee')throw Error('Use the employee key supplied by the studio.');
  await onlineDesk();$('#login30').hidden=true;$('#exit').hidden=false;
  $('h1').textContent='Employee workspace.';$('#intro30').textContent='Review assigned files, return notes and check studio notices.';
 }catch(e){key='';statusLine.textContent=e.message}
};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});




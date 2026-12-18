// Uses the authenticated portal session. Keep access keys out of browser storage.
async function onlineDesk(){
 const host=$('#desk32'),call=(action,params={})=>api('v3/desk',{action,...params});
 const data=await call('home');
 const {role,jobs,docs,team,notice,actor}=data,owner=role==='owner',staff=role==='employee';
 const active=team.filter(x=>x.expires>Date.now());
 const project=id=>jobs.find(x=>x.id===id);
 const label=j=>'#'+j.id+' · '+[j.name,j.service].filter(Boolean).join(' / ');
 const el=(p,t,s='',c='')=>{const n=add(p,t,s);if(c)n.className=c;return n};
 function input(parent,title,tag='input',value=''){
   const i=el(el(parent,'label',title),tag);i.value=value;return i;
 }
 function select(parent,title,options){
   const s=input(parent,title,'select');for(const [v,l] of options)s.add(new Option(l,v));return s;
 }
 const tab=(p,text)=>{const d=el(p,'details');el(d,'summary',text);return d};
 const act=(p,text,fn)=>control(p,text,fn);
 const refresh=async message=>{await onlineDesk();statusLine.textContent=message;host.scrollIntoView({block:'start'})};
 host.hidden=false;host.replaceChildren();
 const hero=el(host,'div','','deskHero');
 el(hero,'small','DCENTRIC   /   '+(owner?'STUDIO OWNER':staff?actor.toUpperCase():'CLIENT'));
 el(hero,'h2',owner?'Online desk.':staff?'Employee desk.':'My files.');
 const open=docs.filter(x=>x.kind==='Request'&&!x.closed).length;
 el(hero,'p',docs.length+' documents   ·   '+open+' open requests   ·   '+(notice?'Remote service':'Standard service'));
 if(notice)el(hero,'p',notice,'notice32');
 act(hero,'Refresh desk',()=>refresh('Up to date.'));
 if(owner)act(hero,'Projects & billing ↓',()=>$('#jobs').scrollIntoView());
 if(owner){
   const desk=tab(host,'Remote service & continuity');
   el(desk,'p','This message appears on the homepage, in V.I.B.E. and in the desk. Requests stay open until you resolve them.');
   const text=input(desk,'Public notice','textarea',notice||'We’re working remotely. Upload files or leave a request in your project room. For new work, send a project brief.');text.maxLength=360;
   act(desk,'Publish notice',async()=>{if(!text.value.trim())throw Error('Enter a notice.');if(!confirm('Publish this message to visitors?'))return;await call('remote',{notice:text.value});await refresh('Remote notice published.')});
   if(notice)act(desk,'End remote mode',async()=>{await call('remote',{notice:''});await refresh('Notice removed.')});
   const panel=tab(host,'Employees & access');
   el(panel,'p','Each employee can review team documents and files you assign to their key. They can return memos or attachments to you. Keys expire in seven days.');
   const name=input(panel,'Employee name');
   act(panel,'Create employee key',async()=>{
     const r=await call('employee',{name:name.value});
     await refresh('Key issued. Copy it now.');
     const out=el(hero.parentElement,'div','','key32');hero.after(out);
     const field=input(out,'Employee '+r.id+' · shown once. Share privately.','input',r.secret);field.readOnly=true;field.select();
     act(out,'Hide key',()=>out.remove());
   });
   for(const e of team){
     const line=el(panel,'p','#'+e.id+' · '+e.name+' · '+(e.expires>Date.now()?'Expires '+new Date(e.expires).toLocaleDateString():'Inactive'));
     act(line,'Renew key',async()=>{
       if(!confirm('Replace this employee’s key and restore their assigned access for seven days?'))return;
       const r=await call('renew',{employee:e.id});await refresh('Key replaced.');
       const out=el(host,'div','','key32');hero.after(out);
       const field=input(out,'Employee '+e.id+' · replacement key shown once','input',r.secret);field.readOnly=true;field.select();act(out,'Hide key',()=>out.remove());
     });
     if(e.expires>Date.now())act(line,'Revoke',async()=>{if(confirm('Revoke access for '+e.name+'?')){await call('disable',{employee:e.id});await refresh('Key revoked.')}});
   }
 }
 if(role==='client'&&jobs.length){
   const help=tab(host,'V.I.B.E. · Project help');
   const j=select(help,'Project',jobs.map(x=>[x.id,label(x)])),answer=el(help,'p');
   const question=input(help,'Ask about status, invoices, documents or requests');
   question.placeholder='What stage is my project in?';
   const answerLocal=()=>{
     const text=question.value.trim().toLowerCase(),selected=project(+j.value);
     const items=docs.filter(d=>d.job===selected.id);
     if(/stage|progress|status|update|ready|when/.test(text)&&!text.includes('request'))answer.textContent=selected.stage+' · '+(selected.note||'No update has been posted. You can leave a request below.');
     else if(/request|ticket/.test(text))answer.textContent=items.filter(d=>d.kind==='Request').map(d=>d.title+' · '+(d.closed?'Resolved':'Queued')).join(' • ')||'No requests yet.';
     else if(/file|document|contract|invoice|bill|receipt|proposal|payment/.test(text)){
       const kind=/bill|invoice|payment/.test(text)?'Invoice':/contract/.test(text)?'Contract':/proposal/.test(text)?'Proposal':'';
       const titles=items.filter(d=>d.kind!=='Request'&&(!kind||d.kind===kind)).map(d=>d.title);
       answer.textContent=(titles.length?'Open these under Documents & requests. '+titles.join(' • '):'No matching shared documents. Ask the studio for a copy below.')+(kind==='Invoice'?' Check test payment status on the project card below.':'');
     }else if(/hours|office|remote|closed/.test(text))answer.textContent=notice||'No service notice has been posted.';
     else answer.textContent='I can check project status, files and requests. Leave a request below for a studio response.';
   };
   act(help,'Ask V.I.B.E.',answerLocal);
   question.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();answerLocal()}};
   j.onchange=()=>{answer.textContent='';question.value=''};
   answer.setAttribute('role','status');el(help,'small','Answers here use your project records in this browser. No files go to an AI model.');
   act(help,'Check project status',()=>{const x=project(+j.value);answer.textContent=x.stage+' · '+(x.note||'No studio update yet.')});
   act(help,'Find my documents',()=>{const files=docs.filter(d=>d.job===+j.value&&d.kind!=='Request');answer.textContent=files.map(d=>d.title).join(' • ')||'No shared files yet. Leave a request below.'});
   act(help,'Check requests',()=>{answer.textContent=docs.filter(d=>d.job===+j.value&&d.kind==='Request').map(d=>d.title+' · '+(d.closed?'Resolved':'Queued')).join(' • ')||'No requests yet.'});
 }
 if(owner||staff||jobs.length){
   const edit=tab(host,owner?'Create or upload a document':staff?'Return a memo or file':'Leave a request or upload a file');
   const link=staff?null:select(edit,'Project',[...(owner?[['','Internal studio document']]:[]),...jobs.map(x=>[x.id,label(x)])]);
   const kinds=owner?['Memo','Contract','Invoice','Legal document','Customer file','Proposal','Procedure','Update']:staff?['Memo']:['Request','Customer file'];
   const kind=select(edit,'Category',kinds.map(x=>[x,x]));
   const title=input(edit,'Title');title.maxLength=120;
   const text=input(edit,'Contents or instructions','textarea');text.maxLength=9000;text.rows=6;
   const file=input(edit,'Optional attachment · PDF, JPEG, PNG or TXT · 3 MB maximum');file.type='file';file.accept='.pdf,.png,.jpg,.jpeg,.txt';
   el(edit,'small',owner?'Saved privately. Open the saved document to choose who can see it. Contract and legal outlines need professional review. Invoice drafts do not initiate payment.':'Your submission goes to the studio. Use demo files only.');
   if(owner)act(edit,'Insert outline',()=>{
     if(text.value&&!confirm('Replace the current text?'))return;
     const j=project(+link.value),date=new Date().toLocaleDateString('en-US');
     const items={Contract:'Parties\nScope and deliverables\nMilestones and acceptance\nFees and payment schedule\nOwnership and licenses\nConfidentiality\nChanges and cancellation\nLegal review and signatures',Invoice:'Invoice number\nIssue date\nDue date\nServices and quantities\nSubtotal USD\nTaxes if applicable\nCredits\nBalance due USD\nPayment instructions',Memo:'To\nFrom\nSubject\nDecision\nNext action and owner',Procedure:'Trigger\nResponsible person\nBackup contact\nSteps\nEscalation\nRecovery check',Proposal:'Objective\nScope\nSchedule\nEstimate\nNext steps','Legal document':'Document purpose\nParties\nIssues for counsel\nReview date\nAttach approved document',Update:'Completed\nIn progress\nWhat we need from you\nNext check-in'};
     title.value=title.value||kind.value+' · '+(j?.ref||date);
     text.value=['DRAFT FOR REVIEW',date,j?label(j):'DCENTRIC',items[kind.value]||'File notes'].join('\n\n').replace(/([^\n])\n(?=[^\n])/g,'$1\n\n');
   });
   act(edit,owner?'Save privately':'Submit to studio',async()=>{
     const f=file.files[0];if(!title.value.trim()||(!text.value.trim()&&!f))throw Error('Enter a title and text or attach a file.');
     if(f&&f.size>3145728)throw Error('Choose a file under 3 MB.');
     let raw;if(f)raw=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('File read failed.'));reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(f)});
     const r=await call('create',{title:title.value,body:text.value,job:+link?.value||null,kind:kind.value,filename:f?.name,file:raw});
     await refresh('Saved document #'+r.id+(kind.value==='Request'?' · Queued for studio review. Reopen this request to read replies.':''));
   });
 }
 const library=el(host,'section','','files32');el(library,'h3',owner?'Document center':'Documents & requests');
 const filters=el(library,'div','','filters32');
 const search=input(filters,'Search');search.placeholder='Title, project or category';
 const filter=select(filters,'Show',[['','All documents'],['open','Open requests'],...Array.from(new Set(docs.map(d=>d.kind)),k=>[k,k])]);
 const rows=el(library,'div');
 function render(){
   rows.replaceChildren();
   for(const d of docs){
     const detail=[d.kind,d.job?'Project #'+d.job:'Studio',project(d.job)?.name,d.author,d.kind==='Request'?(d.closed?'Resolved':'Open'):null,owner?d.audience:null].filter(Boolean).join(' · ');
     if(!(d.title+' '+detail).toLowerCase().includes(search.value.trim().toLowerCase()))continue;
     if(filter.value==='open'?d.kind!=='Request'||d.closed:filter.value&&filter.value!==d.kind)continue;
     const card=el(rows,'div','','document32');
     el(card,'small',detail);el(card,'h4',d.title);el(card,'small',d.created+' UTC'+(d.filename?' · '+d.filename:''));
     const pane=el(card,'div');
     act(card,'View document',async()=>{
       const r=await call('read',{id:d.id});pane.replaceChildren();el(pane,'pre',r.body||'Attachment only');
       if(d.kind==='Request'){
         for(const reply of r.replies){el(pane,'small',reply.actor+' · '+reply.at+' UTC');el(pane,'pre',reply.body)}
         const reply=input(pane,'Reply to this request','textarea');reply.maxLength=2500;
         act(pane,'Post reply',async()=>{
           if(!reply.value.trim()||!confirm('Post this reply in the client project room?'))return;
           await call('reply',{id:d.id,message:reply.value});await refresh('Reply posted in the project room.');
         });
       }
       if(d.filename)act(pane,'Download attachment',async()=>{
         const f=await call('download',{id:d.id});const a=document.createElement('a');
         a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(f.file),x=>x.charCodeAt(0))],{type:'application/octet-stream'}));
         a.download=f.filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
       });
       if(r.body)act(pane,'Print / Save PDF',()=>{
         const p=$('#print32');p.replaceChildren();el(p,'strong','DCENTRIC   /   '+d.kind.toUpperCase()+'   /   '+d.id);el(p,'h1',d.title);el(p,'small',d.created+' UTC');el(p,'pre',r.body);
         window.print();p.replaceChildren();
       });
       if(d.reviews.length)el(pane,'p','Reviewed by '+d.reviews.map(v=>v.person+' · '+v.at+' UTC').join(', '));
       if(!owner&&!d.reviews.length)act(pane,'Mark reviewed',async()=>{await call('review',{id:d.id});await refresh('Review recorded. This is not a signature.')});
       if(owner&&d.kind==='Request')act(pane,d.closed?'Reopen':'Resolve',async()=>{await call('resolve',{id:d.id});await refresh('Request updated.')});
       if(owner&&d.author==='Studio'){
         const visibility=select(pane,'Who can see this?',[['private','Owner only'],...(d.job?[['client','Client · '+label(project(d.job))]]:[]),['team','All active employees'],...active.map(x=>['staff:'+x.id,x.name+' · '+x.id])]);
         visibility.value=d.audience;
         act(pane,'Update access',async()=>{
           if(!visibility.value||!confirm('Set access to '+visibility.selectedOptions[0].text+' including any attachment?'))return;
           await call('share',{id:d.id,audience:visibility.value});await refresh('Access updated.');
         });
       }
       act(pane,'Close',()=>pane.replaceChildren());
     });
   }
   if(!rows.children.length)el(rows,'p','No documents in this view.');
 }
 search.oninput=filter.onchange=render;render();
 if(owner){const activity=tab(host,'Recent activity');for(const a of data.audit)el(activity,'p',a.at+' UTC · '+a.actor+' · '+a.action+(a.doc?' #'+a.doc:''))}
}




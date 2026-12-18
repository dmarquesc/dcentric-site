// Public configuration. Use only your deployed API origin here. Never paste keys.
const PUBLIC_API = "";
const studio = (() => {
  const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
  const date=t=>new Date(t).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Chicago'})+' CT';
  const scopes=[
    ['Website design & development',3500,'Content map, responsive website, inquiry form and launch review'],
    ['Web app or digital product',8500,'Workflow mapping, interactive prototype, application build and handoff'],
    ['Brand & visual system',1800,'Identity direction, color and type specifications and exported assets'],
    ['Care & optimization',250,'Form checks, agreed content updates and maintenance summary'],
    ['Not sure yet',null,'Discovery and scope review'],
    ['Photography',null,'Shot list, session and edited web exports'],
    ['Video production',null,'Creative treatment, production and editing'],
    ['AI integration',null,'Conversation design, prototype and testing'],
    ['Music production',null,'Creative direction, original music concept and delivery plan']
  ];
  function scope(name){
    const found=scopes.find(x=>x[0]===name)||[name||'Discovery',null,'Scope to be agreed'];
    return {name:found[0],base:found[1],work:found[2],monthly:found===scopes[3]};
  }
  function paper({title,client,reference,service,work,amount,timing,notes,monthly=false}){
    const pane=document.createElement('dialog');
    pane.className='document22';
    function line(tag,text,cls=''){
      const el=document.createElement(tag);el.className=cls;el.textContent=text;pane.append(el);return el;
    }
    const close=line('button','Close ×','noPrint');
    close.onclick=()=>pane.close();
    line('div','DCENTRIC   /   CREATIVE TECHNOLOGY STUDIO','mark22');
    const h=line('h2',title);h.id='paperTitle';pane.setAttribute('aria-labelledby',h.id);
    line('p',[reference,new Date().toLocaleDateString('en-US',{dateStyle:'long'}),client].filter(Boolean).join('   •   '));
    line('h3',service);
    line('p',work);
    line('div',amount+(monthly?' per month':''),'money22');
    line('h4','Target timeline');line('p',timing||'To be agreed after discovery');
    line('h4','Scope and next steps');line('p',notes);
    line('p','Prepared by D’Marques Coleman  /  DCENTRIC LLC\nDallas–Fort Worth, Texas  •  USD  •  Subject to written agreement','sign22');
    const print=line('button','Print or save PDF','button noPrint');
    print.onclick=()=>window.print();
    pane.onclose=()=>pane.remove();
    document.body.append(pane);pane.showModal();
  }
  function planner(){
    const q=id=>document.getElementById(id);
    const form=q('contact-form');
    const local=form.dataset.local==='yes';
    const api=local?'':PUBLIC_API.replace(/\/$/,'');
    const enabled=local||/^https:\/\//.test(api);
    const submit=form.querySelector('[type=submit]');
    const slot=q('slot22'), message=q('form-message'),help=q('availability22');
    const name=q('estimateName');
    const selected=()=>Array.from(document.querySelectorAll('#extras input:checked'),x=>x.value);
    const estimate=()=>scope(q('kind').value);
    function recap(){
      const s=estimate();
      q('deliverables22').textContent=s.work;
      q('review22').textContent=selected().length?'Separate quote required for '+selected().join(', ')+'.':'Optional features are quoted separately.';
    }
    q('printPlan').onclick=()=>{
      const s=estimate();
      paper({title:'Project estimate',client:name.value.trim()||'Prepared for review',service:s.name,work:s.work,amount:s.base?'From '+usd(s.base):'Custom quote',monthly:s.monthly,timing:q('when').value,notes:q('review22').textContent+' This preliminary estimate covers the base scope only. Send your brief to confirm the deliverables, final cost and schedule.'});
    };
    let carried='';
    function clearPlan(){carried='';q('attached22').textContent='';}
    q('carry').onclick=()=>{
      form.elements.service.value=q('kind').value;
      form.elements.timing.value=q('when').value;
      if(name.value.trim())form.elements.name.value=name.value.trim();
      carried=q('scope').textContent+' • '+q('total').textContent;
      q('attached22').textContent='Attached plan • '+carried;
    };
    form.elements.service.addEventListener('change',clearPlan);
    form.elements.timing.addEventListener('change',clearPlan);
    document.querySelectorAll('.card-link').forEach(link=>link.addEventListener('click',clearPlan));
    new MutationObserver(recap).observe(q('scope'),{childList:true});
    recap();
    if(!local)document.querySelector('footer a[href="portal.html"]')?.remove();
    if(!enabled){
      help.textContent='Scheduling opens when the studio connects its booking server.';
      message.textContent='Delivery is offline. Download a copy of your brief for your records.';
      submit.disabled=false;submit.textContent='Download brief ↓';
      form.querySelector('.consent').hidden=true;form.elements.consent.disabled=true;
      form.onsubmit=e=>{
        e.preventDefault();const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([[carried,...Array.from(new FormData(form),([k,v])=>k+' • '+v)].join('\n')],{type:'text/plain'}));
        a.download='DCENTRIC-brief.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
      };
      return;
    }
    async function refresh(){
      slot.disabled=true;slot.replaceChildren(new Option('No appointment requested',''));
      try{
        const res=await fetch(api+'/api/slots',{cache:'no-store'});
        if(!res.ok)throw Error();
        const data=await res.json();
        for(const t of data.slots)slot.add(new Option(date(t),t));
        slot.disabled=!data.slots.length;
        help.textContent=(data.live?'':'Test mode • No email will be sent. ')+(data.slots.length?'30 minutes, Central time. Submit to reserve.':'No open times. You can still send a brief.');
      }catch{help.textContent='Cannot load times. Check the server connection.'}
    }
    refresh();
    submit.disabled=false;submit.textContent='Submit inquiry ↗';
    message.textContent=local?'Your brief goes to the studio inbox.':'We’ll use your information to respond to this request.';
    let previous='',requestId='';
    form.onsubmit=async e=>{
      e.preventDefault();
      const body=Object.fromEntries(new FormData(form));
      body.message=[carried,body.message].filter(Boolean).join('\n');
      const draft=JSON.stringify(body);
      if(previous!==draft){requestId=crypto.randomUUID();previous=draft}
      body.requestId=requestId;
      submit.disabled=true;message.textContent='Saving your inquiry…';
      try{
        const res=await fetch(api+'/api/inquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
        const result=await res.json();
        if(!res.ok||!result.ok){
          if(res.status===409)refresh();
          message.textContent=result.error||'Could not save. Please check your entries.';return;
        }
        message.textContent=(result.live?'Inquiry received':'Test inquiry saved')+' • '+result.ref+(result.slot?' • '+(result.live?'Reserved ':'Test reservation ')+date(result.slot):'')+(result.live?' • Confirmation queued.':' • Check email previews in your project room.');
        form.reset();name.value='';clearPlan();previous='';refresh();
      }catch{message.textContent='Could not confirm receipt. Keep this draft and retry without changing it to avoid duplicates.'}
      finally{submit.disabled=false}
    };
  }
  return {scope,usd,paper,planner};
})();




(() => {
  const el=id=>document.getElementById(id);
  const dialog=el('guide'), input=el('prompt30'), log=el('chat30');
  const openGuide=()=>{ if(!dialog.open) dialog.showModal() };
  el('guideBtn').onclick=openGuide;
  if(location.hash==='#live-vibe') {
    openGuide();
    history.replaceState(history.state,'',location.pathname+location.search);
  }
  const fields=el('contact-form').elements;
  el('budget30').innerHTML=fields.budget.innerHTML;
  el('time30').innerHTML=fields.timing.innerHTML;
  const memory=[];
  const route=el('route32');
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();el('talk30').requestSubmit()}
  });
  if(el('contact-form').dataset.local==='yes'){
    fetch('/api/v3/desk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'notice'})})
      .then(r=>r.ok?r.json():{}).then(({notice})=>{
        if(notice)for(const id of ['remote32','notice32']){el(id).textContent=notice;el(id).hidden=false}
      }).catch(()=>{});
  }
  let reading=false,recognizer,request;
  function line(text,mine=false){
    const entry=document.createElement('p');
    entry.textContent=text;entry.className=mine?'mine30':'';
    log.append(entry);log.scrollTop=log.scrollHeight;
  }
  const mic=el('mic30'), mode=el('mode30');
  let ready='Studio concierge',listening=false,voice=null,meter=null,epoch=0;
  let pulse=0,gold=0,level=0;
  const root=document.documentElement;
  function status(){
    const state=gold>performance.now()?'saved':listening?'listening':voice?'speaking':request?'thinking':'idle';
    if(root.dataset.vibe!==state)root.dataset.vibe=state;
    const caption=({listening:'Listening…',speaking:'Speaking…',thinking:'Thinking…',saved:'Inquiry saved'})[state]||ready;
    if(mode.textContent!==caption)mode.textContent=caption;
    return state;
  }
  function greet(){
    const first=fields.namedItem('name').value.trim().split(/\s+/)[0].slice(0,28);
    const hour=new Date().getHours();
    const hello=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
    const welcome=hello+(first?', '+first:'')+'. I’m V.I.B.E. What would you like to build, and who’s it for?';
    const p=log.firstElementChild;
    if(!p)line(welcome);
    else if(log.childElementCount===1&&!p.classList.contains('mine30')){
      const node=Array.from(p.childNodes).find(n=>n.nodeType===3);
      if(node)node.nodeValue=welcome;
    }
  }
  function release(){
    epoch++;
    if(meter){
      meter.stream.getTracks().forEach(track=>track.stop());
      meter.context.close().catch(()=>{});
      meter=null;
    }
  }
  async function measure(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio||!navigator.mediaDevices?.getUserMedia)return;
    const id=++epoch;
    let stream,context;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==epoch||!dialog.open){stream.getTracks().forEach(track=>track.stop());return}
      context=new Audio();
      const analyser=context.createAnalyser();analyser.fftSize=512;
      context.createMediaStreamSource(stream).connect(analyser);
      meter={context,stream,analyser,samples:new Uint8Array(512)};
      context.resume().catch(()=>{});
    }catch{
      stream?.getTracks().forEach(track=>track.stop());context?.close().catch(()=>{});
    }
  }
  function endMic(){
    listening=false;release();mic.textContent='Speak';mic.setAttribute('aria-pressed','false');status();
  }
  function silence(){
    voice=null;pulse=0;window.speechSynthesis?.cancel();status();
  }
  function read(text){
    const utterance=new SpeechSynthesisUtterance(text);
    voice=utterance;
    utterance.onstart=utterance.onboundary=()=>{
      if(voice===utterance){pulse=performance.now();status()}
    };
    utterance.onerror=utterance.onend=()=>{if(voice===utterance){voice=null;status()}};
    speechSynthesis.speak(utterance);
  }
  function energy(now){
    const state=status();
    let value=0;
    if(state==='listening'){
      value=.3+.17*Math.sin(now*.009);
      if(meter&&meter.context.state==='running'){
        const {samples,analyser}=meter;analyser.getByteTimeDomainData(samples);
        let sum=0;for(const x of samples)sum+=(x-128)**2;
        value=Math.min(1,.08+Math.sqrt(sum/samples.length)/10);
      }
    }else if(state==='speaking'){
      value=.32+.19*Math.sin(now*.019)+.48*Math.exp(-Math.max(0,now-pulse)/130);
    }else if(state==='thinking')value=.48+.17*Math.sin(now*.008);
    else if(state==='saved')value=Math.sin(Math.PI*Math.min(1,(gold-now)/1700));
    else if(document.querySelector('#guideBtn:is(:hover,:focus-visible)'))value=.5;
    level+=(value-level)*.37;
    return {power:level,speed:state==='thinking'?2.85:1+level*1.6,gold:state==='saved'?value:0};
  }
  window.vibeEnergy31=energy;
  const result=el('form-message');
  if(result)new MutationObserver(()=>{
    if(/^(Inquiry received|Test inquiry saved) • /.test(result.textContent)){
      gold=performance.now()+1700;status();setTimeout(status,1750);
    }
  }).observe(result,{childList:true,characterData:true,subtree:true});
  const stop=()=>{recognizer?.abort();endMic();silence()};
  el('guideBtn').addEventListener('click',greet);
  window.addEventListener('pagehide',stop);
  greet();status();

  el('close30').onclick=()=>dialog.close();
  dialog.addEventListener('close',stop);
  el('clear30').onclick=()=>{
    route.hidden=true;request?.abort();stop();memory.length=0;log.replaceChildren();
    for(const id of ['audience30','outcome30','budget30','time30'])el(id).value='';
    input.value='';el('draft30').hidden=true;el('advice').textContent='';
    ready='Studio concierge';greet();status();input.focus();
  };
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech){el('mic30').disabled=true;el('mic30').textContent='Mic unavailable'}
  else{
    recognizer=new Speech();recognizer.lang='en-US';recognizer.interimResults=false;
    recognizer.onstart=()=>{if(!dialog.open||!listening)recognizer.abort()};
    recognizer.onend=endMic;
    recognizer.onresult=e=>{input.value=(input.value+' '+e.results[0][0].transcript).trim().slice(0,800);input.focus()};
    recognizer.onerror=e=>{endMic();if(e.error!=='aborted')el('advice').textContent='Mic unavailable. Check browser permission or type your message.'};
    el('mic30').onclick=()=>{
      silence();
      if(listening){recognizer.stop();endMic();return}
      listening=true;mic.textContent='Stop';mic.setAttribute('aria-pressed','true');status();
      try{recognizer.start();measure()}catch{recognizer.abort();endMic()}
    };
  }
  el('sound30').disabled=!window.speechSynthesis;
  el('sound30').onclick=()=>{
    reading=!reading;el('sound30').setAttribute('aria-pressed',String(reading));
    el('sound30').textContent='Read aloud · '+(reading?'On':'Off');if(!reading)silence();
  };
  el('talk30').onsubmit=async event=>{
    event.preventDefault();
    const text=input.value.trim();
    if(!text||request)return;
    if(el('contact-form').dataset.local!=='yes'){
      el('advice').textContent='Chat needs the Node server. You can still explore services above.';return;
    }
    stop();request=new AbortController();
    const send=dialog.querySelector('.send30');send.disabled=true;mic.disabled=true;
    input.value='';line(text,true);status();
    memory.push({role:'user',content:text});
    try{
      const res=await fetch('/api/v3/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:request.signal,body:JSON.stringify({messages:memory.slice(-16)})});
      const data=await res.json();
      if(request.signal.aborted)return;
      if(!res.ok)throw Error(data.error||'Chat unavailable');
      memory.push({role:'assistant',content:data.answer});
      const name=el('kind').options[data.service-1].text;
      ready=data.mode||'Studio concierge';
      const links={desk:['portal.html','Open project room ↗'],work:['#work','Explore selected work ↓'],schedule:['#contact','Check consultation times ↓']};
      const link=links[data.action];route.hidden=!link;
      if(link){route.href=link[0];route.textContent=link[1];route.onclick=()=>dialog.close()}
      const scope=studio.scope(el('kind').options[data.service-1].value);
      const price=scope.base?'From '+studio.usd(scope.base)+(scope.monthly?' per month':''):'Custom quote';
      line(data.answer+(data.action==='estimate'?' '+price+'.':''));
      if(link||data.action==='info'){resetAction();el('advice').textContent='';if(reading&&dialog.open)read(data.answer);return}
      el('advice').textContent='Suggested service • '+name+' · '+price+(data.extras.length?' · '+data.extras.join(', '):'');
      el('draft30').hidden=false;
      el('onboard30').hidden=false;
      el('outcome30').placeholder=({1:'More inquiries or bookings',2:'Fewer manual tasks',3:'A recognizable visual identity',4:'A faster site',6:'Images for a launch',7:'More views of a campaign',8:'Faster customer responses',9:'A theme for a campaign'})[data.service]||'What would change for your business?';
      const recent=memory.filter(x=>x.role==='user').map(x=>x.content).join(' ');
      const amount=[...recent.matchAll(/(?:budget(?: is| of)? *\$?|\$)([0-9,]+(?:\.[0-9]+)?) *(k)?/ig)].at(-1);
      if(amount&&!el('budget30').value){
        const n=Number(amount[1].replaceAll(',',''))*(amount[2]?1000:1);
        if(n>0)el('budget30').selectedIndex=n<3500?1:n<7500?2:n<15000?3:4;
      }
      if(!el('time30').value)el('time30').selectedIndex=/asap|as soon as|urgent/i.test(recent)?1:/next month|within (1|2|one|two) months?/i.test(recent)?2:/within [3-6] months/i.test(recent)?3:0;
      const apply=()=>{
        pick(data.service);
        if(el('time30').value)el('when').value=el('time30').value;
        for(const box of el('extras').querySelectorAll('input'))if(data.extras.includes(box.value))box.checked=true;
        plan();
      };
      el('choose').onclick=()=>{apply();dialog.close()};
      el('draft30').onclick=()=>{
        apply();el('carry').click();
        const notes=el('contact-form').elements.message;
        if(el('budget30').value)fields.budget.value=el('budget30').value;
        const summary=[memory.filter(x=>x.role==='user').map(x=>x.content).join('\n').slice(0,3200),
          el('audience30').value && 'Audience • '+el('audience30').value,
          el('outcome30').value && 'Goal • '+el('outcome30').value].filter(Boolean).join('\n');
        if(!notes.value.includes(summary))notes.value=[notes.value,summary].filter(Boolean).join('\n');
        dialog.close();location.hash='contact';notes.focus({preventScroll:true});
      };
      if(reading&&dialog.open)read(data.answer+(data.action==='estimate'?' '+price:''));
    }catch(error){
      if(error.name!=='AbortError'){if(memory.at(-1)?.role==='user')memory.pop();if(!input.value)input.value=text;line(error.message);ready='Retry or explore services';}
    }finally{send.disabled=false;mic.disabled=!Speech;request=null;status()}
  };
  function resetAction(){
    el('choose').onclick=()=>dialog.close();el('draft30').hidden=true;el('onboard30').hidden=true;
  }
  el('goals').addEventListener('click',resetAction);
  el('clear30').addEventListener('click',resetAction);
})();




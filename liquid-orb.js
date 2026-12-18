// DCENTRIC | shared procedural V.I.B.E. surface, no image downloads
(() => {
  if(document.getElementById('liquid303')) return;
  const css=document.createElement('style');
  css.id='liquid303';
  css.textContent=`
  .liveOrb.liveOrb,#chat30 .liveOrb {
    position:relative;display:block;overflow:visible;isolation:isolate;
    aspect-ratio:1;border-radius:50%;background:transparent;
    box-shadow:none;filter:drop-shadow(0 2px 5px #00252e66) drop-shadow(0 0 6px #42d8dc55);
    container-type:inline-size;pointer-events:none;
  }
  .liveOrb::before {content:"";position:absolute;inset:2%;border-radius:50%;
    background:radial-gradient(circle at 76% 35%,white,transparent 4%),radial-gradient(#000 35%,#011d22 49%,#177481 60%,#aff 71%);
    animation:tealIdle 3s ease-in-out infinite alternate}
  .liveOrb.painted::before,.liveOrb img,#chat30 p:not(.mine30)::before {display:none!important}
  @keyframes tealIdle {to {transform:rotate(26deg) scale(.95);filter:brightness(1.3)}}
  .liveOrb canvas.vibeSurface {position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;pointer-events:none}
  #guideBtn .liveOrb::after,.vHead .liveOrb::after,.orbLink .liveOrb::after {
    content:"V.I.B.E.";position:absolute;inset:0;display:grid;place-items:center;color:white;
    font:700 11px/1 Arial,sans-serif;font-size:18cqi;letter-spacing:.01em;text-shadow:0 1px 3px black;
  }
  #chat30 p:not(.mine30)>.liveOrb {position:absolute;top:6px;left:-36px;width:29px;height:29px}
  #guideBtn:hover .liveOrb {filter:drop-shadow(0 0 10px #68ffff)}
  @media(prefers-reduced-motion:reduce){.liveOrb::before{animation:none}}
  `;
  document.head.append(css);
  const N=112, buffer=document.createElement('canvas');
  buffer.width=buffer.height=N;
  const ctx=buffer.getContext('2d');
  if(!ctx)return;
  const pixels=ctx.createImageData(N,N);
  const field=new Float32Array(65536);
  let seed=303;
  for(let i=0;i<field.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    field[i]=seed/4294967296-.5;
  }
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y),a=(j&255)<<8,b=((j+1)&255)<<8,l=i&255,r=(i+1)&255;
    let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
    return (1-v)*(field[a+l]*(1-u)+field[a+r]*u)+v*(field[b+l]*(1-u)+field[b+r]*u);
  }
  function flow(x,y){
    return noise(x,y)+.52*noise(1.7*x+y,1.7*y-x)+.25*noise(4*x,4*y)+.125*noise(8*x,8*y);
  }
  function render(data,t){
    const sx=.52+.055*Math.sin(t),sy=-.31+.04*Math.cos(t*.8);
    for(let k=0;k<N*N;k++){
      const x=((k%N)+.5-N/2)/(N*.48),y=((k/N|0)+.5-N/2)/(N*.48);
      const r=Math.sqrt(x*x+y*y),i=k*4;
      if(r>1.035){data[i+3]=0;continue}
      const z=Math.sqrt(Math.max(0,1-r*r)),u=3*x+.72*z,v=3*y-.6*z;
      const a=flow(u+t*.46,v-t*.28),b=flow(v+7+t*.32,u+4+t*.38);
      const w=flow(u*1.46+1.55*a-t*.41,v*1.46+1.6*b+t*.52);
      const d=r+.031*a+.021*b+.009*w;
      data[i+3]=255*Math.min(1,Math.max(0,(1-d)*68+.5));
      const q=Math.max(0,(d-.36+.18*w+.105*a)/.64);
      const light=Math.min(1.15,q*q*(.94-.17*x+.095*y)+Math.max(0,d-.94)*2.3);
      const h=(x-sx+.022*w)**2+(y-sy+.018*a)**2;
      const shine=275/(1+2100*h)+55/(1+160*h);
      data[i]=1+155*light*light+shine;
      data[i+1]=3+227*light+shine;
      data[i+2]=6+231*light+shine;
    }
  }
  const targets=new Map(), active=new Set();
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries) e.isIntersecting?active.add(e.target):active.delete(e.target);
    draw();
  });
  function scan(){
    for(const p of document.querySelectorAll('#chat30 p:not(.mine30)')){
      if(p.querySelector('.liveOrb'))continue;
      const icon=document.createElement('span');
      icon.className='liveOrb';icon.setAttribute('aria-hidden','true');p.prepend(icon);
    }
    for(const host of document.querySelectorAll('.liveOrb')){
      if(targets.has(host))continue;
      host.classList.remove('painted');
      const c=document.createElement('canvas');c.width=c.height=N;c.className='vibeSurface';
      const target=c.getContext('2d');if(!target)continue;
      host.replaceChildren(c);targets.set(host,target);observer.observe(host);
    }
    for(const host of targets.keys())if(!host.isConnected){
      observer.unobserve(host);targets.delete(host);active.delete(host);
    }
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let t=0,last=0;
  function draw(){
    if(!active.size||document.hidden)return;
    render(pixels.data,t);ctx.putImageData(pixels,0,0);
    for(const host of active){
      const target=targets.get(host);if(!target)continue;
      target.clearRect(0,0,N,N);target.drawImage(buffer,0,0);
      if(!host.classList.contains('painted'))host.classList.add('painted');
    }
  }
  function tick(now){
    if(now-last>=40){
      if(!reduced.matches&&active.size){
        t+=Math.min(80,now-last)*(.001+(document.querySelector('#guideBtn:hover')? .001:0));
        draw();
      }
      last=now;
    }
    requestAnimationFrame(tick);
  }
  scan();
  const changes=new MutationObserver(scan);
  for(const area of document.querySelectorAll('#chat30,#previewArt'))changes.observe(area,{childList:true});
  document.addEventListener('visibilitychange',draw);
  requestAnimationFrame(tick);
})();




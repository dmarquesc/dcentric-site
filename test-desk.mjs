// End-to-end on loopback. No vendor calls, email, payments or persistent data.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
const owner=randomBytes(32).toString('hex');
const api='http://127.0.0.1:18830/api/';
const origin='https://example.org';
const setup=`
let ref;
const clock=Date.now;
let offset=0;
Date.now=()=>clock()+offset;
globalThis.fetch=async(url,init)=>{
 if(url.endsWith('/api/chat')){
   if(init.body.includes('advanceClock'))offset=49*3600000;
   if(init.body.includes('unavailable'))throw Error();
   return {ok:true,json:async()=>({message:{content:JSON.stringify({answer:'Build a booking site.',service:1})}})};
 }
 if(!url.startsWith('https://api.stripe.com/v1/checkout/sessions'))throw Error();
 const create=init.method==='POST';
 if(create){
    if(init.body.get('line_items[0][price_data][unit_amount]')!=='65000')throw Error();
    ref=init.body.get('client_reference_id');
 }
 return {ok:true,json:async()=>({id:'cs_test_mock',amount_total:65000,currency:'usd',livemode:false,client_reference_id:ref,payment_status:create?'unpaid':'paid',url:'https://checkout.stripe.com/mock'})};
};
await import('./server.mjs');`;
const child=spawn(process.execPath,['--input-type=module','-e',setup],{env:{...process.env,PORT:'18830',STUDIO_DB:'file::memory:',HOSTED:'yes',APP_ORIGIN:origin,STUDIO_KEY:owner,STRIPE_TEST_KEY:'sk_test_fake',SEND_EMAIL:'no',PUBLIC_INTAKE:'no',SLOTS:'',OLLAMA_URL:'http://localhost:11434'},stdio:['ignore','pipe','inherit']});
async function call(path,body={},key='',expected=200,site=origin){
 const res=await fetch(api+path,{method:'POST',headers:{Origin:site,'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)});
 const data=await res.json();assert.equal(res.status,expected,path+' '+JSON.stringify(data));return data;
}
try{
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Startup failed')})]);
 const user={email:'test@example.org',password:randomBytes(20).toString('hex')};
 const chat=content=>call('v3/chat',{messages:[{role:'user',content}]});
 assert((await chat('booking site')).mode.includes('Ollama'));
 const fallback=await chat('unavailable. I need a website with booking and payments');
 assert.equal(fallback.mode,'Service guide');assert.equal(fallback.service,1);assert.equal(fallback.extras.length,2);
 await call('v3/list',{},owner,403,'https://other.example.org');
 for(const email of [user.email,'another@example.org'])await call('inquiry',{name:'Sam',email,message:'Test',consent:'on',service:'Photography'},'',201);
 const rows=await call('v3/list',{},owner);assert.equal(rows.length,2);
 const {code}=await call('v3/invite',{id:1},owner);
 await call('v3/activate',{...user,code,email:'another@example.org'},'',403);
 const {key}=await call('v3/activate',{...user,code});
 await call('v3/activate',{...user,code},'',403);
 await call('v3/login',{...user,password:'bad-password-42'},'',403);
 const desk=(k,action,body={},status=200)=>call('v3/desk',{action,...body},k,status);
 const other={email:'another@example.org',password:randomBytes(18).toString('hex')};
 const second=(await call('v3/activate',{...other,code:(await call('v3/invite',{id:2},owner)).code})).key;
 const emp=await desk(owner,'employee',{name:'Alex'});
 const emp2=await desk(owner,'employee',{name:'Jordan'});
 const data=Buffer.alloc(3*1024*1024,65).toString('base64');
 const {id}=await desk(owner,'create',{title:'Test',kind:'Contract',job:1,filename:'test.txt',file:data,body:'Demo'});
 await desk('','read',{id},403);
 await desk(key,'read',{id},403);
 await desk(owner,'share',{id,audience:'client'});
 assert.equal((await desk(key,'download',{id})).file.length,data.length);
 await desk(second,'read',{id},403);
 await desk(second,'download',{id},403);
 await desk(emp.secret,'read',{id},403);
 await desk(key,'share',{id,audience:'team'},403);
 await desk(key,'review',{id});
 assert.equal((await desk(owner,'home')).docs[0].reviews.length,1);
 await desk(owner,'share',{id,audience:'staff:'+emp.id});
 await desk(key,'download',{id},403);
 await desk(emp.secret,'review',{id});
 await desk(emp2.secret,'read',{id},403);
 await desk(emp.secret,'employee',{name:'John'},403);
 await desk(owner,'disable',{employee:emp.id});
 await desk(emp.secret,'download',{id},403);
 await desk(emp.secret,'home',{},403);
 const renewed=await desk(owner,'renew',{employee:emp.id});
 await desk(emp.secret,'home',{},403);
 await desk(renewed.secret,'read',{id});
 await desk(key,'create',{kind:'Request',job:2,title:'wrong',body:'demo'},403);
 const req=await desk(key,'create',{kind:'Request',job:1,title:'Question',body:'demo'});
 await desk(second,'reply',{id:req.id,message:'no'},403);
 await desk(owner,'reply',{id:req.id,message:'Studio response'});
 assert.equal((await desk(key,'read',req)).replies[0].body,'Studio response');
 await desk(owner,'resolve',req);
 assert.equal((await desk(key,'read',req)).closed,1);
 await desk(owner,'remote',{notice:'Remote hours'});
 assert.equal((await desk('','notice')).notice,'Remote hours');
 await desk(key,'remote',{notice:'test'},403);
 await desk(owner,'create',{title:'Invalid',kind:'Memo',filename:'bad.pdf',file:'YQ=='},400);
 const bar=await call('v3/chat',{messages:['I own a barbershop','from scratch','how much?'].map(content=>({role:'user',content}))});
 assert.equal(bar.service,1);assert.equal(bar.action,'estimate');assert(bar.extras.includes('Online booking'));
 assert.equal((await chat('Where is my invoice?')).action,'desk');
 assert((await chat('Who is your founder?')).answer.includes('Coleman'));
 console.log('PASS: role isolation, private files, 3 MB round trip, revocation, client replies, remote notice, conversational handoff');
 const list=await call('v3/list',{},key);assert.equal(list.length,1);assert.equal(list[0].id,1);assert(!list[0].brief);
 await call('v3/invoice',{id:1,cents:1},owner,400);
 await call('v3/invoice',{id:1,cents:65000},key,403);
 await call('v3/invoice',{id:1,cents:65000},owner);
 await call('v3/checkout',{id:2},key,403);
 assert.equal((await call('v3/checkout',{id:1,cents:5},key)).url,'https://checkout.stripe.com/mock');
 assert((await call('v3/verify',{id:1},key)).paid);
 assert((await call('v3/list',{},key))[0].billing.paid);
 await call('v3/logout',{},key);
 await call('v3/list',{},key,403);
 const login=await call('v3/login',user);
 await call('v3/revoke',{id:1},owner);
 assert.equal((await call('v3/list',{},login.key)).length,0);
 await call('v3/verify',{id:1},login.key,403);
 const late=await call('v3/invite',{id:1},owner);
 await chat('advanceClock');
 await call('v3/activate',{...user,code:late.code},'',403);
 console.log('PASS • simulated Ollama and Stripe, fallback, owner, accounts, isolation, billing, logout, revocation');
}finally{if(child.exitCode===null){child.kill();await once(child,'exit')}}




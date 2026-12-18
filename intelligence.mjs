import {makeDesk} from './desk.mjs';
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const token=()=>randomBytes(32).toString('hex');
const hash=s=>createHash('sha256').update(s).digest('hex');
const env=process.env;
export const hosted=env.HOSTED==='yes';
const origin=env.APP_ORIGIN||'http://127.0.0.1:'+(env.PORT||8080);
const stripe=env.STRIPE_TEST_KEY;
if(stripe&&!stripe.startsWith('sk_test_'))throw Error('Only Stripe test keys are accepted');
if(hosted&&(!env.STUDIO_KEY||!env.STUDIO_DB||env.STUDIO_DB===':memory:'||!origin.startsWith('https://')||new URL(origin).origin!==origin||env.PUBLIC_INTAKE==='yes'))throw Error('Set STUDIO_KEY, persistent STUDIO_DB and HTTPS APP_ORIGIN. Disable PUBLIC_INTAKE.');
const catalog=['Website design','Web app','Brand identity','Website care','Discovery','Photography','Video production','AI integration','Music production'];
const keywords=[/website|online store|landing page|ecommerce|site|booking/i,/dashboard|web app|workflow|portal|software|inventory/i,/logo|identity|branding/i,/maintenance|slow site|fix my|site care|existing website/i,/^$/,/photo|headshot|portrait/i,/video|commercial|film/i,/\bai\b|chatbot|assistant/i,/music|song|beat|soundtrack/i];
export async function advise(messages){
 const turns=messages.filter(x=>x.role==='user').map(x=>x.content.trim());
 const last=turns.at(-1)||'',text=turns.join(' ');
 const focus=turns.slice().reverse().find(x=>/web app|new website|build a site|switch to|instead|actually|from scratch/i.test(x));
 const shop=/barber|salon|spa\b/i.test(text);
 const selected=turns.slice().reverse().map(x=>[3,1,7,6,5,8,2,0].find(i=>keywords[i].test(x))).find(i=>i!==undefined);
 const service=focus&&/from scratch|new website|build a site/i.test(focus)&&shop?1:(selected??(shop?0:4))+1;
 const suggestions=['Online booking','Payments','Customer login','Original photography','Custom animation','AI assistant'];
 const extras=suggestions.filter((_,i)=>[/book|schedule|appointment/i,/pay|checkout|store/i,/login|account|portal/i,/photo|portrait/i,/animat|motion/i,/assistant|chatbot/i][i].test(text));
 if(shop&&service===1&&!extras.includes('Online booking')&&!/no booking/i.test(text))extras.push('Online booking');
 const guide=(answer,action='plan')=>({mode:'Service guide',service,extras,answer,action});
 if(/who (founded|created|owns|runs|built)|founder|ceo|d.marques/i.test(last))return guide('D’Marques Coleman is the founder and CEO of DCENTRIC in Dallas–Fort Worth. His work brings web development, photography, film and music together. Want to see his work?','work');
 if(/who are you|what (is|does) v\.?i\.?b\.?e/i.test(last))return guide('I’m V.I.B.E., DCENTRIC’s studio concierge. I can help you choose a service, start a brief or find your project room. What would you like to do?','info');
 if(/(project|order) status|my (invoice|contract|file|project|account)|employee|sign in|upload|refund|dispute|real person|talk to (a )?human/i.test(last))return guide('Sign in to your project room to check updates, review files or leave a request for the studio. For a new inquiry, use the contact form. Please keep private information out of this chat.','desk');
 if(/portfolio|examples|selected work|repairiq/i.test(last))return guide('Selected work includes V.I.B.E., RepairIQ and the DCENTRIC studio film. Which type of project would you like to explore?','work');
 if(/where are you|located|what (do you|does dcentric) (offer|do)|your services|about dcentric/i.test(last))return guide('DCENTRIC is a Dallas–Fort Worth creative studio. We build websites, web apps and AI tools, and create brand identities, photography, films and original music. What would success look like for you?','info');
 if(/^(hi|hey|hello|good (morning|afternoon|evening))[!. ]*$/i.test(last))return guide('Welcome to DCENTRIC. Are you starting a new project or checking on one already underway?','info');
 if(/consultation|schedule a (call|meeting)|book (a call|with you)|available times/i.test(last))return guide('Choose a consultation time in the inquiry form if an opening is listed. Review your details and submit the form to request it. Nothing is reserved by this chat.','schedule');
 if(/how much|cost|pricing|price|estimate|quote|budget/i.test(last)||/^yes/i.test(last)&&/estimate/i.test(messages.at(-2)?.content||''))return guide(service===5?'Which service would you like an estimate for? We can start with a website, an app, branding or creative production.':'For '+catalog[service-1]+', see the planning estimate below. Extras need a separate review. What deadline are you working toward?',service===5?'info':'estimate');
 if(shop&&service===1)return guide(/from scratch|new site|don.t have|no website|starting fresh/i.test(text)?'I’d start with a mobile website, a gallery of your work, a map and a booking button. Do you already use a booking service, or would you like a preliminary estimate?':turns.length===1?'Let’s help local customers find you, see your work and book a chair. Do you have a website already, or are we starting from scratch?':'A focused booking page can help customers choose a service and time. Which booking system do you use today?');
 const questions=['What should visitors do first?','Which manual step should the app replace?','Where will the identity be used first?','What is going wrong on your current site?','Who are you trying to reach?','Where will the images appear?','Where will the video play?','What question should your assistant handle first?','What mood should the track create?'];
 const next=['When would you like to launch?','What budget range should we plan around?','Would you like to review a brief or check consultation times?'];
 const fallback=guide((service===5?'We can start with a short discovery brief.':'I’d start with '+catalog[service-1]+'. ')+(turns.length===1?questions[service-1]:next[Math.min(2,turns.length-2)]));
 try{
  const res=await fetch((env.OLLAMA_URL||'http://127.0.0.1:11434')+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(35000),body:JSON.stringify({
   model:env.OLLAMA_MODEL||'phi3:mini',stream:false,format:'json',options:{temperature:0.25,num_predict:190},
   messages:[{role:'system',content:'You are V.I.B.E., the DCENTRIC studio concierge founded by D’Marques Coleman. You serve Dallas–Fort Worth. Use prior answers to avoid repeated questions. Sound warm, direct and practical. Help a customer choose a creative service. Return JSON {"service":1,"answer":"..."} using the most appropriate service number from '+catalog.map((s,i)=>(i+1)+' '+s).join(', ')+'. Give a concise helpful answer and one relevant follow-up in 55 words or less. Never quote rates, commit dates, solicit private information or claim you performed actions. You only give guidance.'},...messages]
  })});
  if(!res.ok)throw Error();
  const result=JSON.parse((await res.json()).message.content);
  if(!Number.isInteger(result.service)||!catalog[result.service-1]||typeof result.answer!=='string'||!result.answer.trim())throw Error();
  return {mode:'V.I.B.E. · Ollama',service:result.service,extras,answer:result.answer.slice(0,700)};
 }catch{return fallback}
}
async function payment(path,params,id){
 const response=await fetch('https://api.stripe.com/v1/checkout/sessions'+path,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+stripe,...(params?{'Idempotency-Key':'dc-'+id}:{})},body:params?new URLSearchParams(params):undefined,signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('Checkout unavailable');
 const item=await response.json();
 if(item.livemode!==false)throw Error();
 return item;
}
export function platform(db,owner){
 db.exec(`
 CREATE TABLE IF NOT EXISTS accounts(email TEXT PRIMARY KEY,salt TEXT,digest TEXT);
 CREATE TABLE IF NOT EXISTS grants(job INTEGER PRIMARY KEY,email TEXT,code TEXT UNIQUE,expires INTEGER,active INTEGER);
 CREATE TABLE IF NOT EXISTS invoices(job INTEGER PRIMARY KEY,cents INTEGER,reference TEXT UNIQUE,session TEXT,paid INTEGER DEFAULT 0);
 `);
 const desk=makeDesk(db);
 const sessions=new Map(),limits=new Map();
 const clientKey=k=>k&&sessions.has(hash(k));
 let thinking=false;
 const job=id=>db.prepare('SELECT * FROM jobs WHERE id=?').get(id);
 const invoice=id=>db.prepare('SELECT cents,paid,session,reference FROM invoices WHERE job=?').get(id);
 const put=(sql,...args)=>db.prepare(sql).run(...args);
 function details(id){
   const bill=invoice(id);
   return {billing:bill?{cents:bill.cents,paid:Boolean(bill.paid),started:!!bill.session}:null,checkout:!!stripe,access:db.prepare('SELECT active,expires FROM grants WHERE job=?').get(id)||null};
 }
 const session=email=>{const key=token();sessions.set(hash(key),{email,expires:Date.now()+3600000});return key};
 const allowed=(id,email)=>db.prepare('SELECT job FROM grants WHERE job=? AND active=1 AND email=?').get(id,email);
 return async function route(path,b,key,reply,ip){
  if(!path.startsWith('/api/v3/'))return false;
  const done=(status,value)=>{reply(status,value);return true};
  const ok=x=>done(200,x),fail=()=>done(403,{error:'Access denied. Verify your details or sign in again.'});
  const op=path.slice(8),admin=key===owner;
  const now=Date.now();
  for(const [k,x] of sessions)if(x.expires<now)sessions.delete(k);
  for(const [k,x] of limits)if(x.until<now)limits.delete(k);
  if(['chat','activate','login'].includes(op)||op==='desk'&&!clientKey(key)&&b.action!=='notice'&&!admin){
    const bucket=op+ip, entry=limits.get(bucket)||{until:now+60000,n:0};
    limits.set(bucket,entry);
    if(++entry.n>(op==='desk'?100:15))return done(429,{error:'Wait one minute before trying again.'});
  }
  if(op==='chat'){
   if(!Array.isArray(b.messages)||!b.messages.length||b.messages.at(-1)?.role!=='user'||b.messages.length>16||b.messages.some(m=>!['assistant','user'].includes(m?.role)||typeof m?.content!=='string'||m.content.length>900))return done(400,{error:'Shorten your message.'});
   if(thinking)return done(429,{error:'V.I.B.E. is busy. Try again shortly.'});
   thinking=true;
   try{return ok(await advise(b.messages.map(({role,content})=>({role,content}))))}finally{thinking=false}
  }
  if(op==='activate'||op==='login'){
   if(typeof b.email!=='string'||typeof b.password!=='string'||b.password.length<12||b.password.length>128)return fail();
   const email=b.email.trim().toLowerCase();
   const account=db.prepare('SELECT * FROM accounts WHERE email=?').get(email);
   const salt=account?.salt||token();
   const digest=await derive(b.password,salt,64,{N:32768,r:8,p:2,maxmem:67108864});
   if(account&&!timingSafeEqual(digest,Buffer.from(account.digest,'hex')))return fail();
   if(op==='activate'){
    const code=hash(String(b.code));
    const invite=db.prepare('SELECT * FROM grants WHERE email=? AND code=? AND expires>?').get(email,code,Date.now());
    if(!invite)return fail();
    if(!account)put('INSERT INTO accounts VALUES(?,?,?)',email,salt,digest.toString('hex'));
    put('UPDATE grants SET active=1,code=NULL WHERE job=?',invite.job);
   }else if(!account)return fail();
   return ok({key:session(email)});
  }
  const client=sessions.get(hash(key||''));
  if(op==='desk')return desk(b,key,admin,client,done);
  if(!admin&&!client)return fail();
  if(op==='logout'){sessions.delete(hash(key));return ok({ok:true})}
  if(op==='list'){
   if(admin)return ok(db.prepare('SELECT * FROM jobs ORDER BY id DESC').all().map(({token,...r})=>({...r,...details(r.id)})));
   return ok(db.prepare('SELECT j.id,j.stage,j.note,j.brief FROM jobs j JOIN grants g ON j.id=g.job WHERE g.active=1 AND g.email=?').all(client.email).map(r=>({id:r.id,stage:r.stage,note:r.note,service:JSON.parse(r.brief).service||'Studio project',...details(r.id)})));
  }
  if(!Number.isSafeInteger(b.id)||!job(b.id)||(!admin&&!allowed(b.id,client.email)))return fail();
  const id=b.id;
  if(!admin&&!['checkout','verify'].includes(op))return fail();
  if(admin&&op==='invite'){
   const email=JSON.parse(job(id).brief).email.trim().toLowerCase();
   const code=token();
   put('INSERT OR REPLACE INTO grants VALUES(?,?,?,?,0)',id,email,hash(code),now+48*3600000);
   put('UPDATE jobs SET token=NULL WHERE id=?',id);
   return ok({code,email});
  }
  if(admin&&op==='revoke'){
   put('DELETE FROM grants WHERE job=?',id);put('UPDATE jobs SET token=NULL WHERE id=?',id);
   return ok({ok:true});
  }
  if(admin&&op==='invoice'){
    if(!Number.isInteger(b.cents)||b.cents<100||b.cents>99999999)return done(400,{error:'Enter $1 to $999,999.99.'});
    if(invoice(id)?.session)return done(409,{error:'Checkout already started.'});
    put('INSERT OR REPLACE INTO invoices(job,cents,reference) VALUES(?,?,?)',id,b.cents,token());
    return ok(details(id));
  }
  const bill=invoice(id);
  if(!stripe||!bill||!['checkout','verify'].includes(op))return done(409,{error:'Stripe test checkout is not configured or no invoice exists.'});
  try{
   if(bill.paid)return ok({paid:true});
   let item;
   if(bill.session){
    item=await payment('/'+encodeURIComponent(bill.session));
   }else{
    if(op!=='checkout'||admin)return fail();
    const home=origin+'/portal.html';
    item=await payment('',{mode:'payment',success_url:home+'?return=check',cancel_url:home+'?return=cancel',client_reference_id:bill.reference,'line_items[0][price_data][currency]':'usd','line_items[0][price_data][unit_amount]':bill.cents,'line_items[0][price_data][product_data][name]':'DCENTRIC test invoice #'+id,'line_items[0][quantity]':'1'},bill.reference);
   }
   if(item.amount_total!==bill.cents||item.currency!=='usd'||item.client_reference_id!==bill.reference||!item.id||bill.session&&bill.session!==item.id)throw Error();
   if(invoice(id)?.reference!==bill.reference)throw Error();
   if(item.status==='expired'){
     put('UPDATE invoices SET session=NULL,reference=? WHERE job=?',token(),id);
     return done(409,{error:'Session expired. Start a new checkout.'});
   }
   const paid=item.payment_status==='paid';
   put('UPDATE invoices SET session=?,paid=? WHERE job=?',item.id,paid?1:0,id);
   return ok({paid,url:!admin&&!paid&&item.url?.startsWith('https://checkout.stripe.com/')?item.url:undefined});
  }catch{return done(502,{error:'Could not verify Stripe test checkout. Try again later.'})}
 };
}




import {randomUUID} from 'node:crypto';
const env=process.env;
const live=env.SEND_EMAIL==='yes';
export const published=env.PUBLIC_INTAKE==='yes';
const allowed=env.SITE_ORIGIN;
if(published && (!live || !allowed || !/^https:\/\//.test(allowed) || new URL(allowed).origin!==allowed || !env.STUDIO_DB || env.STUDIO_DB===':memory:')) throw Error('Public intake needs HTTPS SITE_ORIGIN, persistent STUDIO_DB and SEND_EMAIL=yes');
if(live && (!env.RESEND_API_KEY || !env.MAIL_FROM || !env.STUDIO_EMAIL))throw Error('Missing email settings');
const minute=60000;
const schedule=()=> {
  const times=(env.SLOTS||'').split(',').map(x=>x.trim()).filter(Boolean);
  if(!times.length && !published && !live && env.HOSTED!=='yes'){
    const day=new Date();
    day.setUTCDate(day.getUTCDate()+2);
    while([0,6].includes(day.getUTCDay()))day.setUTCDate(day.getUTCDate()+1);
    return [16,18,20].map(h=>new Date(day.setUTCHours(h,0,0,0)).toISOString());
  }
  const list=times.map(x=>{
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?(Z|[+-]\d\d:\d\d)$/.test(x))throw Error('SLOTS require ISO dates with offset');
    return new Date(x).toISOString();
  }).sort();
  if(list.some((x,i)=>i && Date.parse(x)-Date.parse(list[i-1])<30*minute))throw Error('Overlapping slots');
  return list;
};
const times=schedule();
const format=slot=>new Date(slot).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'full',timeStyle:'short'})+' Central';
export function setup(db){
 db.exec(`CREATE TABLE IF NOT EXISTS receipts(ref TEXT PRIMARY KEY,job INTEGER UNIQUE,slot TEXT UNIQUE,email TEXT,request TEXT UNIQUE,created INTEGER);
 CREATE TABLE IF NOT EXISTS outbox(ref TEXT,recipient TEXT,payload TEXT,status TEXT,PRIMARY KEY(ref,recipient));`);
 const available=()=>times.filter(t=>Date.parse(t)>Date.now()+30*minute && !db.prepare('SELECT 1 FROM receipts WHERE slot=?').get(t));
 const preview=()=>db.prepare("SELECT ref,recipient,status,payload FROM outbox ORDER BY rowid DESC LIMIT 80").all();
 const rates=new Map();
 async function send(ref,recipient,payload){
   try{
     const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':ref+'-'+recipient},body:payload,signal:AbortSignal.timeout(8000)});
     if(!response.ok)throw Error();
     db.prepare("UPDATE outbox SET status='accepted' WHERE ref=? AND recipient=?").run(ref,recipient);
   }catch{db.prepare("UPDATE outbox SET status='failed' WHERE ref=? AND recipient=?").run(ref,recipient)}
 }
 async function deliver(ref){
   if(!live)return;
   const pending=db.prepare("SELECT * FROM outbox WHERE ref=? AND status IN ('queued','failed')").all(ref);
   await Promise.all(pending.map(m=>send(ref,m.recipient,m.payload)));
 }
 function receive(body,reply,ip){
   if(!body || typeof body!=='object')return reply(400,{});
   const fields=['name','company','email','service','budget','timing','message','slot','consent'];
   const data=Object.fromEntries(fields.map(k=>[k,typeof body[k]==='string'?body[k].trim():'']));
   data.email=data.email.toLowerCase();
   if(body.website || !data.name || !data.message || data.consent!=='on' || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(data.email) || fields.some(k=>data[k].length>(k==='message'?6000:254)))return reply(400,{error:'Check your name, email, message and consent.'});
   const request=typeof body.requestId==="string" && /^[a-zA-Z0-9-]{16,80}$/.test(body.requestId||'')?body.requestId:randomUUID();
   const prior=db.prepare('SELECT ref,slot,email FROM receipts WHERE request=?').get(request);
   if(prior)return prior.email===data.email?reply(200,{ok:true,ref:prior.ref,slot:prior.slot,live}):reply(409,{});
   const now=Date.now();
   if(published||env.HOSTED==='yes'){
     for(const [k,v] of rates)if(v.until<now)rates.delete(k);
     const count=rates.get(ip)||{n:0,until:now+minute};
     rates.set(ip,count);
     if(++count.n>20 || db.prepare('SELECT count(*) AS n FROM receipts WHERE email=? AND created>?').get(data.email,now-3600000).n>=3)return reply(429,{error:'Please wait before submitting again.'});
   }
   const slot=data.slot||null;
   const ref='DC-'+randomUUID().slice(0,8).toUpperCase();
   const conflict=()=>reply(409,{error:'That time is unavailable. Please select another time.'});
   db.exec('BEGIN IMMEDIATE');
   try{
    if(slot&&!available().includes(slot)){db.exec('ROLLBACK');return conflict()}
    const job=db.prepare('INSERT INTO jobs(brief) VALUES(?)').run(JSON.stringify({...data,reference:ref})).lastInsertRowid;
    db.prepare('INSERT INTO receipts VALUES(?,?,?,?,?,?)').run(ref,job,slot,data.email,request,now);
    const appointment=slot?'30-minute consultation reserved for '+format(slot)+'. We will follow up with meeting details.':'No appointment was booked.';
    const store=(recipient,to,subject,text,reply_to)=>db.prepare('INSERT INTO outbox VALUES(?,?,?,?)').run(ref,recipient,JSON.stringify({from:env.MAIL_FROM||'studio@example.com',to:[to],subject,text,reply_to}),live?'queued':'preview');
    store('studio',env.STUDIO_EMAIL||'studio@example.com','New DCENTRIC inquiry · '+ref,appointment+'\n\n'+Object.entries(data).filter(([,v])=>v).map(([k,v])=>k+' • '+v).join('\n'),data.email);
    store('client',data.email,'DCENTRIC | Inquiry received · '+ref,'Thank you for reaching out to DCENTRIC. Your project reference is '+ref+'.\n\n'+appointment+'\n\nWe will review your brief and follow up by email. Reply here for changes.\n\nD’Marques Coleman\nDCENTRIC LLC',env.STUDIO_EMAIL||'studio@example.com');
    db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e}
   reply(201,{ok:true,ref,slot,live});
   void deliver(ref);
 }
 return {receive,available,preview,deliver,live,allowed};
}




// Private desk routes. File bytes never go in the site's public media folder.
import {randomBytes,createHash} from 'node:crypto';
const digest=v=>createHash('sha256').update(v).digest('hex');
const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
const kinds=['Contract','Invoice','Memo','Legal document','Customer file','Proposal','Procedure','Request','Update'];
export function makeDesk(db){
 db.exec(`
 CREATE TABLE IF NOT EXISTS team32(id INTEGER PRIMARY KEY,name TEXT NOT NULL,secret TEXT UNIQUE,expires INTEGER);
 CREATE TABLE IF NOT EXISTS desk32(id INTEGER PRIMARY KEY,job INTEGER,kind TEXT,title TEXT,body TEXT,audience TEXT,author TEXT,filename TEXT,bytes BLOB,created TEXT DEFAULT CURRENT_TIMESTAMP,closed INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS review32(doc INTEGER,person TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(doc,person));
 CREATE TABLE IF NOT EXISTS mode32(id INTEGER PRIMARY KEY,notice TEXT);
 CREATE TABLE IF NOT EXISTS replies32(id INTEGER PRIMARY KEY,doc INTEGER,actor TEXT,body TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS audit32(id INTEGER PRIMARY KEY,actor TEXT,action TEXT,doc INTEGER,at TEXT DEFAULT CURRENT_TIMESTAMP);
 `);
 const one=(q,...a)=>db.prepare(q).get(...a),all=(q,...a)=>db.prepare(q).all(...a),run=(q,...a)=>db.prepare(q).run(...a);
 const notice=()=>one('SELECT notice FROM mode32 WHERE id=1')?.notice||'';
 return function desk(b,key,admin,client,done){
  const ok=x=>done(200,x),bad=error=>done(400,{error}),deny=()=>done(403,{error:'Access unavailable. Check the account or key.'});
  if(b.action==='notice')return ok({notice:notice()});
  const staff=!admin&&!client&&key?one('SELECT id,name FROM team32 WHERE secret=? AND expires>?',digest(key),Date.now()):null;
  if(!admin&&!client&&!staff)return deny();
  const role=admin?'owner':staff?'employee':'client',actor=admin?'Studio':staff?'Employee '+staff.id:'Client';
  const audit=(action,id=0)=>run('INSERT INTO audit32(actor,action,doc) VALUES(?,?,?)',actor,action,id);
  const jobs=admin?all('SELECT id,brief,stage,note FROM jobs ORDER BY id DESC').map(j=>{const p=JSON.parse(j.brief);return {id:j.id,name:p.name,service:p.service,ref:p.reference,stage:j.stage,note:j.note}}):staff?[]:
   all('SELECT j.id,j.stage,j.note,j.brief FROM jobs j JOIN grants g ON g.job=j.id WHERE g.email=? AND g.active=1',client.email).map(({brief,...j})=>({...j,service:JSON.parse(brief).service}));
  const has=id=>jobs.some(j=>j.id===id);
  const can=d=>d&&(admin||(staff?d.audience==='team'||d.audience==='staff:'+staff.id:d.audience==='client'&&has(d.job)));
  const meta='id,job,kind,title,audience,author,created,closed,filename,length(bytes) AS size';
  const doc=Number.isSafeInteger(b.id)?one('SELECT '+meta+' FROM desk32 WHERE id=?',b.id):null;
  if(b.action==='home'){
   const docs=all('SELECT '+meta+' FROM desk32 ORDER BY id DESC').filter(can);
   const receipts=all('SELECT * FROM review32');
   for(const d of docs)d.reviews=receipts.filter(r=>r.doc===d.id&&(admin||r.person===actor));
   return ok({role,actor,jobs,docs,notice:notice(),team:admin?all('SELECT id,name,expires FROM team32 ORDER BY id DESC'):[],audit:admin?all('SELECT * FROM audit32 ORDER BY id DESC LIMIT 40'):[]});
  }
  if(admin&&b.action==='remote'){
   const text=clean(b.notice,360);run('INSERT OR REPLACE INTO mode32 VALUES(1,?)',text);audit(text?'Remote notice on':'Remote notice off');return ok({ok:true});
  }
  if(admin&&b.action==='employee'){
   const name=clean(b.name,70);if(!name)return bad('Enter a name.');
   const secret=randomBytes(32).toString('hex');
   const id=Number(run('INSERT INTO team32(name,secret,expires) VALUES(?,?,?)',name,digest(secret),Date.now()+7*86400000).lastInsertRowid);
   audit('Issued employee key '+id);return ok({secret,id});
  }
  if(admin&&b.action==='renew'&&Number.isSafeInteger(b.employee)){
   const secret=randomBytes(32).toString('hex');
   if(!run('UPDATE team32 SET secret=?,expires=? WHERE id=?',digest(secret),Date.now()+7*86400000,b.employee).changes)return deny();
   audit('Renewed employee '+b.employee);return ok({secret});
  }
  if(admin&&b.action==='disable'&&Number.isSafeInteger(b.employee)){
   run('UPDATE team32 SET secret=NULL,expires=0 WHERE id=?',b.employee);audit('Revoked employee '+b.employee);return ok({ok:true});
  }
  if(b.action==='create'){
   const job=b.job||null;
   if(job!==null&&!has(job))return deny();
   const kind=admin?b.kind:staff?'Memo':b.kind==='Request'?'Request':'Customer file';
   const audience=admin?'private':staff?'staff:'+staff.id:'client';
   if(client&&!has(job))return deny();
   const title=clean(b.title,120),body=clean(b.body,9000);
   if(!kinds.includes(kind)||!title||(!body&&!b.file))return bad('Choose a category, title and content.');
   let bytes=null,filename='';
   if(b.file){
    filename=clean(b.filename,100).replace(/[^a-zA-Z0-9_. -]/g,'_');
    bytes=Buffer.from(b.file,'base64');
    const ext=filename.split('.').pop().toLowerCase();
    const sig={pdf:'255044462d',jpg:'ffd8ff',jpeg:'ffd8ff',png:'89504e470d0a1a0a'}[ext];
    if(!bytes.length||bytes.length>3145728||!(ext==='txt'&&!bytes.includes(0)||typeof sig==='string'&&bytes.toString('hex',0,sig.length/2)===sig))return bad('Use a PDF, PNG, JPEG or plain text file up to 3 MB.');
   }
   const id=Number(run('INSERT INTO desk32(job,kind,title,body,audience,author,filename,bytes) VALUES(?,?,?,?,?,?,?,?)',job,kind,title,body,audience,actor,filename,bytes).lastInsertRowid);
   audit('Created '+kind,id);return ok({id});
  }
  if(!can(doc))return deny();
  if(b.action==='reply'&&doc.kind==='Request'&&doc.audience==='client'&&(admin||client)){
   const message=clean(b.message,2500);if(!message)return bad('Enter a message.');
   run('INSERT INTO replies32(doc,actor,body) VALUES(?,?,?)',doc.id,actor,message);
   run('UPDATE desk32 SET closed=0 WHERE id=?',doc.id);audit('Replied',doc.id);return ok({ok:true});
  }
  if(b.action==='read'){
   audit('Opened',doc.id);return ok({...doc,replies:all("SELECT actor,body,at FROM replies32 WHERE doc=? ORDER BY id",doc.id),...one('SELECT body FROM desk32 WHERE id=?',doc.id)});
  }
  if(b.action==='download'&&doc.filename){
   audit('Downloaded',doc.id);return ok({file:Buffer.from(one('SELECT bytes FROM desk32 WHERE id=?',doc.id).bytes).toString('base64'),filename:doc.filename});
  }
  if(b.action==='review'&&!admin){
   run('INSERT OR REPLACE INTO review32(doc,person) VALUES(?,?)',doc.id,actor);audit('Marked reviewed',doc.id);return ok({ok:true});
  }
  if(!admin)return deny();
  if(b.action==='resolve'&&doc.kind==='Request'){
   run('UPDATE desk32 SET closed=1-closed WHERE id=?',doc.id);audit(doc.closed?'Reopened':'Resolved',doc.id);return ok({ok:true});
  }
  if(b.action==='share'&&doc.author==='Studio'){
   const a=b.audience;
   if(!(a==='private'||a==='team'||a==='client'&&has(doc.job)||all('SELECT id FROM team32 WHERE expires>?',Date.now()).some(e=>a==='staff:'+e.id)))return deny();
   run('UPDATE desk32 SET audience=? WHERE id=?',a,doc.id);audit('Visibility '+a,doc.id);return ok({ok:true});
  }
  return deny();
 };
}




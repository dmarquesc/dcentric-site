import {platform,hosted} from './intelligence.mjs';
// Local development server. Keep the database outside the published directory.
import { setup,published } from './intake.mjs';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes,createHash } from 'node:crypto';
import { readFileSync,existsSync,statSync,createReadStream } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const owner=process.env.STUDIO_KEY||randomBytes(24).toString('hex');
if(owner.length<32) throw Error('Use a longer STUDIO_KEY');
if(!published && !process.env.STUDIO_KEY) console.log('Temporary owner key',owner);
const db=new DatabaseSync(process.env.STUDIO_DB||join(homedir(),'.dcentric.sqlite'));
db.exec("CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY, brief TEXT, stage TEXT DEFAULT 'Inquiry', note TEXT DEFAULT '', token TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP)");
const intake=setup(db);
const v3=platform(db,owner);
const hash=t=>createHash('sha256').update(t).digest('hex');
const types={gif:'image/gif',html:'text/html',css:'text/css',js:'text/javascript',png:'image/png',jpg:'image/jpeg',webp:'image/webp',mp4:'video/mp4',svg:'image/svg+xml',xml:'application/xml'};
createServer(async(req,res)=>{
 const path=req.url.split('?')[0];
 const reply=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
 try {
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Frame-Options','DENY');
 if(hosted && req.method==='POST' && req.headers.origin!==process.env.APP_ORIGIN)return reply(403,{});
 if(published){
  if(req.headers.origin!==intake.allowed || !['/api/inquiry','/api/slots'].includes(path))return reply(403,{});
  res.setHeader('Access-Control-Allow-Origin',intake.allowed);
  res.setHeader('Vary','Origin');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 }
 if(path==='/api/slots' && req.method==='GET')return reply(200,{slots:intake.available(),live:intake.live});
 if(published && (path!=='/api/inquiry'||req.method!=='POST'))return reply(405,{});
 if(req.method==='GET'||req.method==='HEAD'){
  const file=path==='/'?'index.html':path.slice(1);
  const type=types[file.split('.').pop()];
  if(!type||! /^(media\/)?[\w-]+\.\w+$/.test(file))return reply(404,{});
  if(!existsSync(file)&&file.startsWith('media/')){res.writeHead(302,{Location:'https://dmarquesc.github.io/dcentric-site/'+file});return res.end()}
  if(type==='video/mp4'){
    const size=statSync(file).size;
    const headers={'Content-Type':type,'Accept-Ranges':'bytes','Cache-Control':'no-cache'};
    let start=0,end=size-1,status=200;
    const range=req.headers.range;
    if(range && req.method==='GET'){
      const parts=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(parts && (parts[1] || parts[2])){
        start=parts[1]?Number(parts[1]):Math.max(0,size-Number(parts[2]));
        if(parts[1] && parts[2])end=Math.min(end,Number(parts[2]));
        if(start>end || start>=size){
          res.writeHead(416,{...headers,'Content-Range':'bytes */'+size});
          return res.end();
        }
        status=206;
        headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
      }
    }
    res.writeHead(status,{...headers,'Content-Length':end-start+1});
    if(req.method==='HEAD')return res.end();
    const stream=createReadStream(file,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy());
    return stream.pipe(res);
  }
  let data=readFileSync(file);
  if(file==='index.html')data=data.toString().replace('data-local="no"','data-local="yes"');
  res.writeHead(200,{'Content-Type':type});return res.end(data);
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return reply(400,{});
 let raw=''; req.setEncoding('utf8');
 for await(const part of req){raw+=part;if(raw.length>(path==='/api/v3/desk'?4300000:32000))return reply(413,{})}
 const body=JSON.parse(raw);
 if(path==='/api/inquiry')return intake.receive(body,reply,req.socket.remoteAddress);
 const key=req.headers.authorization?.replace(/^Bearer /,'');
 if(await v3(path,body,key,reply,req.socket.remoteAddress))return;
 if(!key)return reply(401,{});
 if(hosted&&key!==owner)return reply(403,{});
 if(path==='/api/projects'){
  if(key===owner)return reply(200,db.prepare('SELECT id,brief,stage,note,created FROM jobs ORDER BY id DESC').all());
  const row=db.prepare('SELECT id,stage,note FROM jobs WHERE token=?').get(hash(key));
  return row?reply(200,[row]):reply(403,{});
 }
 if(key!==owner)return reply(403,{});
 if(path==='/api/mail')return reply(200,intake.preview());
 if(path==='/api/retry'){await intake.deliver(body.ref);return reply(200,{ok:true})}
 if(path==='/api/update'){
  if(typeof body.note!=='string'||!['Inquiry','Discovery','In progress','Review','Complete'].includes(body.stage))return reply(400,{});
  db.prepare('UPDATE jobs SET stage=?,note=? WHERE id=?').run(body.stage,body.note,body.id);return reply(200,{ok:true});
 }
 if(path==='/api/invite'){
  const token=randomBytes(24).toString('hex');
  db.prepare('UPDATE jobs SET token=? WHERE id=?').run(hash(token),body.id);return reply(200,{token});
 }
 reply(404,{});
 }catch{reply(400,{})}
 }).listen(Number(process.env.PORT||8080),(published||hosted)?'0.0.0.0':'127.0.0.1',()=>console.log(hosted?'Hosted studio':published?'Public intake only':'http://127.0.0.1:'+(process.env.PORT||8080)));




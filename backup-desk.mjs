// Run with node backup-desk.mjs from the same environment as server.mjs.
import {DatabaseSync,backup} from 'node:sqlite';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {mkdirSync,existsSync,chmodSync} from 'node:fs';
const path=process.env.STUDIO_DB||join(homedir(),'.dcentric.sqlite');
if(!existsSync(path))throw Error('Cannot find your studio database. Check STUDIO_DB.');
const folder=resolve(process.env.DESK_BACKUPS||join(homedir(),'DCENTRIC-private-backups'));
if(folder.startsWith(resolve('.')+'/')||folder.startsWith(resolve('.')+'\\')||folder===resolve('.'))throw Error('Choose a backup directory outside the website.');
mkdirSync(folder,{recursive:true,mode:0o700});
const dest=join(folder,'studio-'+new Date().toISOString().replace(/:/g,'-')+'.sqlite');
if(existsSync(dest))throw Error('Backup already exists.');
const db=new DatabaseSync(path,{readOnly:true});
await backup(db,dest);db.close();chmodSync(dest,0o600);
const check=new DatabaseSync(dest,{readOnly:true});
if(check.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Backup verification failed.');
check.close();console.log('Verified snapshot saved to',dest);




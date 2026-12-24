import {mkdtempSync,existsSync,lstatSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join,basename,dirname} from 'node:path';
const markerName='.onmam-fixture-store';
const markerValue='onmam-church-cms-synthetic-fixture-v1\n';
function privateDir(folder){const st=lstatSync(folder);if(!st.isDirectory()||(st.mode&0o077)!==0||st.uid!==process.getuid())throw Error('Private owner-only fixture folder required')}
function ownedFile(file){const s=lstatSync(file);return s.isFile()&&s.nlink===1&&s.uid===process.getuid()&&(s.mode&0o077)===0}
export function fixtureDataFolder(config,positional){
 if(config.dataDir&&positional&&resolve(config.dataDir)!==resolve(positional))throw Error('DATA_DIR and positional fixture folder disagree');
 if(config.dataDir){
  const folder=resolve(config.dataDir);privateDir(folder);const marker=join(folder,markerName);
  if(existsSync(marker)){
   if(!ownedFile(marker)||readFileSync(marker,'utf8')!==markerValue)throw Error('DATA_DIR fixture marker invalid');
  }else{
   if(readdirSync(folder).length)throw Error('DATA_DIR must be empty or an initialized synthetic fixture store');
   writeFileSync(marker,markerValue,{flag:'wx',mode:0o600});
  }
  return folder;
 }
 const folder=positional?resolve(positional):mkdtempSync(join(tmpdir(),'onmam-functional-'));
 if(dirname(folder)!==resolve(tmpdir())||!/^onmam-functional-[a-zA-Z0-9]+$/.test(basename(folder)))throw Error('Private temporary fixture folder only');
 privateDir(folder);return folder;
}

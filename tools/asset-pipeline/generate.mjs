// Batch generation: runs the Blender generators for every entry of a batch file (default: the validation pack).
// node generate.mjs [batch.json] [--only id,id]
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=dirname(fileURLToPath(import.meta.url)), root=resolve(here,'../..');
const blender=process.env.BLENDER??(existsSync('/Applications/Blender.app/Contents/MacOS/Blender')?'/Applications/Blender.app/Contents/MacOS/Blender':'blender');
const args=process.argv.slice(2), batchFile=args.find(a=>a.endsWith('.json'))??resolve(here,'batches/validation-pack.json');
const only=args.includes('--only')?new Set(args[args.indexOf('--only')+1].split(',')):null;
const batch=JSON.parse(readFileSync(batchFile,'utf8'));
const script={market:'tools/generators/market.py',building:'tools/generators/building.py',humanoid:'tools/generators/humanoid.py'};
let failed=0;
for(const item of batch.assets) {
  if(only&&!only.has(item.id)) continue;
  const out=resolve(root,'assets/generated',item.category,item.id);
  const file=script[item.generator]??'tools/generators/props.py';
  const extra=script[item.generator]?[]:[item.generator.replace(/^props\./,'')];
  const t=Date.now();
  try {
    execFileSync(blender,['-b','--factory-startup','--python-exit-code','1','-P',resolve(root,file),'--',...extra,JSON.stringify(item.params??{}),out],{stdio:['ignore','pipe','pipe'],cwd:root});
    console.log(`ok   ${item.id} (${((Date.now()-t)/1000).toFixed(1)} s)`);
  } catch(e) {failed++;console.log(`FAIL ${item.id}\n${String(e.stderr??e).slice(-1500)}`);}
}
process.exit(failed?1:0);

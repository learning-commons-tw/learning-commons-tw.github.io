// LC45 reviewed release-bundled content only. Never accept arbitrary peer-import curriculum labels.
const LCSharedCatalog=(()=>{
"use strict";
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===k.slice().sort().join('|');
const need=(x,c)=>{if(!x)throw Error(c)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const key=p=>p.pack_id+'|'+p.version;
const path=p=>'packs/'+p.pack_id+'/'+p.version+'/pack.json';
async function load(bundle,expected,validate,hash,exchange,registry){
 need(exact(bundle,['manifest','packs'])&&hex(expected),'共用教材索引格式無效');const m=bundle.manifest;
 need(exact(m,['schema','release','entries'])&&m.schema==='lc-shared-catalog/1'&&typeof m.release==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(m.release)&&Array.isArray(m.entries)&&m.entries.length>0&&m.entries.length<=100,'共用教材索引格式無效');
 need(await hash(JSON.stringify(m))===expected,'共用教材索引校驗不符');
 need(bundle.packs&&typeof bundle.packs==='object'&&!Array.isArray(bundle.packs)&&Object.keys(bundle.packs).length===m.entries.length,'共用教材數量不符');
 const items=new Map();const ids=new Set();
 for(const e of m.entries){
  need(exact(e,['pack_id','version','path','sha256'])&&typeof e.pack_id==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(e.pack_id)&&Number.isSafeInteger(e.version)&&e.version>0&&e.version<=100000&&e.path===path(e)&&hex(e.sha256)&&!items.has(key(e)),'共用教材版本或路徑衝突');
  const raw=bundle.packs[e.path];need(typeof raw==='string'&&raw.length<=16000&&await hash(raw)===e.sha256,'共用教材內容校驗不符');let p;try{p=JSON.parse(raw)}catch(_){throw Error('共用教材 JSON 無效')}
  const v=validate(p);need(eq(v,p)&&JSON.stringify(v)===raw&&v.pack_id===e.pack_id&&v.version===e.version,'共用教材非標準內容');
  await exchange.make(v,validate,hash); // existing content-only preflight; not automatic privacy/copyright assurance
  const b=registry.binding(v);const reserved=registry.samples[v.pack_id];need(reserved||v.pack_id.startsWith('lc_catalog_'),'共用教材 ID 必須為既有核對教材或專用命名空間');
  if(reserved&&reserved.version===v.version)need(eq(reserved,v)&&b.anchor!=='unclassified','已核對課綱教材內容被變更');
  items.set(key(e),Object.freeze({pack:JSON.parse(raw),sha256:e.sha256,binding:b}));ids.add(v.pack_id);
 }
 return Object.freeze({release:m.release,keys:()=>[...items.keys()],get:k=>items.has(k)?JSON.parse(JSON.stringify(items.get(k))):null,hasId:id=>ids.has(id)});
}
function compatible(item,assignments){return !!item&&!assignments.some(a=>key(a.pack)===key(item.pack)&&(!eq(a.pack,item.pack)||a.packHash!==item.sha256));}
return {load,compatible,key};
})();
if(typeof module!=='undefined')module.exports=LCSharedCatalog;

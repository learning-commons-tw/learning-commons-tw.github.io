// Private LC46 technical candidate. Generic data only. No student identifiers in fetch paths.
const LCRemoteCatalog=(()=>{
"use strict";
const need=(x,c)=>{if(!x)throw Error(c)};
const obj=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===ks.slice().sort().join('|');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const seq=x=>Number.isSafeInteger(x)&&x>=1&&x<=100000;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const key=e=>e.pack_id+'|'+e.version;
const path=e=>'packs/'+e.pack_id+'/'+e.version+'/pack.json';
const parse=(s)=>{const o=JSON.parse(s);need(JSON.stringify(o)===s,'非標準 JSON');return o};
const snapshot=(entries)=>Object.fromEntries(entries.map(e=>[key(e),e.sha256]));
const STATE='lc46.generic.catalog.v1';
const bounded=async(res,limit)=>{
 need(res.ok&&!res.redirected,'教材讀取失敗');
 const len=res.headers.get('content-length');need(len===null||Number(len)<=limit,'教材大小超限');
 const reader=res.body.getReader(),parts=[];let total=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;need(total<=limit,'教材大小超限');parts.push(value)}}catch(e){await reader.cancel();throw e}
 const bytes=new Uint8Array(total);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.byteLength}
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
};
async function load({root,fetcher=fetch,storage=localStorage,baseManifest,validate,hash,exchange,registry,loader}){
 const base=new URL(root);need(base.pathname.endsWith('/catalog/')&&!base.search&&!base.hash&&!base.username&&!base.password,'教材根路徑無效');
 const rawState=storage.getItem(STATE),state=rawState===null?null:parse(rawState);
 if(state)need(obj(state,['seq','digest','entries'])&&seq(state.seq)&&hex(state.digest)&&state.entries&&typeof state.entries==='object'&&!Array.isArray(state.entries)&&Object.keys(state.entries).length<=100&&Object.entries(state.entries).every(([k,h])=>/^[A-Za-z0-9_-]{1,64}\|[1-9]\d{0,5}$/.test(k)&&hex(h)),'本機教材索引紀錄無效');
 async function read(rel,limit){
  need(/^(head\.json|releases\/[1-9]\d{0,5}\.json|packs\/[A-Za-z0-9_-]{1,64}\/[1-9]\d{0,5}\/pack\.json)$/.test(rel),'教材路徑異常');
  const url=new URL(rel,base);need(url.origin===base.origin&&url.href===base.href+rel,'教材 URL 異常');
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
  try{return await bounded(await fetcher(url.href,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctl.signal}),limit)}finally{clearTimeout(timer)}
 }
 const pointer=parse(await read('head.json',1024));
 need(obj(pointer,['schema','seq','manifest_sha256'])&&pointer.schema==='lc-catalog-head/1'&&seq(pointer.seq)&&hex(pointer.manifest_sha256),'教材索引無效');
 if(state)need(pointer.seq>=state.seq&&(pointer.seq!==state.seq||pointer.manifest_sha256===state.digest),'教材索引回滾或同版衝突');
 const manifestRaw=await read('releases/'+pointer.seq+'.json',40000);need(await hash(manifestRaw)===pointer.manifest_sha256,'教材索引校驗不符');
 const manifest=parse(manifestRaw);
 need(obj(manifest,['schema','release','entries'])&&manifest.schema==='lc-shared-catalog/1'&&manifest.release==='lc46-catalog-'+pointer.seq&&Array.isArray(manifest.entries)&&manifest.entries.length>0&&manifest.entries.length<=100,'教材清單無效');
 const keys=new Set();
 for(const e of manifest.entries){need(obj(e,['pack_id','version','path','sha256'])&&id(e.pack_id)&&seq(e.version)&&e.path===path(e)&&hex(e.sha256)&&!keys.has(key(e)),'教材清單路徑或版本衝突');keys.add(key(e))}
 const next=snapshot(manifest.entries);
 for(const known of [snapshot(baseManifest.entries),state?.entries||{}])for(const [k,h] of Object.entries(known))need(next[k]===h,'已核對教材遭移除或同版本內容變更');
 const packs={}; // whole manifest every time, independent of student choice; no credential, referrer or private payload.
 for(const e of manifest.entries){
  const raw=await read(e.path,64000),p=parse(raw);
  const strings=[p?.title,p?.instructions,p?.question,...(Array.isArray(p?.model?.groups)?p.model.groups:[]),...(Array.isArray(p?.model?.items)?p.model.items:[])];
  need(strings.every(t=>typeof t==='string'&&!/<\/?[A-Za-z!]|javascript\s*:|data\s*:|https?:\/\/|\bwww\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(t)),'教材含未允許的標記、連結或疑似聯絡資訊');
  packs[e.path]=raw;
 }
 const catalog=await loader({manifest,packs},pointer.manifest_sha256,validate,hash,exchange,registry);
 // Recheck current tab's best known state before writing. Same-browser multi-tab writes serialized where Web Locks exists.
 const current=storage.getItem(STATE);
 if(current!==rawState)throw Error('另一分頁已更新教材索引，請重新整理');
 storage.setItem(STATE,JSON.stringify({seq:pointer.seq,digest:pointer.manifest_sha256,entries:next}));
 return catalog;
}
async function locked(options){
 if(typeof navigator!=='undefined'&&navigator.locks)return navigator.locks.request('lc46-generic-catalog',()=>load(options));
 throw Error('瀏覽器不支援安全教材更新，請使用既有試用教材');
}
return {load,locked,STATE};
})();
if(typeof module!=='undefined')module.exports=LCRemoteCatalog;

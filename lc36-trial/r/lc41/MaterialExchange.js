/* LC40: content-only exchange; no learner, family, source assignment or credential fields. */
const LCMaterialExchange=(()=>{
"use strict";
const schema="lc-material-exchange/1", keys=["kind","title","instructions","question"];
const exact=(v,k)=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join("|")===k.slice().sort().join("|");
function content(p,validate){
 const model=p?.kind==="sort";
 if(!exact(p,[...keys,...(model?["model"]:[])]))throw Error("只接受教材內容，不接受學生備份、答案、權限或其他欄位");
 const {pack_id,version,...c}=validate({pack_id:"exchange",version:1,...p});
 // Conservative preflight, not a PII or copyright classifier. The author still reviews every character.
 const strings=[c.title,c.instructions,c.question,...(model?[...c.model.groups,...c.model.items]:[])];
 if(strings.some(t=>/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]|https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(t)))throw Error("教材含網址、電子郵件或異常控制字元；請先移除");
 return c;
}
async function make(pack,validate,hash){
 const {pack_id,version,...p}=validate(pack);
 const c=content(p,validate),digest=await hash(JSON.stringify(c));
 return {schema,rights:"author-confirmed-shareable",content:c,digest};
}
async function read(raw,validate,hash){
 if(typeof raw!=="string"||raw.length>16000)throw Error("教材檔大小不符");
 let x;try{x=JSON.parse(raw);}catch(_){throw Error("教材 JSON 無法解析");}
 if(!exact(x,["schema","rights","content","digest"])||x.schema!==schema||x.rights!=="author-confirmed-shareable"||typeof x.digest!=="string"||!/^[a-f0-9]{64}$/.test(x.digest))throw Error("不是可分享教材檔；學生備份、原答、權限資料不可匯入");
 // Refuse duplicate keys, alternate encodings and extra trailing data; accept our compact or pretty JSON.
 if(![JSON.stringify(x),JSON.stringify(x,null,2)].includes(raw.trim().replace(/\r\n/g,"\n")))throw Error("教材檔非標準格式，請使用原始匯出 JSON");
 const c=content(x.content,validate);
 if(await hash(JSON.stringify(c))!==x.digest)throw Error("教材內容校驗不符");
 return {digest:x.digest,pack:validate({pack_id:"lc_share_"+x.digest.slice(0,55),version:1,...c})};
}
return {make,read};
})();
if(typeof module!=="undefined")module.exports=LCMaterialExchange;

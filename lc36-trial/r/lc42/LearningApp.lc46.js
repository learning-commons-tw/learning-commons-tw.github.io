// Reuses LC33 AI advisory model, source-bound follow-up and immutable original answer semantics.
(function(){
"use strict";
const K=key+":learning";
const packs={...LC31_CURRICULUM.samples,practice:{pack_id:"lc34-free-synthetic",version:1,kind:"text",title:"輕鬆回想今天學習",instructions:"想想今天學過的內容。",question:"用自己的話說說今天學到了什麼？"}};
window.LCAbilityModel={isScopePack:p=>LC31_CURRICULUM.binding(p).anchor==="tw-math-n4-6-equivalent-fractions-v1",scopePacks:()=>Object.values(LC31_CURRICULUM.samples)};
let draft=null,source=null,lastStudent="",notes=new Map(),custom=false,revision=null,shareOut=null,shareIn=null,sharedCatalog=null,sharedLoading=true,sharedPin=null;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===k.slice().sort().join("|");
function validPack(p){
 if(!exact(p,["pack_id","version","kind","title","instructions","question",...(p?.kind==="sort"?["model"]:[])])||typeof p.pack_id!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(p.pack_id)||!Number.isSafeInteger(p.version)||p.version<1||p.version>100000||!["text","fractions","buoyancy","sort"].includes(p.kind)||typeof p.title!=="string"||!p.title.trim()||p.title.length>80||typeof p.instructions!=="string"||!p.instructions.trim()||p.instructions.length>1500||typeof p.question!=="string"||!p.question.trim()||p.question.length>600)throw Error("教材格式或版本無效");
 const model=p.kind==="sort"?LCSort.validate(p.model):null;return {pack_id:p.pack_id,version:p.version,kind:p.kind,title:p.title,instructions:p.instructions,question:p.question,...(model?{model}:{})};
}
async function validate(v){
 const ids=new Set(v.students.map(x=>x.id)),as=new Set(),os=new Set();
 if(!Array.isArray(v.assignments)||v.assignments.length>80||!Array.isArray(v.observations)||v.observations.length>80)throw Error("學習紀錄格式不符");
 for(const a of v.assignments){
  if(!a||!M.hex(a.assignment,32)||as.has(a.assignment)||!ids.has(a.student)||!equal(validPack(a.pack),a.pack)||a.packHash!==await sha(JSON.stringify(a.pack))||typeof a.at!=="string")throw Error("教材或學習資料讀回不符");
  if(a.answer&&(!M.hex(a.answer.receipt,64)||a.answer.student!==a.student||a.answer.assignment!==a.assignment||typeof a.answer.answer!=="string"))throw Error("原答讀回不符");as.add(a.assignment);
 }
 for(const q of v.observations){if(!q||!M.hex(q.observation,32)||os.has(q.observation)||!ids.has(q.student)||!M.hex(q.receipt,64)||typeof q.note!=="string")throw Error("觀察讀回不符");os.add(q.observation);}
 for(const a of v.assignments.filter(x=>x.followup)){const f=a.followup,old=v.assignments.find(x=>x.assignment===f.sourceAssignment);if(!old||old.student!==a.student||old.packHash!==f.sourcePackHash||old.answer?.receipt!==f.sourceReceipt||(f.sourceNoteReceipt!==null&&!v.observations.some(q=>q.student===a.student&&q.receipt===f.sourceNoteReceipt)))throw Error("補充教材來源不符");}
 return v;
}
function modelState(){return data?{students:data.students,notes:data.observations.map(o=>({id:o.receipt,student:o.student,text:o.note,at:o.at})),assignments:data.assignments.map(a=>({id:a.assignment,student:a.student,pack:a.pack,packHash:a.packHash,at:a.at})),answers:data.assignments.filter(a=>a.answer).map(a=>({id:a.answer.receipt,assignment:a.assignment,text:a.answer.answer,at:a.answer.at}))}:{students:[],assignments:[],answers:[],notes:[]};}
function remember(){const raw=localStorage.getItem(K);if(!raw)return null;const p=JSON.parse(raw);if(!exact(p,["family","epoch","action","fields"])||p.family!==C.family||p.epoch!==C.epoch||!["observe","assign","assign_followup"].includes(p.action)||!M.hex(p.fields?.student,32))throw Error("學習待件範圍不符；保留原內容");return p;}
function match(p){
 if(p.action==="observe"){const q=data.observations.find(x=>x.observation===p.fields.observation);return !q?"UNKNOWN":Object.keys(p.fields).every(k=>equal(q[k],p.fields[k]))?"CONFIRMED":"CONFLICT";}
 const a=data.assignments.find(x=>x.assignment===p.fields.assignment);if(!a)return "UNKNOWN";
 const f=p.fields;const src=p.action==="assign_followup"?{sourceAssignment:f.sourceAssignment,sourceReceipt:f.sourceReceipt,sourcePackHash:f.sourcePackHash,sourceNoteReceipt:f.sourceNoteReceipt}:undefined;
 return a.student===f.student&&equal(a.pack,f.pack)&&equal(a.followup,src)?"CONFIRMED":"CONFLICT";
}
async function reconcile(){const p=remember();if(!p)return false;const m=match(p);if(m==="CONFLICT")throw Error("學習待件與雲端資料衝突；不覆寫原件");if(m==="CONFIRMED"){localStorage.removeItem(K);return true;}return false;}
async function send(){const p=remember();if(!p)throw Error("尚無學習待件");const r=await call(p.action,p.fields);await refresh();if(await reconcile()){msg("學習紀錄已讀回核對。");return true;}throw Error(r.code==="CONFLICT"?"學習待件有版本衝突，原資料仍保留":"尚未核對收件，保留待件");}
async function prepare(p,pin=null,manual=false){
 const st=active();if(!st)throw Error("請選擇可使用學生");const prepared=validPack(p);if(pin&&!LCNext.isFresh(pin,modelState(),st.id))throw Error("補充來源已變更");if(sharedPin){$("shared-catalog-status").textContent="原共用教材預覽已取消，請重新選擇。";$("shared-catalog-choice").value="";}sharedPin=null;draft={family:C.family,epoch:C.epoch,student:st.id,pack:prepared};source=pin;custom=manual;paintPack();
}
function catalog(){
 const m=new Map();for(const a of data?.assignments||[]){const k=a.pack.pack_id+"|"+a.pack.version;const previous=m.get(k);if(previous&&previous.packHash!==a.packHash)throw Error("同教材版本出現不同內容");m.set(k,a);}
 return [...m.entries()].sort((x,y)=>x[1].pack.title.localeCompare(y[1].pack.title,"zh-Hant")||x[1].pack.version-y[1].pack.version);
}
function revisionInfo(){$("revision-info").textContent=revision?(revision.fork?"由「"+revision.title+"」另建家庭私人教材 v1；不修改共用版本。":"修訂「"+revision.title+"」；會建立下一個新版本，不修改舊題。"):"";$("new-pack-mode").hidden=!revision;}
function paintLibrary(){const sel=$("library-pack"),prev=sel.value,items=catalog();sel.replaceChildren();const blank=element("option","選擇現有教材");blank.value="";sel.append(blank);for(const [key,a] of items){const o=element("option",a.pack.title+" · v"+a.pack.version);o.value=key;sel.append(o);}sel.value=items.some(([k])=>k===prev)?prev:"";revisionInfo();}
function chosen(){const item=catalog().find(([k])=>k===$("library-pack").value)?.[1];if(!item)throw Error("請先選擇教材原版");return item;}
function clearShareOut(){shareOut=null;$("share-output").value="";$("share-output").hidden=true;$("share-rights").checked=false;$("share-rights-label").hidden=true;$("share-download").disabled=true;}
function clearShareIn(){shareIn=null;$("share-import-preview").hidden=true;$("share-import-preview").replaceChildren();$("share-prepare").disabled=true;}
function paintShare(p){const b=$("share-import-preview");b.replaceChildren(element("h4",p.title),element("p",p.instructions),element("p",p.question),element("p","類型："+p.kind));if(p.model)b.append(element("p","分類："+p.model.groups.join("、")),element("p","卡片："+p.model.items.join("、")));b.hidden=false;}
function shareStatus(t){$("share-status").textContent=t;}
function paintPack(){const b=$("pack-preview");b.hidden=!draft;b.replaceChildren();if(draft){b.append(element("h3",draft.pack.title),element("p",draft.pack.instructions),element("p",draft.pack.question));if(draft.pack.kind==="sort")b.append(element("p","分類："+draft.pack.model.groups.join("、")),element("p","卡片："+draft.pack.model.items.join("、")));}}
function render(){
 const st=data?.students.find(x=>x.id===selected);if(!st||st.id!==lastStudent){draft=null;source=null;custom=false;revision=null;clearShareOut();clearShareIn();$("share-input").value="";$("share-file").value="";shareStatus("");$("pack-choice").value="";for(const k of ["custom-title","custom-instructions","custom-question","custom-groups","custom-items"])$(k).value="";$("custom-kind").value="text";$("custom-sort-fields").hidden=true;$("progress").value=notes.get(st?.id)||"";lastStudent=st?.id||"";sharedPin=null;$("shared-catalog-choice").value="";$("shared-catalog-status").textContent=sharedLoading?"正在核對共用教材…":sharedCatalog?"選擇教材後，先預覽再指派。":"共用教材不可用；既有教材與紀錄仍可使用。";}
 $("learning-target").textContent=st?st.name+" · "+st.id.slice(0,8)+(st.archived?"（歷史唯讀）":""):"請先新增並選擇學生。";
 $("notes").textContent=data?.observations.filter(o=>o.student===selected).map(o=>o.note).join("／")||"尚無觀察。";
 $("results").replaceChildren();for(const a of data?.assignments.filter(a=>a.student===selected).slice().reverse()||[]){const n=element("div","");n.className="card";n.append(element("h3",a.pack.title),element("p",a.pack.question),element("p",a.answer?"原始答案："+a.answer.answer:"尚未收到答案"));$("results").append(n);}
 paintPack();paintLibrary();const p=remember(),write=!!active()&&!busy&&data?.pilot.phase==="ACTIVE"&&!p;
 $("shared-catalog-choice").disabled=!write||!sharedCatalog;$("shared-catalog-preview").disabled=!write||!sharedCatalog||!$("shared-catalog-choice").value;$("share-preview").disabled=busy||!data;$("share-check").disabled=busy||!data;
 $("share-download").disabled=busy||!shareOut||!$("share-rights").checked;
 $("share-prepare").disabled=!write||!shareIn;
 $("save-progress").disabled=!write;$("custom-prepare").disabled=!write;$("reuse-pack").disabled=!write;$("revise-pack").disabled=!write;$("assign").disabled=!write||!draft;$("pack-choice").disabled=!write;$("progress").disabled=!write;
 $("retry-learning").hidden=!p;$("abandon-learning").hidden=!p;$("retry-learning").disabled=busy||data?.pilot.phase!=="ACTIVE";$("abandon-learning").disabled=busy;
 $("learning-pending").textContent=p?"一筆待件隔離保留；未核對不算收件。":"";
 LCNextPanel.refresh();
 if(!write)$("next-panel").querySelectorAll("button").forEach(b=>b.disabled=true);else{$("next-export").disabled=false;$("next-check").disabled=false;}
}
for(const p of Object.values(packs)){const o=element("option",p.title);o.value=p.pack_id;$("pack-choice").append(o);}
// Shared catalog is a distinct reviewed path, not the peer import route.
$("shared-catalog-choice").addEventListener("change",()=>{draft=null;source=null;sharedPin=null;custom=false;paintPack();$("shared-catalog-status").textContent="選好後，請先預覽；尚未指派。";render();});
attach($("shared-catalog-preview"),async()=>{const st=active(),k=$("shared-catalog-choice").value,item=sharedCatalog?.get(k);if(!st||!item||!LCSharedCatalog.compatible(item,data.assignments))throw Error("教材版本與家庭歷史衝突，保留原紀錄");draft=null;source=null;sharedPin=null;revision=null;custom=false;$("pack-choice").value="";await prepare(item.pack);if(active()?.id!==st.id||$("shared-catalog-choice").value!==k)throw Error("學生或教材已變更");sharedPin=item;$("shared-catalog-status").textContent=st.name+" · "+item.pack.title+" · v"+item.pack.version+"；已核對內容，尚未指派。";});
(async()=>{try{let status;
try{
 sharedCatalog=await LCRemoteCatalog.locked({root:new URL("catalog/",location.href).href,baseManifest:LCCatalogBundle.manifest,validate:validPack,hash:sha,exchange:LCMaterialExchange,registry:LC31_CURRICULUM,loader:LCSharedCatalog.load});
 status="共用教材已核對格式與版本（獨立教材目錄："+sharedCatalog.release+"）。";
}catch(e){
 if(localStorage.getItem(LCRemoteCatalog.STATE)!==null)throw Error("教材目錄異常；已指派及家庭教材仍可使用："+e.message);
 sharedCatalog=await LCSharedCatalog.load(LCCatalogBundle,LCCatalogManifestHash,validPack,sha,LCMaterialExchange,LC31_CURRICULUM);
 status="獨立教材目錄未能核對；目前只有試用內建教材。";
}for(const k of sharedCatalog.keys()){const p=sharedCatalog.get(k).pack,o=element("option",p.title+" · v"+p.version);o.value=k;$("shared-catalog-choice").append(o);}$("shared-catalog-source").textContent=status;$("shared-catalog-status").textContent="選擇教材後，先預覽再指派。";}catch(e){sharedCatalog=null;$("shared-catalog-source").textContent="共用教材不可用："+e.message;$("shared-catalog-status").textContent="家庭既有指派仍可使用。";}finally{sharedLoading=false;if(data)render();}})();
const blank=element("option","請選擇教材");blank.value="";$("pack-choice").append(blank);$("pack-choice").value="";
for(const k of ["custom-title","custom-kind","custom-instructions","custom-question","custom-groups","custom-items"]){const f=()=>{$("custom-sort-fields").hidden=$("custom-kind").value!=="sort";if(custom){draft=null;source=null;custom=false;paintPack();render();}};$(k).addEventListener("input",f);$(k).addEventListener("change",f);}
$("library-pack").addEventListener("change",clearShareOut);
$("share-rights").addEventListener("change",()=>{$("share-download").disabled=!shareOut||!$("share-rights").checked;});
$("share-input").addEventListener("input",()=>{clearShareIn();shareStatus("內容已變更，請重新核對。");});
$("share-file").addEventListener("change",async()=>{clearShareIn();const f=$("share-file").files?.[0];$("share-input").value="";if(!f)return;if(f.size>32000){shareStatus("教材檔太大。");return;}try{const t=await f.text();if($("share-file").files?.[0]!==f)return;$("share-input").value=t;shareStatus("已讀取檔案，請核對。");}catch(_){shareStatus("讀取失敗。");}});
attach($("share-preview"),async()=>{clearShareOut();const a=chosen();shareOut={key:a.pack.pack_id+"|"+a.pack.version,hash:a.packHash,file:await LCMaterialExchange.make(a.pack,validPack,sha)};$("share-output").value=JSON.stringify({content:shareOut.file.content,digest:shareOut.file.digest},null,2);$("share-output").hidden=false;$("share-rights-label").hidden=false;shareStatus("只包含教材欄位；請逐字確認可分享性。");});
attach($("share-download"),async()=>{const x=shareOut,a=chosen();if(!x||!$("share-rights").checked||x.key!==a.pack.pack_id+"|"+a.pack.version||x.hash!==a.packHash)throw Error("教材版本或確認狀態已變更");if(!await ask("下載此純教材檔供自行分享？不含系統學生資料欄位。"))return;if(shareOut!==x||!$("share-rights").checked||chosen().packHash!==x.hash)throw Error("教材預覽已改變");const u=URL.createObjectURL(new Blob([JSON.stringify(x.file,null,2)],{type:"application/json"})),a0=document.createElement("a");a0.href=u;a0.download="LC-material-"+x.file.digest.slice(0,12)+".json";document.body.append(a0);a0.click();a0.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);clearShareOut();shareStatus("純教材檔已準備下載，沒有自動傳送。");});
attach($("share-check"),async()=>{clearShareIn();shareStatus("");const raw=$("share-input").value;try{const x=await LCMaterialExchange.read(raw,validPack,sha);if(raw!==$("share-input").value)throw Error("內容已變更");shareIn={...x,student:selected,raw};paintShare(x.pack);shareStatus("校驗相符，不代表來源授權或教材正確性。確認內容後才可載入。");}catch(e){shareStatus(e.message);}});
attach($("share-prepare"),async()=>{const x=shareIn,st=active();if(!x||!st||st.id!==x.student||x.raw!==$("share-input").value)throw Error("先重新核對目前學生與教材");const old=catalog().find(([_,a])=>a.pack.pack_id===x.pack.pack_id&&a.pack.version===1)?.[1];if(old&&!equal(old.pack,x.pack))throw Error("同版本內容衝突，拒絕採納");if(!await ask("接受「"+x.pack.title+"」作為 "+st.name+" 的教材預覽？不會自動指派或更動舊紀錄。"))return;if(shareIn!==x||active()?.id!==st.id||x.raw!==$("share-input").value)throw Error("內容或學生已變更");revision=null;custom=false;await prepare(x.pack);clearShareIn();shareStatus("已載入教材，仍須確認指派。後續可在家庭教材庫修訂，不影響來源家庭。");});
attach($("reuse-pack"),async()=>{const a=chosen();revision=null;revisionInfo();$("pack-choice").value="";await prepare(a.pack);});
attach($("revise-pack"),async()=>{const a=chosen(),p=a.pack;revision=(sharedCatalog?.hasId(p.pack_id)||p.pack_id.startsWith("lc_catalog_")||LC31_CURRICULUM.samples[p.pack_id])?{id:"lc_manual_"+bytes(16),title:p.title,fork:true}: {id:p.pack_id,title:p.title};draft=null;source=null;custom=false;$("custom-pack").open=true;$("custom-title").value=p.title;$("custom-kind").value=p.kind;$("custom-instructions").value=p.instructions;$("custom-question").value=p.question;$("custom-sort-fields").hidden=p.kind!=="sort";$("custom-groups").value=p.model?.groups.join("\n")||"";$("custom-items").value=p.model?.items.join("\n")||"";revisionInfo();paintPack();});
attach($("new-pack-mode"),async()=>{revision=null;draft=null;source=null;custom=false;paintPack();revisionInfo();});
attach($("custom-prepare"),async()=>{if(!$("custom-title").value.trim())throw Error("請先填寫練習名稱。");if(!$("custom-instructions").value.trim())throw Error("請先填寫學習說明，例如：用自己的話回答。");if(!$("custom-question").value.trim())throw Error("請先填寫想問孩子的題目。");const version=revision?Math.max(0,...catalog().filter(([_,a])=>a.pack.pack_id===revision.id).map(([_,a])=>a.pack.version))+1:1;const p={pack_id:revision?revision.id:"lc_manual_"+bytes(16),version,kind:$("custom-kind").value,title:$("custom-title").value.trim(),instructions:$("custom-instructions").value.trim(),question:$("custom-question").value.trim(),...($("custom-kind").value==="sort"?{model:{groups:$("custom-groups").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),items:$("custom-items").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)}}:{})};$("pack-choice").value="";await prepare(p,null,true);});
$("pack-choice").addEventListener("change",()=>{try{const p=packs[$("pack-choice").value]||Object.values(packs).find(x=>x.pack_id===$("pack-choice").value);if(!p){draft=null;source=null;paintPack();return;}prepare(p).then(render).catch(e=>msg(e.message));}catch(e){msg(e.message);}});
$("progress").addEventListener("input",()=>{if(selected)notes.set(selected,$("progress").value);});
attach($("save-progress"),async()=>{const st=active(),note=$("progress").value.trim();if(!st||!note||note.length>1200)throw Error("請先確認學生與觀察");if(!await ask("保存 "+st.name+" · "+st.id.slice(0,8)+" 的自由學習觀察？"))return;
 await lock(async()=>{if(remember())throw Error("已有學習待件");await refresh();if(!active()||active().id!==st.id||data.pilot.phase!=="ACTIVE")throw Error("學生或權限已變更");const p={family:C.family,epoch:C.epoch,action:"observe",fields:{observation:bytes(16),student:st.id,assignment:null,answerReceipt:null,packHash:null,note,teaching:"unknown",correctness:"unknown",support:"unknown"}};localStorage.setItem(K,JSON.stringify(p));await send();if(notes.get(st.id)?.trim()===note)notes.delete(st.id);if(selected===st.id&&$("progress").value.trim()===note)$("progress").value="";});});
attach($("assign"),async()=>{const d=draft,pin=source,st=active(),shared=sharedPin;if(!d||!st||d.student!==st.id||shared&&!LCSharedCatalog.compatible(shared,data.assignments)||pin&&!LCNext.isFresh(pin,modelState(),st.id))throw Error("教材或來源已變更");if(!await ask("指派 "+d.pack.title+" · v"+d.pack.version+" 給 "+st.name+" · "+st.id.slice(0,8)+"？"))return;
 await lock(async()=>{if(remember())throw Error("已有學習待件");await refresh();if(draft!==d||sharedPin!==shared||shared&&!LCSharedCatalog.compatible(shared,data.assignments)||!active()||active().id!==st.id||data.pilot.phase!=="ACTIVE"||pin&&!LCNext.isFresh(pin,modelState(),st.id))throw Error("來源或學生已變更，未提交");const fields={assignment:bytes(16),student:st.id,pack:d.pack,...(pin?{sourceAssignment:pin.assignment.id,sourceReceipt:pin.answer.id,sourcePackHash:pin.assignment.packHash,sourceNoteReceipt:pin.note?.id??null}:{})};localStorage.setItem(K,JSON.stringify({family:C.family,epoch:C.epoch,action:pin?"assign_followup":"assign",fields}));await send();if(shared){$("shared-catalog-status").textContent="已指派給 "+st.name+"："+d.pack.title+" · v"+d.pack.version+"。";$("shared-catalog-choice").value="";}sharedPin=null;draft=null;source=null;revision=null;custom=false;revisionInfo();});});
attach($("retry-learning"),()=>lock(send));
attach($("abandon-learning"),async()=>{if(!await ask("只放棄已讀回確認尚未收件的本機學習待件？歷史不刪除。"))return;await lock(async()=>{await refresh();if(await reconcile()){msg("此筆資料已收件，保存原歷史。");return;}if(remember())localStorage.removeItem(K);msg("已放棄未收件的本機待件。");});});
LCNextPanel.launch({state:modelState,student:()=>selected,id:()=>bytes(16),pack:validPack,prepare:async(p,pin)=>{if(!active()||!LCNext.isFresh(pin,modelState(),selected))throw Error("原答已變更");await prepare(p,pin);render();}});
window.LC34Learning={validate,render,reconcile};
})();

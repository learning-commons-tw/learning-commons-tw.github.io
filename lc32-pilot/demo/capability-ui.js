/* Parent-only synthetic capability panel, local review ledger. */
(function(){
"use strict";
const M=window.LCAbilityModel, LEDGER="lc33-synthetic-capability-reviews-v1";
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const labels={not_taught:"尚未教，不評分",taught_unknown:"已教範圍未知",insufficient:"證據不足",observed_error:"曾觀察到錯誤（非能力分數）",supported_practice:"提示／互動下的作答",independence_unverified:"作答正確，獨立性未證",one_independent_observation:"一次獨立觀察（非已掌握）"};
const hintLabels={unknown:"提示未知",hint_used:"觀察到提示／解答",none_observed:"家長觀察此次未查看舊答或接受提示"};
const contextLabels={interactive_help_possible:"互動介面可提供解答或表徵",prior_history_possible:"原頁顯示過往作答，不能當作無提示",help_context_not_logged:"此作答的顯示／提示狀態沒有記錄",candidate_history_hidden_v1:"本題頁面的歷史區已隱藏；其他查閱途徑未技術封鎖",no_source:"無已提交原答"};
let api, current="",drafts=new Map(),exportDraft=null;
function say(t,error=false){$("cap-status").textContent=t;$("cap-status").className=error?"error":"quiet";}
function readLedger(){const v=JSON.parse(localStorage.getItem(LEDGER)||"[]");if(!Array.isArray(v)||v.length>1000||v.some(x=>!x||x.schema!=="lc-capability-review/1"||typeof x.id!=="string"||typeof x.student!=="string"||!Array.isArray(x.results)||x.results.length!==3)||new Set(v.map(x=>x.id)).size!==v.length)throw Error("能力紀錄格式異常，保留原始資料，不自動覆寫");return v;}
function readMarks(){const v=JSON.parse(localStorage.getItem(M.assessmentLogKey())||"[]");if(!Array.isArray(v)||v.length>2000)throw Error("作答情境記錄異常");return v;}
function sel(options,aria){const s=node("select");s.setAttribute("aria-label",aria);for(const [value,label] of options){const o=node("option",label);o.value=value;s.append(o);}return s;}
function opt(label,control){const d=node("label");d.append(node("span",label),control);return d;}
function entries(){return M.AXES.map(([axis])=>({axis,response_id:$("cap-source-"+axis).value,outcome:$("cap-outcome-"+axis).value,hints:$("cap-hints-"+axis).value}));}
function stash(){if(!current||!$("cap-source-concept"))return;drafts.set(current,{taught:$("cap-taught").value,entries:entries()});}
function showEvidence(axis){const e=$("cap-detail-"+axis),sid=$("cap-source-"+axis).value;e.replaceChildren();if(!sid){e.append(node("p","尚未選擇原始作答","quiet"));return;}try{const s=api.state(),source=M.sourceOf(s,current,sid);e.append(node("p","原題："+source.question),node("p","原答："+source.raw),node("small",source.pack_id+" · v"+source.version+" · "+source.submitted_at),node("p",contextLabels[M.contextOf(s,current,source,readMarks())],"quiet"));}catch(err){e.append(node("p",err.message,"error"));}}
function rebuild(){
 const s=api.state(),st=s.students.find(v=>v.id===current);if(!st)throw Error("學生不存在");
 $("cap-identity").textContent=st.name+"（"+st.id.slice(0,8)+"） · 四年級數學";
 const old=drafts.get(current);$("cap-taught").value=old?.taught||"unknown";$("cap-confirm").checked=false;
 const options=[["","尚無／不選證據"],...s.answers.filter(r=>s.assignments.some(a=>a.id===r.assignment&&a.student===current&&M.isScopePack(a.pack))).slice().reverse().map(r=>{const a=s.assignments.find(a=>a.id===r.assignment);return [r.id,a.pack.title+" v"+a.pack.version+" · "+new Date(r.at).toLocaleString("zh-TW")];})];
 const area=$("cap-entries");area.replaceChildren();
 for(const [axis,label] of M.AXES){
  const item=node("article",undefined,"cap-axis");item.append(node("h3",label));
  const source=sel(options,label+" 原始作答"),out=sel([["unknown","未知／未判讀"],["correct","家長判讀正確"],["incorrect","家長判讀錯誤"]],label+" 正確性"),hints=sel(Object.entries(hintLabels),label+" 提示觀察");
  source.id="cap-source-"+axis;out.id="cap-outcome-"+axis;hints.id="cap-hints-"+axis;
  const x=old?.entries.find(v=>v.axis===axis);if(x){source.value=x.response_id;out.value=x.outcome;hints.value=x.hints;}
  if(!source.value){out.value="unknown";hints.value="unknown";}
  const detail=node("div",undefined,"cap-source-detail");detail.id="cap-detail-"+axis;
  item.append(opt("證據來源",source),detail,opt("家長判讀",out),opt("提示觀察",hints));area.append(item);
  source.addEventListener("change",()=>{out.value="unknown";hints.value="unknown";$("cap-confirm").checked=false;showEvidence(axis);});
  for(const c of [out,hints])c.addEventListener("change",()=>{$("cap-confirm").checked=false;});
  showEvidence(axis);
 }
}
function latestRecord(){return readLedger().filter(x=>x.student===current).at(-1);}
function clearExport(){exportDraft=null;$("cap-export-preview").value="";$("cap-export-preview").hidden=true;$("cap-download").disabled=true;$("cap-download").hidden=true;}
function paint(){
 clearExport();
 const s=api.state(),records=readLedger().filter(x=>x.student===current),r=records.at(-1),area=$("cap-result"),history=$("cap-history");area.replaceChildren();history.replaceChildren();$("cap-export").disabled=true;
 if(!r){area.append(node("p","尚未確認能力摘要。原答不是直接的能力分數。","quiet"));return;}
 let valid=true;try{M.validateSources(r,s,readMarks());}catch(e){valid=false;area.append(node("p",e.message+"；不可將此摘要當作最新證據。","error"));}
 const grid=node("div",undefined,"cap-status-grid");for(const x of r.results){const card=node("div",undefined,"cap-state");card.append(node("strong",x.label),node("p",labels[x.status]||"未知"),node("small",contextLabels[x.exposure]||"未知"));grid.append(card);}
 area.append(node("h3","目前判讀（非評分）"),node("p","課綱：四年級 · "+M.SKILL+"；已教："+({yes:"是",no:"否",unknown:"未知"}[r.taught])),grid,node("p","雷達圖暫不畫：目前尚無經驗證的能力量尺；未知、未教與提示下作答不可轉成零分或數值。","quiet"),node("strong","下一步"),node("p",r.next),node("small",r.reviewed_at+" · "+r.id));
 for(const prev of records.slice().reverse()){const details=node("details"),summary=node("summary",new Date(prev.reviewed_at).toLocaleString("zh-TW")+" · "+prev.id.slice(0,8));details.append(summary,node("p",prev.next));for(const x of prev.results)details.append(node("p",x.label+"／"+labels[x.status]+(x.source?" · "+x.source.pack_id+" v"+x.source.version+" · 原答 ID "+x.source.response_id:" · 無來源")));history.append(details);}
 $("cap-export").disabled=!valid;
}
function refresh(){
 if(!api)return;
 try{const next=api.student();stash();current=next;rebuild();paint();}catch(err){say(err.message,true);$("cap-export").disabled=true;}
}
function guarded(fn){return async()=>{try{await fn();}catch(e){say(e.message,true);}};}
function launch(a){
 if(api)return;api=a;
 $("cap-taught").addEventListener("change",()=>{$("cap-confirm").checked=false;});
 $("cap-reload").addEventListener("click",guarded(()=>{stash();rebuild();paint();say("已重新讀取目前學生的已提交原答。");}));
 $("cap-save").addEventListener("click",guarded(async()=>{
  const student=current, s=api.state(), r=M.review({s,student,grade:4,taught:$("cap-taught").value,entries:entries(),confirmed:$("cap-confirm").checked,id:api.id(),at:new Date().toISOString(),marks:readMarks()});
  if(student!==api.student())throw Error("學生已切換，請重新確認");
  if(!navigator.locks?.request)throw Error("此瀏覽器無儲存互斥鎖，不儲存能力判讀；原答仍保留");
  await navigator.locks.request(LEDGER,{mode:"exclusive"},()=>{if(student!==api.student())throw Error("學生已切換，未儲存");M.validateSources(r,api.state(),readMarks());const all=readLedger();if(all.length>=1000)throw Error("本機能力紀錄已達上限");all.push(r);localStorage.setItem(LEDGER,JSON.stringify(all));});
  $("cap-confirm").checked=false;paint();say("已追加不可覆寫的本機能力摘要；沒有 AI 自動判定。");
 }));
 $("cap-next").addEventListener("click",guarded(async()=>{const r=latestRecord(),student=current;if(!r||r.taught!=="yes")throw Error("請先確認已教範圍並保存摘要");M.validateSources(r,api.state(),readMarks());if(!await LCConfirm.ask({title:"準備延後檢查？",text:"這是下一次的獨立檢查，只載入草稿，不立即指派。",confirmLabel:"準備草稿"}))return;if(student!==api.student()||latestRecord()?.id!==r.id)throw Error("學生或摘要已變更，請重新核對");M.validateSources(r,api.state(),readMarks());api.prepare(M.RECHECK_PACK);say("已載入延後新題。候選學生頁對精確此題隱藏過往作答；未查舊答及未接受提示仍需家長觀察確認。");}));
 $("cap-export").addEventListener("click",guarded(()=>{const r=latestRecord();if(!r)throw Error("尚無能力摘要");const payload=JSON.stringify(M.minimal(r,api.state(),readMarks()),null,2);exportDraft={student:current,id:r.id,payload};$("cap-export-preview").value=payload;$("cap-export-preview").hidden=false;$("cap-download").hidden=false;$("cap-download").disabled=false;say("請先檢查最小合成摘要，再確認下載；不含姓名、原答或題目。");}));
 $("cap-download").addEventListener("click",guarded(async()=>{const d=exportDraft,r=latestRecord();const verified=()=>d&&r&&d.student===api.student()&&latestRecord()?.id===d.id&&d.payload===JSON.stringify(M.minimal(r,api.state(),readMarks()),null,2);if(!verified())throw Error("摘要或學生已變更，請重新預覽");if(!await LCConfirm.ask({title:"下載合成摘要？",text:"不會自動上傳，請只在需要時手動分享。",confirmLabel:"確認下載"}))return;if(!verified())throw Error("摘要或學生已變更，請重新預覽");const url=URL.createObjectURL(new Blob([d.payload],{type:"application/json"})),link=node("a");link.href=url;link.download="LC-synthetic-capability-"+r.id.slice(0,8)+".json";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);say("已要求下載；請確認瀏覽器下載結果。也可選取上方 JSON。未自動上傳。");}));
 window.addEventListener("storage",ev=>{if(ev.key===LEDGER||ev.key===M.assessmentLogKey())refresh();});
 refresh();
}
window.LCAbilityPanel={launch,refresh};
})();

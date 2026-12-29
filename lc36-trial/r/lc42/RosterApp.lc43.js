"use strict";
const $=x=>document.getElementById(x),M=LC34Roster,C=LC34_CONTEXT;
let data=null,busy=false,selected="",pair=null,rawInvite="",expiryTimer=null, countdownTimer=null;
const bytes=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,"0")).join("");
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t))),x=>x.toString(16).padStart(2,"0")).join("");
const key="lc34-roster-pending:"+C.family+":"+C.epoch;
function msg(t){$("status").textContent=t;}
function element(tag,t){const x=document.createElement(tag);x.textContent=t;return x;}
function pending(){const s=localStorage.getItem(key);return s===null?null:M.checkPending(JSON.parse(s),C);}
function lock(fn){if(!navigator.locks?.request)throw Error("此瀏覽器不支援安全跨分頁交易，不能寫入");return navigator.locks.request(key,{mode:"exclusive"},fn);}
async function call(action,fields={}){
 const rid=bytes(16),raw=JSON.stringify({v:3,rid,family:C.family,epoch:C.epoch,action,...fields});
 let timer;try{const wire=await Promise.race([LC36Bridge.owner(raw),new Promise((_,no)=>{timer=setTimeout(()=>no(Error("未取得可信回覆")),8000)})]);
  const r=JSON.parse(wire);if(JSON.stringify(r)!==wire||r.v!==3||r.rid!==rid||!["OK","DENIED","CONFLICT","RETRY"].includes(r.code))throw Error("回覆未核對");
  return r;
 }finally{clearTimeout(timer);}
}
function active(){return data?.students.find(s=>s.id===selected&&!s.archived);}
function clearInvite(){rawInvite="";if(expiryTimer)clearTimeout(expiryTimer);if(countdownTimer)clearInterval(countdownTimer);$("invite").value="";$("invite").type="password";$("invite-box").hidden=true;}
function render(){
 if(!data){$("workspace").hidden=true;return;}
 const prev=selected;selected=data.students.some(x=>x.id===prev)?prev:(data.students.find(x=>!x.archived)?.id||data.students[0]?.id||"");
 $("workspace").hidden=false;$("identity").textContent="已讀回本機合成家庭 · "+C.family.slice(0,8);
 const list=$("roster"),select=$("student");list.replaceChildren();select.replaceChildren();
 for(const s of data.students){
  const row=element("div",s.name+" · "+s.id.slice(0,8)+(s.archived?"（已停止使用）":""));row.className="card";list.append(row);
  const item=element("option",s.name+" · "+s.id.slice(0,8)+(s.archived?"（歷史）":""));item.value=s.id;select.append(item);
 }
 if(!data.students.length)list.append(element("p","先新增你的第一位合成學生。"));select.value=selected;
 const p=pending();$("pending").textContent=p?"有一筆名冊變更尚未核對，保留原操作。":"目前沒有待確認名冊變更。";$("retry").hidden=!p;$("abandon").hidden=!p;
 const writable=data.pilot.phase==="ACTIVE"&&!busy;
 $("add").disabled=!writable||!!p;$("rename").disabled=!writable||!active()||!!p;$("archive").disabled=!writable||!active()||!!p;$("issue").disabled=!writable||!active()||data.devices.some(d=>d.student===selected&&!d.revoked&&!d.approved);
 $("retry").disabled=!writable||!p;$("abandon").disabled=busy||!p;
 $("pair-pending").textContent=pair?"有一張待確認的邀請，重試原票或先核對目前學生。":"";
 $("card").value=JSON.stringify({schema:"lc-setup-card/1",family:C.family,label:"合成家庭 "+C.family.slice(0,8),epoch:C.epoch,owner_url:C.owner_url,student_url:C.student_url,issued_at:Date.now()},null,2);
 const pendingDevices=data.devices.filter(d=>d.student===selected&&!d.revoked&&!d.approved).length;const approvalSubject=data.students.find(s=>s.id===selected);$("approval-status").textContent=approvalSubject?approvalSubject.name+" · "+approvalSubject.id.slice(0,8)+"："+(pendingDevices?pendingDevices+" 台裝置等待你核准。對照學生頁 8 位碼，再按核准此裝置。":"目前沒有待核准裝置。學生貼上邀請後，按上方「重新讀取待核准裝置」。"):"請先選學生。";
 $("devices").replaceChildren();for(const d of data.devices.filter(x=>x.student===selected)){const row=element("div",d.label+" · "+d.device.slice(0,8)+(d.revoked?"（已撤銷）":d.approved?"（已核准）":"（等待家長核准，無法讀題或交卷）"));row.className="card";if(!d.revoked&&!d.approved&&writable){const input=document.createElement("input");input.type="text";input.maxLength=8;input.autocomplete="off";input.placeholder="輸入孩子裝置畫面上的 8 位驗證碼";input.setAttribute("aria-label","核對學生裝置上的驗證碼");const b=element("button","核准此裝置");attach(b,async()=>{const verificationCode=input.value.trim().toLowerCase();if(!M.hex(verificationCode,8))throw Error("請核對孩子畫面上的驗證碼");if(!await ask("確認是 "+data.students.find(s=>s.id===d.student).name+" · "+d.student.slice(0,8)+" 的 "+d.label+"？請實際核對孩子裝置上的驗證碼。"))return;const r=await call("approve_device",{student:d.student,device:d.device,verificationCode});if(r.code!=="OK")throw Error("驗證碼不符或裝置已撤銷，沒有核准。");await refresh();if(!data.devices.some(x=>x.device===d.device&&x.student===d.student&&!x.revoked&&x.approved))throw Error("核准讀回未確認");msg("學生裝置已核准，可以打開練習。");});row.append(input,b);}if(!d.revoked&&writable){const b=element("button","撤銷此裝置");b.className="secondary";attach(b,async()=>{if(!await ask("確定撤銷 "+d.label+"？"))return;const r=await call("revoke",{device:d.device});if(r.code!=="OK")throw Error("撤權尚未確認");await refresh();if(!data.devices.some(x=>x.device===d.device&&x.revoked))throw Error("撤權讀回不符");msg("裝置已撤銷。");});row.append(b);}$("devices").append(row);}
 $("tickets").replaceChildren();for(const t of data.tickets.filter(x=>x.student===selected&&x.status==="open")){const row=element("div","未使用票 · "+t.label);if(writable){const b=element("button","取消此票");b.className="secondary";attach(b,async()=>{if(!await ask("確定取消這張票？"))return;const r=await call("cancel_ticket",{ticketId:t.ticketId});if(r.code!=="OK")throw Error("取消尚未確認");await refresh();if(!data.tickets.some(x=>x.ticketId===t.ticketId&&x.status==="cancelled"))throw Error("取消讀回不符");if(pair?.ticketId===t.ticketId)pair=null;clearInvite();msg("邀請已取消。");});row.append(b);}$("tickets").append(row);}
 if(window.LC34Learning)window.LC34Learning.render();if(window.LC35Panel)window.LC35Panel.render();if(window.LC36Backup)window.LC36Backup.onData();
}
async function refresh(){
 clearInvite();data=null;$("workspace").hidden=true;const r=await call("owner_read");if(r.code!=="OK")throw Error("目前無法確認自己的 本機合成家庭");
 const verified=M.validate(r.data,C);if(window.LC34Learning)await window.LC34Learning.validate(verified);if(window.LC35Panel)window.LC35Panel.validate(verified);data=verified;if(window.LC36Updates)window.LC36Updates.read(verified.journalRows);
 return data;
}
async function reconcile(){
 const p=pending();if(!p)return false;
 const result=M.matchPending(p,data,C);
 if(result.state==="CONFLICT")throw Error("名冊操作 ID 衝突，原待件保留");
 if(result.state==="CONFIRMED"){localStorage.removeItem(key);return true;}
 return false;
}
async function sendPending(){
 const p=pending();if(!p)throw Error("沒有待確認操作");
 // Retry only from the persisted family-bound exact original operation ID and fields.
 const r=await call(p.q.action,M.intent(p.q));await refresh();
 if(await reconcile()){msg("名冊變更已讀回核對。");return;}
 throw Error(r.code==="CONFLICT"?"名冊版本衝突；待件已保留，請核對後再處理。":"尚未取得名冊收件，請重送同一筆。");
}
const ask=t=>LCConfirm.ask({title:"確認家庭與學生",text:t,confirmLabel:"確認",cancelLabel:"取消"});
function attach(el,fn,afterRender){el.addEventListener("click",async()=>{if(busy)return;busy=true;let succeeded=false;try{await fn();succeeded=true;}catch(e){msg(e.message);}finally{busy=false;try{render();if(data&&afterRender)afterRender(succeeded);}catch(e){$("workspace").hidden=true;msg(e.message);}}});}
async function submitRoster(q){if(!data)throw Error("尚未讀回");const p=M.checkedIntent(q,data,C);
 const label=q.action==="roster_archive"?(active()?.name||"學生")+"（裝置撤銷，歷史保留）":q.name;
 if(!await ask("確認名冊變更："+label+" · "+q.student.slice(0,8)))return false;
 await lock(async()=>{if(pending())throw Error("已有待確認操作");await refresh();M.checkedIntent(q,data,C);localStorage.setItem(key,JSON.stringify(p));await sendPending();});return true;
}
async function readFamily(){await lock(async()=>{await refresh();const recovered=await reconcile();if(window.LC34Learning)await window.LC34Learning.reconcile();if(window.LC35Panel)await window.LC35Panel.reconcile();msg(recovered?"已核對上次名冊變更。":"已讀回家庭名冊。");});}
attach($("read"),readFamily);attach($("read-approval"),readFamily,()=>{$("approval-status").focus?.({preventScroll:true});$("approval-status").scrollIntoView?.({block:"start"});});
attach($("add"),async()=>{const name=$("new-name").value.trim();const saved=await submitRoster({action:"roster_add",op:bytes(16),student:bytes(16),name});if(saved&&$("new-name").value.trim()===name)$("new-name").value="";});
attach($("rename"),async()=>{const s=active();if(!s)throw Error("請先確認學生");const name=$("rename-name").value.trim();await submitRoster({action:"roster_rename",op:bytes(16),student:s.id,expectedRevision:s.revision,name});});
attach($("archive"),async()=>{const s=active();if(!s)throw Error("請先確認學生");await submitRoster({action:"roster_archive",op:bytes(16),student:s.id,expectedRevision:s.revision});});
attach($("retry"),()=>lock(sendPending));
attach($("abandon"),async()=>{if(!await ask("只放棄經 本機核對未收件的本機操作？不刪除伺服器歷史。"))return;await lock(async()=>{await refresh();if(await reconcile()){msg("此操作已收件，不放棄歷史。");return;}if(!pending())return;localStorage.removeItem(key);msg("已放棄經核對尚未收件的本機名冊操作。");});});
$("student").addEventListener("change",()=>{if(busy){$("student").value=selected;return;}selected=$("student").value;clearInvite();render();});
attach($("issue"),async()=>{const st=active(),label=$("device").value.trim();if(!st||!M.text(label))throw Error("確認學生與裝置名稱");
 if(pair&&(pair.student!==st.id||pair.label!==label))throw Error("上一張邀請仍待確認；請回到原學生或取消原票");
 if(!pair){
  if(!await ask("邀請 "+st.name+" · "+st.id.slice(0,8)+" · "+label+"？"))return;
  const ticket=bytes(16);pair={student:st.id,label,ticket,ticketId:bytes(16),ticketHash:await sha(ticket)};
 }
 const {ticket,...q}=pair;const r=await call("ticket",q);if(r.code!=="OK"||r.data?.ticketId!==q.ticketId)throw Error("邀請尚未確認；可重試原票");
 await refresh();const t=data.tickets.find(t=>t.ticketId===q.ticketId&&t.student===q.student&&t.status==="open"&&t.expires===r.data.expires);
 if(!t||selected!==st.id||!active()||active().revision!==st.revision||active().name!==st.name||Date.now()>=t.expires)throw Error("邀請目標或期限讀回不符");
 rawInvite=JSON.stringify({schema:"lc-student-invite/1",family:C.family,epoch:C.epoch,student:st.id,student_label:st.name,student_url:C.student_url,ticket,expires_at:t.expires});
 $("invite").value=rawInvite;$("invite").type="password";$("invite-box").hidden=false;$("invite-target").textContent="學生："+st.name+" · "+st.id.slice(0,8)+"，到期 "+new Date(t.expires).toLocaleTimeString();pair=null;expiryTimer=setTimeout(clearInvite,Math.max(0,t.expires-Date.now()));if(typeof setInterval==="function")countdownTimer=setInterval(()=>{if(rawInvite)$("invite-target").textContent="學生："+st.name+" · "+st.id.slice(0,8)+"，剩餘 "+Math.max(0,Math.ceil((t.expires-Date.now())/1000))+" 秒";},1000);msg("已讀回一次性邀請；孩子貼上後，請重新讀取並核對裝置驗證碼才啟用。");
});
attach($("show"),async()=>{if(!rawInvite)throw Error("邀請已清除");$("invite").type=$("invite").type==="password"?"text":"password";});
attach($("copy"),async()=>{if(!rawInvite)throw Error("邀請已清除");if(!await ask("只私下複製給目前學生的裝置？"))return;if(!rawInvite)throw Error("邀請已到期");
 try{await navigator.clipboard.writeText(rawInvite);msg("邀請已複製，請貼到學生固定加入頁。");}catch(_){$("invite").type="text";$("invite").select();msg("剪貼簿不可用，請手動複製已選取的邀請；不要公開。");}});
attach($("clear"),async()=>{clearInvite();msg("已關閉本機顯示；未使用票仍可由家長取消。");});
window.addEventListener("pagehide",clearInvite);

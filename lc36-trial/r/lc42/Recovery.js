"use strict";
(()=>{
const $=id=>document.getElementById(id),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,"0")).join(""),script=document.currentScript.src;
let snapshot=null,preview=null,busy=false;
function status(t){$("recovery-status").textContent=t;}
function clear(){preview=null;$("recovery-preview").value="";$("recovery-download").disabled=true;}
async function load(){
 const w=new Worker(new URL("RecoveryWorker.js",script)),timer=setTimeout(()=>w.terminate(),10000);
 try{return await new Promise((ok,no)=>{w.onmessage=e=>e.data.ok?ok(e.data):no(Error(e.data.error));w.onerror=()=>no(Error("無法載入唯讀資料"));w.postMessage("read");setTimeout(()=>no(Error("讀取逾時")),9500);});}finally{clearTimeout(timer);w.terminate();}
}
async function read(){
 clear();snapshot=null;$("recovery-student").replaceChildren();$("recovery-prepare").disabled=true;
 try{const {data,context}=await load();LC34Roster.validate(data,context);LC35Ability.validate(data,context);
 for(const a of data.assignments)if(a.packHash!==await sha(JSON.stringify(a.pack)))throw Error("教材雜湊不符");
 snapshot={data,context};for(const s of data.students){const o=document.createElement("option");o.textContent=s.name+" · "+s.id.slice(0,8);o.value=s.id;$("recovery-student").append(o);} $("recovery-prepare").disabled=!data.students.length;status("已核對 "+data.journalRows+" 筆來源紀錄，唯讀。");}catch(e){status(e.message);}
}
$("recovery-read").addEventListener("click",async()=>{if(busy)return;busy=true;try{await read();}finally{busy=false;}});
$("recovery-student").addEventListener("change",clear);
$("recovery-prepare").addEventListener("click",async()=>{if(busy||!snapshot)return;busy=true;clear();try{const s=$("recovery-student").value,payload=LC35Ability.backup(snapshot.data,s,LC31_CURRICULUM,"archive"),bundle={payload,sha256:await sha(JSON.stringify(payload))};if(s!==$("recovery-student").value)return;preview={s,head:snapshot.data.journalHead,raw:JSON.stringify(bundle,null,2)};$("recovery-preview").value=preview.raw;$("recovery-download").disabled=false;status("已準備單一學生資料；請妥善保存，不上傳 AI。");}catch(e){status(e.message);}finally{busy=false;}});
$("recovery-download").addEventListener("click",async()=>{if(busy||!preview)return;const p=preview;busy=true;try{if(!await LCConfirm.ask({title:"私人唯讀備份",text:"下載此學生的私人合成學習資料？包含原答，勿公開。"}))return;const fresh=await load();if(fresh.data.journalHead!==p.head||p.s!==$("recovery-student").value||preview!==p){clear();throw Error("來源已變更，請重新讀取");}const url=URL.createObjectURL(new Blob([p.raw],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="LC-recovery-"+p.s.slice(0,8)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status("已準備下載，來源未寫入。");}catch(e){status(e.message);}finally{busy=false;}});
$("recovery-read").click();
})();

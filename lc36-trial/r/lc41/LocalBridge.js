"use strict";
const LC36Bridge=(()=>{
 const w=new Worker(new URL("LocalProtocolWorker.js",document.currentScript.src)), pending=new Map();
 let seq=0,offline=false,lose=false;
 w.onmessage=e=>{const p=pending.get(e.data.id);if(!p)return;pending.delete(e.data.id);clearTimeout(p.timer);if(e.data.error)p.no(Error(e.data.error));else p.ok(e.data.data);};
 w.onerror=()=>{for(const [,p] of pending){clearTimeout(p.timer);p.no(Error("試用服務無法啟動"));}pending.clear();};
 function send(kind,raw,endpoint){return new Promise((ok,no)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);no(Error("未取得本機核對回覆"))},6000);pending.set(id,{ok,no,timer});w.postMessage({id,kind,raw,endpoint});});}
 async function student(raw,endpoint){if(offline)throw Error("模擬斷線：未送出，原答保留在本機待件");const r=await send("student",raw,endpoint);if(lose&&JSON.parse(raw).action==="submit"){lose=false;document.getElementById("trial-lose").checked=false;throw Error("模擬回應遺失：收件未知，請重新讀取，不用重填原答");}return r;}
 return{context:()=>send("context"),owner:async raw=>JSON.stringify(await send("owner",raw)),student,setOffline:x=>{offline=x},setLose:x=>{lose=x}};
})();

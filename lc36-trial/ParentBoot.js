"use strict";
(async()=>{
 try{
  const c=await LC36Bridge.context();window.LC34_CONTEXT=Object.freeze(c);
  let newest=0,seen=0;
  function notice(){document.getElementById("trial-updates").textContent=newest>seen?"學生有新配對或作答紀錄，請按重新讀取本機家庭。":"學生交卷或等待核准後，可重新讀取。";}
  window.LC36Updates={read(n){seen=n;notice();}};
  if(typeof BroadcastChannel==="function"){const updates=new BroadcastChannel("lc36-local-updates");updates.addEventListener("message",e=>{if(e.data?.family===c.family&&Number.isInteger(e.data.rows)){newest=Math.max(newest,e.data.rows);notice();}});window.addEventListener("pagehide",()=>updates.close(),{once:true});}
  const files=["RosterController.js","UXConfirm.js","curriculum.js","learning-next.js","learning-next-ui.js","RosterApp.js","LearningApp.js","AbilityModel.js","AbilityApp.js","BackupView.js"];
  for(const f of files)await new Promise((ok,no)=>{const s=document.createElement("script");s.src=f;s.onload=ok;s.onerror=()=>no(Error("試用載入失敗："+f));document.head.append(s);});
  document.getElementById("read").click();
 }catch(e){document.getElementById("status").textContent=e.message;}
})();

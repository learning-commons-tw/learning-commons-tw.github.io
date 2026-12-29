"use strict";
const LC42_ASSET_ROOT=document.currentScript.src;
(async()=>{
 try{
  const c=await LC36Bridge.context();window.LC34_CONTEXT=Object.freeze(c);
  let newest=0,seen=0;
  function notice(){document.getElementById("trial-updates").textContent=newest>seen?"學生有新配對或作答紀錄，請按重新讀取本機家庭。若學生等核准，往下到「學生裝置加入」核准。":"學生交卷或等待核准後，可重新讀取。";}
  window.LC36Updates={read(n){seen=n;notice();}};
  if(typeof BroadcastChannel==="function"){const updates=new BroadcastChannel("lc36-local-updates");updates.addEventListener("message",e=>{if(e.data?.family===c.family&&Number.isInteger(e.data.rows)){newest=Math.max(newest,e.data.rows);notice();}});window.addEventListener("pagehide",()=>updates.close(),{once:true});}
  const files=["RosterController.js","SortModel.js","MaterialExchange.js","UXConfirm.js","curriculum.js","learning-next.js","learning-next-ui.js","RosterApp.lc43.js","CatalogBundle.lc45.js","SharedCatalog.lc45.js","RemoteCatalog.lc46.js","LearningApp.lc46.js","AbilityModel.js","AbilityApp.lc43.js","CompareSnapshot.js","BackupView.js"];
  for(const f of files){try{await new Promise((ok,no)=>{const s=document.createElement("script");s.src=new URL(f,LC42_ASSET_ROOT).href;s.onload=ok;s.onerror=()=>no(Error("試用載入失敗："+f));document.head.append(s);});}catch(e){if(!["CatalogBundle.lc45.js","SharedCatalog.lc45.js"].includes(f))throw e;}}
  document.getElementById("read").click();
 }catch(e){document.getElementById("status").textContent=e.message;}
})();

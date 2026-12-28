"use strict";
(async()=>{
 try{
  const c=await LC36Bridge.context();window.LC34_CONTEXT=Object.freeze(c);
  const files=["RosterController.js","UXConfirm.js","curriculum.js","learning-next.js","learning-next-ui.js","RosterApp.js","LearningApp.js","AbilityModel.js","AbilityApp.js","BackupView.js"];
  for(const f of files)await new Promise((ok,no)=>{const s=document.createElement("script");s.src=f;s.onload=ok;s.onerror=()=>no(Error("試用載入失敗："+f));document.head.append(s);});
  document.getElementById("read").click();
 }catch(e){document.getElementById("status").textContent=e.message;}
})();

// Declarative, no code execution, no hidden answer key, no inference of correct classification.
const LCSort = (() => {
 "use strict";
 const labels=(xs,min,max)=>Array.isArray(xs)&&xs.length>=min&&xs.length<=max&&new Set(xs).size===xs.length&&xs.every(s=>typeof s==="string"&&s===s.trim()&&s.length>=1&&s.length<=45&&!/[\x00-\x1f\x7f]/.test(s));
 function validate(m){if(!m||Array.isArray(m)||Object.keys(m).sort().join("|")!=="groups|items"||!labels(m.groups,2,4)||!labels(m.items,2,10))throw Error("分類需 2–4 個不同名稱、2–10 張不同卡片，每行 1–45 字。不可附加程式或答案鍵。");return {groups:m.groups.slice(),items:m.items.slice()};}
 return{validate};
})();
if(typeof module!=="undefined")module.exports=LCSort;

"use strict";
function make(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function svg(tag,attrs={}){const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;}
function buoyancy(root){
 const e=make("div",undefined,"exp"),label=make("label","物體質量（公克）"),range=make("input");range.type="range";range.min="2";range.max="18";range.step=".5";range.value="5";range.id="mass";label.htmlFor="mass";
 const status=make("p",undefined,"formula");status.setAttribute("aria-live","polite");const shape=svg("svg",{viewBox:"0 0 320 235",class:"tank",role:"img","aria-label":"水槽內物體的浮沉動態示意"});
 shape.append(svg("rect",{x:25,y:20,width:270,height:195,rx:8,fill:"#f8fcff",stroke:"#345c77","stroke-width":3}),svg("rect",{x:27,y:80,width:266,height:133,fill:"#bfe5fa"}),svg("line",{x1:27,x2:293,y1:80,y2:80,stroke:"#2772ad","stroke-width":2}));
 const group=svg("g",{class:"object"});group.append(svg("rect",{x:135,y:0,width:50,height:50,rx:6,fill:"#f6b24b",stroke:"#7a4a0c","stroke-width":2}));shape.append(group);
 const legend=make("p","水面以上的空間表示空氣，藍色表示水；橙色方塊表示固定體積物體。","small");e.append(label,range,status,shape,legend);root.append(e);
 const update=()=>{const m=Number(range.value),rho=m/10;let t,y;if(rho<1){t="上浮／部分浸沒";y=80-50+50*rho;}else if(rho===1){t="懸浮（與水等密度）";y=125;}else{t="下沉至底部";y=163;}group.setAttribute("transform","translate(0 "+y+")");status.textContent=m+" g ÷ 10 cm³ = "+rho.toFixed(2)+" g/cm³ · "+t;};range.addEventListener("input",update);update();
}
function fractions(root){
 const e=make("div",undefined,"exp"),info=make("p",undefined,"formula"),vals=[{n:1,d:2},{n:2,d:4}], strips=[];
 info.setAttribute("aria-live","polite");e.append(info);
 function draw(){for(let i=0;i<2;i++){const v=vals[i],{bar,heading,num}=strips[i];num.max=v.d;num.value=v.n;heading.textContent=(i?"B":"A")+"： "+v.n+"/"+v.d;bar.replaceChildren();for(let a=0;a<v.d;a++)bar.append(make("span",undefined,"part"+(a<v.n?" fill":"")));bar.setAttribute("aria-label",heading.textContent);}const c=vals[0].n*vals[1].d-vals[1].n*vals[0].d;info.textContent=vals[0].n+"/"+vals[0].d+" "+(c>0?"＞":c<0?"＜":"＝")+" "+vals[1].n+"/"+vals[1].d;}
 for(let i=0;i<2;i++){const heading=make("strong"),bar=make("div",undefined,"strip"),controls=make("div",undefined,"controls"),num=make("input"),den=make("input");for(const a of [num,den])a.type="range";num.min=0;den.min=2;den.max=12;den.value=vals[i].d;
 const labels=[make("label","分子"),make("label","分母")];labels[0].append(num);labels[1].append(den);controls.append(...labels);e.append(heading,bar,controls);strips.push({bar,heading,num});num.addEventListener("input",()=>{vals[i].n=Number(num.value);draw();});den.addEventListener("input",()=>{vals[i].d=Number(den.value);vals[i].n=Math.min(vals[i].n,vals[i].d);draw();});}root.append(e);draw();
}


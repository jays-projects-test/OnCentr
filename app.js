"use strict";
const $=id=>document.getElementById(id), canvas=$("editorCanvas"), ctx=canvas.getContext("2d");
const makeSide=()=>({img:null,originalImg:null,name:"",w:0,h:0,outer:null,inner:null,confirmed:false,zoom:1,panX:0,panY:0,angle:0,baseAngle:0,rotationPos:0});
const sides={front:makeSide(),back:makeSide()};
const gradeGroups=[
 {title:"Main",items:[
  {id:"psa10",standardsName:"PSA 10",designation:"Gem Mint",name:"PSA",label:"PSA 10",short:"PSA 10",front:55,back:75},
  {id:"bgs10",standardsName:"Beckett 10",designation:"Pristine",name:"BGS",label:"Beckett 10",short:"BGS 10",front:50,back:60,reference:true},
  {id:"tag10",standardsName:"TAG 10",designation:"Gem Mint",name:"TAG",label:"TAG 10",short:"TAG 10",front:55,back:65},
  {id:"ace10",standardsName:"ACE 10",designation:"Gem Mint",name:"ACE",label:"ACE 10",short:"ACE 10",front:60,back:60,strict:true,reference:true}
 ]},
 {title:"Elite",items:[
  {id:"bgsbl",standardsName:"Beckett 10",designation:"Black Label",name:"BGS",label:"Beckett Black Label",short:"BGS BL",front:50,back:55},
  {id:"tagp10",standardsName:"TAG 10",designation:"Pristine",name:"TAG",label:"TAG Pristine 10",short:"TAG P10",front:51,back:52},
  {id:"cgcp10",standardsName:"CGC 10",designation:"Pristine",name:"CGC",label:"CGC Pristine 10",short:"CGC P10",front:50,back:50,reference:true},
  {id:"agsl10",standardsName:"AGS 10",designation:"Legendary",name:"AGS",label:"AGS Legendary 10",short:"AGS L10",front:55,back:55,reference:true}
 ]},
 {title:"Other",items:[
  {id:"cgc10",standardsName:"CGC 10",designation:"Gem Mint",name:"CGC",label:"CGC Gem Mint 10",short:"CGC 10",front:55,back:75},
  {id:"sgcp10",standardsName:"SGC 10",designation:"Pristine",name:"SGC",label:"SGC Pristine 10",short:"SGC P10",front:50,back:50,reference:true},
  {id:"ags10",standardsName:"AGS 10",designation:"Gem Mint",name:"AGS",label:"AGS Gem Mint 10",short:"AGS 10",front:60,back:60,reference:true},
  {id:"ggf10",standardsName:"GetGraded 10",designation:"Flawless",name:"GG",label:"GetGraded Flawless 10",short:"GG FL10",front:50,back:50,reference:true},
  {id:"gg10",standardsName:"GetGraded 10",designation:"Gem Mint",name:"GG",label:"GetGraded Gem Mint 10",short:"GG 10",front:60,back:60,reference:true}
 ]}
];
// Only the primary grading criteria generate pass/fail assessments.
const companies=gradeGroups[0].items;
const assessmentLimit=(c,side)=>c[side]===null?"Not assessed":(c.strict?"&lt;":"")+c[side]+"/"+(100-c[side]);
function renderStandards(){
 $("standardTables").innerHTML=gradeGroups.map(group=>'<h2 class="standards-group-heading">'+group.title+'</h2><table><thead><tr><th>Company</th><th>Front</th><th>Back</th></tr></thead><tbody>'+group.items.map(c=>'<tr><td>'+c.standardsName+'<small>'+c.designation+'</small></td><td>'+assessmentLimit(c,"front")+'</td><td>'+assessmentLimit(c,"back")+'</td></tr>').join("")+'</tbody></table>').join("");
}

let cardType="standard", active="front",mode="inner",fileSide="front",frame={scale:1,x:0,y:0,w:0,h:0},drag=null,pinch=null,toastTimer,exportFiles=[],exportVersion=0,previewUrls=[];
let points=new Map(),ignoreUntilClear=false,cardSession=0;
const cur=()=>sides[active], cap=s=>s[0].toUpperCase()+s.slice(1);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const fmt=n=>n.toFixed(2).replace(/0$/,"").replace(/\.0$/,"");
function isEReaderFront(side){return cardType==="ereader"&&side==="front"}
function initGuides(s,side=active){const n=Math.min(s.w,s.h),g=n*.035;s.outer={l:s.w*.15,r:s.w*.85,t:s.h*.12,b:s.h*.88};const o=s.outer;s.inner={l:o.l+g,r:o.r-g,t:o.t+g,b:o.b-g};s.confirmed=false}
function measurement(s,side=s===sides.back?"back":"front"){if(!s.img||!s.outer||!s.inner)return null;const o=s.outer,i=s.inner;const l=i.l-o.l,r=o.r-i.r,t=i.t-o.t,b=o.b-i.b; if(Math.min(l,r,t,b)<=0)return null;const estimated=isEReaderFront(side),a=estimated?100*t/(t+r):100*l/(l+r),d=estimated?100*l/(l+b):100*t/(t+b);return {lr:[a,100-a],tb:[d,100-d],worst:Math.max(a,100-a,d,100-d),estimated}}
function ratioText(m){return (m.estimated?"T/R ":"L/R ")+m.lr.map(fmt).join("/")+" · "+(m.estimated?"L/B ":"T/B ")+m.tb.map(fmt).join("/")}
function selectCardType(type){if(type===cardType||!["standard","ereader"].includes(type))return;cardType=type;for(const side of ["front","back"]){sides[side].confirmed=false}mode="inner";render();draw();notify("Layout changed. Check guides and lock each side again.")}
function pass(m,c,side){return m!==null&&c[side]!==null&&(c.strict?m.worst<c[side]-1e-9:m.worst<=c[side]+1e-9)}
function confirmedSides(){return ["front","back"].filter(side=>sides[side].confirmed&&measurement(sides[side]))}
function sideStatus(c,side){if(c[side]===null)return {label:"Not assessed",cls:"",desc:"Centering is not assessed by this grader"};const s=sides[side],m=measurement(s);if(!m)return {label:"Not measured",cls:""};const ok=pass(m,c,side);return {label:s.confirmed?(ok?"Pass":"Fail"):"Pending",cls:s.confirmed?(ok?"good":"bad"):"",desc:(!s.confirmed?"Unconfirmed preview. ":"")+(m.estimated?"Estimated centering. ":"")+(ok?"Within centering limit":"Outside centering limit")}}
function statusFor(c){if(c.front===null&&c.back===null)return {label:"Not assessed",cls:"",desc:"Centering is not assessed by this grader"};const checked=confirmedSides(),f=checked.includes("front"),b=checked.includes("back");if(!f&&!b)return {label:"Pending",cls:"",desc:"Confirm a side"};if(f&&b){const fp=pass(measurement(sides.front),c,"front"),bp=pass(measurement(sides.back),c,"back");return {label:fp&&bp?"Pass":"Fail",cls:fp&&bp?"pass":"fail",desc:fp&&bp?"Both sides within limits":(!fp&&!bp?"Both sides outside limits":!fp?"Front outside limits":"Back outside limits")}}
const side=checked[0],ok=pass(measurement(sides[side]),c,side);return {label:ok?"Pass":"Fail",cls:ok?"pass":"fail",desc:cap(side)+" "+(ok?"within":"outside")+" centering limits. Other side not confirmed."}}
function renderInstant(){$("instantScore").style.visibility="";const s=cur(),m=s.confirmed?measurement(s):null,visible=!!m;$("instantScore").hidden=!visible;$("stage").classList.toggle("confirmed",visible);$("stageBadge").hidden=!s.img||visible;if(!visible)return;
const results=companies.filter(c=>c[active]!==null).map(c=>pass(m,c,active));$("instantSummary").textContent=cap(active)+" · "+results.filter(Boolean).length+"/"+results.length+(m.estimated?" est. pass":" pass");$("instantRatios").textContent=ratioText(m);$("instantGrades").innerHTML='<div class="instant-grade-group">'+companies.map(c=>{const assessed=c[active]!==null,ok=pass(m,c,active);return '<span class="instant-grade '+(assessed?(ok?"pass":"fail"):"neutral")+'" aria-label="'+c.label+' centering '+(assessed?(ok?"Pass":"Fail"):"Not assessed")+'">'+c.short+' '+(assessed?(ok?"PASS":"FAIL"):"N/A")+'</span>'}).join("")+'</div>'}

function setSide(side){clearGesture();active=side;mode="inner";render();requestAnimationFrame(draw)}
function render(){const s=cur();document.querySelectorAll("[data-card-type]").forEach(b=>{const on=b.dataset.cardType===cardType;b.classList.toggle("active",on);b.setAttribute("aria-pressed",String(on))});document.querySelectorAll(".side-tab").forEach(el=>el.classList.toggle("active",el.dataset.side===active));for(const side of ["front","back"]){const a=sides[side];$(side+"Status").textContent=a.img?(a.confirmed?"Confirmed":"Adjust guides"):"Add photo";$(side+"Dot").className="tab-dot "+(a.confirmed?"ready":a.img?"editing":"")}
$("currentSide").textContent=cap(active)+" side";$("imageMeta").textContent=s.img?s.w+" × "+s.h+" px · "+(s.name.startsWith("Sample")?"Sample photo":"Local photo"):"No photo selected";$("uploadTitle").textContent="Add your "+active+" photo";$("replaceBtn").hidden=!s.img;$("resetBtn").hidden=!s.img;$("empty").hidden=!!s.img;canvas.hidden=!s.img;$("stage").classList.toggle("has-photo",!!s.img);if(s.img){$("stage").style.setProperty("--photo-ratio",String(s.w/s.h));$("stage").style.setProperty("--photo-max-width",Math.round(700*s.w/s.h)+"px")}$("controls").hidden=!s.img;$("autoBtn").disabled=!s.img||s.confirmed;$("rotationSlider").disabled=!s.img||s.confirmed;$("resetBtn").disabled=s.confirmed;syncRotation(s);$("stageBadge").hidden=!s.img;setModeVisual();renderResults()}
function setModeVisual(){const confirmed=cur().confirmed;document.querySelectorAll(".mode").forEach(el=>{const selected=!confirmed&&el.dataset.mode===mode;el.classList.toggle("active",selected);el.disabled=confirmed;el.setAttribute("aria-pressed",String(selected))});$("stageLabel").textContent=mode.toUpperCase()+" BORDER";$("stageBadge").classList.toggle("verified",confirmed);$("stageBadge").firstElementChild.style.background=mode==="inner"&&!confirmed?"#fff":"#d9b66a";$("guideHint").textContent=confirmed?"Tap Unlock card to edit. Pinch to zoom.":mode==="inner"?"Drag the white dashes to the inner border. Pinch to zoom.":"Drag the gold dashes to the card edges. Pinch to zoom.";canvas.style.cursor=confirmed?(cur().zoom>1?"grab":"default"):"crosshair"}
function renderResults(){$("frontPair1").textContent=isEReaderFront("front")?"Top / Right (narrow)":"Left / Right";$("frontPair2").textContent=isEReaderFront("front")?"Left / Bottom (wide)":"Top / Bottom";$("layoutNotice").hidden=cardType!=="ereader";for(const [side,prefix] of [["front","f"],["back","b"]]){const s=sides[side],m=measurement(s),state=$(prefix+"State");state.textContent=s.confirmed?"Confirmed":s.img?"Unconfirmed":"Not measured";state.className="measure-state"+(s.confirmed?" confirmed":"");for(const key of ["lr","tb"]){const label=$(prefix+key),bar=$(prefix+key+"Bar");label.textContent=m?m[key].map(fmt).join(" / "):"— / —";bar.classList.toggle("measured",!!m);bar.firstElementChild.style.width=(m?m[key][0]:50)+"%"}}
$("grades").innerHTML=companies.map(c=>{const r=statusFor(c),f=sideStatus(c,"front"),b=sideStatus(c,"back");return '<div class="grade-report"><div class="grade grade-row"><div class="grade-icon">'+c.name+'</div><div class="grade-desc"><strong>'+c.label+'</strong><small class="grading-detail">'+(c.label===c.standardsName?c.designation+' · ':'')+'F '+assessmentLimit(c,"front")+' · B '+assessmentLimit(c,"back")+(c.reference?' · Reference':'')+'</small><div class="grade-side-details"><span title="'+(f.desc||f.label)+'" class="'+f.cls+'">F: '+f.label+'</span><span title="'+(b.desc||b.label)+'" class="'+b.cls+'">B: '+b.label+'</span></div></div><span title="'+r.desc+'" class="grade-status '+r.cls+'">'+r.label+'</span></div>'+(r.cls==="fail"?'<details class="failure-detail" data-company="'+c.id+'"><summary>Why it failed</summary><div class="failure-content"></div></details>':'')+'</div>'}).join("");
$("grades").querySelectorAll(".failure-detail").forEach(d=>d.addEventListener("toggle",()=>{if(d.open&&!d.querySelector(".failure-content").hasChildNodes())renderFailure(d,companies.find(c=>c.id===d.dataset.company))}));

const checked=confirmedSides(),count=checked.length*5;$("exportBtn").disabled=!count;renderInstant();
const s=cur();$("confirmBtn").disabled=!s.img||(!s.confirmed&&!measurement(s));$("confirmBtn").innerHTML='<svg><use href="#'+(s.confirmed?"lock":"unlock")+'"/></svg> '+(s.confirmed?"Unlock card":"Lock card");$("confirmBtn").setAttribute("aria-pressed",String(s.confirmed));$("confirmBtn").title=s.confirmed?"Unlock card to adjust guides":"Lock card and calculate report";$("confirmBtn").classList.toggle("confirmed",s.confirmed)}
// Report the exact confirmed border comparisons that exceeded the selected rule.
function failedPairs(m,c,side){
 const pairs=m.estimated?[["Top / Right",["top","right"],m.lr],["Left / Bottom",["left","bottom"],m.tb]]:[["Left / Right",["left","right"],m.lr],["Top / Bottom",["top","bottom"],m.tb]];
 return pairs.filter(([, ,ratio])=>!pass({worst:Math.max(...ratio)},c,side)).map(([label,edges,ratio])=>({label,edges,ratio,worst:Math.max(...ratio),excess:Math.max(0,Math.max(...ratio)-c[side]),thick:edges[ratio[0]>=ratio[1]?0:1]}))
}
function failureSnapshot(s,side,pairs){
 const out=document.createElement("canvas"),g=out.getContext("2d"),o=s.outer,i=s.inner,region=exportRegion(s,null);
 const k=Math.min(720/region.w,920/region.h);out.width=Math.max(1,Math.round(region.w*k));out.height=Math.max(1,Math.round(region.h*k));g.fillStyle="#101012";g.fillRect(0,0,out.width,out.height);
 drawRegion(g,s,region,{x:0,y:0,w:out.width,h:out.height},true);
 const scale=Math.min(out.width/region.w,out.height/region.h),dx=(out.width-region.w*scale)/2,dy=(out.height-region.h*scale)/2;
 g.save();g.translate(dx-region.x*scale,dy-region.y*scale);g.scale(scale,scale);
 const stripes={left:[o.l,i.t,i.l-o.l,i.b-i.t],right:[i.r,i.t,o.r-i.r,i.b-i.t],top:[i.l,o.t,i.r-i.l,i.t-o.t],bottom:[i.l,i.b,i.r-i.l,o.b-i.b]};
 const edges=new Set(pairs.flatMap(p=>p.edges));
 for(const edge of edges){const rect=stripes[edge];g.fillStyle="rgba(237,76,82,.40)";g.fillRect(...rect);g.lineWidth=3.5/scale;g.strokeStyle="#ff777c";g.strokeRect(...rect)}
 for(const edge of edges){const r=stripes[edge],x=r[0]+r[2]/2,y=r[1]+r[3]/2;g.fillStyle="#201315";g.strokeStyle="#ff777c";g.lineWidth=2/scale;g.beginPath();g.arc(x,y,13/scale,0,Math.PI*2);g.fill();g.stroke();g.fillStyle="#fff";g.font="bold "+16/scale+"px Arial";g.textAlign="center";g.textBaseline="middle";g.fillText(edge[0].toUpperCase(),x,y)}
 g.restore();out.setAttribute("role","img");out.setAttribute("aria-label",cap(side)+" photo with "+[...edges].join(", ")+" borders highlighted red");return out
}
function renderFailure(detail,c){
 const content=detail.querySelector(".failure-content");
 for(const side of confirmedSides()){
  const s=sides[side],m=measurement(s,side),pairs=failedPairs(m,c,side);if(!pairs.length)continue;
  const section=document.createElement("section");section.className="failure-side";
  const h=document.createElement("h4");h.textContent=cap(side)+(m.estimated?" · e-Reader estimate":"");section.append(h);
  for(const p of pairs){
   const row=document.createElement("div");row.className="failure-pair";
   const limit=(c.strict?"< ":"")+c[side]+"/"+(100-c[side]);
   row.innerHTML='<strong>'+p.label+' <span>'+p.ratio.map(fmt).join(' / ')+'</span></strong><small>Limit '+limit+' · '+(p.excess>1e-9?fmt(p.excess)+' percentage points over':"strict boundary not met")+' · '+cap(p.thick)+' border wider</small>';
   section.append(row)
  }
  section.append(failureSnapshot(s,side,pairs));const note=document.createElement("p");note.className="muted";note.textContent="Red marks the border pairs outside the centering limit (not card damage).";section.append(note);content.append(section)
 }
}
function markChanged(){const wasConfirmed=cur().confirmed;cur().confirmed=false;if(wasConfirmed){mode="inner";render()}else renderResults()}
function drawPhoto(c,s){c.save();c.translate(s.w/2,s.h/2);c.rotate(s.angle*Math.PI/180);c.drawImage(s.img,-s.w/2,-s.h/2,s.w,s.h);c.restore()}
// Cover the viewport with the actual photo, clamping pan in the photo's rotated coordinate space.
function lockedFrame(s,w,h){const theta=s.angle*Math.PI/180,cos=Math.cos(theta),sin=Math.sin(theta),a=Math.abs(cos),b=Math.abs(sin),spanU=a*w+b*h,spanV=b*w+a*h;const scale=Math.max(spanU/s.w,spanV/s.h)*Math.max(1,s.zoom),cx=w/2,cy=h/2,maxU=Math.max(0,(s.w*scale-spanU)/2),maxV=Math.max(0,(s.h*scale-spanV)/2);
if(s.zoom<=1){s.panX=0;s.panY=0}else{const u=clamp(cos*s.panX+sin*s.panY,-maxU,maxU),v=clamp(-sin*s.panX+cos*s.panY,-maxV,maxV);s.panX=cos*u-sin*v;s.panY=sin*u+cos*v}
return {scale,x:cx-s.w*scale/2+s.panX,y:cy-s.h*scale/2+s.panY,w,h,cx,cy}}
function draw(){const s=cur();if(!s.img||canvas.hidden)return;const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;const dpr=Math.min(window.devicePixelRatio||1,3);let w=rect.width,h=rect.height;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);ctx.clearRect(0,0,w,h);
const o=s.outer,i=s.inner;frame=lockedFrame(s,w,h);const {scale,x,y}=frame;
ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);drawPhoto(ctx,s);ctx.restore();
if(s.confirmed){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);drawConfirmedBorder(ctx,s,scale);ctx.restore();
  return;
}
function rectGuide(r,kind){const sel=mode===kind,col=kind==="outer"?"#e4bd66":"#ffffff",l=x+r.l*scale,rr=x+r.r*scale,t=y+r.t*scale,b=y+r.b*scale;
ctx.save();ctx.lineCap="butt";ctx.setLineDash([7,8]);ctx.strokeStyle="rgba(0,0,0,.74)";ctx.lineWidth=sel?3.6:2.7;ctx.strokeRect(l,t,rr-l,b-t);ctx.strokeStyle=col;ctx.lineWidth=sel?1.9:1.4;ctx.strokeRect(l,t,rr-l,b-t);ctx.setLineDash([]);if(sel){const mX=(l+rr)/2,mY=(t+b)/2;for(const [px,py] of [[l,t],[rr,t],[l,b],[rr,b],[mX,t],[mX,b],[l,mY],[rr,mY]]){ctx.fillStyle="#111113";ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(px-5.5,py-5.5,11,11,2);ctx.fill();ctx.stroke()}}ctx.restore()}
if(mode==="outer"){rectGuide(i,"inner");rectGuide(o,"outer")}else{rectGuide(o,"outer");rectGuide(i,"inner")}
}
function drawConfirmedBorder(g,s,scale){
 const o=s.outer,i=s.inner;
 g.save();g.beginPath();g.rect(o.l,o.t,o.r-o.l,o.b-o.t);g.rect(i.l,i.t,i.r-i.l,i.b-i.t);g.fillStyle="rgba(217,182,106,.21)";g.fill("evenodd");
 g.setLineDash([]);for(const [r,col] of [[o,"#e9c675"],[i,"#ffe6a6"]]){g.lineWidth=4.5/scale;g.strokeStyle="rgba(10,10,12,.7)";g.strokeRect(r.l,r.t,r.r-r.l,r.b-r.t);g.lineWidth=2.5/scale;g.strokeStyle=col;g.strokeRect(r.l,r.t,r.r-r.l,r.b-r.t)}g.restore()
}
function setMode(m){if(cur().confirmed)return;mode=m;setModeVisual();draw()}
function setZoom(z,anchor){const s=cur();if(!s.img)return;const old=s.zoom, next=clamp(z,1,10);if(anchor){const dx=anchor.x-frame.cx,dy=anchor.y-frame.cy; s.panX=dx-(dx-s.panX)*next/old;s.panY=dy-(dy-s.panY)*next/old}else{s.panX*=next/old;s.panY*=next/old} s.zoom=next;if(next===1){s.panX=0;s.panY=0}draw()}
function constrainEdge(s,kind,edge,n){const r=s[kind],other=s[kind==="outer"?"inner":"outer"];const gap=Math.max(.3,Math.min(s.w,s.h)*.0002);
if(kind==="outer"){if(edge==="l")r.l=clamp(n,0,other.l-gap);if(edge==="r")r.r=clamp(n,other.r+gap,s.w);if(edge==="t")r.t=clamp(n,0,other.t-gap);if(edge==="b")r.b=clamp(n,other.b+gap,s.h)}
else{if(edge==="l"){r.l=clamp(n,gap,r.r-gap);other.l=Math.min(other.l,r.l-gap)}if(edge==="r"){r.r=clamp(n,r.l+gap,s.w-gap);other.r=Math.max(other.r,r.r+gap)}if(edge==="t"){r.t=clamp(n,gap,r.b-gap);other.t=Math.min(other.t,r.t-gap)}if(edge==="b"){r.b=clamp(n,r.t+gap,s.h-gap);other.b=Math.max(other.b,r.b+gap)}}}
function position(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
function hit(p){const r=cur()[mode];if(!r)return [];const l=frame.x+r.l*frame.scale,rr=frame.x+r.r*frame.scale,t=frame.y+r.t*frame.scale,b=frame.y+r.b*frame.scale;const tol=16;
const xs=[["l",Math.abs(p.x-l)],["r",Math.abs(p.x-rr)]].sort((a,b)=>a[1]-b[1]);const ys=[["t",Math.abs(p.y-t)],["b",Math.abs(p.y-b)]].sort((a,b)=>a[1]-b[1]);let result=[];if(xs[0][1]<=tol&&p.y>=t-tol&&p.y<=b+tol)result.push(xs[0][0]);if(ys[0][1]<=tol&&p.x>=l-tol&&p.x<=rr+tol)result.push(ys[0][0]);return result}
// Touch arbitration: one finger scrolls the app, a selected guide can be
// dragged directly, and two fingers control zoom and photo pan only.
function pinchMetrics(){const [a,b]=[...points.values()],r=canvas.getBoundingClientRect();return {dist:Math.hypot(a.x-b.x,a.y-b.y),center:{x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top}}}
function scrollPageBy(delta){if(!delta)return;const scroller=document.scrollingElement||document.documentElement;if(scroller)scroller.scrollTop+=delta;else window.scrollBy(0,delta)}
const wrapDegrees=a=>((a+180)%360+360)%360-180;
function movePinch(s,m){
 if(m.dist<12)return;
 const newZoom=clamp(pinch.zoom*m.dist/Math.max(pinch.dist,1),1,10),ratio=newZoom/pinch.zoom;
 s.zoom=newZoom;
 s.panX=m.center.x-frame.cx-(pinch.center.x-pinch.cx-pinch.panX)*ratio;
 s.panY=m.center.y-frame.cy-(pinch.center.y-pinch.cy-pinch.panY)*ratio;
 draw()
}
function rebaseQuarterTurn(s){
 const turns=Math.round(s.angle/90);if(!turns)return false;
 const swap=Math.abs(turns)%2===1,old=s.img,w=swap?s.h:s.w,h=swap?s.w:s.h;
 const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");
 g.translate(w/2,h/2);g.rotate(turns*Math.PI/2);g.drawImage(old,-s.w/2,-s.h/2);
 if(!s.originalImg)s.originalImg=old;s.img=c;s.w=w;s.h=h;s.baseAngle=wrapDegrees(s.baseAngle+turns*90);s.angle=wrapDegrees(s.angle-turns*90);
 s.zoom=1;s.panX=s.panY=0;initGuides(s);return true
}
// The full slider covers both directions, with finer control near its centre.
const ROTATION_DEADZONE=6;
const rotationDegrees=p=>{
 if(Math.abs(p)<=ROTATION_DEADZONE)return 0;
 const q=Math.sign(p)*(Math.abs(p)-ROTATION_DEADZONE)*100/(100-ROTATION_DEADZONE);
 return Math.round((.1*q+170*Math.pow(q/100,3))*10)/10
};
function syncRotation(s){
 const deg=rotationDegrees(s.rotationPos),value=(deg>0?"+":"")+deg.toFixed(1)+"°";
 $("rotationSlider").value=String(s.rotationPos);$("rotationSlider").setAttribute("aria-valuetext",value);$("rotationValue").textContent=value;
}
let rotationPending=null;
function adjustRotation(pos){
 const s=cur();if(!s.img||s.confirmed)return;
 if(pos===s.rotationPos)return;
 s.rotationPos=pos;s.angle=wrapDegrees(rotationDegrees(pos)-s.baseAngle);
 rotationPending=s;syncRotation(s);draw()
}
function finishRotation(){
 const s=cur();if(rotationPending!==s){rotationPending=null;return}
 rotationPending=null;
 if(Math.abs(s.rotationPos)<=ROTATION_DEADZONE){s.rotationPos=0;s.angle=wrapDegrees(-s.baseAngle)}
 const rebased=rebaseQuarterTurn(s);render();draw();
 if(rebased)notify("Photo orientation changed. Refit both guides or use AutoCentr.")
}
$("rotationSlider").addEventListener("input",e=>adjustRotation(Number(e.target.value)));
for(const event of ["change","blur","pointercancel"])$("rotationSlider").addEventListener(event,finishRotation);
$("rotationSlider").addEventListener("keydown",e=>{
 if(cur().rotationPos!==0||!["ArrowLeft","ArrowDown","ArrowRight","ArrowUp"].includes(e.key))return;
 e.preventDefault();adjustRotation((e.key==="ArrowLeft"||e.key==="ArrowDown"?-1:1)*(ROTATION_DEADZONE+.5));finishRotation()
});
// Touch events provide an authoritative list of actual fingers on iOS.
// Never infer a two-finger gesture from stored PointerEvent IDs on touch screens.
const nativeTouch=typeof TouchEvent!=="undefined";
let mouseId=null,lastTouchAt=-Infinity;
function clearGesture(){points.clear();drag=null;pinch=null;ignoreUntilClear=false;mouseId=null}
function beginDrag(e,touch){
 const s=cur(),p=position(e),edges=s.confirmed||e.button===1?[]:hit(p);
 drag={kind:edges.length?"candidate":touch?"scroll":s.zoom>1?"pan":"none",edges,guide:mode,x:e.clientX,y:e.clientY,lastY:e.clientY,px:s.panX,py:s.panY,orig:{...s[mode]},touch,scale:frame.scale};
}
function moveDrag(e){
 if(!drag||!cur().img)return;
 const s=cur(),dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(drag.kind==="candidate"){
   if(Math.hypot(dx,dy)<3)return;
   const verticalGuide=drag.edges.every(edge=>edge==="l"||edge==="r");
   if(drag.touch&&verticalGuide&&Math.abs(dy)>Math.abs(dx)*1.35){drag.kind="scroll"}else{drag.kind="guide"}
 }
 if(drag.kind==="scroll"){scrollPageBy(drag.lastY-e.clientY);drag.lastY=e.clientY;return}
 if(drag.kind==="pan"){if(s.zoom<=1)return;s.panX=drag.px+dx;s.panY=drag.py+dy;draw();return}
 if(drag.kind!=="guide")return;
 for(const edge of drag.edges){const dis=edge==="l"||edge==="r"?dx:dy;constrainEdge(s,drag.guide,edge,drag.orig[edge]+dis/drag.scale)}markChanged();draw();
}
function startPinch(){
 const s=cur(),m=pinchMetrics();
 drag=null;pinch=null;
 if(m.dist<12){ignoreUntilClear=true;return}
 pinch={dist:m.dist,center:m.center,zoom:s.zoom,cx:frame.cx,cy:frame.cy,panX:s.panX,panY:s.panY,ids:[...points.keys()]};
}
function syncTouches(e){
 points.clear();
 for(const t of Array.from(e.targetTouches))points.set(t.identifier,{x:t.clientX,y:t.clientY});
 return Array.from(e.targetTouches);
}
function touchEvent(e){if(e.cancelable)e.preventDefault();lastTouchAt=performance.now()}
canvas.addEventListener("touchstart",e=>{
 if(!cur().img)return;touchEvent(e);const fingers=syncTouches(e);mouseId=null;
 if(fingers.length===1){drag=null;pinch=null;ignoreUntilClear=false;beginDrag(fingers[0],true)}
 else if(fingers.length===2&&!ignoreUntilClear)startPinch();
 else{drag=null;pinch=null;ignoreUntilClear=true}
},{passive:false});
canvas.addEventListener("touchmove",e=>{
 if(!cur().img)return;touchEvent(e);const fingers=syncTouches(e);
 if(ignoreUntilClear)return;
 if(fingers.length===2){
   if(!pinch||!pinch.ids.every(id=>points.has(id))){startPinch();return}
   movePinch(cur(),pinchMetrics());return;
 }
 if(fingers.length===1&&!pinch)moveDrag(fingers[0]);
 else{drag=null;pinch=null;ignoreUntilClear=true}
},{passive:false});
function finishTouch(e){
 touchEvent(e);const fingers=syncTouches(e);drag=null;pinch=null;mouseId=null;
 ignoreUntilClear=fingers.length>0;if(!fingers.length)clearGesture();
}
canvas.addEventListener("touchend",finishTouch,{passive:false});
canvas.addEventListener("touchcancel",finishTouch,{passive:false});
function pointerIsTouch(e){return e.pointerType==="touch"}
canvas.addEventListener("pointerdown",e=>{
 if(!cur().img||(nativeTouch&&pointerIsTouch(e))||e.sourceCapabilities?.firesTouchEvents||performance.now()-lastTouchAt<500)return;
 // Fallback for devices that expose Pointer Events, but not Touch Events.
 if(pointerIsTouch(e)){
  e.preventDefault();if(e.isPrimary){clearGesture()}canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===1)beginDrag(e,true);else if(points.size===2&&!ignoreUntilClear)startPinch();else{drag=null;pinch=null;ignoreUntilClear=true}
  return;
 }
 if(mouseId!==null||e.button>1)return;
 e.preventDefault();clearGesture();mouseId=e.pointerId;canvas.setPointerCapture(e.pointerId);beginDrag(e,e.pointerType==="pen");
});
canvas.addEventListener("pointermove",e=>{
 if(pointerIsTouch(e)){
  if(nativeTouch||!points.has(e.pointerId)||ignoreUntilClear)return;
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&points.size===2&&pinch.ids.every(id=>points.has(id)))movePinch(cur(),pinchMetrics());
  else if(points.size===1&&!pinch)moveDrag(e);
  return;
 }
 if(mouseId===e.pointerId)moveDrag(e);
});
function endPointer(e){
 if(pointerIsTouch(e)){
  if(nativeTouch||!points.has(e.pointerId))return;
  points.delete(e.pointerId);drag=null;pinch=null;ignoreUntilClear=points.size>0;if(!points.size)clearGesture();
 }else if(mouseId===e.pointerId)clearGesture();
}
for(const event of ["gesturestart","gesturechange","gestureend","dblclick"])canvas.addEventListener(event,e=>{if(e.cancelable)e.preventDefault()},{passive:false});
canvas.addEventListener("pointerup",endPointer);canvas.addEventListener("pointercancel",endPointer);canvas.addEventListener("lostpointercapture",endPointer);
window.addEventListener("blur",clearGesture);
canvas.addEventListener("wheel",e=>{if(!cur().img||!(e.ctrlKey||e.metaKey))return;e.preventDefault();if(points.size||performance.now()-lastTouchAt<500)return;setZoom(cur().zoom*Math.exp(-e.deltaY*.002),position(e))},{passive:false});
function resetView(){clearGesture();const s=cur();s.zoom=1;s.panX=s.panY=0;render();draw()}
function loadCanvas(img,name,side){const max=4500,ratio=Math.min(1,max/Math.max(img.naturalWidth||img.width,img.naturalHeight||img.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round((img.naturalWidth||img.width)*ratio));c.height=Math.max(1,Math.round((img.naturalHeight||img.height)*ratio));c.getContext("2d").drawImage(img,0,0,c.width,c.height);const s=makeSide();s.img=c;s.name=name;s.w=c.width;s.h=c.height;initGuides(s,side);sides[side]=s;setSide(side)}
function pick(){fileSide=active;$("fileInput").value="";$("fileInput").click()}
async function loadFile(file,side){if(!file)return;const session=cardSession;if(!file.type.startsWith("image/")&&!/\.(heic|heif|jpg|jpeg|png|webp|avif)$/i.test(file.name)){notify("Please choose an image file.");return}const url=URL.createObjectURL(file),img=new Image();try{img.src=url;await img.decode();if(session!==cardSession)return;loadCanvas(img,file.name,side);notify("Photo added. Fit the inner and outer guides.")}catch(e){if(session===cardSession)notify("This image couldn't be opened. Try a JPEG or PNG.")}finally{URL.revokeObjectURL(url)}}
$("fileInput").addEventListener("change",e=>loadFile(e.target.files[0],fileSide));$("stage").addEventListener("dragover",e=>{e.preventDefault()});$("stage").addEventListener("drop",e=>{e.preventDefault();loadFile(e.dataTransfer.files[0],active)});
$("uploadBtn").onclick=pick;$("replaceBtn").onclick=pick;
document.querySelectorAll("[data-card-type]").forEach(btn=>btn.onclick=()=>selectCardType(btn.dataset.cardType));document.querySelectorAll(".side-tab").forEach(btn=>btn.onclick=()=>setSide(btn.dataset.side));document.querySelectorAll(".mode").forEach(btn=>btn.onclick=()=>setMode(btn.dataset.mode));
$("resetBtn").onclick=()=>{if(!cur().img||cur().confirmed)return;const s=cur();if(s.originalImg){s.img=s.originalImg;s.w=s.img.width;s.h=s.img.height;s.originalImg=null}initGuides(s);s.angle=0;s.baseAngle=0;s.rotationPos=0;rotationPending=null;mode="inner";resetView();notify("Guides, zoom and rotation reset.")};
$("confirmBtn").onclick=()=>{
 const s=cur();if(!s.img)return;
 if(s.confirmed){dismissToast();s.confirmed=false;mode="inner";render();draw();return}
 finishRotation();if(!measurement(s))return;s.confirmed=true;resetView();
 requestAnimationFrame(()=>{if(cur()===s&&s.confirmed){window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});draw();notify("View details in Report.",2500)}});
};
new ResizeObserver(()=>draw()).observe($("stage"));
function dismissToast(){clearTimeout(toastTimer);$("toast").classList.add("hidden")}
function notify(t,duration=3600){dismissToast();$("toast").textContent=t;$("toast").classList.remove("hidden");toastTimer=setTimeout(dismissToast,duration)}
function openPopup(d){dismissToast();if(!d.open)d.showModal()}
let currentView="workspace";
function setNavActive(nav){document.querySelectorAll(".nav-tab").forEach(b=>{const selected=b.dataset.nav===nav;b.classList.toggle("active",selected);if(selected)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")})}
const pageIds={workspace:"centeringPage",results:"resultsPage",export:"exportPage",standards:"standardsPage",more:"morePage",help:"helpPage",terms:"termsPage",install:"installPage",about:"aboutPage"};
function selectView(view){if(!pageIds[view])view="workspace";if(currentView==="export"&&view!=="export"){exportVersion++;clearPreviews();exportFiles=[];$("exportPreview").replaceChildren()}currentView=view;const root=$("workspace");root.setAttribute("data-view",view);for(const [key,id] of Object.entries(pageIds)){const page=$(id),visible=key===view;page.removeAttribute("hidden");page.style.display=visible?"block":"none";page.setAttribute("aria-hidden",String(!visible))}setNavActive(["help","terms","install","about"].includes(view)?"more":view);try{window.scrollTo(0,0)}catch(e){}if(view==="workspace")requestAnimationFrame(draw);if(view==="results")renderResults();if(view==="export")prepareExport();if(view==="install")renderInstall()}
$("brandHome").onclick=e=>{e.preventDefault();selectView("workspace")};
function clearCard(){dismissToast();cardSession++;exportVersion++;rotationPending=null;fileSide="front";$("fileInput").value="";$("nativeCameraInput").value="";sides.front=makeSide();sides.back=makeSide();cardType="standard";exportFiles=[];clearPreviews();$("exportPreview").replaceChildren();canvas.width=1;canvas.height=1;setSide("front");selectView("workspace")}
function newCard(){if(sides.front.img||sides.back.img){openPopup($("newCardNotice"));return}clearCard()}
$("newCardCancel").onclick=()=>$("newCardNotice").close();
$("newCardConfirm").onclick=()=>{$("newCardNotice").close();clearCard()};
$("newBtn").onclick=newCard;$("standardsBtn").onclick=()=>selectView("standards");
document.querySelectorAll("[data-nav]").forEach(b=>b.onclick=()=>{const nav=b.dataset.nav;if(nav==="new")newCard();else selectView(nav)});
// Five individual marketplace photos per confirmed side.
const photoTypes=[["full-card",null,"Full card"],["top-left","top-left","Top-left corner"],["top-right","top-right","Top-right corner"],["bottom-left","bottom-left","Bottom-left corner"],["bottom-right","bottom-right","Bottom-right corner"]];
function exportItems(selected){return selected.flatMap(side=>photoTypes.map(([slug,corner,label])=>({side,corner,slug,label:cap(side)+" · "+label})))}
function drawRegion(g,s,region,box,guides=false){const k=Math.min(box.w/region.w,box.h/region.h),dx=box.x+(box.w-region.w*k)/2,dy=box.y+(box.h-region.h*k)/2;g.save();g.beginPath();g.rect(dx,dy,region.w*k,region.h*k);g.clip();g.translate(dx-region.x*k,dy-region.y*k);g.scale(k,k);drawPhoto(g,s);if(guides==="dashed")drawCornerGuides(g,s,k);else if(guides)drawConfirmedBorder(g,s,k);g.restore()}
function drawCornerGuides(g,s,k){g.save();g.lineCap="butt";g.setLineDash([21/k,26/k]);for(const [r,col] of [[s.outer,"#e4bd66"],[s.inner,"#ffffff"]]){g.strokeStyle="rgba(0,0,0,.74)";g.lineWidth=9/k;g.strokeRect(r.l,r.t,r.r-r.l,r.b-r.t);g.strokeStyle=col;g.lineWidth=5/k;g.strokeRect(r.l,r.t,r.r-r.l,r.b-r.t)}g.restore()}
function exportRegion(s,corner){const o=s.outer,w=o.r-o.l,h=o.b-o.t,pad=w*.045;if(!corner)return {x:o.l-pad,y:o.t-pad,w:w+2*pad,h:h+2*pad};const i=s.inner,hBorder=corner.includes("left")?i.l-o.l:o.r-i.r,vBorder=corner.includes("top")?i.t-o.t:o.b-i.b;const length=Math.max(w*.27,h*.18,hBorder*1.2,vBorder*1.2)+pad;return {x:corner.includes("left")?o.l-pad:o.r-length+pad,y:corner.includes("top")?o.t-pad:o.b-length+pad,w:length,h:length}}
function canvasBrand(g,x,y){g.save();g.strokeStyle="#d9b66a";g.lineWidth=3;g.beginPath();g.arc(x+18,y-15,11,0,Math.PI*2);g.moveTo(x+18,y-34);g.lineTo(x+18,y-27);g.moveTo(x+18,y-3);g.lineTo(x+18,y+4);g.moveTo(x-1,y-15);g.lineTo(x+6,y-15);g.moveTo(x+30,y-15);g.lineTo(x+37,y-15);g.stroke();g.fillStyle="#d9b66a";g.beginPath();g.arc(x+18,y-15,3,0,Math.PI*2);g.fill();g.font="bold 43px Arial";g.fillStyle="#f5f4f2";g.fillText("On",x+49,y);g.fillStyle="#d9b66a";g.fillText("Centr",x+49+g.measureText("On").width,y);g.restore()}
function exportCanvas(side,corner){const s=sides[side],c=document.createElement("canvas"),full=!corner,m=measurement(s);c.width=1440;c.height=full?2040:1540;const g=c.getContext("2d");g.fillStyle="#111113";g.fillRect(0,0,c.width,c.height);canvasBrand(g,35,70);g.textAlign="right";g.font="bold 29px Arial";g.fillStyle="#f5f4f2";g.fillText(cap(side).toUpperCase()+" · "+(full?"CENTERING":corner.toUpperCase().replace("-"," ")+" CORNER"),1405,67);g.textAlign="left";g.strokeStyle="#39332a";g.lineWidth=2;g.beginPath();g.moveTo(35,94);g.lineTo(1405,94);g.stroke();
if(full){let y=108;
 companies.forEach((company,j)=>{const assessed=company[side]!==null,ok=pass(m,company,side),x=35+(j%4)*346,ry=y+Math.floor(j/4)*61;g.fillStyle=assessed?(ok?"#203429":"#352222"):"#28282d";g.beginPath();g.roundRect(x,ry,332,54,8);g.fill();g.font="bold 27px Arial";g.fillStyle=assessed?(ok?"#a7e0b6":"#f4b0aa"):"#b5b5ba";g.fillText(company.short+"  "+(assessed?(ok?"PASS":"FAIL"):"N/A"),x+13,ry+36,306)});
 y+=61+9
 g.font="bold 26px Arial";g.fillStyle="#eed6a3";g.fillText(ratioText(m),35,y+26);g.textAlign="right";g.font="24px Arial";g.fillStyle="#d5d3ce";g.fillText(m.estimated?"e-Reader · estimated centering":cap(side)+" centering only",1405,y+26);g.textAlign="left";const imageTop=y+44,box={x:35,y:imageTop,w:1370,h:c.height-100-imageTop};g.fillStyle="#09090a";g.fillRect(box.x,box.y,box.w,box.h);drawRegion(g,s,exportRegion(s,null),box,true);g.font="28px Arial";g.fillStyle="#c8c6bf";g.textAlign="center";g.fillText("OnCentr is a free centering-only tool.",720,c.height-42)}

else{const box={x:35,y:112,w:1370,h:1370};g.fillStyle="#09090a";g.fillRect(box.x,box.y,box.w,box.h);drawRegion(g,s,exportRegion(s,corner),box,"dashed");g.font="24px Arial";g.fillStyle="#b5b5ba";g.fillText("Centering guide close-up · No corner condition grade",35,1520)}
return c}
const blobFor=(canvas)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Image encoding failed")),"image/jpeg",.94));
function clearPreviews(){for(const url of previewUrls)URL.revokeObjectURL(url);previewUrls=[]}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
let forceDownload=false;
function fileObjects(files){return files.map(f=>new File([f.blob],f.name,{type:"image/jpeg"}))}
function canNativeShare(files){if(!files.length||forceDownload)return false;try{return typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare({files:fileObjects(files)})}catch(e){return false}}
function saveFeedback(message){notify(message)}
function refreshSaveAction(){$("saveBtn").disabled=!exportFiles.some(file=>selectedExportSides().includes(file.side))}
async function savePhotos(files){if(!files.length)return;if(canNativeShare(files)){try{await navigator.share({files:fileObjects(files)});saveFeedback(files.length===1?"JPEG shared successfully. Check Photos if you chose Save Image.":files.length+" JPEGs shared successfully. Check Photos if you chose Save Images.")}catch(e){if(e.name==="AbortError"){notify("Save cancelled.");return}forceDownload=true;refreshSaveAction();notify("Photo sharing is unavailable. Tap Download all images again.")}return}
let requested=0;try{for(const f of files){downloadBlob(f.blob,f.name);requested++}}catch(e){}if(requested)saveFeedback(requested+" JPEG download"+(requested===1?"":"s")+" requested. Check Downloads.");else notify("Download failed. Try saving an individual photo.")}
function selectedExportSides(){return confirmedSides().filter(side=>$(side==="front"?"exportFront":"exportBack").checked)}
async function generateExport(){const selected=confirmedSides(),items=exportItems(selected),version=++exportVersion;clearPreviews();exportFiles=[];$("saveBtn").disabled=true;$("exportPreview").innerHTML=items.length?'<p class="muted">Preparing photos…</p>':"";if(!items.length){refreshSaveAction();return}try{const files=[];for(const item of items){const blob=await blobFor(exportCanvas(item.side,item.corner));if(version!==exportVersion)return;files.push({...item,blob,name:"OnCentr-"+item.side+"-"+item.slug+".jpg"})}exportFiles=files;$("exportPreview").replaceChildren();let lastSide="";for(const file of files){if(lastSide!==file.side){const h=document.createElement("h3");h.className="export-group-heading";h.textContent=cap(file.side);$("exportPreview").append(h);lastSide=file.side}const url=URL.createObjectURL(file.blob);previewUrls.push(url);const el=document.createElement("div");el.className="export-item"+(file.corner?"":" full-photo");const img=document.createElement("img");img.src=url;img.alt=file.label+" export";const btn=document.createElement("button");btn.innerHTML='<svg><use href="#download"/></svg><span class="export-caption"></span>';const caption=btn.querySelector(".export-caption");if(file.corner){const first=document.createElement("span"),second=document.createElement("span");first.textContent=file.label.replace(/ corner$/,"");second.textContent="corner";caption.append(first,second)}else caption.textContent=file.label;btn.setAttribute("aria-label",file.label);btn.onclick=()=>savePhotos([file]);el.append(img,btn);$("exportPreview").append(el)}refreshSaveAction()}catch(e){if(version===exportVersion){$("exportPreview").textContent="Could not generate photos. Try uploading smaller images.";refreshSaveAction()}}}
function prepareExport(){const checked=confirmedSides();$("exportEmpty").hidden=!!checked.length;$("exportContent").hidden=!checked.length;if(!checked.length){exportVersion++;exportFiles=[];clearPreviews();return}for(const side of ["front","back"]){const included=checked.includes(side),id=cap(side);$("export"+id+"Label").hidden=!included;$("export"+id).checked=included;$("export"+id).disabled=!included}generateExport()}
$("exportBtn").onclick=()=>selectView("export");for(const id of ["exportFront","exportBack"])$(id).onchange=refreshSaveAction;
$("saveBtn").onclick=()=>savePhotos(exportFiles.filter(file=>selectedExportSides().includes(file.side)));

const autoWarning="AutoCentr is an estimate, not 100% accurate. Zoom in and accurately align both borders before locking.";
function showAutoNotice(message=autoWarning){
 $("autoNoticeText").textContent=message;
 const d=$("autoNotice");
 if(typeof d.showModal==="function")openPopup(d);else notify(message)
}
$("autoNoticeDone").onclick=()=>$("autoNotice").close();
// AutoCentr estimates both borders and always leaves the result unlocked.
$("autoBtn").onclick=async()=>{
 const s=cur(),side=active,type=cardType;if(!s.img||s.confirmed)return;
 const btn=$("autoBtn");btn.disabled=true;btn.innerHTML='<svg><use href="#target"/></svg> Detecting…';
 await new Promise(resolve=>setTimeout(resolve,40));
 try{
   let r;
   if(Math.abs(s.angle)<.001)r=window.AutoCentr.fromCanvas(s.img,isEReaderFront(side));
   else{
     // Measure the same straightened image coordinate system used by the guides and export.
     const factor=Math.min(1,540/Math.max(s.w,s.h)),w=Math.round(s.w*factor),h=Math.round(s.h*factor);
     const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:true});g.scale(w/s.w,h/s.h);drawPhoto(g,s);
     r=window.AutoCentr.fromCanvas(c,isEReaderFront(side));for(const key of ["outer","inner"])if(r[key]){const q=r[key];r[key]={l:q.l*s.w/w,r:q.r*s.w/w,t:q.t*s.h/h,b:q.b*s.h/h}}
   }
   if(cur()!==s||active!==side||cardType!==type||s.confirmed)return;
   if(!r.outer){showAutoNotice("AutoCentr couldn’t find the outline. Zoom in and align both borders manually.");return}
   s.outer=r.outer;
   if(r.inner)s.inner=r.inner;
   else {
     const o=s.outer,k=Math.min(o.r-o.l,o.b-o.t),g=k*.045,wide=k*.115,e=isEReaderFront(side);
     s.inner={l:o.l+(e?wide:g),r:o.r-g,t:o.t+g,b:o.b-(e?wide:g)};
   }
   s.confirmed=false;mode="inner";s.zoom=1;s.panX=s.panY=0;render();draw();
   showAutoNotice();
 }catch(e){if(cur()===s&&active===side&&cardType===type&&!s.confirmed)showAutoNotice("AutoCentr couldn’t read this photo. Zoom in and align both borders manually.")}finally{btn.disabled=!cur().img||cur().confirmed;btn.innerHTML='<svg><use href="#target"/></svg> AutoCentr'}
};
// Native install when the browser provides it; browser-specific fallback otherwise.
let deferredInstall=null,installAccepted=false;
const installed=()=>installAccepted||window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
function renderInstall(){
 $("installPromptBtn").hidden=installed()||!deferredInstall;
}
async function showInstall(){
 if(installed()||!deferredInstall)return;
 const prompt=deferredInstall;deferredInstall=null;renderInstall();
 try{await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==="accepted"){notify("Installation accepted. Check your apps.")}else{notify("Installation cancelled.")}}
 catch(e){notify("Use your browser menu to install OnCentr.")}
 renderInstall()
}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;renderInstall()});
window.addEventListener("appinstalled",()=>{installAccepted=true;deferredInstall=null;renderInstall();notify("OnCentr installed.")});
$("installPromptBtn").onclick=showInstall;
if("serviceWorker" in navigator&&window.isSecureContext)navigator.serviceWorker.register("./sw.js").catch(()=>{});
renderStandards();render();renderInstall();selectView("workspace");

// First-visit walkthrough. Only the dismissal preference is kept on this device.
const guideSteps=[
 {title:"Hello, welcome to OnCentr!",text:"Your free card centering tool. Let’s get you started in three simple steps."},
 {title:"Add your photos",text:"Take a level photo with OnCentr Camera, or upload an existing front or back photo with all four edges visible."},
 {title:"Align the borders",text:"Tap AutoCentr for a starting point, then pinch to zoom. Drag the white inner and gold outer guides into place."},
 {title:"Lock, check & export",text:"Lock the card for your centering Pass or Fail. Open Report for details, or Export to download your images."}
];
const guideKey="oncentr.walkthrough.seen.v2";
let guideIndex=0,guideSeen=false;
function hasSeenGuide(){try{return guideSeen||localStorage.getItem(guideKey)==="1"}catch(e){return guideSeen}}
function rememberGuide(){guideSeen=true;try{localStorage.setItem(guideKey,"1")}catch(e){}}
function renderGuide(){
 const step=guideSteps[guideIndex];
 $("welcomeTitle").textContent=step.title;$("welcomeText").textContent=step.text;
 const last=guideIndex===guideSteps.length-1;
 $("guideStepLabel").textContent=guideIndex===0?"Welcome":"Step "+guideIndex+" of "+(guideSteps.length-1);
 $("welcomeGuide").querySelector(".guide-illustration").dataset.guideStep=guideIndex===0?"welcome":String(guideIndex-1);
 $("welcomeGuide").querySelectorAll(".guide-progress-track i").forEach((el,i)=>el.classList.toggle("active",i<guideIndex));
  $("guideNext").textContent=last?"Continue":"Next";
}
function showGuide(){guideIndex=0;renderGuide();if(typeof $("welcomeGuide").showModal==="function")openPopup($("welcomeGuide"));else selectView("help")}
function closeGuide(){rememberGuide();$("welcomeGuide").close()}
$("guideOpen").onclick=showGuide;
$("guideSkip").onclick=closeGuide;
$("guideNext").onclick=()=>{if(guideIndex<guideSteps.length-1){guideIndex++;renderGuide()}else closeGuide()};
$("welcomeGuide").addEventListener("close",rememberGuide);
if(!hasSeenGuide())showGuide();

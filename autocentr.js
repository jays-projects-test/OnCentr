/* On-device border estimation. No model, network calls or photo storage. */
(function(root){
"use strict";
function detect(data,w,h,ereader=false){
 const min=Math.min(w,h),strideX=h+1,strideY=w+1;
 if(min<80)return {reason:"Image is too small"};
 const X=new Float32Array(w*strideX),Y=new Float32Array(h*strideY);
 const XC=new Float32Array(X.length),YC=new Float32Array(Y.length);
 const diff=(a,b)=> (Math.abs(data[a]-data[b])+Math.abs(data[a+1]-data[b+1])+Math.abs(data[a+2]-data[b+2]))/3;
 // Two-pixel straddling difference, integrated along each possible straight edge.
 for(let x=2;x<w-2;x++){let sum=0,count=0;for(let y=0;y<h;y++){const d=diff((y*w+x-2)*4,(y*w+x+2)*4);sum+=Math.min(d,90);count+=d>=18?1:0;const k=x*strideX+y+1;X[k]=sum;XC[k]=count}}
 for(let y=2;y<h-2;y++){let sum=0,count=0;for(let x=0;x<w;x++){const d=diff(((y-2)*w+x)*4,((y+2)*w+x)*4);sum+=Math.min(d,90);count+=d>=18?1:0;const k=y*strideY+x+1;Y[k]=sum;YC[k]=count}}
 function line(axis,p,a,b){const arr=axis===0?X:Y,cnt=axis===0?XC:YC,stride=axis===0?strideX:strideY,len=axis===0?h:w;const start=Math.max(0,Math.ceil(a)),end=Math.min(len,Math.floor(b));if(end-start<8)return {strength:0,coverage:0,score:0};const k=p*stride,n=end-start;const strength=(arr[k+end]-arr[k+start])/n,coverage=(cnt[k+end]-cnt[k+start])/n;return {strength,coverage,score:strength*(.25+.75*coverage)}}
 function peaked(axis,p,a,b){const v=line(axis,p,a,b),span=axis===0?w:h;const away=Math.max(5,Math.round(min*.012));const near1=line(axis,Math.max(2,p-away),a,b),near2=line(axis,Math.min(span-3,p+away),a,b);return {...v,score:Math.max(0,v.score-.30*(near1.score+near2.score))}}
 function peaks(axis,a,b,lo,hi,limit,prior){let candidates=[];const dim=axis===0?w:h;for(let p=Math.max(3,Math.ceil(lo));p<=Math.min(dim-4,Math.floor(hi));p++){let q=peaked(axis,p,a,b);let score=q.score*(prior?prior(p):1);candidates.push({p,score,strength:q.strength,coverage:q.coverage})}candidates.sort((a,b)=>b.score-a.score);let result=[];const sep=Math.max(4,Math.round(min*.012));for(const c of candidates){if(result.every(x=>Math.abs(x.p-c.p)>=sep)){result.push(c);if(result.length>=limit)break}}return result}
 function pairs(axis){let dim=axis===0?w:h,cross=axis===0?h:w;let p=peaks(axis,cross*.10,cross*.90,dim*.012,dim*.988,35);let out=[];for(const a of p)for(const b of p){if(b.p-a.p<dim*.26||b.p-a.p>dim*.98)continue;if((a.p+b.p)/2<dim*.22||(a.p+b.p)/2>dim*.78)continue;out.push({a:a.p,b:b.p,score:a.score+b.score})}out.sort((a,b)=>b.score-a.score);return out.slice(0,190)}
 const xp=pairs(0),yp=pairs(1);let best=null;
 for(const xx of xp)for(const yy of yp){
   const cw=xx.b-xx.a,ch=yy.b-yy.a,ratio=cw/ch;if(ratio<.60||ratio>.84)continue;
   const a=yy.a+ch*.13,b=yy.b-ch*.13,c=xx.a+cw*.12,d=xx.b-cw*.12;
   const edges=[peaked(0,xx.a,a,b),peaked(0,xx.b,a,b),peaked(1,yy.a,c,d),peaked(1,yy.b,c,d)];
   if(edges.some(e=>e.coverage<.27||e.strength<11))continue;
   const sum=edges.reduce((s,e)=>s+e.score,0),weak=Math.min(...edges.map(e=>e.score));
   // A card-shaped, coherent full rectangle is preferred to rectangular artwork.
   const area=cw*ch/(w*h),shape=Math.exp(-Math.pow((ratio-.716)/.09,2));
   const score=(sum+weak*2)*(.70+.30*shape)*(.58+.42*Math.sqrt(area));
   if(!best||score>best.score)best={l:xx.a,r:xx.b,t:yy.a,b:yy.b,score,edges};
 }
 if(!best)return {reason:"No reliable straight card outline found"};
 const o={l:best.l,r:best.r,t:best.t,b:best.b},cw=o.r-o.l,ch=o.b-o.t,k=Math.min(cw,ch);
 // Search just inside each physical edge, with wider expected bands on e-Reader left/bottom.
 function inside(axis,edge,dir,a,b,wide){
   const nominal=wide?.115:.047,low=wide?.065:.012,high=wide?.18:.11;
   const lo=Math.min(edge+dir*k*low,edge+dir*k*high),hi=Math.max(edge+dir*k*low,edge+dir*k*high);
   const q=peaks(axis,a,b,lo,hi,1,p=>.36+.64*Math.exp(-Math.pow((Math.abs(p-edge)/k-nominal)/(wide?.043:.038),2)))[0];
   return q&&q.strength>=8&&q.coverage>=.23?q:null;
 }
 const v1=o.t+ch*.17,v2=o.b-ch*.17,h1=o.l+cw*.16,h2=o.r-cw*.16;
 const edges=[inside(0,o.l,1,v1,v2,ereader),inside(0,o.r,-1,v1,v2,false),inside(1,o.t,1,h1,h2,false),inside(1,o.b,-1,h1,h2,ereader)];
 if(edges.some(e=>!e))return {outer:o,reason:"Card outline found; inner border needs manual alignment"};
 const i={l:edges[0].p,r:edges[1].p,t:edges[2].p,b:edges[3].p};
 if(!(i.l>o.l&&i.r<o.r&&i.t>o.t&&i.b<o.b&&i.l<i.r&&i.t<i.b))return {outer:o,reason:"Inner border needs manual alignment"};
 return {outer:o,inner:i};
}
function fromCanvas(source,ereader){
 let factor=Math.min(1,540/Math.max(source.width,source.height)),w=Math.round(source.width*factor),h=Math.round(source.height*factor);
 const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(source,0,0,w,h);
 const result=detect(g.getImageData(0,0,w,h).data,w,h,ereader);
 for(const key of ["outer","inner"])if(result[key]){const q=result[key];result[key]={l:q.l*source.width/w,r:q.r*source.width/w,t:q.t*source.height/h,b:q.b*source.height/h}}
 return result;
}
const api={detect,fromCanvas};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.AutoCentr=api;
})(typeof window!=="undefined"?window:globalThis);

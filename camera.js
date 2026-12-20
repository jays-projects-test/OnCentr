"use strict";
// All photographs are captured and processed locally. No audio is requested.
(() => {
 const el=id=>document.getElementById(id), dialog=el("cameraAssistant"), video=el("cameraVideo"), still=el("cameraStill"), source=el("photoSource"), auto=el("cameraAuto");
 const threshold=.5, holdMs=1000, maxGap=500;
 let side="front",stream=null,session=0,sensorListening=false,sensorTimer=0,sensorWatch=0,ready=false,levelSeen=false,permissionGranted=false,review=false,level=null,steadySince=null,anchor=null,lastSample=0,capturing=false,levelMessage="",permissionPending=false,cameraPending=false,orientationAt=-Infinity,motionGravity=null,sensorKind="",autoPreference=true;
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
 function screenAngle(){return Number(window.screen.orientation?.angle ?? window.orientation ?? 0)||0}
 function cameraAngles(beta,gamma,angle=0){
  if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;
  const t=angle*Math.PI/180,co=Math.cos(t),si=Math.sin(t);
  const x=gamma*co+beta*si,y=beta*co-gamma*si;return {x,y,flat:Math.abs(x)<=threshold&&Math.abs(y)<=threshold};
 }
 function resetHold(){steadySince=null;anchor=null}
 function stopStream(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}video.srcObject=null;ready=false}
 function stopLevel(){window.removeEventListener("deviceorientation",onOrientation);window.removeEventListener("devicemotion",onMotion);sensorListening=false;clearTimeout(sensorTimer);clearInterval(sensorWatch);resetHold();levelSeen=false;level=null;lastSample=0;orientationAt=-Infinity;motionGravity=null;sensorKind=""}
 function closeCamera(){if(dialog.open)dialog.close();cleanup()}
 function cleanup(){session++;permissionPending=false;cameraPending=false;stopStream();stopLevel();review=false;capturing=false;still.hidden=true;still.width=1;still.height=1;auto.checked=true;auto.disabled=true}
 function text(id,value){el(id).textContent=value}
 function setStatus(message,good=false){if(message!==levelMessage){text("cameraStatus",message);levelMessage=message}el("cameraStatus").classList.toggle("level-good",good)}
 function setStageMessage(message){text("cameraStageMessage",message);el("cameraStageMessage").hidden=!message}
 function supportedSensors(){return typeof DeviceOrientationEvent!=="undefined"||typeof DeviceMotionEvent!=="undefined"}
 function clearIndicator(){
  el("cameraLevelTarget").classList.remove("level-good");el("cameraOverlay").classList.remove("level-good","sensor-active");
  el("cameraAxisX").classList.remove("axis-good");el("cameraAxisY").classList.remove("axis-good");
  el("cameraTiltX").classList.remove("axis-good");el("cameraTiltY").classList.remove("axis-good");
  text("cameraTiltX","—%");text("cameraTiltY","—%");
 }
 function setLevelUnavailable(message){
  levelSeen=false;level=null;resetHold();auto.disabled=true;auto.checked=false;clearIndicator();setStatus(message);
 }
 function permissionBlocked(){setLevelUnavailable("Level unavailable · Manual capture")}

 function syncGuide(){
  const stage=el("cameraStage"),w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  const vw=video.videoWidth||w,vh=video.videoHeight||h,ratio=Math.min(w/vw,h/vh),fw=vw*ratio,fh=vh*ratio;
  const overlay=el("cameraOverlay");overlay.style.width=fw+"px";overlay.style.height=fh+"px";
  const guideWidth=Math.min(fw*.78,fh*.82*63/88);
  el("cameraCardGuide").style.width=guideWidth+"px";el("cameraCardGuide").style.height=guideWidth*88/63+"px";
 }
 function levelPercent(deg){const n=Math.abs(deg);return n<=threshold?100:Math.max(0,Math.min(99,Math.round(100-(n-threshold)*8)))}
 function updateLevel(a){
  // A small tilt must produce a clearly visible movement, with a marked centre.
  const px=clamp(a.x*24,-46,46),py=clamp(a.y*24,-46,46);
  el("cameraBubble").style.transform="translate(calc(-50% + "+px+"px),calc(-50% + "+py+"px))";
  el("cameraAxisX").style.transform="translateX("+clamp(a.x*26,-57,57)+"px)";
  el("cameraAxisY").style.transform="translateY("+clamp(a.y*26,-57,57)+"px)";
  const x=levelPercent(a.x),y=levelPercent(a.y);
  text("cameraTiltX",x+"%");text("cameraTiltY",y+"%");
  el("cameraTiltX").title=a.x.toFixed(2)+"°";el("cameraTiltY").title=a.y.toFixed(2)+"°";
  el("cameraTiltX").classList.toggle("axis-good",x===100);el("cameraTiltY").classList.toggle("axis-good",y===100);
  el("cameraAxisX").classList.toggle("axis-good",x===100);el("cameraAxisY").classList.toggle("axis-good",y===100);
  el("cameraLevelTarget").classList.toggle("level-good",a.flat);el("cameraOverlay").classList.toggle("level-good",a.flat);el("cameraOverlay").classList.add("sensor-active");
 }
 function ingestLevel(a,kind){
  if(!dialog.open||review||!a)return;
  const now=performance.now(),gap=now-lastSample,previous=level,changedKind=kind!==sensorKind;
  if(changedKind)resetHold();
  sensorKind=kind;lastSample=now;level=a;
  if(!levelSeen){auto.checked=autoPreference}
  levelSeen=true;permissionGranted=true;clearTimeout(sensorTimer);
  auto.disabled=false;updateLevel(a);
  if(!a.flat){resetHold();setStatus("Tilt until both levels reach 100%.");return}
  if(a.unsteady){resetHold();setStatus("100% level · Hold steady",true);return}
  if(!auto.checked||!ready){resetHold();setStatus("100% level · Ready to capture",true);return}
  if(!previous||gap>maxGap||!anchor||Math.max(Math.abs(a.x-anchor.x),Math.abs(a.y-anchor.y))>.35){steadySince=now;anchor=a}
  if(steadySince===null){steadySince=now;anchor=a}
  if(now-steadySince>=holdMs){capturePhoto();return}
  setStatus("100% level · Hold steady for auto capture",true);
 }
 function onOrientation(e){
  if(!dialog.open||review)return;
  const a=cameraAngles(e.beta,e.gamma,screenAngle());if(!a)return;
  orientationAt=performance.now();ingestLevel(a,"orientation");
 }
 function onMotion(e){
  if(!dialog.open||review||performance.now()-orientationAt<700)return;
  const g=e.accelerationIncludingGravity;
  if(!g||![g.x,g.y,g.z].every(Number.isFinite))return;
  const norm=Math.hypot(g.x,g.y,g.z);
  // Gravity-only fallback: reject abrupt motion and clearly unreliable readings.
  if(norm<8.7||norm>10.9){resetHold();return}
  if(!motionGravity)motionGravity={x:g.x,y:g.y,z:g.z};
  else for(const key of ["x","y","z"])motionGravity[key]=motionGravity[key]*.75+g[key]*.25;
  const m=motionGravity,z=Math.abs(m.z),rad=180/Math.PI,sign=m.z>=0?1:-1;
  const beta=Math.atan2(-m.y*sign,Math.hypot(m.x,z))*rad,gamma=Math.atan2(m.x*sign,Math.hypot(m.y,z))*rad;
  const a=cameraAngles(beta,gamma,screenAngle());if(!a)return;
  // Do not let smoothing conceal a current movement during auto-capture.
  const raw=cameraAngles(Math.atan2(-g.y*sign,Math.hypot(g.x,Math.abs(g.z)))*rad,Math.atan2(g.x*sign,Math.hypot(g.y,Math.abs(g.z)))*rad,screenAngle());
  if(!raw)return;
  a.unsteady=Math.max(Math.abs(raw.x-a.x),Math.abs(raw.y-a.y))>.35;
  if(Math.abs(raw.x)>Math.abs(a.x))a.x=raw.x;if(Math.abs(raw.y)>Math.abs(a.y))a.y=raw.y;
  a.flat=Math.abs(a.x)<=threshold&&Math.abs(a.y)<=threshold;
  ingestLevel(a,"motion");
 }
 function listenLevel(){
  if(sensorListening)return;
  sensorListening=true;window.addEventListener("deviceorientation",onOrientation);window.addEventListener("devicemotion",onMotion);
  sensorTimer=setTimeout(()=>{if(dialog.open&&!review&&!levelSeen)setLevelUnavailable("Level unavailable · Manual capture")},3000);
  sensorWatch=setInterval(()=>{if(!dialog.open||review)return;if(levelSeen&&performance.now()-lastSample>1500)setLevelUnavailable("Level paused · Manual capture")},500);
 }
 async function requestMotionAccess(){
  if(!supportedSensors())return false;
  const requests=[];
  // Call both within the original Take photo tap, before the first await.
  if(typeof DeviceOrientationEvent!=="undefined"&&typeof DeviceOrientationEvent.requestPermission==="function")try{requests.push(DeviceOrientationEvent.requestPermission())}catch(e){requests.push(Promise.reject(e))}
  if(typeof DeviceMotionEvent!=="undefined"&&typeof DeviceMotionEvent.requestPermission==="function")try{requests.push(DeviceMotionEvent.requestPermission())}catch(e){requests.push(Promise.reject(e))}
  const results=await Promise.allSettled(requests);
  return !requests.length||results.some(r=>r.status==="fulfilled"&&r.value==="granted");
 }

 async function startCamera(){
  const version=++session;cameraPending=true;stopStream();stopLevel();review=false;capturing=false;
  auto.checked=autoPreference;auto.disabled=true;levelMessage="";
  still.hidden=true;video.hidden=false;el("cameraOverlay").hidden=false;el("cameraControls").hidden=false;el("cameraReview").hidden=true;el("cameraFallback").hidden=true;el("cameraCapture").disabled=true;
  clearIndicator();setStatus("Hold your phone directly above the card.");setStageMessage("Starting camera…");syncGuide();
  try{
   permissionPending=true;
   const motionAllowed=permissionGranted||await requestMotionAccess();
   if(version!==session||!dialog.open)return;
   permissionPending=false;
   if(motionAllowed)permissionGranted=true;
   if(!navigator.mediaDevices?.getUserMedia)throw Error("Unavailable");
   let acquired;
   try{acquired=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:4032},height:{ideal:3024}}})}
   catch(e){if(e.name!=="OverconstrainedError")throw e;acquired=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}})}
   if(version!==session||!dialog.open){acquired.getTracks().forEach(t=>t.stop());return}
   cameraPending=false;stream=acquired;video.srcObject=stream;
   await video.play();
   if(version!==session||!dialog.open)return;
   for(const track of stream.getVideoTracks())track.addEventListener("ended",()=>{if(version===session&&dialog.open&&!review)cameraFailure("Camera disconnected.")});
   ready=video.videoWidth>0&&video.videoHeight>0;
   if(ready){setStageMessage("");el("cameraCapture").disabled=false;syncGuide()}
   if(!supportedSensors()||!motionAllowed)permissionBlocked();
   else setStatus("Hold your phone directly above the card.");
   if(supportedSensors())listenLevel();
  }catch(e){if(version===session&&dialog.open){cameraPending=false;cameraFailure(e.name==="NotAllowedError"?"Camera permission unavailable.":"Live camera unavailable.")}}
 }
 function cameraFailure(message){stopStream();stopLevel();el("cameraControls").hidden=true;el("cameraOverlay").hidden=true;el("cameraFallback").hidden=false;setStageMessage(message)}
 function openCamera(target){autoPreference=true;side=target;text("cameraSide",target==="front"?"Front side":"Back side");if(source.open)source.close();if(!dialog.open){dismissToast();dialog.showModal()}startCamera()}
 function capturePhoto(){
  if(!dialog.open||review||capturing||!ready||video.readyState<2||!video.videoWidth)return;
  capturing=true;
  try{
   const w=video.videoWidth,h=video.videoHeight,scale=Math.min(1,4500/Math.max(w,h));still.width=Math.round(w*scale);still.height=Math.round(h*scale);
   still.getContext("2d").drawImage(video,0,0,still.width,still.height);
   review=true;stopStream();stopLevel();video.hidden=true;still.hidden=false;el("cameraOverlay").hidden=true;el("cameraControls").hidden=true;el("cameraReview").hidden=false;setStageMessage("");
  }catch(e){capturing=false;setStatus("Could not capture the photo. Please try again.")}
 }
 function uploadInstead(native=false){const target=side;closeCamera();fileSide=target;if(native){const input=el("nativeCameraInput");input.value="";input.click()}else{const input=el("fileInput");input.value="";input.click()}}
 el("cameraBtn").onclick=()=>openCamera(active);
 el("replaceBtn").onclick=()=>{openPopup(source)};
 el("replaceCamera").onclick=()=>openCamera(active);
 el("replaceUpload").onclick=()=>{source.close();pick()};
 el("photoSourceCancel").onclick=()=>source.close();
 el("cameraClose").onclick=closeCamera;
 el("cameraCapture").onclick=capturePhoto;
 el("cameraUpload").onclick=()=>uploadInstead();
 el("cameraFallbackUpload").onclick=()=>uploadInstead();
 el("cameraNative").onclick=()=>uploadInstead(true);
 el("nativeCameraInput").addEventListener("change",e=>loadFile(e.target.files[0],fileSide));
 el("cameraRetake").onclick=startCamera;
 el("cameraUse").onclick=()=>{if(!review)return;try{loadCanvas(still,"Camera photo",side);closeCamera();notify("Photo added. Fit the inner and outer guides.")}catch(e){notify("Could not use this photo. Try retaking it.")}};
 auto.onchange=()=>{autoPreference=auto.checked;resetHold();if(levelSeen&&level?.flat)setStatus(auto.checked?"Level · Hold steady for auto capture":"Level · Ready to capture",true)};
 video.addEventListener("loadedmetadata",()=>{if(!dialog.open||review||!stream)return;ready=video.videoWidth>0&&video.videoHeight>0;syncGuide();if(ready){setStageMessage("");el("cameraCapture").disabled=false}});
 dialog.addEventListener("cancel",e=>{e.preventDefault();closeCamera()});
 dialog.addEventListener("close",()=>{if(!dialog.open)cleanup()});
 window.addEventListener("pagehide",()=>{if(dialog.open)closeCamera()});
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&dialog.open&&!review&&!permissionPending&&!cameraPending){closeCamera()}});
 if(typeof ResizeObserver!=="undefined")new ResizeObserver(syncGuide).observe(el("cameraStage"));
 window.addEventListener("resize",syncGuide);
})();

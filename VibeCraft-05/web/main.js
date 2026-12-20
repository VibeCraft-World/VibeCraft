
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {world,mode,load,reset,openMode,sourceError,nodes as inventory,matrix,flowColors,gates,stages,stageColors,seedSessions} from './data.js';
import {installEditor} from './editor.js'
import {omegaHere,omegaStatus,omegaMetrics} from './source.js'
import {hierarchy} from './hierarchy.js'
const graph=hierarchy(world)
const layered=graph.groups.size>0
let scope=graph.initial, portrait=innerWidth<700
let {nodes,edges}=graph.project(scope,portrait)
const byId=Object.fromEntries(graph.records)
const simulated=world.mode==='Simulation'
const agentSandbox=simulated||(world.mode==='Snapshot'&&world.agentSimulation===true)
const canInteract=s=>agentSandbox||s?.title==='Simulated dispatch'
let readyAgent=null
let pause=false, destination=null, scenario='', live={}
let extent=Math.max(13,...nodes.map(n=>Math.max(Math.abs(n.u),Math.abs(n.v))+(n.dimensions?Math.max(...n.dimensions)/2:1)))


const $=id=>document.getElementById(id), el=(tag,cls,text)=>{const v=document.createElement(tag);if(cls)v.className=cls;if(text!==undefined)v.textContent=text;return v};
const button=(text,action,cls='action')=>{const v=el('button',cls,text);v.type='button';v.onclick=action;return v};
const pic=n=>{const i=el('img');i.src=n.logo;i.alt=n.name;if(n.logo?.endsWith('/hoopaad.svg')){i.dataset.hoopaad='1';i.src=document.documentElement.dataset.theme==='night'?'./assets/hoopaad-night.svg':n.logo}return i};
const stateKey='vc05.theme'
let model={sessions:structuredClone(seedSessions),levels:{},logs:[],theme:'night',nextId:6};
model.theme=localStorage.getItem(stateKey)||'night'
const save=()=>localStorage.setItem(stateKey,model.theme)
const progressKey='vc05.progress:'+location.pathname+':'+world.name+':'+world.mode
let progressEntries={}
try{progressEntries=JSON.parse(localStorage.getItem(progressKey)||'{}')}catch{}
function progressOf(id){
 const value=progressEntries[id]??byId[id]?.progress
 if(Number.isFinite(value)&&value>=0&&value<=100)return {value,source:'Manual estimate · this browser'}
 if(simulated&&Number.isFinite(model.levels[id]))return {value:Math.round(model.levels[id]/6*100),source:'Simulated acceptance gates'}
 return {value:null,source:'Not assessed'}
}
const maturityKey='vc05.maturity:'+location.pathname+':'+world.name+':'+world.mode
let maturityEntries={};try{maturityEntries=JSON.parse(localStorage.getItem(maturityKey)||'{}')}catch{}
const maturityStages=[['M0','Identified / not tested','#ef4444'],['M1','External service verified','#f97316'],['M2','Own copy obtained; license recorded','#eab308'],['M3','Own service deployed and tested','#3b82f6'],['M4','AI agent operates the service','#22c55e'],['M5','Agent independently delivers the service','#A020FF']]
function maturityOf(id){const v=maturityEntries[id]??(Number.isInteger(byId[id]?.maturityLevel)?{level:byId[id].maturityLevel}:null);return Number.isInteger(v?.level)&&maturityStages[v.level]?v:null}
const progressColor=v=>v===null?"unknown":v>=90?"ready":v>=70?"advanced":v>=50?"blue":v>=35?"yellow":v>=15?"orange":"red";
function updateProgressBadges(){
 for(const [id,l] of Object.entries(labels)){
  const p=progressOf(id),b=l.el.querySelector('.unit-progress')
  if(!b)continue
  b.textContent=p.value===null?'?':p.value+'%'
  b.dataset.status=progressColor(p.value)
  b.title=p.source
  const m=l.el.querySelector('.maturity-chip'),stage=maturityOf(id),def=stage?maturityStages[stage.level]:null
  if(m){m.textContent=def?def[0]:'M?';m.style.setProperty('--maturity',def?def[2]:'#8590a4');m.title=def?def[1]+' · manual classification':'Maturity not assessed'}

 }
}
function progressEditor(n){
 const p=progressOf(n.id),wrap=el('section','progress-editor'),heading=el('h3','','Unit progress')
 const meter=el('div','progress-meter'),fill=el('i');fill.style.width=(p.value??0)+'%';fill.dataset.status=progressColor(p.value);meter.append(fill)
 const row=el('div','progress-caption');row.append(el('b','',p.value===null?'Not assessed':p.value+'%'),el('small','',p.source))
 const form=el('form','progress-form'),input=el('input');input.type='number';input.min='0';input.max='100';input.step='1';input.placeholder='0–100';input.setAttribute('aria-label','Manual unit progress percent');if(p.value!==null)input.value=p.value
 const saveButton=el('button','action','Save estimate');saveButton.type='submit'
 form.append(input,saveButton,button('Clear',()=>{delete progressEntries[n.id];localStorage.setItem(progressKey,JSON.stringify(progressEntries));updateProgressBadges();renderDetail()},'action secondary'))
 form.onsubmit=e=>{e.preventDefault();const value=input.valueAsNumber;if(!Number.isInteger(value)||value<0||value>100)return;progressEntries[n.id]=value;localStorage.setItem(progressKey,JSON.stringify(progressEntries));updateProgressBadges();renderDetail()}
 wrap.append(heading,row,meter,el('small','','Manual estimate is local to this browser; not measured or synchronized.'),form)
 const stage=maturityOf(n.id),maturityHeading=el('h3','','Service maturity'),maturitySelect=el('select')
 maturitySelect.setAttribute('aria-label','Service maturity stage')
 const none=el('option','','Not assessed');none.value='';maturitySelect.append(none)
 for(const [i,def] of maturityStages.entries()){const option=el('option','',def[0]+' · '+def[1]);option.value=String(i);maturitySelect.append(option)}
 maturitySelect.value=stage?String(stage.level):''
 const proof=el('input');proof.placeholder='Evidence / source (optional)';proof.setAttribute('aria-label','Maturity evidence');proof.value=stage?.evidence||''
 const maturityForm=el('form','maturity-form'),legend=el('div','maturity-legend')
 for(const [i,def] of maturityStages.entries()){const step=el('span','',def[0]);step.style.background=def[2];step.title=def[1];step.classList.toggle('current',stage?.level===i);legend.append(step)}
 const saveStage=el('button','action','Save maturity');saveStage.type='submit'
 maturityForm.append(maturitySelect,proof,saveStage)
 maturityForm.onsubmit=e=>{e.preventDefault();if(maturitySelect.value==='')delete maturityEntries[n.id];else maturityEntries[n.id]={level:Number(maturitySelect.value),evidence:proof.value.trim()};localStorage.setItem(maturityKey,JSON.stringify(maturityEntries));updateProgressBadges();renderDetail()}
 wrap.append(maturityHeading,legend,maturityForm,el('small','','User classification, local only. Product brand is independent of maturity. Purple requires an independently tested agent service.'))

 return wrap
}

let selected=null,activeChat=null,selectedAgent=null,view='world',activePanel='World',toastTimer;
const disabledFlows=new Set();
const activeSessions=()=>model.sessions.filter(s=>s.status!=='done');
const sessionName=s=>(s.agentName||'Hoopaad')+' · '+s.id
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800)}
function log(text){model.logs.unshift({text,time:new Date().toLocaleTimeString()});model.logs=model.logs.slice(0,100);save()}

// Three.js world. All geometry is procedural and remains interactive at every camera angle.
let renderer,scene,camera,controls,worldReady=false,clock=new THREE.Timer(),lastMove;
const wrap=$('canvas-wrap'),canvas=$('world'),positions={},buildings={},labels={},avatars={},edgeItems=[],materials=[];
const vec=(u,v,y=0)=>new THREE.Vector3((u+v)/Math.SQRT2,y,(-u+v)/Math.SQRT2);
nodes.forEach(n=>positions[n.id]=vec(n.u,n.v,n.y||0));
const floorMats=[],themeMats=[];
function material(dark,day,opts={}){
 const m=new THREE.MeshStandardMaterial({color:dark,roughness:.65,metalness:.22,...opts});
 themeMats.push({m,dark,day});materials.push(m);return m
}
const lit=(color,intensity=1)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:intensity,depthWrite:false});
function rounded(w,h,d,r=.13){return new RoundedBoxGeometry(w,h,d,2,r)}
function mesh(parent,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function box(parent,w,h,d,mat,x,y,z,r=.08){return mesh(parent,rounded(w,h,d,r),mat,x,y,z)}
function cylinder(parent,r,h,mat,x,y,z,r2=r){return mesh(parent,new THREE.CylinderGeometry(r2,r,h,48),mat,x,y,z)}
function glowRing(parent,r,y,color){const outer=mesh(parent,new THREE.TorusGeometry(r,.045,8,70),lit(color),0,y,0);outer.rotation.x=Math.PI/2;const halo=mesh(parent,new THREE.TorusGeometry(r,.14,8,60),lit(color,.12),0,y,0);halo.rotation.x=Math.PI/2;return outer}
function shine(color){return new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.4,metalness:.25,roughness:.5})}
const chrome={};
function initWorld(){
 try{
 renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.15:1.6));renderer.shadowMap.enabled=nodes.length<50&&innerWidth>700;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17;renderer.outputColorSpace=THREE.SRGBColorSpace;
 scene=new THREE.Scene();scene.background=new THREE.Color('#0b0e17');scene.fog=new THREE.Fog('#0b0e17',47,100);
 camera=new THREE.OrthographicCamera(-16,16,12,-12,.1,400);camera.position.set(30,29,30);
 controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.085;controls.target.set(0,.3,0);controls.minZoom=.45;controls.maxZoom=14;controls.minPolarAngle=.05;controls.maxPolarAngle=Math.PI/2.18;controls.enablePan=true;controls.screenSpacePanning=true;controls.rotateSpeed=1.1;controls.panSpeed=1.05;controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};controls.touches={ONE:THREE.TOUCH.PAN,TWO:THREE.TOUCH.DOLLY_ROTATE};controls.update();
 chrome.ambient=new THREE.HemisphereLight(0xc9d2fa,0x121322,2.25);scene.add(chrome.ambient);chrome.key=new THREE.DirectionalLight(0xdde5ff,2.6);chrome.key.position.set(12,26,16);chrome.key.castShadow=true;chrome.key.shadow.mapSize.set(1024,1024);Object.assign(chrome.key.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:.5,far:70});chrome.key.shadow.bias=-.0003;chrome.key.shadow.normalBias=.035;scene.add(chrome.key);chrome.rim=new THREE.DirectionalLight(0x9b79ff,1.6);chrome.rim.position.set(18,12,-15);scene.add(chrome.rim);chrome.fill=new THREE.AmbientLight(0xc8c8f0,.78);scene.add(chrome.fill);
 const ground=material('#151b2a','#c4c9d7',{metalness:.15});box(scene,extent*3,.45,extent*3,ground,0,-.40,0,.16);
 const colors=['#1b2232','#1b2030','#202738','#171e2e'];const day=['#d4d8e4','#cbd0df','#e1e3ec','#c6cbda'];
 for(let i=0;i<4;i++)floorMats.push(material(colors[i],day[i],{roughness:.88,metalness:.07}));
 for(let x=-18;x<=18;x+=3)for(let z=-18;z<=18;z+=3){let i=((x+18)/3*7+(z+18)/3*13)%4;const t=mesh(scene,new THREE.BoxGeometry(2.97,.11,2.97),floorMats[i],x,-.115,z);t.castShadow=false}
 chrome.body=material('#525b76','#d7dae7',{roughness:.47,metalness:.46});
 chrome.side=material('#333c54','#bcc3d4',{roughness:.52,metalness:.43});
 chrome.top=material('#7381a4','#e8ebf4',{roughness:.49,metalness:.35});
 chrome.base=material('#394157','#b8bfd0',{metalness:.45,roughness:.53});
 chrome.plate=material('#151923','#a3acc1',{metalness:.35,roughness:.6});
 chrome.dark=material('#131824','#494f61',{metalness:.35,roughness:.55});
 chrome.robot=material('#f1f4ff','#ffffff',{metalness:.08,roughness:.38,emissive:'#dce5ff',emissiveIntensity:.13});
 chrome.robotJoint=material('#899bb6','#9aa9bd',{metalness:.28,roughness:.42});
 chrome.robotFace=material('#070b20','#0b1230',{metalness:.15,roughness:.25});
 buildScene()
 new ResizeObserver(resize).observe(wrap);resize();worldReady=true;fit();setTheme(model.theme,false);syncAvatars();
 canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('pointerdown',e=>lastMove={x:e.clientX,y:e.clientY});
 canvas.addEventListener('pointerup',e=>{if(!lastMove||Math.hypot(e.clientX-lastMove.x,e.clientY-lastMove.y)>6||e.button!==0)return;const r=canvas.getBoundingClientRect();const mouse=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);const rc=new THREE.Raycaster();rc.setFromCamera(mouse,camera);const hits=rc.intersectObjects([...Object.values(buildings),...Object.values(avatars).map(a=>a.group),...(partsGroup?[partsGroup]:[])],true);for(const h of hits){let o=h.object;while(o&&!o.userData.node&&!o.userData.session&&!o.userData.ready)o=o.parent;if(o?.userData.ready){armAgent(o.userData.ready);return}if(o?.userData.session){openChat(o.userData.session);return}if(o?.userData.node){selectNode(o.userData.node);return}}deselectAll()});
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.setAnimationLoop(animate);
 }catch(e){console.error(e);$('canvas-wrap').classList.add('hidden');$('list-view').classList.remove('hidden');toast('3D is unavailable in this browser. List view remains usable.');view='list'}
}
const sharedGeometry=new Map()
const stationLabels=[];
const robotColors=['#26a9e8','#e69b28','#a66cf5','#20bd91','#ed7196'];
function robotAccent(id){const n=String(id).match(/\\d+$/);return robotColors[n?(Number(n[0])-1+robotColors.length)%robotColors.length:0]}
function makeRobot(g,signal,accent=signal,scale=.70){
 const body=new THREE.Group();g.add(body);body.scale.setScalar(scale);
 const shell=chrome.robot,joint=chrome.robotJoint,trim=new THREE.MeshStandardMaterial({color:accent,roughness:.42,metalness:.08,emissive:accent,emissiveIntensity:.12});
 const eye=new THREE.MeshBasicMaterial({color:'#c8ffff'});
 const ball=(x,y,z,r,m)=>mesh(body,new THREE.SphereGeometry(r,16,12),m,x,y,z);
 glowRing(body,.48,.055,signal);
 // Separate feet, articulated legs, torso, shoulder joints and hands.
 for(const x of [-.145,.145]){
  box(body,.22,.14,.32,shell,x,.12,.055,.055);
  box(body,.13,.19,.15,joint,x,.27,0,.045);
  ball(x,.37,0,.085,joint);
  box(body,.18,.19,.20,shell,x,.42,0,.055);
 }
 box(body,.47,.37,.34,shell,0,.65,0,.10);
 box(body,.30,.13,.035,trim,0,.70,.177,.025);
 box(body,.10,.075,.042,shell,0,.70,.20,.015);
 for(const side of [-1,1]){
  ball(side*.29,.75,0,.105,trim);
  box(body,.15,.22,.17,shell,side*.33,.61,0,.055);
  ball(side*.33,.48,0,.07,joint);
  box(body,.15,.17,.19,shell,side*.33,.38,.025,.055);
 }
 cylinder(body,.10,.10,joint,0,.88,0);
 box(body,.59,.42,.43,shell,0,1.10,0,.14);
 box(body,.46,.25,.065,chrome.robotFace,0,1.10,.22,.075);
 for(const x of [-.105,.105])box(body,.073,.105,.025,eye,x,1.12,.265,.025);
 for(const x of [-.31,.31])ball(x,1.10,0,.075,trim);
 box(body,.19,.035,.12,trim,0,1.32,0,.015);
 return body;
}
function armAgent(r){deselectAll();readyAgent=r;toast(r.name+' · choose destination (simulation)');}
function buildNode(n){
 let g=new THREE.Group();g.position.copy(positions[n.id]);g.userData.node=n.id;scene.add(g);buildings[n.id]=g;
 const core=n.shape==='core',col=n.color||'#7186a8',a=shine(col);const tint=(factor)=>new THREE.Color(col).multiplyScalar(factor);const bodyMat=material(col,col,{metalness:.06,roughness:.78,emissive:col,emissiveIntensity:.19});const roofMat=material(tint(.85),tint(1.10),{metalness:.04,roughness:.78,emissive:col,emissiveIntensity:.12});const baseMat=material(tint(.48),tint(.72),{roughness:.8,metalness:.04,emissive:col,emissiveIntensity:.07})
 g.rotation.y=(n.angle||0)*Math.PI/180
 if(n.importance)g.scale.setScalar(n.importance)
 if(n.dimensions){
   const [w,h,d]=n.dimensions
   if(['Device','Room','Enclosure'].includes(n.kind)){
     box(g,w,.08,d,baseMat,0,0,0)
     for(const sign of [-1,1]){
       box(g,w,.09,.07,a,0,.05,sign*d/2)
       box(g,.07,.09,d,a,sign*w/2,.05,0)
     }
     return
   }
   g.scale.set(w/3.42,h/2.7,d/3.04)
 }
 if(!simulated&&n.evidence?.length&&n.maturity&&n.maturity!=='unknown')
    glowRing(g,2,.15,n.maturity==='agent-ready'?'#ad63ff':'#27d699')

 if(nodes.length>50&&!n.logo&&n.shape==='rack'){
   const part=(w,h,d,mat,y)=>{
     const key=[w,h,d].join(',')
     if(!sharedGeometry.has(key))sharedGeometry.set(key,rounded(w,h,d,.14))
     mesh(g,sharedGeometry.get(key),mat,0,y,0)
   }
   part(3.2,.26,2.95,baseMat,.16)
   part(2.64,1.75,2.35,bodyMat,1.16)
   part(2.23,.16,2.05,roofMat,2.07)
   part(2.73,.1,2.44,chrome.dark,1.53)
 }else{
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;const ctx=glowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,17,64,64,64);gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.46,'#ffffff99');gradient.addColorStop(1,'#ffffff00');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);const glowTexture=new THREE.CanvasTexture(glowCanvas);const glow=mesh(g,new THREE.PlaneGeometry(core?6.9:5.4,core?6.9:5.4),new THREE.MeshBasicMaterial({map:glowTexture,color:col,transparent:true,opacity:.26,blending:THREE.AdditiveBlending,depthWrite:false}),0,.025,0);glow.rotation.x=-Math.PI/2;glow.castShadow=false;
 if(core){cylinder(g,2.16,.40,baseMat,0,.22,0);cylinder(g,1.87,.17,chrome.plate,0,.47,0);glowRing(g,1.87,.57,'#ff3434');glowRing(g,2.01,.43,'#ff3434')}
 else{box(g,3.42,.31,3.04,baseMat,0,.18,0,.15);box(g,3.19,.13,2.81,a,0,.37,0,.10);box(g,3.03,.14,2.65,chrome.plate,0,.49,0,.11);
 for(const [x,z] of [[-1.52,-1.30],[1.52,-1.30],[-1.52,1.30],[1.52,1.30]]){const l=box(g,.21,.09,.21,a,x,.55,z,.04);l.castShadow=false}}
 let h=core?2.52:1.85;
 const body=bodyMat
 if(n.shape==='hermes'){
   box(g,3.05,.12,3.4,chrome.plate,0,.61,.33,.08);box(g,1.6,1.1,1.1,body,-.65,1.18,-.65,.10);box(g,1.74,.13,1.24,roofMat,-.65,1.8,-.65,.08);box(g,.55,.76,.04,chrome.dark,-.65,1.0,-.07,.04);
   for(const [i,r] of (n.stationAgents||[]).entries()){const x=-1.05+(i%4)*.7,z=.45+Math.floor(i/4)*.65,signal=r.protocol==='MCP'?'#A020FF':'#21e679';const ag=new THREE.Group();ag.position.set(x,.70,z);ag.userData.ready={...r,origin:n.id};g.add(ag);makeRobot(ag,signal);const b=button(r.name,()=>armAgent({...r,origin:n.id}),'agent-bubble');b.style.position='absolute';$('agent-bubbles').append(b);stationLabels.push({group:ag,bubble:b});}
 }else if(n.shape==='runtime'){
   cylinder(g,1.18,.28,chrome.side,0,.7,0)
   cylinder(g,1.01,1.32,body,0,1.48,0)
   for(const y of [1.06,1.52,1.98])cylinder(g,1.04,.055,a,0,y,0)
   cylinder(g,1.14,.22,roofMat,0,2.24,0)
   cylinder(g,.8,.12,chrome.dark,0,2.41,0)
   glowRing(g,.62,2.49,col)
   cylinder(g,.35,.15,a,0,2.5,0)
 }else if(n.shape==='chassis'){
   for(let i=0;i<4;i++){
     box(g,2.58,.39,2.12,body,0,.81+i*.47,0,.12)
     box(g,2.24,.22,.04,chrome.dark,0,.81+i*.47,1.07,.02)
     box(g,.49,.06,.05,a,.68,.81+i*.47,1.095,.02)
   }
   box(g,2.4,.09,1.98,roofMat,0,2.49,0)
 }else if(n.shape==='gateway'){
   for(const sign of [-1,1]){
     box(g,.62,1.62,1.84,body,sign*.92,1.36,0,.16)
     box(g,.1,1.25,1.42,a,sign*.6,1.3,0,.05)
   }
   box(g,2.52,.58,1.95,body,0,2.13,0,.18)
   box(g,1.94,.09,1.52,roofMat,0,2.46,0)
 }else if(n.shape==='gpu'){
   for(let i=-1;i<=1;i++){box(g,.79,1.95,2.05,bodyMat,i*.93,1.51,0,.08);box(g,.72,.12,1.90,roofMat,i*.93,2.56,0,.06);for(let j=0;j<5;j++){box(g,.53,.055,.035,chrome.side,i*.93,1.05+j*.26,1.04,.012);box(g,.06,.065,.041,a,i*.93+.24,1.05+j*.26,1.06,.01)}}
 }else if(n.shape==='storage'){
   for(let i=-1;i<=1;i++){cylinder(g,.57,1.65,body,i*.87,1.38,0);cylinder(g,.62,.11,roofMat,i*.87,2.25,0);for(let j=0;j<3;j++)cylinder(g,.595,.055,chrome.side,i*.87,.90+j*.44,0)}
 }else{
   box(g,core?2.50:2.40,h,2.11,body,0,.56+h/2,0,.20);
   box(g,core?2.23:2.14,.13,1.85,core?body:roofMat,0,.56+h+.075,0,.10);
   box(g,.78,.06,.54,chrome.plate,-.53,.56+h+.16,-.50,.06);
   box(g,.73,.055,.49,roofMat,-.53,.56+h+.195,-.50,.06);
   // Vent and status details are deliberately restrained.
   for(let i=0;i<3;i++)box(g,.045,.10,.47,chrome.dark,1.21,1.95-i*.22,-.52,.012);
   box(g,.046,.075,.49,a,1.22,2.16,.40,.013);
   if(n.shape==='analytics')for(let i=0;i<3;i++)box(g,.14,.25+i*.13,.14,a,-.65+i*.23,2.55+(i*.13)/2,.45,.025);
   if(n.shape==='vault'){const d=cylinder(g,.35,.11,chrome.dark,0,1.45,1.10);d.rotation.x=Math.PI/2;const knob=cylinder(g,.14,.10,a,0,1.45,1.17);knob.rotation.x=Math.PI/2}
   if(n.shape==='hermes'||n.shape==='inference'){box(g,.12,.62,.12,a,.88,2.55,-.7,.04);box(g,.28,.08,.28,roofMat,.88,2.87,-.7,.03)}
 }
 if(n.logo||n.image){
   const texture=new THREE.TextureLoader().load(n.logo?.endsWith("/hoopaad.svg")&&model.theme==="night"?"./assets/hoopaad-night.svg":(n.image||n.logo))
   texture.colorSpace=THREE.SRGBColorSpace
   if(n.logo?.endsWith("/hoopaad.svg")){const plate=box(g,1.26,1.26,.035,material("#15203d","#f5f7fa",{metalness:0,roughness:1}),0,1.62,1.10,.08);plate.castShadow=false}
   const logo=mesh(g,new THREE.PlaneGeometry(1.18,1.18),new THREE.MeshBasicMaterial({map:texture,transparent:true,toneMapped:false}),0,1.62,1.12)
   logo.castShadow=false;if(n.logo?.endsWith("/hoopaad.svg"))logo.userData.hoopaadTexture=true
   const roof=logo.clone();roof.position.set(.25,.56+h+.24,0);roof.rotation.x=-Math.PI/2;g.add(roof)
 }

 }
 const marker=button('',()=>selectNode(n.id),'world-label');marker.dataset.node=n.id;marker.setAttribute('aria-label',n.name+(n.sub?' '+n.sub:''));
 if(n.logo||n.image)marker.append(pic({...n,logo:n.image||n.logo}));else{let s=el('span','infra-icon',n.symbol);s.style.color=n.color;s.style.fontSize='17px';s.style.fontWeight='800';marker.append(s)}
 if(n.count){
   marker.classList.add('cluster-label')
   marker.title=n.name+' · '+n.count+' records · double click to enter'
   marker.ondblclick=()=>navigate(n.id)
   marker.append(el('strong','',n.count))
 }
 const desc=el('span');desc.append(el('b','',n.name),el('small','',n.sub));marker.append(desc);const progress=progressOf(n.id),chip=el('span','unit-progress',progress.value===null?'?':progress.value+'%');chip.dataset.status=progressColor(progress.value);chip.title=progress.source;marker.append(chip);const assessed=maturityOf(n.id),definition=assessed?maturityStages[assessed.level]:null,stageChip=el('span','maturity-chip',definition?definition[0]:'M?');stageChip.style.setProperty('--maturity',definition?definition[2]:'#8590a4');stageChip.title=definition?definition[1]+' · manual classification':'Maturity not assessed';marker.append(stageChip);$('labels').append(marker);labels[n.id]={el:marker,base:positions[n.id].clone().add(new THREE.Vector3(0,core?1.88:1.55,0))};
}
function buildEdge(e){
 const a=nodes.find(n=>n.id===e.a),b=nodes.find(n=>n.id===e.b),du=b.u-a.u,dv=b.v-a.v,dist=Math.hypot(du,dv),start={u:a.u+du/dist*1.58,v:a.v+dv/dist*1.58},end={u:b.u-du/dist*1.5,v:b.v-dv/dist*1.5};
 // Turn along an orthogonal channel; junctions are highlighted without representing bandwidth.
 const mid=(start.v+end.v)/2;
 const pts=(e.route?[vec(a.u,a.v,.13),...e.route.map(([u,v])=>vec(u,v,.13)),vec(b.u,b.v,.13)]:[vec(start.u,start.v,.12),vec(start.u,mid,.12),vec(end.u,mid,.12),vec(end.u,end.v,.12)]).filter((p,i,arr)=>!i||p.distanceTo(arr[i-1])>.015);
 const curve=new THREE.CurvePath();
 for(let i=1;i<pts.length;i++)curve.add(new THREE.LineCurve3(pts[i-1],pts[i]));
 const col=flowColors[e.flow],g=new THREE.Group();scene.add(g);
 const segments=[];
 for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i],c=new THREE.LineCurve3(p,q);
  const pipe=mesh(g,new THREE.TubeGeometry(c,1,.045,6,false),lit(col,e.state==='recorded'?1:.63));pipe.castShadow=false;segments.push(pipe);
  const halo=mesh(g,new THREE.TubeGeometry(c,1,.125,8,false),lit(col,.13));halo.castShadow=false;segments.push(halo);
 }
 const dots=[];for(let k=0;k<3;k++){const p=mesh(g,new THREE.SphereGeometry(.09,10,8),lit('#ffffff',.95),0,0,0);p.castShadow=false;dots.push(p)}
 for(const p of [pts[0],pts.at(-1)]){const d=mesh(g,new THREE.SphereGeometry(.10,10,8),lit(col),p.x,p.y,p.z);d.castShadow=false}
 let counter
 if(e.links?.length>1){
   counter=button('×'+e.links.length,()=>connections(e),'bundle')
   counter.title=e.links.length+' recorded connections · not traffic'
   $('labels').append(counter)
 }
 edgeItems.push({...e,g,curve,dots,segments,counter});
}
function syncAvatars(){
 if(!worldReady)return;
 const sessions=activeSessions(),ids=new Set(sessions.map(s=>String(s.id)));for(const [id,a] of Object.entries(avatars)){if(!ids.has(id)){scene.remove(a.group);a.bubble.remove();delete avatars[id]}}
 let targets={};
 for(const s of sessions){
   const idx=targets[s.target]||0;targets[s.target]=idx+1;
   let a=avatars[s.id];const isNew=!a;
   if(!a){
     const g=new THREE.Group();g.userData.session=s.id;scene.add(g);const isMcp=/^mcp$/i.test(String(s.protocol||s.mode||s.kind||''));const signal=isMcp?'#A020FF':'#21e679';makeRobot(g,signal,robotAccent(s.id),1.10);
     const bubble=button('',()=>openChat(s.id),'agent-bubble');bubble.dataset.session=s.id;bubble.style.borderColor=robotAccent(s.id);bubble.classList.toggle('mcp',isMcp);bubble.append(el('i','agent-state'),el('span','',sessionName(s)));$('agent-bubbles').append(bubble);
     a=avatars[s.id]={group:g,bubble,dest:new THREE.Vector3()};g.position.copy(positions[s.target]||positions.core||new THREE.Vector3());
   }
   const n=nodes.find(n=>n.id===s.target)||[...graph.path(s.target)].reverse().map(id=>nodes.find(n=>n.id===id)).find(Boolean)
   a.group.visible=!!n
   a.bubble.hidden=!n
   if(!n)continue
   a.dest=vec(n.u+1.65+idx*.9,n.v+1.4)
   a.bubble.dataset.target=s.target
   if(isNew)a.group.position.copy(s.avatar?a.dest:(positions[s.origin]||positions.hoopaad||positions[n.id]))
   a.bubble.querySelector('i').className='agent-state '+s.status
   a.bubble.title=sessionName(s)+' · '+s.status+' · '+s.title

 }
}
function resize(){if(!renderer)return;let w=wrap.clientWidth,h=wrap.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const aspect=w/h;const vertical=layered?sceneHeight(aspect):Math.max(extent*1.65,extent*2.12/aspect);camera.left=-vertical*aspect/2;camera.right=vertical*aspect/2;camera.top=vertical/2;camera.bottom=-vertical/2;camera.updateProjectionMatrix()}
function fit(){destination=null;if(!camera)return;controls.target.set(0,.55,0);camera.position.set(30,29,30);camera.zoom=layered?1:nodes.length>50?.83:wrap.clientWidth>650?1.10:1;camera.updateProjectionMatrix();controls.update()}
function focusSelected(){if(camera&&selected&&positions[selected])destination=positions[selected].clone().add(new THREE.Vector3(0,1,0))}
function rotate(angle){if(!camera)return;const diff=camera.position.clone().sub(controls.target);diff.applyAxisAngle(new THREE.Vector3(0,1,0),angle);camera.position.copy(controls.target).add(diff);controls.update()}
function zoom(f){if(!camera)return;destination=null;camera.zoom=THREE.MathUtils.clamp(camera.zoom*f,.45,controls.maxZoom);camera.updateProjectionMatrix()}
function project(p,element){const q=p.clone().project(camera);const w=frameWidth,h=frameHeight;element.style.left=(q.x*.5+.5)*w+'px';element.style.top=(-q.y*.5+.5)*h+'px';element.style.visibility=q.z<-1||q.z>1||Math.abs(q.x)>1.12||Math.abs(q.y)>1.15?'hidden':'visible'}
let frameWidth,frameHeight
function animate(){frameWidth=wrap.clientWidth;frameHeight=wrap.clientHeight;if(view==='list'||document.hidden)return;clock.update();const t=clock.getElapsed();if(destination){
 const delta=destination.clone().sub(controls.target).multiplyScalar(.14)
 controls.target.add(delta);camera.position.add(delta)
 camera.zoom+=((layered?1.45:Math.min(12,extent/7))-camera.zoom)*.14
 camera.updateProjectionMatrix()
 if(delta.length()<.002&&Math.abs(camera.zoom-(layered?1.45:Math.min(12,extent/7)))<.02)destination=null
 }
 controls.update();for(const [id,a] of Object.entries(avatars)){a.group.position.lerp(a.dest,.055);a.group.rotation.y=Math.atan2(camera.position.x-a.group.position.x,camera.position.z-a.group.position.z);project(a.group.position.clone().add(new THREE.Vector3(0,1.75,0)),a.bubble);a.bubble.classList.toggle('chosen',String(id)===String(selectedAgent))}
 for(const st of stationLabels){project(st.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.82,0)),st.bubble)}
 for(const item of partLabels)project(item.pos,item.el);const taken=[]
 for(const [id,l] of Object.entries(labels)){
   if(nodes.length>35&&camera.zoom<1.5&&id!==selected){l.el.style.visibility='hidden';continue}
   project(l.base.clone().add(new THREE.Vector3(0,-1.46,0)),l.el)
   const x=parseFloat(l.el.style.left),y=parseFloat(l.el.style.top)
   const hide=l.el.style.visibility==='hidden'||id!==selected&&(taken.some(([a,b])=>Math.abs(a-x)<(portrait?53:78)&&Math.abs(b-y)<24))
   l.el.style.visibility=hide?'hidden':'visible'
   if(!hide&&x>=0&&x<frameWidth&&y>=0&&y<frameHeight)taken.push([x,y])
 }
 for(const e of edgeItems){
   if(e.counter){
     e.counter.hidden=!e.g.visible||!e.dots[0].visible
     if(!e.counter.hidden)project(e.curve.getPointAt(.5),e.counter)
   }
   if(pause||!e.g.visible)continue;for(let i=0;i<e.dots.length;i++)e.dots[i].position.copy(e.curve.getPointAt(((e.direction==="reverse"||e.direction==="both"&&i===1)?1-(t*.13+i/3)%1:(t*.13+i/3)%1)))}
 renderer.render(scene,camera)}
function setTheme(theme,doSave=true){model.theme=theme;document.documentElement.dataset.theme=theme;const day=theme==='day';$('theme').setAttribute('aria-pressed',String(day));if(scene){scene.background.set(day?'#d8dbe7':'#0b0e17');scene.fog.color.set(day?'#d8dbe7':'#0b0e17');for(const {m,dark,day:d} of themeMats)m.color.set(day?d:dark);chrome.ambient.color.set(day?'#ffffff':'#c9d2fa');chrome.ambient.groundColor.set(day?'#9da6bd':'#151424');chrome.ambient.intensity=day?2.5:2.7;chrome.fill.intensity=day?.34:.70;chrome.key.color.set(day?'#fff8ee':'#dce5ff');chrome.key.intensity=day?2.45:2.55;chrome.rim.intensity=day?.85:1.4;renderer.toneMappingExposure=day?.91:1.02;chrome.ambient.intensity=day?1.65:1.6;chrome.key.intensity=day?1.7:1.85;chrome.rim.intensity=day?.35:.55;for(const g of Object.values(buildings))g.traverse(o=>{if(o.userData.hoopaadTexture){const key=day?'day':'night';if(o.material.userData.theme!==key){const old=o.material.map;o.material.map=new THREE.TextureLoader().load(day?'./assets/hoopaad.svg':'./assets/hoopaad-night.svg');o.material.map.colorSpace=THREE.SRGBColorSpace;o.material.userData.theme=key;o.material.needsUpdate=true;old?.dispose()}}});document.querySelectorAll('img[data-hoopaad]').forEach(i=>i.src=day?'./assets/hoopaad.svg':'./assets/hoopaad-night.svg');renderer.shadowMap.needsUpdate=true}if(doSave)save()}
function setView(v){document.body.classList.toggle('registry',v==='list');destination=null;view=v;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));$('list-view').classList.toggle('hidden',v!=='list');wrap.classList.toggle('hidden',v==='list'||!worldReady);if(v==='list'){renderList();return}if(!worldReady){setView('list');return}resize();if(v==='world')fit();else{controls.target.set(0,0,0);camera.position.set(.03,48,.03);camera.zoom=1;camera.updateProjectionMatrix();controls.update()}}
function updateHighlight(){const neighbors=new Set(selected?[selected]:[]);for(const e of edges)if(e.a===selected)neighbors.add(e.b);else if(e.b===selected)neighbors.add(e.a);
 for(const [id,l] of Object.entries(labels)){l.el.classList.toggle('selected',id===selected);l.el.classList.toggle('dim',!!selected&&!neighbors.has(id))}
 for(const [id,g] of Object.entries(buildings)){
   const dim=selected&&!neighbors.has(id)
   g.traverse(o=>{
     if(!o.isMesh)return
     if(!o.userData.original)o.userData.original=o.material
     if(dim&&!o.userData.faint){
       o.userData.faint=o.material.clone()
       Object.assign(o.userData.faint,{transparent:true,opacity:.17,depthWrite:false})
     }
     o.material=dim?o.userData.faint:o.userData.original
   })
 }

 for(const e of edgeItems){let relevant=!selected||e.a===selected||e.b===selected;e.g.visible=!disabledFlows.has(e.flow);for(const m of e.segments){m.material.opacity=relevant?(m.geometry.parameters.radius>.08?.15:(e.state==='recorded'?1:.67)):.075}for(const d of e.dots)d.visible=relevant}
 document.querySelectorAll('.matrix button').forEach(b=>b.classList.toggle('selected',b.dataset.id===selected))}
const detail=$('detail'),chat=$('chat');
function overlayHeader(container,title,subtitle,n,close){const h=el('div','overlay-head');if(n?.logo)h.append(pic(n));else if(n==='agent'){const i=el('div','agent-icon');i.append(el('i'));h.append(i)}
 const t=el('div');t.append(el('h2','',title),el('small','',subtitle));h.append(t,button('×',close,'close'));container.append(h)}
let partsGroup=null,partLabels=[]
function clearParts(){
 if(partsGroup){scene?.remove(partsGroup);partsGroup.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});partsGroup=null}
 for(const x of partLabels)x.el.remove();partLabels=[]
}
function deselectAll(){readyAgent=null;closeDetail();activeChat=null;selectedAgent=null;chat.classList.add('hidden');document.body.classList.remove('browse')}
function showParts(id){
 clearParts();if(!worldReady||!positions[id])return
 const r=byId[id],ids=[...new Set([...(r.members||[]),...world.nodes.filter(n=>n.parent===id).map(n=>n.id)])].filter(k=>k!==id&&!positions[k]&&byId[k])
 if(!ids.length)return
 const visible=ids.slice(0,10),origin=positions[id];partsGroup=new THREE.Group();scene.add(partsGroup)
 const placed=[]
 for(const [i,k] of visible.entries()){
  const n=byId[k],ang=-Math.PI/2+(i/(Math.max(1,visible.length)))*Math.PI*2,rad=3.4+(i%2)*.8
  const pos=origin.clone().add(new THREE.Vector3(Math.cos(ang)*rad,0,Math.sin(ang)*rad))
  if(placed.some(p=>p.distanceTo(pos)<1))continue;placed.push(pos)
  const g=new THREE.Group();g.position.copy(pos);g.userData.node=k;partsGroup.add(g)
  box(g,.85,.55,.85,new THREE.MeshStandardMaterial({color:n.color||r.color||'#7186a8',emissive:n.color||r.color||'#7186a8',emissiveIntensity:.12,roughness:.8}),0,.29,0,.08)
  const match=world.edges.find(e=>(e.a===id&&e.b===k)||(e.b===id&&e.a===k))
  const mat=new THREE.MeshBasicMaterial({color:match?flowColors[match.flow]:'#8290a2',transparent:true,opacity:match?.9:.5})
  const curve=new THREE.LineCurve3(origin.clone().setY(.10),pos.clone().setY(.10));mesh(partsGroup,new THREE.TubeGeometry(curve,1,.028,5,false),mat)
  const label=button(n.name,()=>selectNode(k),'part-label');label.title=match?'Recorded relationship':'Visual membership only';$('labels').append(label);partLabels.push({el:label,pos:pos.clone().setY(.7)})
 }
}
document.addEventListener('pointerdown',e=>{
 if(e.target.closest('.overlay-panel,.world-label,.agent-bubble,.part-label,canvas,.tool-dock,.sidebar,.topbar,dialog,.crumbs,.tour'))return
 if(selected!==null||activeChat!==null)deselectAll()
})
function closeDetail(){clearParts();detail.classList.add('hidden');selected=null;updateHighlight();activePanel='World';document.querySelectorAll('[data-panel]').forEach(x=>x.classList.toggle('active',x.dataset.panel==='World'))}
function selectNode(id){
 if(readyAgent){const r=readyAgent;readyAgent=null;const sid='dispatch-'+Date.now();model.sessions.push({id:sid,origin:r.origin,target:id,agentName:r.name,protocol:r.protocol,status:'working',title:'Simulated dispatch',messages:[]});renderAgents();toast('Simulated dispatch: '+r.name);return;}
 if(selectedAgent!==null && canInteract(model.sessions.find(s=>s.id===selectedAgent))){const agent=model.sessions.find(s=>String(s.id)===String(selectedAgent));if(agent&&agent.status!=='done'){agent.target=id;log(sessionName(agent)+' · simulated move to '+byId[id].name);selectedAgent=null;activeChat=null;chat.classList.add('hidden');syncAvatars();renderAgents();toast('Simulated agent moving to '+byId[id].name)}}
 else if(selectedAgent!==null){selectedAgent=null;activeChat=null;chat.classList.add('hidden')}

 if(layered&&(!positions[id]||view==='list')){
   const parent=graph.owner.get(id)||'root'
   navigate(parent,id)
   if(view==='list')setView('world')
 }
 document.body.classList.remove('browse');selected=id;activePanel='Services';updateHighlight();renderDetail();showParts(id);if(view==='list')renderList()}
function renderDetail(){const n=nodes.find(x=>x.id===selected)||byId[selected];if(!n)return;detail.replaceChildren();detail.classList.remove('hidden');overlayHeader(detail,n.name,n.sub,n,closeDetail);
 if(n.count){
   detail.append(button('Enter cluster · '+n.count,()=>navigate(n.id)))
   const hidden=graph.leaves(n.id).filter(id=>world.inventoryOnly?.includes(id)).length
   detail.append(el('p','',n.count+' total records'+(hidden?' · '+hidden+' inventory only':'')))
 }
 detail.append(el('p','',n.description||n.sub||n.kind));detail.append(progressEditor(n));if(world.nodes.some(x=>x.id===n.id))detail.append(button('Edit element',()=>editorTools.editNode(n.id)))
 const fields={Type:n.kind,...n.inspector,PID:n.pid,Ports:n.ports,Path:n.path,Runtime:n.state,Configuration:n.settings,Inventory:world.telemetry?.timestamp,Version:n.version,Status:n.maturity||'Unverified',Record:n.record,Evidence:n.evidence,
 Parent:n.parent,Repository:n.repository,Upstream:n.upstream,Fork:n.forkOf,License:n.license,Checkout:n.localPath,
 Dependencies:world.dependencies?.filter(d=>d.a===n.id).map(d=>byId[d.b].name),
 Capabilities:n.capabilities?.map(id=>world.capabilities.find(x=>x.id===id).name),Drivers:n.drivers?.map(id=>world.drivers.find(x=>x.id===id).name),Source:n.telemetry?.source,Time:n.telemetry?.timestamp,...n.telemetry?.metrics,...live[n.id]}
 const field=(key,value)=>{
   if(value==null||!String(value))return
   if(typeof value==='object'&&!Array.isArray(value)){
     for(const [k,v] of Object.entries(value))field(key+' · '+k,v)
   }else detail.append(el('h3','',key),el('p','',String(value)))
 }
 for(const [k,v] of Object.entries(fields))field(k,v)
 if(layered){
   const ids=new Set(graph.leaves(n.id))
   const related=world.edges.filter(e=>ids.has(e.a)||ids.has(e.b))
   if(related.length)detail.append(button('Inspect '+related.length+' links',()=>connections({links:related.map(e=>e.id)}),'action secondary'))
   if(n.count)detail.append(button('Browse members',()=>menu(n.name,...[...ids].map(id=>button(byId[id].name,()=>{dialog.close();selectNode(id)},'entry'))),'action secondary'))
 }
 const edit=el('form','position')
 for(const key of ['u','v','angle']){
   const input=el('input');input.type='number';input.step='any';input.required=true;input.name=key;input.value=n[key]||0
   edit.append(key,input)
 }
 edit.append(el('button','action','Move'))
 edit.onsubmit=e=>{e.preventDefault();const next=structuredClone(world);let item=next.nodes.find(x=>x.id===n.id)
 if(layered){
   const slots=next.placements??=[]
   item=slots.find(x=>x.node===n.id&&x.scope===scope)
   if(!item){item={node:n.id,scope,u:n.u,v:n.v};slots.push(item)}
   if(portrait)item=item.mobile??={}
   sessionStorage.setItem(undoKey+'-scope',scope)
 }
 for(const [k,v] of new FormData(edit))item[k]=Number(v)
 try{sessionStorage.setItem(undoKey,JSON.stringify(world));load(next)}catch(err){toast(err.message)}}
 const placement=el('details','placement');placement.append(el('summary','','Edit placement'),edit);detail.append(placement,el('h3','','Connections'))

 for(const e of edges.filter(e=>e.a===n.id||e.b===n.id)){const other=byId[e.a===n.id?e.b:e.a];const row=button('',()=>e.links?.length>1?connections(e):selectNode(other.id),'mini-row');if(other.logo)row.append(pic(other));row.append(el('b','',other.name),el('small','',e.state));row.title=e.description;row.append(el('small','',e.description||e.flow));detail.append(row)}
 if(simulated&&n.kind==='Product'){
 const level=model.levels[n.id]||0;detail.append(el('h3','','Simulated acceptance gates'));
 const l=el('div','status-line');l.style.setProperty('--c',stageColors[level]);l.append(el('i'),el('b','',level?'L'+(level-1)+' · '+stages[level]:stages[0]));detail.append(l);
 gates.forEach((g,i)=>{const r=el('div','gate '+(i<level?'passed':''));r.append(el('span','',i<level?'✓':'○'),el('span','',g));detail.append(r)});
 const actions=el('div','overlay-actions');const pass=button('Pass simulated gate',()=>{model.levels[n.id]=Math.min(6,level+1);log(n.name+' · simulated '+stages[model.levels[n.id]]);updateProgressBadges();renderDetail();renderList();toast('Simulation updated — no deployment')});pass.disabled=level===6;
 actions.append(pass,button('Test upgrade',()=>{log(n.name+' · simulated compatibility check passed; promotion requires approval');toast('Candidate compatible in simulation; no deployment')},'action secondary'),button('Block incompatible',()=>{log(n.name+' · simulated conflict: stable version retained');toast('Incompatible candidate blocked')},'action secondary'));detail.append(actions)
 }
 const acts=el('div','overlay-actions');acts.append(button('Focus building',()=>{if(view==='list')setView('world');focusSelected()},'action secondary'),button('Assign agent',()=>{createSession(n.id,'Review '+n.name+(n.sub?' '+n.sub:''))},'action'));if(!agentSandbox)acts.lastChild.remove();detail.append(acts);

}
function renderList(ancestry=false){const list=$('list-view');list.replaceChildren(el('h2','',ancestry?'Code ancestry':'Inventory · '+inventory.length+' records'));const tbl=el('table');const thead=el('thead'),tr=el('tr');['Entity','Function','Evidence',layered?'Cluster':'Simulated gate'].forEach(x=>tr.append(el('th','',x)));thead.append(tr);tbl.append(thead);const tb=el('tbody');
 if(ancestry){
   for(const e of world.edges.filter(e=>[e.a,e.b].some(id=>byId[id].kind==='Repository'))){
     const r=el('tr')
     for(const id of [e.a,e.b]){
       const cell=el('td');cell.append(choose(byId[id]));r.append(cell)
     }
     r.append(el('td','',e.description||e.flow),el('td','',byId[e.b].version||'—'));tb.append(r)
   }
   thead.querySelectorAll('th').forEach((h,i)=>h.textContent=['Source','Destination','Relation','Version'][i])
   tbl.append(tb);list.append(tbl);return
 }
 for(const n of inventory){const row=el('tr'),first=el('td'),b=button('',()=>selectNode(n.id),'');if(n.logo)b.append(pic(n));b.append(el('b','',n.name));first.append(b);row.append(first,el('td','',n.sub),el('td','',n.record),el('td','state-cell',layered?(byId[graph.owner.get(n.id)]?.name||'—'):n.kind==='Product'?(model.levels[n.id]?'L'+(model.levels[n.id]-1)+' '+stages[model.levels[n.id]]:stages[0]):'—'));tb.append(row)}tbl.append(tb);list.append(tbl)}
function agentIcon(){const s=el('div','agent-icon');s.append(el('i'));return s}
function renderAgents(){const list=$('agent-list');list.replaceChildren();const sessions=activeSessions();
 for(const s of sessions){const b=button('',()=>openChat(s.id),'agent-row');let t=el('div','agent-text');t.append(el('b','',sessionName(s)),el('small','',s.title));b.append(agentIcon(),t,el('i','agent-state '+s.status));b.title=s.title+' · '+s.status;list.append(b)}if(!sessions.length)list.append(el('div','empty','No active sessions. Assign a task.'));syncAvatars()}
function renderMatrix(){const m=$('matrix');m.replaceChildren();matrix.forEach(id=>{const n=byId[id],b=button('',()=>selectNode(id),'');b.dataset.id=id;b.style.setProperty('--c',n.color);b.title=n.name+' · '+n.sub;b.setAttribute('aria-label',n.name+(n.sub?' '+n.sub:''));b.append(pic(n),el('span','',n.symbol));m.append(b)})}
function openChat(id){if(!model.sessions.find(x=>x.id===id))return;closeDetail();selectedAgent=id;activeChat=id;renderChat();if(canInteract(model.sessions.find(s=>s.id===id)))toast('Select a building to move this simulated agent')}
function renderChat(){const s=model.sessions.find(x=>x.id===activeChat);if(!s)return;chat.replaceChildren();chat.classList.remove('hidden');overlayHeader(chat,sessionName(s),(canInteract(s)?'Simulation':world.mode)+' · '+s.status,'agent',()=>{selectedAgent=null;activeChat=null;chat.classList.add('hidden')});chat.append(el('b','',s.title));const loc=el('p','','Target: '+byId[s.target].name);chat.append(loc);
 const messages=el('div','messages');for(const m of s.messages)messages.append(el('div','message '+m.role,m.text));chat.append(messages);messages.scrollTop=messages.scrollHeight;
 if(canInteract(s)&&s.status!=='done'){
   const form=el('form'),input=el('input');input.placeholder='Message this simulated session';input.required=true;input.maxLength=400;input.setAttribute('aria-label','Session message');const send=el('button','action','Send');send.type='submit';form.append(input,send);form.onsubmit=e=>{e.preventDefault();let t=input.value.trim();if(!t)return;s.messages.push({role:'user',text:t},{role:'agent',text:'Instruction recorded in this sandbox. No real command was executed.'});log(sessionName(s)+' · simulated message');renderChat()};chat.append(form);
   const actions=el('div','session-actions'),sel=el('select');sel.setAttribute('aria-label','Move session to building');nodes.forEach(n=>{let o=el('option','',n.name+' · '+n.sub);o.value=n.id;o.selected=s.target===n.id;sel.append(o)});sel.onchange=()=>{s.target=sel.value;log(sessionName(s)+' · moved to '+byId[s.target].name);syncAvatars();renderChat()};chat.append(el('h3','','Move to building'),sel);
   actions.append(button(s.status==='working'?'Wait':'Resume',()=>{s.status=s.status==='working'?'waiting':'working';log(sessionName(s)+' · '+s.status);renderAgents();renderChat()},'action secondary'),button('Block',()=>{s.status='blocked';log(sessionName(s)+' · blocked');renderAgents();renderChat()},'action secondary'),button('Complete & archive',()=>{s.status='done';s.messages.push({role:'agent',text:'Session archived in the demo. History preserved.'});log(sessionName(s)+' · completed (simulation)');renderAgents();renderChat();toast('Session archived; avatar removed')},'action'));chat.append(actions)
 }else if(canInteract(s)){chat.append(el('p','','Archived'))}
}
function createSession(target,title){const s={id:model.nextId++,target,title,status:'working',messages:[{role:'agent',text:'Simulated task assigned. This preview does not connect to a real agent.'},{role:'user',text:title}]};model.sessions.push(s);log(sessionName(s)+' · created at '+byId[target].name);renderAgents();openChat(s.id);toast('New simulated session')}









document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));


document.querySelectorAll('[data-flow]').forEach(b=>b.onclick=()=>{let f=b.dataset.flow;if(disabledFlows.has(f))disabledFlows.delete(f);else disabledFlows.add(f);b.classList.toggle('off',disabledFlows.has(f));b.querySelector('span').textContent=disabledFlows.has(f)?'○':'●';updateHighlight()});

$('rotate-left').onclick=()=>rotate(-Math.PI/6);$('rotate-right').onclick=()=>rotate(Math.PI/6);$('zoom-in').onclick=()=>zoom(1.2);$('zoom-out').onclick=()=>zoom(1/1.2);$('fit').onclick=()=>view==='top'?setView('top'):fit();$('focus').onclick=focusSelected;
$('command').onsubmit=e=>{e.preventDefault();let text=$('command-input').value.trim();if(!text||!nodes.length)return;createSession(selected||nodes[0].id,text);$('command-input').value=''};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(activeChat!==null){selectedAgent=null;activeChat=null;chat.classList.add('hidden')}else closeDetail()}});

const undoKey='undo:'+location.pathname+location.hash+world.name
const badge=document.querySelector('.snapshot'),caption=document.querySelector('.map-caption')
badge.textContent=world.mode==='Live'?'Connecting':world.agentSimulation&&world.mode==='Snapshot'?'Source · simulated agents':world.mode
caption.textContent='V0.5.2   /   '+nodes.length+' objects   ·   '+edges.length+' connections'+(agentSandbox?' · simulated agents':'')
document.querySelector('.world-name b').textContent=world.name

document.title='VibeCraft · '+world.name
$('command').hidden=!agentSandbox
$('theme').onclick=()=>setTheme(model.theme==='night'?'day':'night')
const side=document.querySelector('.sidebar')
function group(title,items,open=false){
 const d=el('details'),s=el('summary','',title)
 d.open=open;d.append(s,...items);$('tree').append(d)
}
const choose=n=>button(n.name,()=>selectNode(n.id),'entry')
if(layered){
 document.body.classList.add('layered')
 const ancestry=button('Ancestry',()=>{closeDetail();setView('list');renderList(true);document.body.classList.remove('browse')},'entry')
 $('tree').append(ancestry)
 group('Clusters', [...graph.groups].map(id=>button(byId[id].name,()=>navigate(id),'entry')))
}
group('Products',inventory.filter(n=>n.kind==='Product'&&!matrix.includes(n.id)).map(choose),false)
if(matrix.length)group('Omega · 3 × 3',[$('matrix')])
group('Tasks',(world.tasks||[]).map(t=>button(t.title,()=>selectNode(t.target),'entry')))
group('Agents & sessions',[...(world.agents||[]).map(a=>el('p','',a.name)),$('agent-list')],agentSandbox)
for(const [title,kinds] of [['Devices',['Device','Room','Enclosure']],['Resources',['Resource','Model']],['Services',['Service']]]){
 const entries=inventory.filter(n=>kinds.includes(n.kind)).map(choose)
 if(entries.length)group(title,entries)
}
const otherNodes=inventory.filter(n=>!['Product','Repository','Device','Room','Enclosure','Resource','Model','Service'].includes(n.kind))
if(otherNodes.length)group('Infrastructure',otherNodes.map(choose))
group('Code & drivers',[...inventory.filter(n=>n.kind==='Repository').map(choose),
 ...(world.dependencies||[]).map(d=>button(byId[d.a].name+' → '+byId[d.b].name,()=>selectNode(d.a),'entry')),
 ...(world.drivers||[]).map(d=>el('p','',[d.name,d.instructions,...d.tools||[],...d.interfaces||[]].join(' · ')))])
group('Event log',[button('Show events',()=>menu('Events',...model.logs.map(l=>el('p','',l.time+' '+l.text))))])
const flows=document.querySelector('.flows')
const stop=button('Pause flows',()=>{pause=!pause;stop.textContent=pause?'Resume flows':'Pause flows'})
flows.append(stop)
flows.remove()
const browseButton=button('☰',()=>document.body.classList.toggle('browse'));browseButton.title='Inventory';browseButton.setAttribute('aria-label','Toggle inventory');document.querySelector('.tool-dock').prepend(browseButton)
const dialog=$('menu')
function menu(title,...items){
 dialog.replaceChildren(button('×',()=>dialog.close(),'close'),el('h2','',title),...items)
 if(!dialog.open)dialog.showModal()
}
$('search').onclick=()=>{
 const input=el('input'),results=el('div')
 input.placeholder='Name, ID or type'
 input.oninput=()=>results.replaceChildren(...[...graph.records.values()].filter(n=>[n.name,n.id,n.kind,n.sub].join(' ').toLowerCase().includes(input.value.toLowerCase())).map(n=>button(n.name+' · '+n.kind,()=>{dialog.close();selectNode(n.id)},'entry')))
 input.onkeydown=e=>{if(e.key==='Enter')results.firstChild?.click()}
 menu('Find an object',input,results);input.oninput();input.focus()
}
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('search').click()}})
function exportWorld(){
 const link=el('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(world,null,2)],{type:'application/json'}))
 link.download='world.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
function restore(v){
 if(layered)navigate(v.scope||'root')
 setView('world');camera.position.fromArray(v.eye);controls.target.fromArray(v.target);camera.zoom=v.zoom
 camera.updateProjectionMatrix();controls.update();dialog.close()
}
const editorTools=installEditor({menu,selected:()=>selected,toast});
if(sourceError)setTimeout(()=>{toast(sourceError);editorTools.source()},300);
$('settings').onclick=()=>{
 const file=el('input'),error=el('p')
 file.type='file';file.accept='.json'
 file.onchange=async()=>{try{load(JSON.parse(await file.files[0].text()))}catch(e){error.textContent=e.message}}
 menu('World settings',el('h3','','Connections'),flows,el('h3','','Camera & navigation'),button('Reset camera',fit),button('Orbit left',()=>rotate(-Math.PI/6)),button('Orbit right',()=>rotate(Math.PI/6)),el('h3','','World data'),el('p','','Import and validate JSON'),file,error,
 button('Export world',exportWorld),button('Reset world',reset),
 button('Undo placement',()=>{const w=sessionStorage.getItem(undoKey);if(w)load(JSON.parse(w));else error.textContent='No placement history'}),
 button('Save view',()=>{
 const views=world.views??=[]
 views.push({scope,id:'view-'+Date.now(),eye:camera.position.toArray(),target:controls.target.toArray(),zoom:camera.zoom})
 sessionStorage.setItem('vc051:'+location.pathname+':'+mode,JSON.stringify(world))
 dialog.close();toast('View saved in this tab')
 }),...(world.views||[]).map((v,i)=>button('Restore view '+(i+1),()=>restore(v))),
 el('p','','Desktop: drag to orbit · right drag / shift drag to pan · wheel to zoom. Touch: drag to pan · two fingers to orbit/zoom. Green = AI/LLM demonstration; purple = explicit MCP session or M5 in the labeled maturity scale; blue = external access. Flow animation is not measured traffic.'))
}
function changeMode(hash){deselectAll();location.hash=hash;location.reload()}
window.addEventListener('hashchange',()=>location.reload())
$('demo').onclick=()=>openMode('demo')
if(simulated){
 $('demo').textContent='Reload demo'
 const steps=[['hermes','Inspect the agent station'],['inference','Follow inference requests'],['compute','Inspect compute'],['store','Inspect storage']].filter(([id])=>byId[id])
 let step=0
 const tour=el('div','tour'),note=el('span')
 const advance=()=>{const [id,text]=steps[step];selectNode(id);note.textContent='Simulation '+(step+1)+'/4 · '+text
 if(step>=2){model.sessions.filter(s=>s.target===(id==='gpu'?'ollama':id)).forEach(s=>s.status='blocked');renderAgents();log(text)}
 step=(step+1)%steps.length}
 tour.append(note,button('Next',advance));document.querySelector('.stage').append(tour)
 // Tour starts only on explicit Next.
}
const crumbs=el('div','crumbs')
const zoomMode=button('Auto',()=>{auto=!auto;zoomMode.textContent=auto?'Auto':'Manual'},'zoom-mode')
let auto=true, sceneMaterials=0,throttle=0
if(layered)document.querySelector('.stage').append(crumbs)
renderMatrix();renderAgents();renderList();initWorld();setTheme(model.theme,false);setView(worldReady?'world':'list')
controls?.addEventListener('start',()=>destination=null)
if(world.sourceKind==='omega'&&omegaHere){const poll=async()=>{try{const d=await omegaStatus();live=omegaMetrics(d,inventory);badge.textContent='Live · '+new Date(d.collected_at).toLocaleTimeString();if(selected&&!detail.contains(document.activeElement))renderDetail()}catch{badge.textContent='Disconnected · sign in';}};poll();setInterval(poll,15000);}
function connections(bundle){
 const ids=new Set(bundle.links)
 const rows=world.edges.filter(e=>ids.has(e.id)).map(e=>{
   const line=el('div','link-row')
   line.append(choose(byId[e.a]),el('span','',e.direction==='both'?'↔':e.direction==='reverse'?'←':'→'),choose(byId[e.b]),
     el('small','',[e.flow,e.description,...e.evidence||[]].filter(Boolean).join(' · ')))
   line.onclick=()=>dialog.close()
   return line
 })
 menu(rows.length+' connections',...rows)
}
function sceneHeight(aspect){
 const w=2*Math.max(3,...nodes.map(n=>Math.abs(n.u)))+5.2
 const h=2*Math.max(3,...nodes.map(n=>Math.abs(n.v)))+6
 return Math.max(view==='top'?h*1.2:h*.76+4.7,w/aspect,12)
}
function buildScene(){
 sceneMaterials=themeMats.length
 for(const n of nodes)positions[n.id]=vec(n.u,n.v,n.y||0)
 nodes.forEach(buildNode)
 edges.forEach(buildEdge)
 if(!layered)return
 crumbs.replaceChildren(button('Ecosystem',()=>navigate('root'),'crumb'))
 if(scope!=='root'){
   for(const id of graph.path(scope))crumbs.append(el('span','','›'),button(byId[id].name,()=>navigate(id),'crumb'))
   crumbs.prepend(button('↑',()=>navigate(graph.owner.get(scope)||'root'),'crumb'))
 }
 crumbs.append(zoomMode)
 const linkCount=edges.reduce((sum,e)=>sum+e.links.length,0)
 caption.textContent='V0.5.1 · '+nodes.length+' landmarks  ·  '+edges.length+' routes  ·  '+linkCount+' links  /  '+inventory.length+' records'
 document.body.dataset.scope=scope
 document.body.dataset.level=String(scope==='root'?0:Math.min(3,graph.path(scope).length))
 if(scope!=='root')crumbs.scrollLeft=crumbs.scrollWidth
}
function navigate(next,reveal=null){
 if(!layered||!worldReady)return
 closeDetail()
 document.body.classList.remove('browse')
 if(view==='list')setView('world')
 const retained=new Set(Object.values(chrome))
 const garbage=new Set()
 for(const g of [...Object.values(buildings),...edgeItems.map(e=>e.g)]){
   scene.remove(g)
   g.traverse(o=>{
     if(!o.isMesh)return
     if(![...sharedGeometry.values()].includes(o.geometry))garbage.add(o.geometry)
     for(const m of [o.material,o.userData.original,o.userData.faint]){
       if(m&&!retained.has(m)){garbage.add(m);if(m.map)garbage.add(m.map)}
     }
   })
 }
 for(const obj of garbage)obj.dispose()
 themeMats.length=sceneMaterials
 materials.length=sceneMaterials
 for(const st of stationLabels)st.bubble.remove();stationLabels.length=0;
 for(const dict of [labels,buildings,positions])for(const k of Object.keys(dict))delete dict[k]
 $('labels').replaceChildren()
 edgeItems.length=0
 scope=next
 ;({nodes,edges}=graph.project(scope,portrait,reveal))
 buildScene()
 syncAvatars()
 setTheme(model.theme,false)
 renderer.shadowMap.needsUpdate=true
 updateHighlight()
 setView(view)
 throttle=performance.now()+450
}
if(layered&&worldReady){
 const saved=sessionStorage.getItem(undoKey+'-scope')
 if(graph.groups.has(saved))navigate(saved)
 sessionStorage.removeItem(undoKey+'-scope')
 const semantic=()=>{
   if(!auto||performance.now()<throttle||view==='list')return
   if(camera.zoom<.73&&scope!=='root'){navigate(graph.owner.get(scope)||'root');return}
   if(camera.zoom<1.95)return
   const nearest=nodes.map(n=>[n.id,positions[n.id].distanceTo(controls.target)]).sort((a,b)=>a[1]-b[1])[0]
   const id=selected||nearest?.[0]
   if(graph.groups.has(id))navigate(id)
   else if(id&&!selected)selectNode(id)
 }
 controls.addEventListener('end',semantic)
 for(const id of ['zoom-in','zoom-out'])$(id).addEventListener('click',semantic)
 addEventListener('resize',()=>{
   if(portrait!==(innerWidth<700)){portrait=!portrait;navigate(scope)}
 })
}


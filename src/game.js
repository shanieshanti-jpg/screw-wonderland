import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

const COLORS = [
  {name:'Pink',hex:0xf044a0,css:'#f044a0'}, {name:'Yellow',hex:0xffc52f,css:'#ffc52f'},
  {name:'Blue',hex:0x3279e8,css:'#3279e8'}, {name:'Green',hex:0x32c76b,css:'#32c76b'},
  {name:'Purple',hex:0x9a4ce8,css:'#9a4ce8'}, {name:'Cyan',hex:0x27c6d8,css:'#27c6d8'},
  {name:'Orange',hex:0xf18a32,css:'#f18a32'}
];
const WORLD_NAMES=['Sweet Christmas Village','Pink Wonderland','Toy Kingdom','Magic Garden','Dreamland'];
const $=id=>document.getElementById(id);
const saved=JSON.parse(localStorage.getItem('sw-progress')||'{}');
const progress={level:Math.min(250,Math.max(1,saved.level||1)),stars:saved.stars||0,unlocked:saved.unlocked||1};
let level=progress.level, removed=0, total=0, activeColors=[],trayCounts=[],reserve=[],lastAction=null,undoLeft=3,hintLeft=3,extraLeft=1,extraUsed=false,paused=false,gameEnded=false,soundOn=true;
let scene,camera,renderer,root,raycaster, pointer, screwMeshes=[], screwMap=new Map(), animationId, toastTimer, audioCtx;
const host=$('scene');

function save(){localStorage.setItem('sw-progress',JSON.stringify(progress));$('starTotal').textContent=progress.stars;$('homeLevel').textContent=progress.level;}
function showOverlay(id){document.querySelectorAll('.overlay').forEach(x=>x.classList.remove('show'));$(id).classList.add('show');}
function hideOverlays(){document.querySelectorAll('.overlay').forEach(x=>x.classList.remove('show'));}
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),1500);}
function tone(freq=440,duration=.07,type='sine'){if(!soundOn)return;try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.045,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);}catch{}}

function init3D(){
  scene=new THREE.Scene();scene.background=null;
  camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,3.5,9.7);camera.lookAt(0,1.35,0);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff,0x8db8d2,2.2));const key=new THREE.DirectionalLight(0xffffff,3);key.position.set(-4,8,6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);const fill=new THREE.DirectionalLight(0xffd7eb,1.2);fill.position.set(5,3,-5);scene.add(fill);
  root=new THREE.Group();scene.add(root);raycaster=new THREE.Raycaster();pointer=new THREE.Vector2();
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);};new ResizeObserver(resize).observe(host);resize();
  let dragging=false,moved=false,lastX=0,lastY=0;
  // Full 360-degree touch/mouse rotation. No pitch clamp: players can inspect
  // the roof, underside, front, back and both sides of every structure.
  renderer.domElement.style.touchAction='none';
  root.rotation.order='YXZ';
  renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;moved=false;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
  renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;if(Math.abs(dx)+Math.abs(dy)>3)moved=true;root.rotation.y+=dx*.012;root.rotation.x+=dy*.012;lastX=e.clientX;lastY=e.clientY;});
  renderer.domElement.addEventListener('pointerup',e=>{dragging=false;if(!moved)tap(e);});renderer.domElement.addEventListener('pointercancel',()=>dragging=false);
  const animate=()=>{animationId=requestAnimationFrame(animate);if(!paused){renderer.render(scene,camera);}};animate();
}
function mat(color,rough=.48,metal=0){return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});}
function box(parent,w,h,d,color,x,y,z,opts={}){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color,opts.rough??.55));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function cylinder(parent,r1,r2,h,color,x,y,z,segments=24){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),mat(color,.42));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function sphere(parent,r,color,x,y,z){const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),mat(color,.35));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function roundedRoof(parent){const roof=box(parent,3.45,.22,2.7,0xf66eaa,0,2.45,0);roof.rotation.z=0;for(let row=0;row<4;row++)for(let col=0;col<5;col++){const tile=sphere(parent,.27,0xff9bc8,-1.25+col*.62,2.56-row*.06,-.85+row*.55);tile.scale.set(1,.32,1.15);}}
function buildStructure(){
  root.clear();screwMeshes=[];screwMap.clear();const world=Math.floor((level-1)/50),variant=(level-1)%5;
  const palette=[0xf5a4c8,0xffd4a0,0xa6d9ed,0xd9b9f3,0xf2a7ad];const wall=palette[world];
  // Floating display plinth
  const plinth=new THREE.Mesh(new THREE.CylinderGeometry(2.35,2.45,.28,64),mat(0xffd6e8,.35));plinth.position.y=-.03;plinth.castShadow=true;root.add(plinth);const trim=new THREE.Mesh(new THREE.TorusGeometry(2.3,.09,10,64),mat(0xffffff,.25));trim.rotation.x=Math.PI/2;trim.position.y=.12;root.add(trim);
  // House body and roof, with themed accents
  box(root,2.75,2.15,1.95,wall,0,1.05,0);
  box(root,2.85,.18,2.05,0xfff2e7,0,2.17,0);
  const roof1=box(root,3.25,.18,1.5,0xf45a9f,-.78,2.45,0);roof1.rotation.z=-.58;
  const roof2=box(root,3.25,.18,1.5,0xf45a9f,.78,2.45,0);roof2.rotation.z=.58;
  // roof ridge and frosting
  cylinder(root,.09,.09,2.9,0xffffff,0,2.95,0,16).rotation.z=Math.PI/2;
  // front door, windows and chimney
  box(root,.62,1.05, .10,0xc65a83,0,.62,1.02);box(root,.47,.82,.04,0xffb9d5,0,.62,1.09);
  for(const x of [-.88,.88]){box(root,.48,.62,.08,0xffe7a0,x,1.23,1.02);box(root,.06,.66,.04,0xffffff,x,1.23,1.08);box(root,.5,.06,.04,0xffffff,x,1.23,1.08);}
  box(root,.52,.68,.55,0xd96a70,.83,3.05,-.35);cylinder(root,.34,.34,.18,0xffffff,.83,3.43,-.35,24);
  // world-specific decorative landmarks
  if(world===0){for(let i=0;i<3;i++){const t=sphere(root,.28,0xffffff,-1.35+i*.5,2.9,-.9);t.scale.set(1,.48,1);}for(let i=0;i<3;i++){cylinder(root,.07,.07,.65,0xe84c65,-1.75+i*.18,.45,-1.15,12);}}
  if(world===1){const cup=cylinder(root,.62,.48,.45,0xff8cbd,1.8,.5,-.2,32);cup.rotation.z=-.1;const handle=new THREE.Mesh(new THREE.TorusGeometry(.42,.1,12,32),mat(0xff8cbd));handle.position.set(2.15,.65,-.2);root.add(handle);}
  if(world===2){for(let i=0;i<3;i++){box(root,.35,.35,.35,[0x59a9ef,0xffca49,0x7bd58e][i],-1.4+i*.5,.32,-1.15);}}
  if(world===3){for(let i=0;i<5;i++){const f=sphere(root,.16,[0xff78ae,0xffd15c,0x8ddc9b][i%3],-1.5+i*.7,2.95,1.05);f.scale.set(1,.5,1);}}
  if(world===4){for(let i=0;i<4;i++){const c=sphere(root,.22,0xffffff,-1.25+i*.8,3.1,-.95);c.scale.set(1,.7,1.3);}}
  // Decorative hearts / candy dots
  for(let i=0;i<7;i++){const d=sphere(root,.09,[0xff477f,0xffcf39,0x63c8ec][i%3],-1.15+i*.38,.25,1.08);d.scale.set(1,.6,.5);}
  // Generate screw locations on front, roof and sides; count scales by level.
  const baseCount=18+Math.floor((level-1)/12)*2;total=Math.min(48,baseCount);const positions=[];
  for(let i=0;i<10;i++)positions.push([-1.1+(i%5)*.55,.38+Math.floor(i/5)*.85,1.12,0]);
  for(let i=0;i<8;i++)positions.push([-1.2+(i%4)*.8,2.58,-.95+Math.floor(i/4)*1.65,1]);
  for(let i=0;i<8;i++)positions.push([i%2?1.48:-1.48,.55+Math.floor(i/2)*.58,-.55,2]);
  for(let i=0;i<8;i++)positions.push([-1.2+(i%4)*.8,1.2,-1.08,3]);
  for(let i=0;i<14;i++)positions.push([-1.2+(i%7)*.4,.5+Math.floor(i/7)*.9,-1.12,4]);
  const colorIndexes=level<11?[0,1,2]:level<35?[0,1,2,3]:[0,1,2,3,4];
  const colorCounts={};
  for(let i=0;i<total;i++){
    const p=positions[i%positions.length],ci=colorIndexes[(i*7+Math.floor(i/3)+level)%colorIndexes.length];colorCounts[ci]=(colorCounts[ci]||0)+1;
    const screw=makeScrew(ci,i);screw.position.set(p[0],p[1],p[2]);if(p[3]===2)screw.rotation.y=Math.PI/2;if(p[3]===3)screw.rotation.y=Math.PI;if(p[3]===4)screw.rotation.x=Math.PI;
    root.add(screw);screwMeshes.push(screw);screwMap.set(screw.userData.sid,screw);
  }
  // Ground shadow catcher
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(2.15,48),new THREE.MeshBasicMaterial({color:0x83b9d5,transparent:true,opacity:.18}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.18;root.add(shadow);
  root.rotation.set(0,-.15,0);root.position.y=.02;
}
function makeScrew(ci,id){
  const color=COLORS[ci].hex,g=new THREE.Group();g.userData={sid:id,colorIndex:ci,removed:false};
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.38,16),mat(color,.32,.12));shaft.position.y=-.16;g.add(shaft);
  for(let j=0;j<4;j++){const ring=new THREE.Mesh(new THREE.TorusGeometry(.078,.025,6,14),mat(color,.3,.15));ring.position.y=-.29+j*.085;ring.rotation.x=Math.PI/2;g.add(ring);}
  const head=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.12,32),mat(color,.24,.08));head.position.y=.06;g.add(head);
  const grooveMat=new THREE.MeshStandardMaterial({color:0x613b77,roughness:.55});const a=new THREE.Mesh(new THREE.BoxGeometry(.23,.025,.045),grooveMat);a.position.y=.126;g.add(a);const b=new THREE.Mesh(new THREE.BoxGeometry(.045,.025,.23),grooveMat);b.position.y=.127;g.add(b);
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.userData.screwRoot=g;}});return g;
}
function generateLevel(){
  removed=0;gameEnded=false;extraUsed=false;reserve=[];lastAction=null;trayCounts=[0,0,0];const world=Math.floor((level-1)/50);const sets=[[0,1,2],[0,1,2,3],[1,2,3],[0,3,4],[2,4,5],[0,2,4],[1,3,5]];activeColors=sets[(level-1)%sets.length].slice(0,3);buildStructure();renderTrays();updateProgress();$('levelLabel').textContent=`LEVEL ${level}`;$('sceneHint').textContent=level===1?'↻ DRAG TO ROTATE · TAP A SCREW':WORLD_NAMES[world].toUpperCase();$('undoCount').textContent=undoLeft;$('hintCount').textContent=hintLeft;$('extraCount').textContent=extraLeft;}
function renderTrays(){const row=$('trayRow');row.innerHTML='';activeColors.forEach((ci,i)=>{const el=document.createElement('div');el.className='tray active';el.style.setProperty('--tray',COLORS[ci].css);el.title=COLORS[ci].name;for(let n=0;n<3;n++){const d=document.createElement('i');d.className='tray-dot'+(n<trayCounts[i]?' filled':'');el.appendChild(d);}row.appendChild(el);});const plus=document.createElement('button');plus.className='tray-plus';plus.textContent='+';plus.title='Add a temporary tray';plus.onclick=useExtra;row.appendChild(plus);const rr=$('reserveRow');rr.innerHTML='';for(let i=0;i<5;i++){const d=document.createElement('i');d.className='reserve-slot'+(i<reserve.length?' used':'');rr.appendChild(d);}}
function updateProgress(){$('progressText').textContent=`${removed} / ${total} screws`;$('progressFill').style.width=`${total?removed/total*100:0}%`;}
function tap(e){if(paused||gameEnded)return;const rect=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(root.children,true);let target=null;for(const h of hits){let o=h.object;while(o&&o!==root&&!o.userData.sid)o=o.parent;if(o?.userData.sid!==undefined){target=o;break;}}if(!target){return;}removeScrew(target);}
function removeScrew(screw){if(screw.userData.removed||gameEnded)return;const ci=screw.userData.colorIndex;const trayIndex=activeColors.indexOf(ci);let where='tray';if(trayIndex>=0){trayCounts[trayIndex]++;if(trayCounts[trayIndex]>=3){trayCounts[trayIndex]=0;tone(780,.15,'triangle');toast(`${COLORS[ci].name.toUpperCase()} MATCH! +100`);}else tone(520,.06);}else{where='reserve';reserve.push(ci);tone(340,.07);}
  screw.userData.removed=true;root.remove(screw);screwMap.delete(screw.userData.sid);removed++;lastAction={screw,ci,where,trayIndex};renderTrays();updateProgress();if(where==='reserve'&&reserve.length>=5){lose();return;}if(removed>=total){win();}}
function undo(){if(undoLeft<=0||!lastAction||gameEnded)return;const a=lastAction;if(a.where==='tray'){trayCounts[a.trayIndex]=Math.max(0,trayCounts[a.trayIndex]-1);}else{const idx=reserve.lastIndexOf(a.ci);if(idx>=0)reserve.splice(idx,1);}a.screw.userData.removed=false;root.add(a.screw);screwMap.set(a.screw.userData.sid,a.screw);removed=Math.max(0,removed-1);undoLeft--;lastAction=null;renderTrays();updateProgress();$('undoCount').textContent=undoLeft;tone(390,.08);toast('LAST SCREW RESTORED');}
function hint(){if(hintLeft<=0||gameEnded)return;const available=screwMeshes.find(s=>!s.userData.removed);if(!available)return;hintLeft--;$('hintCount').textContent=hintLeft;const head=available.children.find(c=>c.geometry?.type==='CylinderGeometry');if(head){head.material.emissive=new THREE.Color(0xffffff);head.material.emissiveIntensity=1.3;setTimeout(()=>{head.material.emissiveIntensity=0;},850);}toast('TRY THIS SCREW!');tone(650,.12,'triangle');}
function useExtra(){if(extraLeft<=0||extraUsed||gameEnded){toast('EXTRA TRAY NOT AVAILABLE');return;}const unused=COLORS.findIndex((c,i)=>!activeColors.includes(i));if(unused<0){toast('ALL COLOURS ALREADY ACTIVE');return;}activeColors.push(unused);trayCounts.push(0);extraUsed=true;extraLeft--;$('extraCount').textContent=extraLeft;renderTrays();toast(`${COLORS[unused].name.toUpperCase()} TRAY ADDED`);tone(720,.12,'triangle');}
function win(){gameEnded=true;const stars=reserve.length<=1?3:reserve.length<=3?2:1;progress.stars+=stars;progress.level=Math.min(250,level+1);progress.unlocked=Math.max(progress.unlocked,progress.level);save();$('winStars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);$('winCopy').textContent=`You removed all ${total} screws and earned ${stars} star${stars>1?'s':''}!`;tone(880,.2,'triangle');setTimeout(()=>showOverlay('winOverlay'),350);}
function lose(){gameEnded=true;tone(170,.3,'sawtooth');showOverlay('loseOverlay');}
function start(){hideOverlays();generateLevel();paused=false;}

$('playBtn').onclick=()=>start();$('pauseBtn').onclick=()=>{paused=true;showOverlay('pauseOverlay');};$('resumeBtn').onclick=()=>{paused=false;hideOverlays();};$('restartBtn').onclick=()=>{paused=false;start();};$('homeBtn').onclick=()=>{paused=true;showOverlay('homeOverlay');};$('backBtn').onclick=()=>{paused=true;showOverlay('pauseOverlay');};$('undoBtn').onclick=undo;$('shuffleBtn').onclick=hint;$('extraBtn').onclick=useExtra;$('nextBtn').onclick=()=>{level=Math.min(250,level+1);progress.level=level;save();undoLeft=3;hintLeft=3;extraLeft=1;start();};$('retryBtn').onclick=()=>{undoLeft=3;hintLeft=3;extraLeft=1;start();};$('loseHomeBtn').onclick=()=>showOverlay('homeOverlay');$('soundBtn').onclick=()=>{soundOn=!soundOn;$('soundBtn').textContent=soundOn?'♫':'♪';tone(440,.06);};

init3D();generateLevel();$('starTotal').textContent=progress.stars;$('homeLevel').textContent=progress.level;
window.addEventListener('beforeunload',()=>cancelAnimationFrame(animationId));



(function(){
'use strict';
var TILE=1.25;
var COLORS=[['White','#ffffff'],['Green','#2f9e5b'],['Yellow','#f2c230'],['Red','#d6352f'],['Blue','#2b67c9'],['Black','#2b2b30']];
var D_SIZES=[[7,9],[8,10],[9,12],[10,14],[12,16],[12,18],[13,18],[14,18],[14,20],[16,20]];
var hasGL=(function(){try{var c=document.createElement('canvas');return !!(window.WebGLRenderingContext&&(c.getContext('webgl')||c.getContext('experimental-webgl')))}catch(e){return false}})()&&window.THREE;

/* Spun bonded look: random filaments plus the diamond grid of thermal bond points. */
function fabricCanvas(){
  var S=512,c=document.createElement('canvas');c.width=c.height=S;var g=c.getContext('2d');
  g.fillStyle='#efefec';g.fillRect(0,0,S,S);
  var seed=11;function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
  g.lineCap='round';
  for(var i=0;i<2800;i++){
    var x=rnd()*S,y=rnd()*S,a=rnd()*Math.PI,l=16+rnd()*46,dx=Math.cos(a)*l,dy=Math.sin(a)*l;
    g.strokeStyle=rnd()<.55?'rgba(255,255,255,'+(.3+rnd()*.5)+')':'rgba(120,128,128,'+(.05+rnd()*.08)+')';
    g.lineWidth=.6+rnd()*1.1;
    var xs=[0],ys=[0];
    if(x+Math.max(dx,0)>S)xs.push(-S);if(x+Math.min(dx,0)<0)xs.push(S);
    if(y+Math.max(dy,0)>S)ys.push(-S);if(y+Math.min(dy,0)<0)ys.push(S);
    for(var a1=0;a1<xs.length;a1++)for(var b1=0;b1<ys.length;b1++){
      g.beginPath();g.moveTo(x+xs[a1],y+ys[b1]);g.lineTo(x+dx+xs[a1],y+dy+ys[b1]);g.stroke();
    }
  }
  var step=16;
  for(var j=0;j<S/step;j++)for(var k=0;k<S/step;k++){
    var cx=k*step+(j%2?step/2:0)+4,cy=j*step+4;
    g.save();g.translate(cx,cy);g.rotate(Math.PI/4);
    g.fillStyle='rgba(96,104,104,.13)';g.fillRect(-2.6,-1.6,5.2,3.2);
    g.fillStyle='rgba(255,255,255,.3)';g.fillRect(-2.6,-2.9,5.2,.8);
    g.restore();
  }
  return c;
}
function coreRingCanvas(){
  var S=512,c=document.createElement('canvas');c.width=c.height=S;var g=c.getContext('2d');
  g.fillStyle='#e9e9e6';g.fillRect(0,0,S,S);
  for(var r=6;r<S/2;r+=2.4){
    g.strokeStyle=(Math.round(r/2.4)%2)?'rgba(0,0,0,.10)':'rgba(255,255,255,.55)';
    g.lineWidth=1.1;g.beginPath();g.arc(S/2,S/2,r,0,Math.PI*2);g.stroke();
  }
  return c;
}
function glowCanvas(){
  var S=256,c=document.createElement('canvas');c.width=c.height=S;var g=c.getContext('2d');
  var gr=g.createRadialGradient(S/2,S/2,0,S/2,S/2,S/2);
  gr.addColorStop(0,'rgba(90,120,255,.5)');gr.addColorStop(.55,'rgba(60,90,230,.2)');gr.addColorStop(1,'rgba(30,50,160,0)');
  g.fillStyle=gr;g.fillRect(0,0,S,S);return c;
}

/* One kit per 3D stage: its own textures and materials, so each WebGL context stays independent. */
function makeKit(){
  var base=new THREE.CanvasTexture(fabricCanvas());
  base.wrapS=base.wrapT=THREE.RepeatWrapping;base.anisotropy=4;base.encoding=THREE.sRGBEncoding;
  var ring=new THREE.CanvasTexture(coreRingCanvas());ring.encoding=THREE.sRGBEncoding;
  var kit={mats:[],color:new THREE.Color('#ffffff'),glow:new THREE.CanvasTexture(glowCanvas())};
  kit.fabric=function(rx,ry,extra){
    var t=base.clone();t.needsUpdate=true;t.repeat.set(rx,ry);
    var p={map:t,roughness:.96,metalness:0,color:kit.color.clone(),side:THREE.DoubleSide};
    if(extra)for(var k in extra)p[k]=extra[k];
    var m=new THREE.MeshStandardMaterial(p);kit.mats.push(m);return m;
  };
  kit.plain=function(extra){
    var p={roughness:.9,metalness:0,color:kit.color.clone(),side:THREE.DoubleSide};
    if(extra)for(var k in extra)p[k]=extra[k];
    var m=new THREE.MeshStandardMaterial(p);kit.mats.push(m);return m;
  };
  kit.ringMat=function(){var m=new THREE.MeshStandardMaterial({map:ring,roughness:.95,color:kit.color.clone(),side:THREE.DoubleSide});kit.mats.push(m);return m};
  kit.setColor=function(hex){kit.color.set(hex);kit.mats.forEach(function(m){m.color.copy(kit.color)})};
  return kit;
}

/* ---------- Models ---------- */
function shadowAll(g){g.traverse(function(o){if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return g}

function buildRoll(kit,sheetLen){
  var r=.85,len=2.0,coreR=.3,g=new THREE.Group(),orient=new THREE.Group(),spin=new THREE.Group();
  orient.rotation.z=Math.PI/2;orient.position.y=r;
  spin.add(new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,72,1,true),kit.fabric(4,len/TILE)));
  var capGeo=new THREE.RingGeometry(coreR,r,64,1);
  [1,-1].forEach(function(s){var c=new THREE.Mesh(capGeo,kit.ringMat());c.rotation.x=-s*Math.PI/2;c.position.y=s*len/2;spin.add(c)});
  var core=new THREE.Mesh(new THREE.CylinderGeometry(coreR,coreR,len+.16,32,1,true),new THREE.MeshStandardMaterial({color:'#b69468',roughness:.9,side:THREE.DoubleSide}));
  spin.add(core);orient.add(spin);g.add(orient);
  var sheet=null;
  if(sheetLen){
    var L=sheetLen,geo=new THREE.PlaneGeometry(len,L,26,64);geo.rotateX(-Math.PI/2);geo.translate(0,0,L/2);
    g.add(new THREE.Mesh(geo,kit.fabric(len/TILE,L/TILE)));
    sheet={geo:geo,base:geo.attributes.position.array.slice(),L:L};
  }
  g.userData.update=function(t,dt){
    spin.rotation.y+=dt*.28;
    if(!sheet)return;
    var p=sheet.geo.attributes.position,a=p.array,b=sheet.base;
    for(var i=0;i<a.length;i+=3){
      var x=b[i],z=b[i+2],u=z/sheet.L;
      a[i+1]=.012+.5*u*u*(.5+.5*Math.sin(z*1.7-t*1.4))+.07*u*Math.sin(x*2.6+t*1.1+z*.8);
    }
    p.needsUpdate=true;sheet.geo.computeVertexNormals();
  };
  return shadowAll(g);
}

function flatBagGeo(W,H){
  var s=new THREE.Shape();s.moveTo(-W/2,0);s.lineTo(W/2,0);s.lineTo(W/2,H);s.lineTo(-W/2,H);s.lineTo(-W/2,0);
  var hw=Math.min(W*.22,.5),hh=Math.min(H*.08,.2),topY=H-H*.09,hole=new THREE.Path();
  hole.moveTo(-hw,topY);hole.lineTo(hw,topY);hole.absellipse(0,topY,hw,hh,0,-Math.PI,true);
  s.holes.push(hole);
  var geo=new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false,curveSegments:24});
  geo.translate(0,0,-.025);return geo;
}
function buildDcut(kit){
  var g=new THREE.Group(),mesh=new THREE.Mesh(flatBagGeo(1.2,1.68),kit.fabric(1/TILE,1/TILE));
  g.add(mesh);
  g.userData.setSize=function(w,h){mesh.geometry.dispose();mesh.geometry=flatBagGeo(w*.12,h*.12)};
  return shadowAll(g);
}

function vestGeo(W,Hb,Ht){
  var h=W/2,sw=W*.26,r=sw/2,s=new THREE.Shape();
  s.moveTo(-h,0);s.lineTo(h,0);s.lineTo(h,Ht-r);
  s.quadraticCurveTo(h,Ht,h-r,Ht);s.quadraticCurveTo(h-sw,Ht,h-sw,Ht-r);
  s.lineTo(h-sw,Hb+.18);
  s.bezierCurveTo(h-sw,Hb-.05,-(h-sw),Hb-.05,-(h-sw),Hb+.18);
  s.lineTo(-(h-sw),Ht-r);
  s.quadraticCurveTo(-(h-sw),Ht,-(h-sw)-r,Ht);s.quadraticCurveTo(-h,Ht,-h,Ht-r);
  s.lineTo(-h,0);
  var geo=new THREE.ExtrudeGeometry(s,{depth:.04,bevelEnabled:false,curveSegments:20});
  geo.translate(0,0,-.02);return geo;
}
function buildWcut(kit){
  var g=new THREE.Group(),W=1.5,Hb=1.05,Ht=1.7,d=.7,geo=vestGeo(W,Hb,Ht);
  var f=new THREE.Mesh(geo,kit.fabric(1/TILE,1/TILE)),b=f.clone();f.position.z=d/2;b.position.z=-d/2;g.add(f,b);
  [1,-1].forEach(function(s){var cap=new THREE.Mesh(new THREE.BoxGeometry(W*.26,.04,d),kit.fabric(1/TILE,1/TILE));cap.position.set(s*W*.37,Ht-.02,0);g.add(cap)});
  [1,-1].forEach(function(s){
    var m=new THREE.Mesh(new THREE.PlaneGeometry(d,Hb),kit.fabric(d/TILE,Hb/TILE));
    m.rotation.y=Math.PI/2;m.position.set(s*W/2,Hb/2,0);g.add(m);
  });
  var bt=new THREE.Mesh(new THREE.PlaneGeometry(W,d),kit.fabric(W/TILE,d/TILE));bt.rotation.x=-Math.PI/2;bt.position.y=.004;g.add(bt);
  return shadowAll(g);
}

function buildTote(kit){
  var g=new THREE.Group(),w=1.5,h=1.3,d=.85,x=w/2,z=d/2;
  function pl(pw,ph,px,py,pz,rx,ry){var m=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),kit.fabric(pw/TILE,ph/TILE));m.position.set(px,py,pz);m.rotation.set(rx||0,ry||0,0);g.add(m)}
  pl(w,h,0,h/2,z);pl(w,h,0,h/2,-z);pl(d,h,x,h/2,0,0,Math.PI/2);pl(d,h,-x,h/2,0,0,Math.PI/2);pl(w,d,0,.004,0,-Math.PI/2,0);
  [[w,.08,.025,0,z],[w,.08,.025,0,-z],[.025,.08,d,x,0],[.025,.08,d,-x,0]].forEach(function(q){
    var m=new THREE.Mesh(new THREE.BoxGeometry(q[0],q[1],q[2]),kit.plain());m.position.set(q[3],h,q[4]);g.add(m);
  });
  [z-.02,-z+.02].forEach(function(zz){
    var hd=new THREE.Mesh(new THREE.TorusGeometry(.42,.045,8,48,Math.PI),kit.plain());
    hd.scale.set(1,1.2,.35);hd.position.set(0,h,zz);g.add(hd);
  });
  return shadowAll(g);
}

/* ---------- Stage: one WebGL view with an orbit camera you drag ---------- */
var stages=[],reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function Stage(canvas,cfg){
  var self=this,tg=cfg.target;
  var renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setClearColor(0x000000,0);renderer.outputEncoding=THREE.sRGBEncoding;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  var scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,.1,80),kit=makeKit();
  scene.add(new THREE.HemisphereLight(0xf2fbff,0x2b3f86,.95));
  var key=new THREE.DirectionalLight(0xffffff,1.25);key.position.set(3.5,7,4.5);key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);var sc=key.shadow.camera;sc.left=-5;sc.right=5;sc.top=5;sc.bottom=-5;sc.near=1;sc.far=22;key.shadow.bias=-.0008;
  scene.add(key);
  var fill=new THREE.DirectionalLight(0x8fb4ff,.45);fill.position.set(-5,2.5,-3);scene.add(fill);
  var glow=new THREE.Mesh(new THREE.PlaneGeometry(9,9),new THREE.MeshBasicMaterial({map:kit.glow,transparent:true,depthWrite:false}));
  glow.rotation.x=-Math.PI/2;glow.position.y=-.002;scene.add(glow);
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.ShadowMaterial({opacity:.4}));
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);

  var st={yaw:0,yawT:0,pitch:0,pitchT:0,drag:false,idle:0,lx:0,ly:0},fit=1;
  self.scene=scene;self.kit=kit;self.canvas=canvas;self.visible=true;
  function place(sway){
    var az=cfg.az+st.yaw+sway,el=Math.max(.05,Math.min(1.2,cfg.el+st.pitch)),d=cfg.dist*fit;
    camera.position.set(tg[0]+d*Math.cos(el)*Math.sin(az),tg[1]+d*Math.sin(el),tg[2]+d*Math.cos(el)*Math.cos(az));
    camera.lookAt(tg[0],tg[1],tg[2]);
  }
  self.resize=function(){
    var w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.setSize(w,h,false);camera.aspect=w/h;fit=Math.max(1,(cfg.minAspect||1)/(w/h));camera.updateProjectionMatrix();
  };
  canvas.addEventListener('pointerdown',function(e){st.drag=true;st.lx=e.clientX;st.ly=e.clientY;st.idle=0;try{canvas.setPointerCapture(e.pointerId)}catch(_){}});
  canvas.addEventListener('pointermove',function(e){
    if(!st.drag)return;
    st.yawT+=(e.clientX-st.lx)*.009;st.pitchT=Math.max(-.3,Math.min(.6,st.pitchT+(e.clientY-st.ly)*.005));
    st.lx=e.clientX;st.ly=e.clientY;
  });
  function up(){st.drag=false;st.idle=0}
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  self.tick=function(t,dt){
    st.idle+=dt;
    if(!st.drag){
      if(cfg.spin&&!reduce)st.yawT+=dt*.2;
      else if(!cfg.spin&&st.idle>1.2){var e=Math.exp(-dt*.9);st.yawT*=e;st.pitchT*=e}
    }
    var k=1-Math.exp(-dt*7);st.yaw+=(st.yawT-st.yaw)*k;st.pitch+=(st.pitchT-st.pitch)*k;
    place(cfg.spin||reduce?0:Math.sin(t*.35)*.16);
    if(cfg.onTick)cfg.onTick(reduce?0:t,reduce?0:dt,self);
    renderer.render(scene,camera);
  };
  self.resize();window.addEventListener('resize',self.resize);
  if('ResizeObserver' in window)new ResizeObserver(self.resize).observe(canvas);
  if('IntersectionObserver' in window)new IntersectionObserver(function(en){self.visible=en[0].isIntersecting}).observe(canvas);
  stages.push(self);
}

/* ---------- Scenes ---------- */
function initHero(canvas){
  var roll,dc;
  var s=new Stage(canvas,{az:.62,el:.34,dist:11.6,target:[.8,.7,.15],minAspect:1,onTick:function(t,dt){
    roll.userData.update(t,dt);dc.position.y=.28+Math.sin(t*1.1)*.07;dc.rotation.y=.55+Math.sin(t*.6)*.08;
  }});
  roll=buildRoll(s.kit,2.6);roll.position.set(-1.05,0,-.75);
  var tote=buildTote(s.kit);tote.position.set(2.2,0,-1.0);tote.rotation.y=-.1;tote.scale.setScalar(.95);
  dc=buildDcut(s.kit);dc.userData.setSize(10,14);dc.position.set(2.1,.28,1.5);dc.rotation.y=.55;
  s.scene.add(roll,tote,dc);
  return s;
}
function initRange(canvas,names){
  var models={},cur=names[0];
  var s=new Stage(canvas,{az:.5,el:.3,dist:names.length===1?9.8:9,target:[0,.95,0],spin:true,minAspect:1,onTick:function(t,dt){
    for(var n in models){
      var m=models[n],goal=n===cur?1:0;
      m.userData.s+=(goal-m.userData.s)*(1-Math.exp(-(dt||.016)*9));
      if(reduce&&Math.abs(goal-m.userData.s)<.06)m.userData.s=goal;
      m.visible=m.userData.s>.02;m.scale.setScalar(Math.max(.001,m.userData.s));
    }
    if(models.roll)models.roll.userData.update(t,dt);
    if(models.dcut)models.dcut.position.y=.12+Math.sin(t*1.2)*.05;
  }});
  names.forEach(function(n){
    var m;
    if(n==='roll'){m=buildRoll(s.kit,2.2);m.position.z=-1.05}
    else if(n==='dcut'){m=buildDcut(s.kit);m.userData.setSize(10,14)}
    else if(n==='wcut')m=buildWcut(s.kit);
    else{m=buildTote(s.kit);m.scale.setScalar(1.12)}
    m.userData.s=n===cur?1:0;models[n]=m;s.scene.add(m);
  });
  return {stage:s,show:function(n){if(models[n])cur=n},size:function(w,h){if(models.dcut)models.dcut.userData.setSize(w,h)}};
}

/* ---------- Page logic: router, menu, shared helpers ---------- */
var UDYAM='';   /* fill in the Udyam number (UDYAM-UK-..-.......) to show it under Business details */
var STG={hero:null,rolls:null,bags:null},colorIdx=0,dIdx=3,bagCur='dcut',loopOn=false,cur='',inited={};
var UNIT={mm:1,cm:10,'in':25.4,ft:304.8},MAXMM=1600.2,MINMM=10;
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function fmt(n,d){return n.toLocaleString('en-US',{maximumFractionDigits:d==null?1:d})}
var TITLES={home:'Pearl International · Non woven fabric and bags, Kashipur',products:'Products · Pearl International','fabric-rolls':'Non woven fabric rolls · Pearl International',hygiene:'Hygiene fabric, hydrophilic and hydrophobic · Pearl International',packaging:'Packaging fabric · Pearl International',industrial:'Industrial widths, 10 mm to 63 in · Pearl International',bags:'Non woven bags · Pearl International',industries:'Industries · Pearl International',capabilities:'Capabilities · Pearl International',about:'About us · Pearl International',contact:'Contact us · Pearl International'};
var PRODUCT_PAGES={products:1,'fabric-rolls':1,hygiene:1,packaging:1,industrial:1,bags:1};

function allStages(){var a=[];if(STG.hero)a.push(STG.hero);if(STG.rolls)a.push(STG.rolls.stage);if(STG.bags)a.push(STG.bags.stage);return a}
function applyColor(){var hex=COLORS[colorIdx][1];allStages().forEach(function(s){s.kit.setColor(hex)})}
function startLoop(){
  if(loopOn)return;loopOn=true;var last=0;
  (function frame(ms){var t=ms/1000,dt=Math.min(.05,t-last);last=t;stages.forEach(function(s){if(s.visible)s.tick(t,dt)});requestAnimationFrame(frame)})(0);
}
function cssCols(keys){var cs=getComputedStyle(document.documentElement),o={};keys.forEach(function(k){o[k]=cs.getPropertyValue(k).trim()||'#888'});return o}

/* colour swatches, shared by every 3D stage */
function buildSwatches(){
  $$('.swatches').forEach(function(box){
    var lab=document.createElement('span');lab.textContent='Colour';box.appendChild(lab);
    COLORS.forEach(function(c,i){
      var b=document.createElement('button');b.type='button';b.className='sw';b.style.setProperty('--c',c[1]);
      b.setAttribute('aria-label',c[0]);b.setAttribute('aria-pressed',String(i===colorIdx));b.title=c[0];
      b.addEventListener('click',function(){
        colorIdx=i;
        $$('.swatches').forEach(function(bx){$$('.sw',bx).forEach(function(x,j){x.setAttribute('aria-pressed',String(j===i))})});
        applyColor();
        var q=$('#qColour');if(q&&q.options[i])q.selectedIndex=i;buildMessage();
      });
      box.appendChild(b);
    });
  });
}

/* menus */
function setMenu(open){$('#mmBtn').setAttribute('aria-expanded',String(open));$('#mmPanel').hidden=!open}
function setDrawer(open){var b=$('#burger');b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'Close menu':'Open menu');$('#drawer').hidden=!open}
function wireNav(){
  $('#mmBtn').addEventListener('click',function(e){e.stopPropagation();setDrawer(false);setMenu(this.getAttribute('aria-expanded')!=='true')});
  $('#burger').addEventListener('click',function(e){e.stopPropagation();setMenu(false);setDrawer(this.getAttribute('aria-expanded')!=='true')});
  document.addEventListener('click',function(e){
    var t=e.target;if(!t.closest)return;
    var q=t.closest('[data-quote]');if(q)prefill(q.getAttribute('data-quote'));
    var sk=t.closest('[data-skip]');if(sk){e.preventDefault();$('#main').focus()}
    if(!t.closest('#mmPanel'))setMenu(false);
    if(t.closest('#drawer a'))setDrawer(false);
  });
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    if($('#mmBtn').getAttribute('aria-expanded')==='true'){setMenu(false);$('#mmBtn').focus()}
    if($('#burger').getAttribute('aria-expanded')==='true'){setDrawer(false);$('#burger').focus()}
  });
}

/* one real page per address: mark the current link and start this page's graphics */
var FILES={"home": "./", "products": "products.html", "fabric-rolls": "non-woven-fabric-rolls.html", "hygiene": "hygiene-non-woven-fabric.html", "packaging": "packaging-non-woven-fabric.html", "industrial": "industrial-non-woven-fabric.html", "bags": "non-woven-bags.html", "industries": "industries.html", "capabilities": "manufacturing-capabilities.html", "about": "about.html", "contact": "contact.html"};
function route(){
  var h=document.body.getAttribute('data-page')||'home';cur=h;
  $$('nav.main a,#drawer a,.mm-grid a').forEach(function(a){
    var hr=(a.getAttribute('href')||'').split('?')[0].split('#')[0];
    if(hr===FILES[h])a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  $('#mmBtn').classList.toggle('on',!!PRODUCT_PAGES[h]);
  setMenu(false);setDrawer(false);
  if(!inited[h]){inited[h]=true;if(INIT[h])INIT[h]()}
  allStages().forEach(function(s){s.resize()});
  requestAnimationFrame(function(){allStages().forEach(function(s){s.resize()})});
}

/* enquiry builder: writes the message, offers mailto and copy; nothing is sent from the page */
var MAIL='pearlnonwovens@gmail.com';
function prefill(prod){
  var sel=$('#qProduct');if(!sel)return;
  if(prod){for(var i=0;i<sel.options.length;i++){if(sel.options[i].text.indexOf(prod)===0){sel.selectedIndex=i;break}}}
  buildMessage();
}
function buildMessage(){
  if(!$('#qOut'))return;
  var v=function(id){return ($('#'+id).value||'').trim()};
  var lines=['Hello Pearl International,','','I would like a quote for:',
    'Product: '+v('qProduct'),
    'Size / GSM / width: '+(v('qSpec')||'(to be discussed)'),
    'Colour: '+v('qColour'),
    'Quantity: '+(v('qQty')||'(to be discussed)'),'',
    'Name: '+(v('qName')||'-'),'Phone: '+(v('qPhone')||'-'),'City: '+(v('qCity')||'-'),'','Thank you.'];
  var txt=lines.join('\n');$('#qOut').value=txt;
  $('#qMail').href='mailto:'+MAIL+'?subject='+encodeURIComponent('Quote request: '+v('qProduct'))+'&body='+encodeURIComponent(txt);
}
function wireForm(){
  if(!$('#enqForm'))return;
  $('#enqForm').addEventListener('submit',function(e){e.preventDefault()});
  $$('#enqForm input,#enqForm select').forEach(function(el){el.addEventListener('input',buildMessage);el.addEventListener('change',buildMessage)});
  $('#qCopy').addEventListener('click',function(){
    var ta=$('#qOut'),note=$('#qNote');
    function done(ok){note.textContent=ok?'Copied':'Select the text and copy it';setTimeout(function(){note.textContent=''},2200)}
    try{navigator.clipboard.writeText(ta.value).then(function(){done(true)},function(){fallback()})}catch(e){fallback()}
    function fallback(){try{ta.select();done(document.execCommand('copy'))}catch(e){done(false)}}
  });
  buildMessage();
}

/* bags page: size chips, list and model stay in step */
var BAG_INFO={wcut:['W-cut bag','Folded sides · W-cut handle'],tote:['Box tote bag','Hand made or machine made']};
function bagReadout(){
  var n=$('#bgName'),sub=$('#bgSub');
  if(bagCur==='dcut'){n.textContent='D-cut bag';sub.textContent=D_SIZES[dIdx][0]+' × '+D_SIZES[dIdx][1]+' in · width × height'}
  else{n.textContent=BAG_INFO[bagCur][0];sub.textContent=BAG_INFO[bagCur][1]}
}
function bagActivate(name){
  bagCur=name;
  $$('#bagsList .item').forEach(function(it){it.classList.toggle('on',it.dataset.model===name)});
  if(STG.bags)STG.bags.show(name);
  bagReadout();
}
function buildSizes(){
  var box=$('#dSizes');
  D_SIZES.forEach(function(sz,i){
    var b=document.createElement('button');b.type='button';b.className='chip';
    b.textContent=sz[0]+'×'+sz[1];b.setAttribute('aria-pressed',String(i===dIdx));
    b.addEventListener('click',function(){
      dIdx=i;$$('.chip',box).forEach(function(x,j){x.setAttribute('aria-pressed',String(j===i))});
      if(STG.bags)STG.bags.size(sz[0],sz[1]);
      bagActivate('dcut');
      var dq=$('#dQuote');if(dq)dq.href='contact.html?p='+encodeURIComponent('D-cut bag')+'&spec='+encodeURIComponent(sz[0]+'×'+sz[1]+' in')+'#enqForm';
    });
    box.appendChild(b);
  });
}
function wireItems(){
  $$('.showbtn').forEach(function(b){b.addEventListener('click',function(){bagActivate(b.dataset.go)})});
  if(!('IntersectionObserver' in window))return;
  var io=new IntersectionObserver(function(en){en.forEach(function(e){if(e.isIntersecting)bagActivate(e.target.dataset.model)})},{rootMargin:'-42% 0px -48% 0px'});
  $$('#bagsList .item').forEach(function(it){io.observe(it)});
}

/* ---------- Spun bonded line (2D schematic) ---------- */
function initLine(){
  var cv=$('#lineCanvas');if(!cv)return;
  var g=cv.getContext('2d'),W=cv.width,H=cv.height,cols={},n=0,seed=5,fibres=[],acc=0,beltY=300,vis=true,granules=[];
  function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
  function readCols(){var cs=getComputedStyle(document.documentElement);['--accent','--ink','--soft','--line','--panel'].forEach(function(k){cols[k]=cs.getPropertyValue(k).trim()||'#888'})}
  for(var i=0;i<16;i++)granules.push({x:rnd(),y:rnd()});
  function step(dt){
    acc+=dt*46;
    while(acc>1){acc-=1;fibres.push({x:318+rnd()*146,y:beltY-1-rnd()*3,a:rnd()*Math.PI,l:7+rnd()*9})}
    for(var i=fibres.length-1;i>=0;i--){fibres[i].x+=dt*58;if(fibres[i].x>496)fibres.splice(i,1)}
  }
  function arrow(x,y,c){g.strokeStyle=c;g.beginPath();g.moveTo(x-4,y-5);g.lineTo(x,y);g.lineTo(x+4,y-5);g.stroke()}
  function draw(t){
    if(n++%90===0)readCols();
    var A=cols['--accent'],I=cols['--ink'],S=cols['--soft'],P=cols['--panel'];
    g.clearRect(0,0,W,H);g.lineJoin='round';g.lineCap='round';g.lineWidth=2;g.strokeStyle=I;g.setLineDash([]);
    /* 1 hopper and extruder */
    g.beginPath();g.moveTo(50,20);g.lineTo(130,20);g.lineTo(106,82);g.lineTo(74,82);g.closePath();g.stroke();
    g.fillStyle=A;
    granules.forEach(function(p){var yy=(p.y*58+t*34)%58,hw=(36-yy/58*22)*.85;g.fillRect(90+(p.x-.5)*2*hw-1.5,25+yy,3,3)});
    g.save();g.beginPath();g.rect(74,82,260,34);g.clip();
    g.strokeStyle=A;g.globalAlpha=.5;g.lineWidth=1.4;
    for(var k=-1;k<17;k++){var x=74+((k*16+t*38)%272);g.beginPath();g.moveTo(x,82);g.lineTo(x+14,116);g.stroke()}
    g.restore();
    g.strokeStyle=I;g.lineWidth=2;g.strokeRect(74,82,260,34);
    g.fillStyle=A;g.globalAlpha=.28;[150,214,278].forEach(function(x){g.fillRect(x,82,10,34)});g.globalAlpha=1;
    /* 2 spin beam and filaments */
    g.strokeRect(300,116,180,34);
    g.lineWidth=.9;g.strokeStyle=A;g.globalAlpha=.7;
    for(var x2=316;x2<=464;x2+=9){
      var sw=Math.sin(t*2.1+x2*.31)*7,mx=x2+sw;
      g.beginPath();g.moveTo(x2,152);g.quadraticCurveTo(mx,(152+beltY)/2,x2+sw*.2,beltY-4);g.stroke();
    }
    g.globalAlpha=1;g.fillStyle=I;for(var x3=316;x3<=464;x3+=9){g.beginPath();g.arc(x3,151,1.4,0,6.3);g.fill()}
    g.lineWidth=1.4;
    for(var a=0;a<3;a++){var ay=176+((t*40+a*26)%78);arrow(292,ay,S);arrow(492,ay,S)}
    /* 3 belt and web */
    g.lineWidth=2;g.strokeStyle=I;
    [276,500].forEach(function(cx){g.beginPath();g.arc(cx,beltY+22,22,0,6.3);g.stroke();
      var r=t*2.2;g.beginPath();g.moveTo(cx,beltY+22);g.lineTo(cx+Math.cos(r)*22,beltY+22+Math.sin(r)*22);g.stroke()});
    g.beginPath();g.moveTo(276,beltY);g.lineTo(500,beltY);g.moveTo(276,beltY+44);g.lineTo(500,beltY+44);g.stroke();
    g.strokeStyle=S;g.lineWidth=1.4;g.setLineDash([6,10]);g.lineDashOffset=-t*58;
    g.beginPath();g.moveTo(276,beltY+5);g.lineTo(500,beltY+5);g.stroke();g.setLineDash([]);
    g.strokeStyle=A;g.lineWidth=1.3;g.globalAlpha=.9;
    fibres.forEach(function(f){g.beginPath();g.moveTo(f.x,f.y);g.lineTo(f.x+Math.cos(f.a)*f.l,f.y-Math.abs(Math.sin(f.a))*f.l*.3);g.stroke()});
    g.globalAlpha=1;
    /* 4 heated calender rollers */
    var fy=beltY-2;
    [fy-25,fy+25].forEach(function(cy,i){
      g.fillStyle=A;g.globalAlpha=.2;g.beginPath();g.arc(560,cy,24,0,6.3);g.fill();g.globalAlpha=1;
      g.strokeStyle=I;g.lineWidth=2;g.beginPath();g.arc(560,cy,24,0,6.3);g.stroke();
      g.lineWidth=1.4;var rot=(i?-1:1)*t*1.6;
      for(var q=0;q<14;q++){var an=rot+q*Math.PI*2/14;g.beginPath();g.moveTo(560+Math.cos(an)*24,cy+Math.sin(an)*24);g.lineTo(560+Math.cos(an)*19,cy+Math.sin(an)*19);g.stroke()}
    });
    /* 5 bonded fabric and winder */
    var R=14+24*((t%14)/14),wx=676,wy=330;
    g.strokeStyle=A;g.lineWidth=3.4;g.beginPath();g.moveTo(498,fy);g.lineTo(586,fy);g.lineTo(wx,wy-R);g.stroke();
    g.strokeStyle=P;g.lineWidth=3.4;g.setLineDash([1.5,6]);g.lineDashOffset=-t*40;
    g.beginPath();g.moveTo(586,fy);g.lineTo(wx,wy-R);g.stroke();g.setLineDash([]);
    g.fillStyle=A;g.globalAlpha=.25;g.beginPath();g.arc(wx,wy,R,0,6.3);g.fill();g.globalAlpha=1;
    g.strokeStyle=I;g.lineWidth=2;g.beginPath();g.arc(wx,wy,R,0,6.3);g.stroke();
    g.fillStyle=P;g.beginPath();g.arc(wx,wy,8,0,6.3);g.fill();g.stroke();
    var wr=t*1.1;g.beginPath();g.moveTo(wx,wy);g.lineTo(wx+Math.cos(wr)*8,wy+Math.sin(wr)*8);g.stroke();
    /* labels */
    g.fillStyle=S;g.font='500 12px "IBM Plex Mono",monospace';
    g.fillText('1 MELT',186,70);g.fillText('2 SPIN',492,140);g.fillText('3 LAY',302,376);g.fillText('4 BOND',522,376);g.fillText('5 WIND',640,396);
  }
  readCols();
  if(reduce){for(var s=0;s<300;s++)step(.02);draw(4);return}
  var last=0;
  function loop(ms){var t=ms/1000,dt=Math.min(.05,t-last);last=t;if(vis){step(dt);draw(t)}requestAnimationFrame(loop)}
  if('IntersectionObserver' in window)new IntersectionObserver(function(en){vis=en[0].isIntersecting}).observe(cv);
  requestAnimationFrame(loop);
}


/* ---------- Products page: "which one do I need?" ---------- */
var PICK=[
  ['Soak up liquid','Hydrophilic hygiene fabric','It draws liquid in and spreads it, so the surface you touch stays drier.','#hygiene','See hygiene fabric'],
  ['Keep liquid out','Hydrophobic hygiene fabric','It keeps liquid on one side, so the other side stays dry.','#hygiene','See hygiene fabric'],
  ['Wrap or cover goods','Packaging fabric','Plain fabric, fabric with a film bonded on, or ready-cut sheets.','#packaging','See packaging fabric'],
  ['Protect goods from water','Laminated packaging fabric','A BOPP, PP or LDPE film on the fabric helps keep water out.','#packaging','See laminated fabric'],
  ['Make a filter','Industrial width fabric','Fabric in the width you need for RO filters and air filters.','#industrial','See industrial widths'],
  ['Cover car seats','Industrial width fabric','Light, hard-wearing fabric in the width you need.','#industrial','See industrial widths'],
  ['Carry things in a bag','Non woven bags','D-cut, W-cut and box tote bags.','#bags','See bags'],
  ['Plain fabric to cut myself','Non woven fabric rolls','Choose the weight, the width and the colour.','#fabric-rolls','See fabric rolls']
];
function initPick(){
  var box=$('#pickChips');
  function show(i){
    $$('.chip',box).forEach(function(c,j){c.setAttribute('aria-pressed',String(j===i))});
    $('#pickT').textContent=PICK[i][1];$('#pickP').textContent=PICK[i][2];
    var a=$('#pickA');a.href=PICK[i][3];a.textContent=PICK[i][4]+' →';
  }
  PICK.forEach(function(p,i){
    var b=document.createElement('button');b.type='button';b.className='chip';b.textContent=p[0];
    b.addEventListener('click',function(){show(i)});box.appendChild(b);
  });
  show(0);
}

/* ---------- Fabric rolls page: GSM picture and roll weight ---------- */
function initGsm(){
  var cv=$('#gsmCanvas'),g=cv.getContext('2d'),rng=$('#gsmRange'),val=$('#gsmVal'),txt=$('#gsmTxt'),fib=[],seed=21,S=260;
  function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
  for(var i=0;i<1000;i++)fib.push([rnd()*S,rnd()*S,rnd()*Math.PI,10+rnd()*20]);
  function words(v){return v<30?'Very light and thin. Soft, and a little see-through.':v<60?'Light and soft. Easy to fold and cut.':v<90?'Medium weight. Firmer, with more body.':'Heavy and firm. Thick, strong and not see-through.'}
  function draw(){
    var v=+rng.value,c=cssCols(['--ink','--soft','--paper']),n=Math.round(v/135*fib.length);
    g.clearRect(0,0,S,S);g.lineCap='round';g.strokeStyle=c['--ink'];g.lineWidth=1.1;g.globalAlpha=.24;
    for(var i=0;i<n;i++){var f=fib[i];g.beginPath();g.moveTo(f[0],f[1]);g.lineTo(f[0]+Math.cos(f[2])*f[3],f[1]+Math.sin(f[2])*f[3]);g.stroke()}
    g.globalAlpha=1;g.fillStyle=c['--soft'];g.font='500 11px "IBM Plex Mono",monospace';g.fillText('1 m × 1 m',S-82,S-10);
    val.textContent=v;txt.textContent=words(v)+' One square metre weighs '+v+' g.';
  }
  rng.addEventListener('input',draw);draw();
  if(window.matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener&&matchMedia('(prefers-color-scheme: dark)').addEventListener('change',draw);
}
function initCalc(){
  function upd(){
    var gsm=parseFloat($('#cGsm').value),w=parseFloat($('#cW').value),u=$('#cWu').value,L=parseFloat($('#cL').value),out=$('#cOut'),note=$('#cNote');
    if(!(gsm>0&&w>0&&L>0)){out.textContent='—';note.textContent='Enter the weight, the width and the length.';return}
    var mm=w*UNIT[u],wm=mm/1000,kg=wm*L*gsm/1000,warn=[];
    out.textContent=fmt(kg)+' kg';
    if(gsm<15||gsm>135)warn.push('GSM is outside 15 to 135');
    if(mm<MINMM-.01||mm>MAXMM+.05)warn.push('width is outside 10 mm to 63 in');
    note.textContent=warn.length?'Note: '+warn.join(' and ')+'. Ask us about it.':fmt(wm*L)+' m² of fabric';
  }
  $$('#cGsm,#cW,#cWu,#cL').forEach(function(el){el.addEventListener('input',upd);el.addEventListener('change',upd)});upd();
}


/* ---------- Bags page: bag weight calculator ---------- */
function initBagCalc(){
  if(!$('#bgW'))return;
  var NAMES={d:'D-cut bag',w:'W-cut bag',t:'Box or tote bag'},ci=4,sw=$('#bgSw'),inIds=['bgType','bgW','bgH','bgG','bgGsm'];
  sw.innerHTML='';
  COLORS.forEach(function(c,i){
    var b=document.createElement('button');b.type='button';b.className='bsw';b.style.setProperty('--c',c[1]);
    b.setAttribute('aria-label',c[0]);b.title=c[0];b.setAttribute('aria-pressed',String(i===ci));
    b.addEventListener('click',function(){ci=i;$$('.bsw',sw).forEach(function(x,j){x.setAttribute('aria-pressed',String(j===i))});upd()});
    sw.appendChild(b);
  });
  function draw(t,W,H,G){
    var s=Math.min(190/Math.max(W+G,1),180/Math.max(H,1)),w=Math.max(W,1)*s,h=Math.max(H,1)*s,d=Math.max(G,0)*s*.6;
    var x=150-(w+d)/2,y=250-h,f=COLORS[ci][1],st='style="stroke:currentColor;stroke-width:2;stroke-linejoin:round"',o='';
    if(d)o+='<path d="M'+(x+w)+' '+y+'l'+d+' '+(-d/2)+'v'+h+'l'+(-d)+' '+(d/2)+'z" fill="'+f+'" '+st+'/><path d="M'+(x+w)+' '+y+'l'+d+' '+(-d/2)+'v'+h+'l'+(-d)+' '+(d/2)+'z" fill="#000" opacity=".18"/>';
    if(t==='w'){
      o+='<path d="M'+x+' '+(y-28)+'h'+(w*.22)+'v28q'+(w*.28)+' 30 '+(w*.56)+' 0v-28h'+(w*.22)+'v'+(h+28)+'h'+(-w)+'z" fill="'+f+'" '+st+'/>';
    }else{
      o+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'" '+st+'/>';
      if(t==='d')o+='<rect x="'+(150-d/2-w*.18)+'" y="'+(y+14)+'" width="'+(w*.36)+'" height="16" rx="8" style="fill:var(--panel);stroke:currentColor;stroke-width:2"/>';
      else o+='<path d="M'+(x+w*.28)+' '+y+'c0 -56 '+(w*.44)+' -56 '+(w*.44)+' 0" fill="none" style="stroke:currentColor;stroke-width:5"/>';
    }
    $('#bgSvg').innerHTML=o;
  }
  function upd(){
    var t=$('#bgType').value,W=parseFloat($('#bgW').value)||0,H=parseFloat($('#bgH').value)||0,G=parseFloat($('#bgG').value)||0,gsm=parseFloat($('#bgGsm').value)||0;
    var ok=W>0&&H>0&&G>=0&&gsm>=60,g=ok?2*(H*0.0254)*((W+G)*0.0254)*gsm:0,warn=$('#bgWarn'),q=$('#bgQuote');
    $('#bgGram').textContent=ok?fmt(g,1)+' g':'–';
    $('#bgPer').textContent=ok?fmt(Math.floor(1000/g),0):'–';
    warn.hidden=ok;
    warn.textContent=gsm<60?'Enter 60 GSM or more. Non woven carry bags lighter than 60 GSM are not permitted.':'Enter a width and a height above zero.';
    draw(t,W,H,G);
    if(q){
      var spec=ok?(W+'×'+H+(G?'×'+G:'')+' in, '+gsm+' GSM'):'';
      q.href='contact.html?p='+encodeURIComponent(NAMES[t])+(spec?'&spec='+encodeURIComponent(spec):'')+'#enqForm';
    }
  }
  inIds.forEach(function(id){var el=$('#'+id);el.addEventListener('input',upd);el.addEventListener('change',upd)});
  upd();
}

/* ---------- Industrial page: width finder ---------- */
function initWidth(){
  var inp=$('#wIn'),unit=$('#wUnit'),rng=$('#wRange'),bar=$('#wBar'),ver=$('#wVerdict'),mm=38*25.4,LMIN=Math.log(MINMM),LMAX=Math.log(MAXMM);
  function slider(m){var p=(Math.log(Math.max(MINMM,Math.min(MAXMM,m)))-LMIN)/(LMAX-LMIN);rng.value=Math.round(p*1000)}
  function show(){
    $('#cmm').textContent=fmt(mm,1);$('#ccm').textContent=fmt(mm/10,2);$('#cin').textContent=fmt(mm/25.4,2);$('#cft').textContent=fmt(mm/304.8,3);
    bar.style.width=Math.max(.6,Math.min(100,mm/MAXMM*100))+'%';
    var ok=mm>=MINMM-.01&&mm<=MAXMM+.05;
    ver.className='verdict '+(ok?'ok':'out');
    ver.textContent=mm>0?(ok?'Yes. This width is inside our range of 10 mm to 63 inch.':'This width is outside the 10 mm to 63 inch range we make. Tell us what you need and we will say what is possible.'):'Enter a width to check it.';
  }
  function fromInput(){var v=parseFloat(inp.value);mm=v>0?v*UNIT[unit.value]:0;if(mm>0)slider(mm);show()}
  inp.addEventListener('input',fromInput);
  unit.addEventListener('change',function(){inp.value=+(mm/UNIT[unit.value]).toFixed(unit.value==='mm'?0:2);show()});
  rng.addEventListener('input',function(){
    mm=Math.exp(LMIN+(LMAX-LMIN)*(+rng.value)/1000);
    inp.value=+(mm/UNIT[unit.value]).toFixed(unit.value==='mm'?0:2);show();
  });
  slider(mm);show();
}

/* ---------- Hygiene page: water drop test (side view) ---------- */
function initWater(){
  var cv=$('#waterCanvas');if(!cv)return;
  var g=cv.getContext('2d'),W=cv.width,H=cv.height,SURF=290,TH=46,SW=240,LOOP=8.5,cols={},n=0,vis=true,start=0,fibres=[],seed=3;
  function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
  for(var i=0;i<150;i++)fibres.push([rnd()*SW,rnd()*TH,rnd()*Math.PI,6+rnd()*12]);
  function readCols(){cols=cssCols(['--accent','--ink','--soft','--line','--panel','--paper'])}
  function clamp(x,a,b){return Math.max(a,Math.min(b,x))}
  function hexA(h,a){var m=/^#([0-9a-f]{6})$/i.exec(h);if(!m)return 'rgba(18,32,224,'+a+')';var n=parseInt(m[1],16);return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')'}
  /* the slab: drawn in its own coordinates, centre of top edge at (0,0) */
  function slab(wet,p){
    g.save();g.beginPath();g.rect(-SW/2,0,SW,TH);g.clip();
    g.fillStyle=cols['--panel'];g.fillRect(-SW/2,0,SW,TH);
    if(wet>0){
      var gr=g.createRadialGradient(0,0,2,0,0,wet*1.1);gr.addColorStop(0,hexA(cols['--accent'],1));gr.addColorStop(1,hexA(cols['--accent'],0));
      g.globalAlpha=.85*p;g.fillStyle=gr;g.beginPath();g.ellipse(0,0,wet,TH*p*1.25,0,0,Math.PI*2);g.fill();g.globalAlpha=1;
    }
    g.strokeStyle=cols['--soft'];g.lineWidth=1;g.globalAlpha=.45;
    fibres.forEach(function(f){var x=f[0]-SW/2,y=f[1];g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(f[2])*f[3],y+Math.sin(f[2])*f[3]*.35);g.stroke()});
    g.restore();g.globalAlpha=1;
    g.strokeStyle=cols['--ink'];g.lineWidth=2;g.strokeRect(-SW/2,0,SW,TH);
  }
  function droplet(x,y,rx,ry){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=cols['--accent'];g.globalAlpha=.9;g.fill();g.globalAlpha=1;g.strokeStyle=cols['--ink'];g.lineWidth=1.5;g.stroke();
    g.fillStyle='#fff';g.globalAlpha=.7;g.beginPath();g.ellipse(x-rx*.35,y-ry*.35,rx*.2,ry*.16,0,0,Math.PI*2);g.fill();g.globalAlpha=1}
  function philic(t){
    var cx=160;g.save();g.translate(cx,SURF);
    var p=clamp((t-1.2)/2.2,0,1);slab(10+p*98,p);g.restore();
    if(t<1.2){var k=t/1.2;droplet(cx,70+(SURF-14-70)*k*k,12,14)}
    else if(t<3.4){
      var q=(t-1.2)/2.2,a=14+q*40*(1-q*.5),h=14*Math.pow(1-q,1.3);
      if(h>.6){g.beginPath();g.ellipse(cx,SURF,a,h,0,Math.PI,Math.PI*2);g.closePath();g.fillStyle=cols['--accent'];g.globalAlpha=.9;g.fill();g.globalAlpha=1;g.strokeStyle=cols['--ink'];g.lineWidth=1.5;g.stroke()}
    }
  }
  function phobic(t){
    var th=.12,cx=480,cy=SURF+TH/2,r=13,c=Math.cos(th),s=Math.sin(th);
    function W2(lx,ly){return [cx+lx*c-ly*s,cy+lx*s+ly*c]}
    g.save();g.translate(cx,cy);g.rotate(th);g.translate(0,-TH/2);slab(0,0);g.restore();
    var yl=-TH/2-r+2,land=W2(-40,yl),x,y,rx=r,ry=r;
    if(t<1.2){var k=t/1.2;x=land[0];y=70+(land[1]-70)*k*k}
    else if(t<2.6){x=land[0];y=land[1];var sq=Math.max(0,1-(t-1.2)/.3);rx=r*(1+.14*sq);ry=r*(1-.16*sq);y+=r*.16*sq}
    else{
      var tt=t-2.6,lx=-40+.5*210*tt*tt;
      if(lx<SW/2+6){var P=W2(lx,yl);x=P[0];y=P[1]}
      else{var te=Math.sqrt(2*(SW/2+6+40)/210),vx=210*te,P0=W2(SW/2+6,yl),tau=tt-te;
        x=P0[0]+vx*c*tau;y=P0[1]+vx*s*tau+.5*620*tau*tau}
    }
    if(y<H+30)droplet(x,y,rx,ry);
  }
  function draw(tp,tb){
    if(n++%90===0)readCols();
    g.clearRect(0,0,W,H);g.lineJoin='round';
    g.strokeStyle=cols['--line'];g.lineWidth=1.5;g.setLineDash([4,6]);g.beginPath();g.moveTo(W/2,24);g.lineTo(W/2,H-24);g.stroke();g.setLineDash([]);
    g.fillStyle=cols['--ink'];g.font='700 15px "IBM Plex Mono",monospace';g.textAlign='center';
    g.fillText('HYDROPHILIC',160,38);g.fillText('HYDROPHOBIC',480,38);
    g.fillStyle=cols['--soft'];g.font='500 13px "IBM Plex Mono",monospace';
    g.fillText('water soaks in',160,H-46);g.fillText('water rolls off, fabric stays dry',480,H-46);
    g.fillStyle=cols['--accent'];g.font='500 12px "IBM Plex Mono",monospace';
    g.fillText(tp>=3.4?'wet through':tp>=1.2?'soaking in…':'drop falls…',160,H-22);
    g.fillText(tb>=3.9?'dry':tb>=2.6?'rolling off…':tb>=1.2?'drop sits round':'drop falls…',480,H-22);
    g.textAlign='left';philic(tp);phobic(tb);
  }
  readCols();cv._draw=draw;
  if(reduce){draw(5,2.2);var rb=$('#waterBtn');if(rb)rb.hidden=true;return}
  $('#waterBtn').addEventListener('click',function(){start=performance.now()/1000});
  if('IntersectionObserver' in window)new IntersectionObserver(function(en){vis=en[0].isIntersecting}).observe(cv);
  (function loop(ms){var t=((ms/1000-start)%LOOP+LOOP)%LOOP;
    if(vis&&!cv._hold){draw(t,t);var f=t-(LOOP-.5);if(f>0){g.globalAlpha=Math.min(1,f/.5);g.fillStyle=cols['--paper'];g.fillRect(0,0,W,H);g.globalAlpha=1}}
    requestAnimationFrame(loop)})(performance.now());
}

/* ---------- Packaging page: laminate layer diagram ---------- */
function initLam(){
  var svg=$('#lamSvg'),box=$('#lamFilms'),why=$('#lamWhy'),laminated=true,film='BOPP';
  var FILM={
    BOPP:{label:'BOPP film',fill:'#7FB4FF',op:.5,sheen:.95,why:'BOPP film is smooth and glossy. It gives the fabric a clean, shiny face and a firmer feel.'},
    PP:{label:'PP film',fill:'#FFFFFF',op:.6,sheen:.35,why:'PP film is the same kind of plastic as the fabric itself, so the two layers suit each other well.'},
    LDPE:{label:'LDPE film',fill:'#C9DDE4',op:.7,sheen:.2,why:'LDPE film is soft and flexible. It keeps the fabric supple while helping to keep water out.'}
  };
  var OX=170,OY=112,Wd=240,Dp=150;
  function iso(x,y,z){return [OX+(x-y)*.866,OY+(x+y)*.5-z]}
  function pts(a){return a.map(function(p){return p[0].toFixed(1)+','+p[1].toFixed(1)}).join(' ')}
  function faces(z0,z1){return {
    top:pts([iso(0,0,z1),iso(Wd,0,z1),iso(Wd,Dp,z1),iso(0,Dp,z1)]),
    left:pts([iso(0,Dp,z1),iso(Wd,Dp,z1),iso(Wd,Dp,z0),iso(0,Dp,z0)]),
    right:pts([iso(Wd,Dp,z1),iso(Wd,0,z1),iso(Wd,0,z0),iso(Wd,Dp,z0)])}}
  var fab=faces(-16,0),fil=faces(0,7),lab=iso(Wd,Dp/2,0),fl=iso(Wd,0,7);
  svg.innerHTML='<defs>'+
    '<pattern id="fibPat" width="30" height="30" patternUnits="userSpaceOnUse"><g stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity=".38" fill="none"><path d="M3 6l11 4M18 3l9 8M6 20l12-3M20 24l8-6M12 28l4-8M2 14l7-2"/></g><g fill="currentColor" opacity=".25"><rect x="8" y="14" width="3" height="2"/><rect x="22" y="9" width="3" height="2"/><rect x="15" y="25" width="3" height="2"/></g></pattern>'+
    '<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient></defs>'+
    '<style>.fT{fill:var(--panel)}.fL{fill:color-mix(in srgb,var(--ink) 12%,var(--panel))}.fR{fill:color-mix(in srgb,var(--ink) 24%,var(--panel))}.ed{stroke:var(--ink);stroke-width:1.4;stroke-linejoin:round}.ld{stroke:var(--ink);stroke-width:1.2;fill:none}</style>'+
    '<g class="fab" style="color:var(--ink)"><polygon class="fL ed" points="'+fab.left+'"/><polygon class="fR ed" points="'+fab.right+'"/><polygon class="fT ed" points="'+fab.top+'"/><polygon points="'+fab.top+'" fill="url(#fibPat)" style="color:var(--ink)"/></g>'+
    '<g id="lamFab"><path class="ld" d="M'+(lab[0]-30).toFixed(1)+','+(lab[1]+20).toFixed(1)+'L'+(lab[0]+66).toFixed(1)+','+(lab[1]+50).toFixed(1)+'"/><text x="'+(lab[0]+70).toFixed(1)+'" y="'+(lab[1]+54).toFixed(1)+'">NON WOVEN FABRIC</text></g>'+
    '<g id="lamFilm" style="transform:translateY(0);opacity:1;transition:transform .7s cubic-bezier(.3,.7,.2,1),opacity .5s">'+
    '<polygon id="fLt" class="ed" points="'+fil.top+'"/><polygon id="fLl" class="ed" points="'+fil.left+'"/><polygon id="fLr" class="ed" points="'+fil.right+'"/><polygon id="fLs" points="'+fil.top+'" fill="url(#sheen)"/>'+
    '<path class="ld" d="M'+(fl[0]+2).toFixed(1)+','+(fl[1]).toFixed(1)+'L'+(fl[0]+44).toFixed(1)+','+(fl[1]-24).toFixed(1)+'"/><text id="lamFilmTxt" x="'+(fl[0]+48).toFixed(1)+'" y="'+(fl[1]-24).toFixed(1)+'"></text></g>';
  var lt=$('#fLt'),ll=$('#fLl'),lr=$('#fLr'),ls=$('#fLs'),ft=$('#lamFilm'),tx=$('#lamFilmTxt');
  tx.style.fontSize='12px';
  function paint(){
    var f=FILM[film];
    [lt,ll,lr].forEach(function(p){p.setAttribute('fill',f.fill)});
    lt.setAttribute('fill-opacity',f.op);ll.setAttribute('fill-opacity',Math.min(1,f.op+.25));lr.setAttribute('fill-opacity',Math.min(1,f.op+.35));
    ls.setAttribute('opacity',f.sheen);tx.textContent='FILM · '+film;
    ft.style.transform=laminated?'translateY(0)':'translateY(-70px)';ft.style.opacity=laminated?'1':'0';
    $$('[data-lam]').forEach(function(b){b.setAttribute('aria-pressed',String((b.dataset.lam==='on')===laminated))});
    $$('[data-film]',box).forEach(function(b){b.setAttribute('aria-pressed',String(laminated&&b.dataset.film===film))});
    why.textContent=laminated?f.why:'Plain fabric is soft and cloth-like, and it lets air through. Press Laminated to see a film bonded on.';
  }
  Object.keys(FILM).forEach(function(k){
    var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.film=k;b.textContent=k;
    b.addEventListener('click',function(){film=k;laminated=true;paint()});box.appendChild(b);
  });
  $$('[data-lam]').forEach(function(b){b.addEventListener('click',function(){laminated=b.dataset.lam==='on';paint()})});
  paint();
}

/* ---------- lazy start of each page ---------- */
function noGL(id){var f=$(id);if(f)f.style.display='flex'}
var INIT={
  home:function(){
    if(!hasGL){noGL('#heroFallback');return}
    try{STG.hero=initHero($('#heroCanvas'));applyColor();startLoop()}catch(e){STG.hero=null;noGL('#heroFallback')}
  },
  products:initPick,
  'fabric-rolls':function(){
    initGsm();initCalc();
    if(!hasGL){noGL('#rollsFallback');return}
    try{STG.rolls=initRange($('#rollsCanvas'),['roll']);applyColor();startLoop()}catch(e){STG.rolls=null;noGL('#rollsFallback')}
  },
  hygiene:initWater,packaging:initLam,industrial:initWidth,capabilities:initLine,
  bags:function(){
    buildSizes();wireItems();initBagCalc();
    if(hasGL){try{STG.bags=initRange($('#bagsCanvas'),['dcut','wcut','tote']);STG.bags.size(D_SIZES[dIdx][0],D_SIZES[dIdx][1]);applyColor();startLoop()}catch(e){STG.bags=null;noGL('#bagsFallback')}}
    else noGL('#bagsFallback');
    bagActivate(bagCur);
  }
};

/* ---------- Boot ---------- */
function boot(){
  buildSwatches();wireNav();wireForm();
  if(UDYAM&&$('#udyamRow')){var r=$('#udyamRow');r.hidden=false;$('dd',r).textContent=UDYAM}
  route();
  if($('#enqForm')){var qp=new URLSearchParams(location.search);if(qp.get('p'))prefill(qp.get('p'));if(qp.get('spec'))$('#qSpec').value=qp.get('spec');buildMessage()}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();

/* Pearl chat assistant: loads chatbot.js on every page that loads this file. */
(function(){try{if(document.getElementById('pearl-chat'))return;var s=document.createElement('script');s.src='chatbot.js';s.defer=true;s.setAttribute('data-site','international');document.head.appendChild(s)}catch(e){}})();

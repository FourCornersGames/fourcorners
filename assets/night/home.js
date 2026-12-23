/* Home page, night design: a 3D intersection (three.js, self-hosted) with one corner per game.
   Scrolling moves the camera between the K key frames; "Meet <game>" flies into that corner's screen.
   Where 3D is missing, too slow or crashes, flat() plays the same scroll with pictures of the scene instead.
   With reduced motion, it only redraws on scroll. Add #hq to the address to force full quality 3D (for tests and stills). */
{
const FR=document.documentElement.lang=='fr',Y='/yarntoss/img/',C='/catcafe/img/',G='/assets/night/img/'+(FR?'fr/':'');
const IMG={granny:Y+'granny-knitting.webp',ycat:Y+'cat.webp',yarn:Y+'yarn.webp',chef:C+'chef.webp',cap:C+'regular-captain-whiskers.webp',mochi:C+'regular-mochi.webp'};
// what plays on each corner's screen, in the same order as the first pictures on the game pages (they open where you flew in)
const SHOT={yarn:FR?[G+'yarn-kitchen.webp',G+'yarn-beast.webp',G+'yarn-suit.webp']:[Y+'shot-yard.webp',Y+'shot-boss.webp',Y+'shot-kitchen.webp'],cafe:FR?[G+'cafe-day.webp',G+'cafe-band.webp']:[C+'shot-shop.webp',C+'shot-lounge.webp'],loaf:[G+'loaf-1.webp',G+'loaf-2.webp',G+'loaf-3.webp']};
// ToppleBLOBS pieces, shared: sculptures from the game's own level files, and jelly blobs.
const TB={col:{R:'#f0325a',O:'#ff8f1f',Y:'#ffd92e',G:'#2fc566',B:'#2f8cff',P:'#a04dff',S:'#8d8798'},
 cells(layers){const out=[];layers.forEach((l,y)=>l.forEach((r,z)=>[...r].forEach((c,x)=>{if(TB.col[c])out.push([x-(r.length-1)/2,y,z-(l.length-1)/2,c])})));return out},
 sculpt(T,cells,u,glow=0){const e=new T.Shape(),h=.41;e.moveTo(-h,-h);e.lineTo(h,-h);e.lineTo(h,h);e.lineTo(-h,h);const g=new T.ExtrudeGeometry(e,{depth:.82,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:1});g.translate(0,0,-.41);
  const m=new T.InstancedMesh(g,new T.MeshStandardMaterial({roughness:.45,emissive:'#ffffff',emissiveIntensity:glow}),cells.length),o=new T.Object3D(),c=new T.Color();
  cells.forEach(([x,y,z,k],i)=>{o.position.set(x*u,(y+.5)*u,z*u);o.scale.setScalar(u);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.set(TB.col[k]))});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;return m},
 blob(T,color,r){const g=new T.Group(),b=new T.Group();g.add(b);const geo=new T.SphereGeometry(1,32,22),p=geo.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)<-.55)p.setY(i,-.55+(p.getY(i)+.55)*.35);geo.computeVertexNormals();
  const add=(G,c,x,y,z,sx=1,sy=sx,sz=sx,o={})=>{const m=new T.Mesh(G,new T.MeshStandardMaterial({color:c,roughness:.22,...o}));m.position.set(x,y,z);m.scale.set(sx,sy,sz);b.add(m);return m},s=new T.SphereGeometry(1,20,14);
  add(geo,color,0,0,0,1,1,1,{emissive:color,emissiveIntensity:.16}).castShadow=true;
  for(const k of[-1,1]){add(s,'#fff',k*.35,.2,.8,.22,.26,.14);add(s,'#1d1836',k*.35+.02,.17,.92,.115,.14,.06);add(s,'#fff',k*.35+.06,.24,.975,.035,.035,.02)}
  add(s,'#3a1830',0,-.18,.955,.14,.1,.05);const w=add(s,'#fff',-.42,.7,.5,.2,.1,.08,{transparent:true,opacity:.55});w.rotation.set(-.7,-.5,.35);
  b.position.y=.7;g.scale.setScalar(r);g.userData.b=b;return g},
 spiral(T,R,H,turns){class S extends T.Curve{getPoint(t,v=new T.Vector3()){const a=t*turns*Math.PI*2;return v.set(Math.cos(a)*R,t*H,Math.sin(a)*R)}}return new S()}};

const T=window.THREE,still=matchMedia('(prefers-reduced-motion:reduce)').matches,$=s=>document.querySelector(s);
const canvas=$('#gl'),HQ=location.hash=='#hq',root=document.documentElement;let gl,W,H,tops,cur=0,want=0,dive=null;
const secs=['#top','#yarntoss','#catcafe','#loaf','#toppleblobs','#about'].map($),signs=[...document.querySelectorAll('.sign')],nav=[...$('#map').children],hero=$('#top .in');
const ss=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
function where(){const y=scrollY;let i=0;while(i<4&&y>=tops[i+1])i++;const len=tops[i+1]-tops[i],q=(y-tops[i])/len;return i+ss(q)}
// Moving between corners is one motion: a few pixels of scroll in a direction choose the next corner (seat), and the scene and
// the words travel there smoothly (go), however uneven the scroll itself is. The words are pinned (.pin in home.css), so the page
// catching up behind them doesn't show: it glides to the corner's own place (rests) once the visitor's scroll has stopped, and
// never blocks it. CSS scroll-snap can't do this: one notch of a mouse wheel springs back, and swipes get stuck at the last corner.
// After the words at the end, scrolling is free.
let rests=[],seat=0,wide=0;const measure=()=>{tops=secs.map(s=>s.offsetTop);rests=[...tops.slice(0,5),tops[5]+$('#about .in').offsetTop-innerHeight*.18];
 // turning the phone moves every corner: stay on the same one
 if(wide&&wide!=innerWidth&&!still&&seat<5)scrollTo({top:rests[seat],behavior:'instant'});wide=innerWidth};
const near=()=>{let b=0;rests.forEach((r,i)=>{if(Math.abs(r-scrollY)<Math.abs(rests[b]-scrollY)||scrollY>=r)b=i});return b};
let speed=0;const go=dt=>{if(still)return cur=want=where();want=seat;for(let n=Math.ceil(dt/.017),h=dt/n;n>0;n--){speed+=(38*(want-cur)-12.4*speed)*h;cur=Math.min(5,Math.max(0,cur+speed*h))}if(Math.abs(want-cur)<.001&&Math.abs(speed)<.01){cur=want;speed=0}return cur};
if(!still){root.classList.add('pin');let y0=scrollY,from=y0,dir=1,idle=0,down=0;const wait=()=>{clearTimeout(idle);idle=setTimeout(()=>{const y=scrollY;if(down||dive||!tops)return;
  if(y>rests[5]||Math.abs(y-rests[seat])<2){from=y;return}scrollTo({top:rests[seat],behavior:'smooth'})},110)};
 addEventListener('scroll',()=>{const y=scrollY;if(!tops)return;if(Math.abs(y-y0)>.5)dir=y>y0?1:-1;y0=y;
  // which corner: the one just reached, or the next one in this direction once the scroll is clearly on its way
  if(y>=rests[5])seat=5;else{const at=rests.findIndex(r=>Math.abs(r-y)<=12);if(at>=0){if(at==0||Math.abs(at-seat)>1||Math.abs(y-rests[at])<2)seat=at}else{const i=rests.findIndex(r=>r>y);seat=dir>0?i:Math.max(0,i-1)}}
  wait()},{passive:true});
 addEventListener('touchstart',()=>{down=1},{passive:true});for(const n of['touchend','touchcancel'])addEventListener(n,e=>{down=e.touches.length;wait()},{passive:true})}
// the arrow under the opening words has done its job at the first scroll
{const cue=$('#cue'),f=()=>{if(scrollY>3){cue.classList.add('seen');removeEventListener('scroll',f)}};addEventListener('scroll',f,{passive:true});f()}
// the words, the corner map and the header follow the scroll in both versions
function ui(){
 signs.forEach((o,k)=>{const d=cur-(k+1),q=Math.max(0,1-Math.max(0,Math.abs(d)-.12)*3.2);o.style.opacity=q;o.parentNode.style.setProperty('--v',q);o.style.transform=`translateY(${d<0?(1-q)*90:-(1-q)*90}px)`;o.style.visibility=q<.02?'hidden':'visible'});
 hero.parentNode.style.setProperty('--v',Math.max(0,1-cur*4));hero.style.opacity=Math.max(0,1-cur*5);hero.style.transform=`translateY(${-cur*160}px)`;hero.style.visibility=cur>.2?'hidden':'visible';
 const at=Math.round(cur);nav.forEach((o,k)=>o.classList.toggle('on',[1,2,4,3][k]==at));$('#map').style.visibility=cur>.6&&cur<4.6?'visible':'hidden';const hd=$('#hd').classList,ft=$('#contact').offsetTop-60;hd.toggle('flat',scrollY>tops[5]+H*.35&&scrollY<=ft);hd.toggle('dark',scrollY>ft);
}
// In the opening view the corners themselves are links: a click scrolls to that game, and its light brightens under the mouse.
// pick(x,y) says which corner is there (1 to 4, 0 for none); the 3D and the pictures each have their own way to tell.
let pick=()=>0,over=0;{const o=document.createElement('div');o.id='hit';o.setAttribute('aria-hidden','true');canvas.after(o);
 const text=[...hero.children].filter(e=>e.id!='cue'),at=e=>{if(cur>.12||dive)return 0;const x=e.clientX,y=e.clientY;
  for(const n of text){const g=document.createRange();g.selectNodeContents(n);for(const b of g.getClientRects())if(x>b.left-6&&x<b.right+6&&y>b.top&&y<b.bottom)return 0}return pick(x,y)};
 const hover=n=>{over=n;o.style.cursor=n?'pointer':''};
 o.addEventListener('click',e=>{const n=at(e);if(n){hover(0);scrollTo({top:rests[n],behavior:still?'instant':'smooth'})}});
 o.addEventListener('pointermove',e=>{if(e.pointerType=='mouse')hover(at(e))});o.addEventListener('pointerleave',()=>hover(0));addEventListener('scroll',()=>{if(over)hover(0)},{passive:true})}
// Without 3D: the same trip between pictures of the scene (img/still-*, -m for tall windows), fading and slowly zooming.
let flatOn=0;function flat(){if(flatOn)return;flatOn=1;if(gl)gl.setAnimationLoop(null);if(dive){location.href=dive.href;return}
 root.classList.add('no3d');const box=document.createElement('div');box.id='flat';box.setAttribute('aria-hidden','true');
 box.innerHTML=['top','yarntoss','catcafe','loaf','topple'].map(n=>`<picture><source media="(max-aspect-ratio:1/1)" srcset="/assets/night/img/still-${n}-m.webp"><img src="/assets/night/img/still-${n}.webp" alt="" decoding="async"></picture>`).join('');canvas.after(box);
 const L=[...box.children].map(p=>p.firstElementChild.nextElementSibling);let last=0,run=0;
 // where the block is in still-top (wide, tall), in hundredths of the picture: top edge y, left, right; bottom edge y, left, right; the streets' middle x, y
 pick=(x,y)=>{const m=L[0],tall=m.naturalWidth<m.naturalHeight,[t,tl,tr,b,bl,br,sx,sy]=tall?[16.5,12,89,51.5,1,99,50,32.3]:[17.5,46.5,88,88.5,38.5,95.5,67,48.5],w=m.clientWidth,h=m.clientHeight,z=Math.max(w/m.naturalWidth,h/m.naturalHeight);if(!z||z==1/0)return 0;
  const X=(x-(w-m.naturalWidth*z)*(tall?.5:.6))/(m.naturalWidth*z)*100,Y=(y-(h-m.naturalHeight*z)*(tall?0:.5))/(m.naturalHeight*z)*100,k=(Y-t)/(b-t);if(k<0||k>1||X<tl+(bl-tl)*k||X>tr+(br-tr)*k)return 0;return Y<sy?X<sx?1:2:X<sx?4:3};
 const step=ms=>{const dt=Math.min(.05,(ms-last)/1000);last=ms;go(dt);
  const i=Math.min(4,Math.floor(cur)),f=cur-i,n=ss((f-.2)/.6),up=(i+1)%5;
  L.forEach((m,k)=>{const on=k==i&&n<1||k==up&&n>0;m.style.visibility=on?'visible':'hidden';m.style.zIndex=k==up?1:0;if(on){m.style.opacity=k==up?n:1;m.style.transform=still?'':`scale(${k==up?1.12-.12*f:1+.35*f})`}});
  ui();if(cur!=want||speed)requestAnimationFrame(step);else run=0},wake=()=>{if(!run){run=1;last=performance.now();requestAnimationFrame(step)}};
 const size=()=>{W=innerWidth;H=innerHeight;measure();wake()};size();if(!still&&!cur)cur=seat=near();addEventListener('scroll',wake,{passive:true});addEventListener('resize',size);addEventListener('load',size)}
// failIfMajorPerformanceCaveat: a computer drawing 3D without its graphics card gets the pictures, not a slideshow
try{gl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:!HQ})}catch(e){flat()}
if(gl)try{
// phones and tablets get a lighter scene: smaller shadows, less smoothing, fewer pixels
const lite=!HQ&&(matchMedia('(pointer:coarse)').matches||innerWidth<760);
canvas.addEventListener('webglcontextlost',flat);
gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;gl.toneMapping=T.NoToneMapping;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.5,700);
scene.fog=new T.Fog('#fff',50,170);
const hemi=new T.HemisphereLight('#fff','#b8aed0',1.6),sun=new T.DirectionalLight('#fff',2.4);
sun.castShadow=true;sun.shadow.mapSize.set(lite?1024:2048,lite?1024:2048);Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:140});sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;
scene.add(hemi,sun);
{const e=new T.Scene(),P=(c,i,x,y,z,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)};
 e.add(new T.Mesh(new T.SphereGeometry(50,16,12),new T.MeshBasicMaterial({color:'#0d1430',side:T.BackSide})));P('#8fa8ff',3,-20,16,10,16,8);P('#ffb27a',2.4,24,5,-6,14,4);P('#ffffff',3.5,4,30,4,14,14);P('#6fd0ff',1.6,0,6,-28,30,5);
 const g=new T.PMREMGenerator(gl);scene.environment=g.fromScene(e,.03).texture;g.dispose()}
const post=(()=>{const o={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false},main=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:lite?2:4}),A=[0,1,2].map(()=>[new T.WebGLRenderTarget(4,4,o),new T.WebGLRenderTarget(4,4,o)]);
 const c=new T.OrthographicCamera(-1,1,1,-1,0,1),q=new T.Mesh(new T.PlaneGeometry(2,2)),sc=new T.Scene();q.frustumCulled=false;sc.add(q);
 const M=(f,u)=>new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;'+f});
 const blur=M('uniform sampler2D t;uniform vec2 d;uniform float k;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);vec3 c=min(texture2D(t,u+d*float(i)).rgb,vec3(6.));if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(k,k+.9,l);}s+=c*g;w+=g;}gl_FragColor=vec4(s/w,1.);}',{t:{value:null},d:{value:new T.Vector2()},k:{value:0}});
 const out=M('uniform sampler2D t,a,b,c;uniform float s;vec3 f(vec3 x){vec3 y=max(x-.62,0.);return min(x,vec3(.62))+.38*(1.-exp(-y/.38));}void main(){vec3 x=texture2D(t,u).rgb+texture2D(a,u).rgb*.34+texture2D(b,u).rgb*.3+texture2D(c,u).rgb*.26;vec2 p=u-.5;x*=1.-dot(p,p)*.55;x=f(x);x=pow(x,vec3(1./2.2));x+=(fract(sin(dot(gl_FragCoord.xy+s,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(x,1.);}',{t:{value:main.texture},a:{value:A[0][0].texture},b:{value:A[1][0].texture},c:{value:A[2][0].texture},s:{value:0}});
 const pass=(m,to)=>{q.material=m;gl.setRenderTarget(to);gl.render(sc,c)};
 return{size(w,h){main.setSize(w,h);A.forEach((p,i)=>p.forEach(x=>x.setSize(Math.ceil(w/(4<<i)),Math.ceil(h/(4<<i)))))},draw(t){gl.setRenderTarget(main);gl.render(scene,cam);let src=main;const u=blur.uniforms;A.forEach(([x,y],i)=>{u.t.value=src.texture;u.k.value=i?0:.95;u.d.value.set(1.2/x.width,0);pass(blur,y);u.t.value=y.texture;u.k.value=0;u.d.value.set(0,1.2/x.height);pass(blur,x);src=x});out.uniforms.s.value=t%7;pass(out,null)}}})();
// a soft noise for wet asphalt and plaster
const noise=(n,lo,hi)=>{const k=document.createElement('canvas');k.width=k.height=256;const x=k.getContext('2d');x.fillStyle=`rgb(${lo},${lo},${lo})`;x.fillRect(0,0,256,256);let v=7;const R=()=>(v=v*16807%2147483647)/2147483647;for(let i=0;i<n;i++){const r=6+R()*46,a=R()*256,b=R()*256;for(const X of[-256,0,256])for(const Y of[-256,0,256]){const g=x.createRadialGradient(a+X,b+Y,0,a+X,b+Y,r),c=R()>.5?hi:lo;g.addColorStop(0,`rgba(${c},${c},${c},.5)`);g.addColorStop(1,`rgba(${c},${c},${c},0)`);x.fillStyle=g;x.fillRect(a+X-r,b+Y-r,r*2,r*2)}}const d=x.getImageData(0,0,256,256);for(let i=0;i<d.data.length;i+=4){const z=(R()-.5)*34;d.data[i]+=z;d.data[i+1]+=z;d.data[i+2]+=z}x.putImageData(d,0,0);const t=new T.CanvasTexture(k);t.wrapS=t.wrapT=T.RepeatWrapping;return t};
const wet=noise(90,40,215),grit=noise(60,110,150);wet.repeat.set(.045,.045);grit.repeat.set(.22,.22);
// sky dome
const skyM=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{a:{value:new T.Color()},b:{value:new T.Color()}},vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 a,b;varying vec3 p;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(0.,.55,p.y)),1.);\n#include <colorspace_fragment>\n}'});
const dome=new T.Mesh(new T.SphereGeometry(300,24,16),skyM);scene.add(dome);
// helpers
// each corner is one tone from shadow to light; only the games keep their own colours
let tone=['#1b2338','#8d99bd'];const lumi=c=>{const k=new T.Color(c);return .3*Math.sqrt(k.r)+.59*Math.sqrt(k.g)+.11*Math.sqrt(k.b)},mono=c=>new T.Color(tone[0]).lerp(new T.Color(tone[1]),lumi(c)**1.7);
const mats={},mat=(c,o={})=>mats[(tone||'')+c+JSON.stringify(o)]??=new T.MeshStandardMaterial({color:tone?mono(c):c,roughness:.58,bumpMap:grit,bumpScale:.4,envMapIntensity:.55,...o});
const glow=[],glowM=(c,day=.05,night=1.15)=>{const m=new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:day});glow.push([m,day,night]);return m};
function add(g,m,x=0,y=0,z=0,p=scene){const o=new T.Mesh(g,typeof m=='string'?mat(m):m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o}
function rr(w,d,h,r){const s=new T.Shape(),a=w/2,b=d/2;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.absarc(a-r,-b+r,r,-Math.PI/2,0);s.lineTo(a,b-r);s.absarc(a-r,b-r,r,0,Math.PI/2);s.lineTo(-a+r,b);s.absarc(-a+r,b-r,r,Math.PI/2,Math.PI);s.lineTo(-a,-b+r);s.absarc(-a+r,-b+r,r,Math.PI,Math.PI*1.5);const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSize:.12,bevelThickness:.12,bevelSegments:2,curveSegments:8});g.rotateX(-Math.PI/2);return g}
const group=(x,y,z,p=scene)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};
const cyl=(a,b,h,n=24)=>new T.CylinderGeometry(a,b,h,n),box=(x,y,z)=>new T.BoxGeometry(x,y,z),ball=(r,n=24)=>new T.SphereGeometry(r,n,n*.7|0);
// characters from the games, standing on the corners and dimmed to the light around them
const bills=[];
function bill(k,h,x,z,tint,flip){const m=new T.MeshBasicMaterial({alphaTest:.5,side:T.DoubleSide,color:tint}),o=new T.Mesh(new T.PlaneGeometry(1,1),m);o.position.set(x,.6+h/2,z);o.visible=false;o.castShadow=true;scene.add(o);o.userData.y=.6+h/2;
 new T.TextureLoader().load(IMG[k],t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;m.map=t;m.needsUpdate=true;o.scale.set(h*t.image.width/t.image.height*(flip?-1:1),h,1);o.visible=true;kick()});o.userData.at=z>0?0:x<0?1:2;bills.push(o);return o}
// screens: a slim panel that plays real captures of the game
const load=new T.TextureLoader(),screens=[];
function screen(list,w,h,x,z,ry,col,at){const g=group(x,.6,z),r=.32,e=.2,b=rr(w+e*2,.34,h+e*2,.14);add(b,new T.MeshStandardMaterial({color:'#05070d',roughness:.25,metalness:.7}),0,.5,0,g);add(box(w*.5,.5,1.5),new T.MeshStandardMaterial({color:'#0a0e1a',roughness:.4,metalness:.6}),0,.25,0,g);g.rotation.y=ry;
 const sh=new T.Shape(),a=w/2,c=h/2;sh.moveTo(-a+r,-c);sh.lineTo(a-r,-c);sh.quadraticCurveTo(a,-c,a,-c+r);sh.lineTo(a,c-r);sh.quadraticCurveTo(a,c,a-r,c);sh.lineTo(-a+r,c);sh.quadraticCurveTo(-a,c,-a,c-r);sh.lineTo(-a,-c+r);sh.quadraticCurveTo(-a,-c,-a+r,-c);const G=new T.ShapeGeometry(sh),P=G.attributes.position,U=G.attributes.uv;for(let i=0;i<P.count;i++)U.setXY(i,P.getX(i)/w+.5,P.getY(i)/h+.5);
 const pl=list.map((u,i)=>{const m=new T.MeshBasicMaterial({color:'#000',transparent:i>0,opacity:i?0:1,fog:false}),o=new T.Mesh(G,m);o.position.set(0,.7+h/2,.31+i*.012);o.renderOrder=i;g.add(o);load.load(u,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const ia=t.image.width/t.image.height,pa=w/h;/* like object-fit:cover, kept to the top */if(ia>pa){t.repeat.x=pa/ia;t.offset.x=(1-pa/ia)/2}else{t.repeat.y=ia/pa;t.offset.y=1-ia/pa}m.map=t;m.color.setScalar(1.12);m.needsUpdate=true;kick()});return m});
 const l=new T.PointLight(col,0,30,1.5);l.position.set(0,h*.45,4.2);g.add(l);screens.push({g,pl,l,at,h,w,src:list})}
// the block
const slabM=new T.MeshStandardMaterial({roughness:.7}),roadM=new T.MeshStandardMaterial({roughness:1,roughnessMap:wet,bumpMap:grit,bumpScale:.5,metalness:.15,envMapIntensity:1.5}),lotM=[0,1,2,3].map(()=>new T.MeshStandardMaterial({roughness:.8,bumpMap:grit,bumpScale:.8,envMapIntensity:.5}));
add(rr(50,50,2.6,5),slabM,0,-3,0);add(rr(49,49,.1,4.6),roadM,0,-.35,0);
[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([x,z],k)=>{add(rr(19.4,19.4,.5,2.4),'#777',x*13,-.2,z*13);add(rr(17.6,17.6,.2,1.8),lotM[k],x*13,.35,z*13)});
for(let i=0;i<5;i++)for(const s of[-1,1]){const w=mat('#bbb');add(box(1.5,.04,.55),w,s*4.6,-.1,-2.3+i*1.15).castShadow=false;add(box(.55,.04,1.5),w,-2.3+i*1.15,-.1,s*4.6).castShadow=false}
for(let i=0;i<8;i++)for(const s of[-1,1]){const m=mat('#aaa');add(box(1.1,.04,.16),m,s*(7.5+i*2.2),-.1,0);add(box(.16,.04,1.1),m,0,-.1,s*(7.5+i*2.2))}
// logo brackets: the kerbs of the four corners
const cornerM=[];
for(const[sx,sz]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const p=new T.CurvePath(),v=(x,z)=>new T.Vector3(sx*x,.9,sz*z);p.add(new T.LineCurve3(v(9,24.4),v(21.6,24.4)));p.add(new T.QuadraticBezierCurve3(v(21.6,24.4),v(24.4,24.4),v(24.4,21.6)));p.add(new T.LineCurve3(v(24.4,21.6),v(24.4,9)));
 const c=sx>0&&sz>0?'#5470ff':'#e9efff',m=new T.MeshStandardMaterial({color:'#111',emissive:c,emissiveIntensity:1,roughness:.4});cornerM.push(m);
 add(new T.TubeGeometry(p,60,.24,10),m);add(ball(.24),m,sx*9,.9,sz*24.4);add(ball(.24),m,sx*24.4,.9,sz*9)}
const leaf=(()=>{const g=new T.IcosahedronGeometry(1,12),p=g.attributes.position,v=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const a=Math.sin(v.x*7+v.y*3)*Math.sin(v.y*8+v.z*4)*Math.sin(v.z*7+v.x*5),b=Math.sin(v.x*23+v.z*9)*Math.sin(v.y*21+v.x*8)*Math.sin(v.z*24);v.multiplyScalar(1+a*.2+b*.09);p.setXYZ(i,v.x,v.y,v.z);v.normalize();g.attributes.normal.setXYZ(i,v.x+a*.5+b*.35,v.y+b*.4,v.z-a*.5+b*.3)}g.normalizeNormals();return g})();
const tree=(x,z,s=1,p=scene)=>{const g=group(x,.6,z,p);g.scale.setScalar(s);add(cyl(.09,.19,2.3,9),'#6b5548',0,1.1,0,g);for(const[a,b,X,Y,Z,r]of[['#4f9d55',1.15,0,3,0,0],['#5fa862',.85,.75,2.7,.35,1],['#478f50',.8,-.7,2.65,-.2,2],['#6dba62',.75,.15,3.75,.2,3],['#58a05c',.65,-.25,2.6,.75,4]]){const o=add(leaf,mat(a,{roughness:.95,envMapIntensity:.25,bumpScale:0}),X,Y,Z,g);o.scale.set(b,b*.88,b);o.rotation.set(r,r*1.7,r*.6)}};
// YarnToss corner: Granny's house
tone=['#10292c','#7fa8a0'];
{const g=group(-18,.6,-14);g.scale.setScalar(.84);add(rr(9,6.4,4.6,.8),'#fff3df',0,0,0,g);
 const s=new T.Shape();s.moveTo(-5.4,0);s.lineTo(0,4.2);s.lineTo(5.4,0);const r=new T.ExtrudeGeometry(s,{depth:7.6,bevelEnabled:true,bevelSize:.2,bevelThickness:.2,bevelSegments:2});add(r,'#d9502f',0,4.7,-3.8,g);
 add(box(1.1,3,1.1),'#a63a22',3,7.6,-1,g);add(rr(1.9,.3,2.6,.1),'#39678c',-1.9,.1,3.35,g);add(ball(.13,8),'#ffd94f',-1.3,1.5,3.7,g);
 const w=glowM('#ffe9a0');for(const x of[1.6])add(rr(2.4,.3,1.7,.1),w,x,1.7,3.3,g);add(cyl(.9,.9,.3),w,0,6.6,3.95,g).rotation.x=Math.PI/2;
 for(let i=0;i<9;i++)add(rr(.35,.35,1.1,.1),'#fff',-21+i*1.9,.6,-6.2);add(box(15.2,.16,.14),'#fff',-13.4,1.25,-6.2);
 tree(-21,-9.6,.95);tree(-7,-20.4,1.1);tree(-20.6,-20.6,1.2)}
const ycats=[bill('ycat',2.1,-15.7,-8.3,'#d3dccf'),bill('ycat',2.1,-4.9,-15.6,'#d3dccf',1)],ball0=bill('yarn',1.15,-13.4,-8,'#e2e6dc');bill('granny',3.5,-10.9,-8.7,'#e2e3d6');
screen(SHOT.yarn,4.9,8.71,-7.1,-11.3,.6,'#ffe2a6',1);
// Whiskers Cafe corner
tone=['#2c1634','#b48aa2'];
{const g=group(17.9,.6,-14.2);g.scale.setScalar(.82);add(rr(9.6,7,5.4,1.4),'#ffe2cf',0,0,0,g);add(rr(10.2,7.6,.6,1.5),'#a45a34',0,5.5,0,g);
 const w=glowM('#ffdf9a',.12);add(rr(3.6,.3,2.6,.12),w,-2.2,1.1,3.55,g);add(rr(1.8,.3,3.4,.12),'#8c4a2b',2.6,.05,3.6,g);add(rr(.3,3.6,2.6,.12),w,-4.85,1.1,.4,g);
 for(let i=0;i<9;i++){const a=add(box(1.02,.18,2.1),i%2?'#fff':'#ef7f9b',-4.1+i*1.02,4.35,4.5,g);a.rotation.x=.42}
 const k=group(.2,6.2,0,g);add(cyl(2.3,1.6,2.3,18),mat('#6fb4dd',{flatShading:true}),0,1.1,0,k);[['#f58fb0',2.1,2.7],['#ff9fbe',1.6,3.7],['#ffb3cc',1,4.6]].forEach(([c,r,y])=>{add(new T.TorusGeometry(r*.62,r*.5,12,28),c,0,y,0,k).rotation.x=Math.PI/2;add(ball(r*.7,14),c,0,y,0,k)});add(ball(.62,16),'#d8202f',0,5.6,0,k);
 for(let i=0;i<14;i++){const s=add(box(.12,.12,.45),['#fff','#ffd94f','#59b8e8'][i%3],Math.cos(i*2.4)*(2.1-i*.09),2.9+i*.13,Math.sin(i*2.4)*(2.1-i*.09),k);s.rotation.set(i,i*2,0)}
 for(const[x,z]of[]){add(cyl(1.1,1.1,.16),'#fff',x+1.4,2,z-.6);add(cyl(.12,.3,1.5,8),'#a45a34',x+1.4,1.3,z-.6)}
 tree(21.3,-20.6,1.15);tree(6.6,-20.4,1)}
const cc=[bill('chef',2.5,13.1,-5.5,'#ecd9d8'),bill('cap',2.1,15.3,-5.2,'#ecd9d8',1),bill('mochi',2.1,6.3,-12.8,'#ecd9d8')];
screen(SHOT.cafe,9.2,4.38,9.7,-9.7,-1.12,'#ffd9a8',2);
// Loaf Logic corner: a box the cats pack themselves into
const pieces=[];let tray;
{tone=null;const g=tray=group(16,.6,11.5);g.scale.setScalar(.5);g.rotation.y=Math.PI*1.25+.2;const b=group(0,6.8,0,g);b.rotation.x=-.2;
 add(rr(13.6,1.2,13.6,.5),'#232c52',0,-6.8,-.9,b);const e=mat('#44508c');add(rr(14.6,2.2,.7,.4),e,0,-7.5,-.3,b);for(const s of[-1,1])add(rr(.7,2.2,13.6,.3),e,s*7,-6.8,-.3,b);
 for(let i=0;i<36;i++)add(rr(1.85,.1,1.85,.05),'#303b69',-5.25+i%6*2.1,-6.3+(i/6|0)*2.1,-.2,b);
 const M=['AABBBC','AADBCC','EDDFFC','EGGFFH','EGIIHH','JJJIIH'],C={A:'#8b9cc4',B:'#f5a04e',C:'#fff0dc',D:'#8a5b40',E:'#f7c65c',F:'#f3ede8',G:'#b7a9a0',H:'#ef8a46',I:'#7788b5',J:'#ffdcae'};
 [...'JIHGEFDCBA'].forEach((k,i)=>{const q=group(0,0,0,b),m=mat(C[k],{roughness:.62}),cells=[];M.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==k)cells.push([x,y])}));
  const at=(x,y)=>[-5.25+x*2.1,5.25-y*2.1],R=rr(1.7,1.7,1.4,.5);R.rotateX(Math.PI/2);
  for(const[x,y]of cells){const[a,c]=at(x,y);add(R,m,a,c,.1,q);if(cells.some(v=>v[0]==x+1&&v[1]==y))add(box(1.4,1.72,1.4),m,a+1.05,c,.8,q);if(cells.some(v=>v[0]==x&&v[1]==y+1))add(box(1.72,1.4,1.4),m,a,c-1.05,.8,q)}
  const[a,c]=at(...cells[0]);for(const s of[-1,1]){add(ball(.17,10),'#1c1830',a+s*.4,c+.1,1.6,q).scale.z=.5;const t=add(new T.ConeGeometry(.36,.6,4),m,a+s*.55,c+.95,1.3,q);t.rotation.y=.8}add(ball(.12,8),'#f58fa4',a,c-.18,1.65,q);
  pieces.push(q)})}
tone=['#2e1a1c','#b28d7c'];tree(21.4,6.4,.9);tree(5.8,21.4,.9);screen(SHOT.loaf,4.8,8.31,8.9,14.4,Math.PI*1.25-.36,'#aebcff',3);tone=['#141b45','#8f9ad4'];
// ToppleBLOBS corner: a real level (the giraffe) on its spiral rail, in a town that has lost its colour
const tp={};
{const g=group(-13.6,.6,13.6),u=.4,cells=TB.cells([["...............","...............","...............","...............","...............","...RR....RR....","...RR....RR....","...............","...RR....RR....","...RR....RR....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...RR....RR....","...RR....RR....","...............","...RR....RR....","...RR....RR....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...RR....RR....","...RR....RR....","...............","...RR....RR....","...RR....RR....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...RR....RR....","...RR....RR....","...............","...RR....RR....","...RR....RR....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...RR....RR....","...RR....RR....","...............","...RR....RR....","...RR....RR....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...RR....RR....","...RR....RR....",".O.............","...RR....RR....","...RR....RR....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...RR....RR....","...RR....RR....",".O.............","...RR....RR....","...RR....RR....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","..YYOYYYOYY....","..YYRYYOYRY....",".OYORYYYYRO....","..OYRYOYYRY....","..YYYOYYYOY....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","..YYYYOYYYO....","..OYRBBBBRY....",".OYYGGGGGGY....","..YYRBBBBRY....","..YYYYYOYYY....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","..YYYYYYOYY....","..YYBBBBBBY....",".OYOBBBBBGY....","..YYBBBBBBO....","..OYYYYYYOY....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","..YOYYYYYYO....","..OYYYOYYYY....",".OYYYOYYYGY....","..YYYYYYOYY....","..YYOYYYYYY....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............",".........YY....","........OGY....",".........YO....","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............",".........YO....","........OGY....",".........YY....","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............",".........YY....","........OGY....",".........YY....","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............",".........YO....","........OGY....",".........OY....","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............",".........YY....","........OGY....",".........YY....","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............",".........YY....","........OGO....",".........OY....","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............",".........OY....","........OGY....",".........YY....","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............",".........YY....","........OGO....",".........YY....","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","...............","...............",".........G.....","...............","...............","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","........OYYY...","........YBBORRR","........YGBYRRR","........YBBYRRR","........YOYY...","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","........YYOY...","........YBBYRRR","........YBBYRRR","........OBBYRRR","........YYYO...","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............","........YYYY...","........OYYY...","........YYYO...","........YYOY...","........YYYY...","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............",".........B.....","...............","...............","...............",".........B.....","...............","...............","...............","...............","..............."],["...............","...............","...............","...............","...............",".........B.....","...............","...............","...............",".........B.....","...............","...............","...............","...............","..............."]]),neck=18;
 add(cyl(4,4.3,.7,40),'#efeafc',0,.35,0,g);
 const body=TB.sculpt(T,cells.filter(c=>c[1]<neck),u,.0),head=cells.filter(c=>c[1]>=neck).map(c=>[c[0],c[1]-neck,c[2],c[3]]);
 const st=group(0,.7,0,g);st.rotation.y=2.6;st.add(body);const hp=group(0,neck*u,0,st),hx=head.reduce((a,c)=>a+(c[1]==0?c[0]:0),0)/Math.max(1,head.filter(c=>c[1]==0).length)*u;hp.position.x=hx;const hm=TB.sculpt(T,head,u);hm.position.x=-hx;hp.add(hm);
 const rail=TB.spiral(T,4.7,9.4,2.25),rg=group(0,.9,0,g);add(new T.TubeGeometry(rail,160,.2,8),mat('#e6e1fa',{roughness:.35}),0,0,0,rg);
 for(let i=0;i<9;i++){const q=rail.getPoint(i/8);add(cyl(.09,.09,q.y+.8,8),'#dcd6f7',q.x,q.y/2-.4,q.z,rg)}
 const riders=['#f0325a','#ffd92e','#2f8cff','#2fc566'].map(c=>{const b=TB.blob(T,c,.72);rg.add(b);return b});
 const crew=[['#2fc566',5.4,-5,1.05],['#ff8f1f',7.4,-1.2,.85]].map(([c,x,z,r])=>{const b=TB.blob(T,c,r);b.position.set(x,0,z);b.rotation.y=.75+Math.PI/2+.0;g.add(b);return b});
 const homes=[[-6.6,-5.6,'#ff8f1f'],[-7,-.8,'#2f8cff'],[-6.4,5.8,'#f0325a'],[-.6,7,'#ffd92e'],[5.6,6.4,'#a04dff']].map(([x,z,c],i)=>{const m=[new T.MeshStandardMaterial({roughness:.8}),new T.MeshStandardMaterial({roughness:.8})],h=group(x,0,z,g);h.rotation.y=.785+(i>2?1.57:0);add(rr(2.6,2.4,2,.3),m[0],0,0,0,h);add(new T.ConeGeometry(2.35,1.8,4),m[1],0,3,0,h).rotation.y=.785;return[m,new T.Color(c)]});
 Object.assign(tp,{hp,rail,riders,crew,homes,g});const l=new T.PointLight('#dfe4ff',42,34,1.3);l.position.set(9,7,-9);g.add(l)}
// traffic: dark cars, long trails of light. One per lane, all at one speed: the cross street's pair goes through half a loop after
// the other pair, so they never meet. The loop is longer than the road, which leaves quiet moments.
const LOOP=90,PHASE=[0,.08,.5,.58];
tone=null;const cars=[],tg0=new T.PlaneGeometry(1,1),trailT=(()=>{const k=document.createElement('canvas');k.width=128;k.height=16;const x=k.getContext('2d'),g=x.createLinearGradient(0,0,128,0);g.addColorStop(0,'#000');g.addColorStop(1,'#fff');x.fillStyle=g;x.fillRect(0,0,128,16);const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;return t})();
for(let i=0;i<4;i++){const g=group(0,.7,0);add(rr(2.7,1.25,.42,.5),new T.MeshStandardMaterial({color:'#0b0f1c',roughness:.18,metalness:.8,envMapIntensity:1.6}),0,-.55,0,g);add(rr(1.4,1,.3,.4),new T.MeshStandardMaterial({color:'#05070e',roughness:.08,metalness:.9,envMapIntensity:2}),-.15,-.02,0,g);
 for(const s of[-1,1]){const L=(c,k,x)=>{const o=add(box(.08,.1,.3),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k)}),x,-.28,s*.42,g);o.castShadow=false};L('#fff1d6',5,1.47);L('#ff2a2a',5,-1.47);
  const t=new T.Mesh(tg0,new T.MeshBasicMaterial({map:trailT,color:new T.Color('#ff3b30').multiplyScalar(2.2),transparent:true,blending:T.AdditiveBlending,depthWrite:false}));t.rotation.x=-Math.PI/2;t.scale.set(9,.16,1);t.position.set(-5.9,-.42,s*.42);g.add(t)}
 const b=new T.Mesh(tg0,new T.MeshBasicMaterial({map:trailT,color:'#ffe9c4',transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false}));b.rotation.set(-Math.PI/2,0,Math.PI);b.scale.set(6,2,1);b.position.set(4.6,-.66,0);g.add(b);cars.push([g,i])}
// backdrops: one skyline per game, all tinted by the hour's colour so they stay behind the corner
const R=n=>{const x=Math.sin(n*127.1)*43758.5;return x-Math.floor(x)},O=new T.Object3D(),lamps=[],back=new T.Group(),backM=new T.MeshStandardMaterial({color:'#fff',roughness:1});scene.add(back);
{const lists=new Map,cube=box(1,1,1),sph=new T.SphereGeometry(1,28,18),ring=new T.TorusGeometry(1,.045,6,48),soft=rr(.8,.8,.8,.2),ear=new T.ConeGeometry(.7071,1,4);ear.rotateY(Math.PI/4);
 const g0=new T.Shape();g0.moveTo(-.5,0);g0.lineTo(0,1);g0.lineTo(.5,0);const gable=new T.ExtrudeGeometry(g0,{depth:1,bevelEnabled:false});gable.translate(0,0,-.5);
 // a spot in the arc behind corner k, turned to face the crossing; put() then works in its own axes
 const spot=(k,a,r,y=0)=>{const A=[-2.356,-.785,.785,2.356][k]+a,x=Math.cos(A)*r,z=Math.sin(A)*r,q=Math.atan2(-x,-z),c=Math.cos(q),n=Math.sin(q);
  const to=(X,Y,Z)=>[x+X*c+Z*n,y+Y,z-X*n+Z*c];return{to,put(geo,col,X,Y,Z,sx,sy,sz,rx=0,ry=0,rz=0){O.position.set(...to(X,Y,Z));O.rotation.set(0,0,0);O.rotateY(q+ry);O.rotateX(rx);O.rotateZ(rz);O.scale.set(sx,sy,sz);O.updateMatrix();if(!lists.has(geo))lists.set(geo,[]);lists.get(geo).push([O.matrix.clone(),new T.Color().setScalar(.25+.75*lumi(col)**2)])}}};
 // YarnToss: Granny's hills, with small houses and trees sitting on them and balls of yarn rolling over the top
 const hills=[[-.78,90,32,22],[-.38,108,42,25],[.04,96,34,21],[.44,94,34,23],[.8,106,38,24],[-.12,150,60,40],[.5,152,58,42],[-.62,154,60,41]].map(([a,r,w,h],i)=>{spot(0,a,r,-14).put(sph,['#d3f0a2','#bfe48e','#dff5b4'][i%3],0,0,0,w,h,w*.8);return[Math.cos(-2.356+a)*r,Math.sin(-2.356+a)*r,w*.9,h]});
 const land=(a,r)=>{const x=Math.cos(-2.356+a)*r,z=Math.sin(-2.356+a)*r;return Math.max(-14,...hills.map(([X,Z,w,h])=>-14+h*Math.sqrt(Math.max(0,1-((x-X)**2+(z-Z)**2)/w/w))))};
 [[-.8,78],[-.66,88],[-.5,96],[-.4,88],[-.27,100],[-.1,84],[.03,90],[.16,86],[.33,82],[.42,92],[.53,86],[.7,94],[.82,88]].forEach(([a,r],i)=>{const m=.62+R(i+4)*.14,q=spot(0,a,r,land(a,r)),t=(R(i+2)-.5)*1.1,P=(g,c,X,Y,Z,x,y,z)=>q.put(g,c,(X*Math.cos(t)+Z*Math.sin(t))*m,Y*m,(-X*Math.sin(t)+Z*Math.cos(t))*m,x*m,y*m,z*m,0,t);
  P(cube,'#fff6e8',0,0,0,8,8,6.4);P(gable,['#ee8a6a','#d8809a','#e8a860'][i%3],0,4,0,10,4.2,8);P(cube,'#c98a72',2.4,6.6,-1,1.2,3.4,1.2);P(cube,'#b9705c',-1.8,1.5,3.25,1.5,3,.2);P(cube,'#fffbd0',1.7,2,3.25,1.8,1.6,.2)});
 for(let i=0;i<34;i++){const a=-.84+i*.0505+R(i)*.03,r=78+R(i+60)*24,y=land(a,r),w=1.5+R(i+9)*1.1;if(y<-9)continue;const q=spot(0,a,r,y);q.put(cube,'#b98a6a',0,w*.4,0,.5,w*1.6,.5);q.put(sph,['#9ad67a','#7cc47a'][i%2],0,w*1.6,0,w,w*1.1,w)}
 [[-.5,124,6.5,'#f6a58f'],[.24,118,7.5,'#c3a6ee'],[.62,122,5.5,'#8fc6da']].forEach(([a,r,w,c])=>{const q=spot(0,a,r,Math.max(9,land(a,r))+w*.7);q.put(sph,c,0,0,0,w,w,w);for(let i=0;i<9;i++){const k=w*(.995-.05*Math.abs(i%3-1));q.put(ring,'#fff6ea',0,0,0,k,k,w,i*.9,i*1.7,i*.4)}});
 // Whiskers Cafe: a village street of tall, narrow houses
 for(const[r,n,o,up]of[[78,11,0,0],[104,12,.07,9]])for(let i=0;i<n;i++){const a=-.82+o+i*1.62/(n-1),q=spot(1,a,r),w=r*1.62/n*.93,h=12+R(i+r)*8+up,c=['#fff3e2','#ffd2c4','#fbe39c','#cfe6ff','#ffc4d6','#d8f0c8'][(i*5+(up?2:0))%6],rf=['#e58f7c','#a99ad8','#8fc0b0','#d99a6a'][(i*3+(up?1:0))%4];
  q.put(cube,c,0,h/2-16,0,w,h+16,9);if(i%3==1){for(let k=0;k<4;k++)q.put(cube,k==3?rf:c,0,h-8+1.1+k*2.2,0,w*(.8-k*.2),2.3,9);q.put(cube,rf,0,h-8,0,w+1,.9,10)}else{q.put(gable,rf,0,h-8,0,w+1.2,7+R(i)*3,10.4)}
  q.put(cube,rf,w*.27,h-2,-2,1.6,8,1.6);for(let y=h-13;y>-4;y-=5.4)for(const e of[-1,1]){q.put(cube,'#fff',e*w*.23,y,4.6,w*.27,3.6,.3);q.put(cube,'#8fb4c8',e*w*.23,y,4.8,w*.2,2.9,.3)}}
 // Loaf Logic: towers of stacked cats
 {const C=['#9fb0dc','#ffb66e','#fff2df','#b98468','#ffd77c','#cdbfb6'];for(const[r,n,o,m]of[[80,8,0,1],[108,9,.09,1.2]])for(let i=0;i<n;i++){const a=-.8+o+i*1.6/(n-1),q=spot(2,a,r,m>1?-7:-13),w=11*m,k=2+(i+(m>1?1:0))%2;for(let y=0;y<k;y++){const c=C[(i*2+y*5+(m>1?3:0))%6],wide=y<k-1&&R(i+y*7+r)>.5?1.35:1;q.put(soft,c,(wide-1)*w*.3*(i%2?1:-1),y*w*.93,0,w*1.05*wide,w*.98,w)}
  const c=C[(i*2+(k-1)*5+(m>1?3:0))%6],Y=k*w*.93;for(const e of[-1,1]){q.put(ear,c,e*w*.3,Y+w*.1,0,w*.27,w*.42,w*.27);q.put(sph,'#3a2440',e*w*.2,Y-w*.4,w*.5,w*.065,w*.075,w*.04)}q.put(sph,'#f08ba0',0,Y-w*.52,w*.51,w*.05,w*.035,w*.04)}}
 // ToppleBLOBS: a toy city of cubes, mostly grey, with a little colour coming back
 {const u=4.4,C=['#ff5c80','#ffb03a','#ffee55','#5cf08e','#5cb4ff'];for(const[r,n,o,up]of[[76,7,0,0],[106,8,.05,2]])for(let i=0;i<n;i++){const a=-.8+o+i*1.36/(n-1),q=spot(3,a,r,-14),h=6+Math.floor(R(i*5+r)*4)+up,f=i%4;for(let y=0;y<h;y++)for(let x=-1;x<=1;x++)for(let z=0;z<2;z++){if(f==0&&y>h-3&&x)continue;if(f==1&&y>h-4+x)continue;if(f==2&&y>h-3&&!x)continue;if(f==3&&y==h-3&&x<1)continue;if(f==3&&y==h-1&&x>0)continue;const e=R(i*37+y*11+x*5+z*3+r),lit=e>.8;q.put(cube,lit?C[Math.floor(e*997)%5]:e>.45?'#aaa3bd':'#8f88a6',x*u,y*u,-z*u,u*.95,u*.95,u*.95);if(!z&&!lit&&e<.34)lamps.push(...q.to(x*u,y*u,u*.62))}}}
 for(const[g,L]of lists){const m=new T.InstancedMesh(g,backM,L.length);L.forEach(([M,c],i)=>{m.setMatrixAt(i,M);m.setColorAt(i,c)});m.frustumCulled=false;back.add(m)}
 const f=new T.Mesh(new T.RingGeometry(40,230,64),backM);f.rotation.x=-Math.PI/2;f.position.y=-15;back.add(f)}
const lm=new T.PointsMaterial({color:'#ffc27a',size:1.1,transparent:true,opacity:0,fog:true}),glp=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lamps,3)),lm);scene.add(glp);
const sp=[];for(let i=0;i<400;i++){const a=R(i)*7,y=.15+R(i+50)*.9;sp.push(Math.cos(a)*250*Math.sqrt(1-y*y||0)||0,250*y,Math.sin(a)*250*Math.sqrt(Math.max(0,1-y*y)))}
const sm=new T.PointsMaterial({color:'#fff',size:1.5,transparent:true,opacity:0,fog:false});scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(sp,3)),sm));
// key frames: camera, sky, light. One day from dawn to night and back.
const K=[
 {p:[0,64,50],t:[0,0,1],top:'#f3a99c',bot:'#f9cdb8',sun:'#ffdcb8',si:1.9,hi:.8,s:[-26,42,14],n:1,g:'#fff',tw:'#f2b9ab'},
 {p:[8.5,9.5,8.5],t:[-12,5.2,-12],top:'#6fc3ee',bot:'#ffe6b8',sun:'#ffe3ad',si:1.9,hi:.8,s:[14,30,26],n:1,g:'#fff',tw:'#d8d3cf'},
 {p:[-8.5,9.5,8.5],t:[12,6.6,-12],top:'#2fa7e4',bot:'#c4efff',sun:'#fff',si:1.9,hi:.8,s:[-16,38,24],n:1,g:'#fff',tw:'#c2dfee'},
 {p:[-8.5,10,-8.5],t:[12,7.2,12],top:'#7a4bb5',bot:'#ff9a6b',sun:'#ffc08a',si:1.9,hi:.8,s:[-26,24,-14],n:1,g:'#ffd9d0',tw:'#b0608c'},
 {p:[8.5,9.5,-8.5],t:[-12,6,12],top:'#140f38',bot:'#46358a',sun:'#c9d2ff',si:1.9,hi:.8,s:[22,30,-14],n:1,g:'#b9b4ff',tw:'#2c2264'},
 {p:[0,78,56],t:[-3,0,8],top:'#f3a99c',bot:'#f9cdb8',sun:'#ffdcb8',si:1.9,hi:.8,s:[-26,42,14],n:1,g:'#fff',tw:'#f2b9ab'}];
for(const k of K)for(const c of['top','bot','sun','g','tw'])k[c]=new T.Color(k[c]);
// palettes: lots, road, slab, then [sky top, horizon, city, sun] for the hero and each corner
const PAL={fresh:{ink:'#f3f5fb',lots:['#12302f','#3a1f3a','#3f2526','#1b2658'],road:'#141a2c',slab:'#0a0e1b',k:[['#0a1024','#101a38','#26345f','#c4d2ff'],['#06181f','#2a7470','#1f5f5c','#d4fff2'],['#170b2a','#8a3f6a','#6a3163','#ffdcea'],['#1a0e24','#c2613a','#8a4236','#ffd2ac'],['#070b2a','#3550c4','#2438a0','#ccd6ff']]}};
function paint(n){const P=PAL[n];lotM.forEach((m,i)=>m.color.set(P.lots[i]));roadM.color.set(P.road);slabM.color.set(P.slab);K.forEach((k,i)=>{const q=P.k[i%5];k.top.set(q[0]);k.bot.set(q[1]);k.tw.set(q[2]);k.sun.set(q[3])});
 const e=document.documentElement.style;kick()}

let Q=1,mob,pull,side,px=0,py=0;
// phones resize whenever the address bar slides away, in the middle of a scroll: only a real change rebuilds the picture
let was='';function size(){W=innerWidth;H=canvas.clientHeight;const now=W+'x'+H+'x'+Q+'x'+devicePixelRatio;measure();if(now==was)return;was=now;mob=W<=H;pull=mob?Math.min(1.45,Math.max(1.05,.67*H/W)):1;side=.17;gl.setPixelRatio(Math.min(devicePixelRatio,lite?1.35:1.6)*Q);gl.setSize(W,H,false);{const v2=gl.getDrawingBufferSize(new T.Vector2());post.size(v2.x,v2.y)}cam.aspect=W/H;cam.fov=mob?56:40;cam.updateProjectionMatrix()}
const c3=new T.Vector3(),goal=new T.Vector3(),look=new T.Vector3();
// Opening a game page. The flight ends with its screenshot filling the window, in the place game.css/.dev starts from
// (same picture, same crop, same 1.14 overscan), so the page change itself doesn't show. The page is fetched on arrival at the corner.
const OPEN=[['#yarntoss','yarntoss'],['#catcafe','catcafe'],['#loaf','loaf']],warm=[];
const link=k=>$(OPEN[k][0]+' .go a');
function preload(k){return warm[k]||(warm[k]=Promise.all([link(k).href,...[...document.querySelectorAll('link[data-game]')].map(l=>l.href),`/assets/night/img/bg-${OPEN[k][1]}${innerWidth<=860&&innerHeight>=480?'-m':''}.webp`].map(u=>fetch(u).then(r=>r.blob()).catch(()=>{}))))}
const fill=o=>{const w=root.clientWidth,h=innerHeight,W2=Math.max(w,h*o.w/o.h)*1.14;return{w:W2,h:W2*o.h/o.w,x:(w-W2)/2,y:(h-W2*o.h/o.w)/2}};
// the matrix that lays a w by h box onto four points (top left, top right, bottom right, bottom left)
function onto(w,h,[a,b,c,d]){const x1=b[0]-c[0],x2=d[0]-c[0],x3=a[0]-b[0]+c[0]-d[0],y1=b[1]-c[1],y2=d[1]-c[1],y3=a[1]-b[1]+c[1]-d[1],q=x1*y2-x2*y1,g=(x3*y2-x2*y3)/q,i=(x1*y3-x3*y1)/q;
 return`matrix3d(${[(b[0]-a[0]+g*b[0])/w,(b[1]-a[1]+g*b[1])/w,0,g/w,(d[0]-a[0]+i*d[0])/h,(d[1]-a[1]+i*d[1])/h,0,i/h,0,0,1,0,a[0],a[1],0,1].map(n=>n.toFixed(9))})`}
function start(k){const o=screens[k],n=o.src.length,shot=Math.floor(performance.now()/4500+.09)%n,img=new Image(),f=fill(o);img.src=o.src[shot];img.alt='';
 img.style.cssText=`position:fixed;left:0;top:0;z-index:30;width:${f.w}px;height:${f.h}px;object-fit:cover;object-position:50% 0;transform-origin:0 0;border-radius:${.32/o.w*f.w}px;opacity:0;pointer-events:none`;document.body.append(img);
 dive={o,img,f,shot,href:link(k).href,t:performance.now(),ready:Promise.race([Promise.all([preload(k),img.decode().catch(()=>{})]),new Promise(r=>setTimeout(r,3500))])}}
function land(){dive.gone=1;gl.setAnimationLoop(null);const d=dive;d.ready.then(()=>{if(dive!==d)return;try{sessionStorage.setItem('fc-shot',d.shot)}catch(e){}location.href=d.href})}
const v=new T.Vector3(),tg=new T.Vector3(),c1=new T.Color(),c1w=new T.Color('#fff6e6'),mix=(a,b,f)=>a+(b-a)*f;
// Speed check, once a second after the start-up work: below 24 frames a second, draw fewer pixels, and if that isn't enough, use
// the pictures. A phone in low power mode runs at 30, which is fine. Gaps from a hidden tab don't count.
let last=0,sum=0,n0=0,t0=0;function pace(ms,gap){if(!t0)t0=ms;if(gap>1.5||document.hidden){sum=n0=0;return true}if(ms-t0<1800)return true;sum+=gap;n0++;if(sum<1.2)return true;const slow=sum/n0;sum=n0=0;if(slow<.042)return true;if(slow>.14||Q<.62){flat();return false}Q*=.78;size();return true}
function draw(ms){if(flatOn)return;const t=still?2:ms/1000,gap=t-last,dt=Math.min(.25,Math.max(0,gap));last=t;if(!still&&!HQ&&!dive&&!pace(ms,gap))return;go(Math.min(.1,dt));
 const i=Math.min(4,Math.floor(cur)),f=cur-i,a=K[i],b=K[i+1],n=mix(a.n,b.n,f);
 cam.position.fromArray(a.p).lerp(v.fromArray(b.p),f);if(i>0&&i<4)cam.position.y+=Math.sin(f*Math.PI)*5;
 tg.fromArray(a.t).lerp(v.fromArray(b.t),f);const o=Math.min(1,Math.max(0,1-cur,cur-4));cam.position.multiplyScalar(1+(pull-1)*o);mob?cam.setViewOffset(W,H,0,H*.17,W,H):cam.setViewOffset(W,H,-W*mix(.17,side,o),0,W,H);cam.position.x+=px*1.2;cam.position.y+=-py*.8;cam.lookAt(tg);
 // "Meet <game>": the camera flies into that game's screen, then its page opens
 if(dive&&!dive.gone){const o=dive.o,f=dive.f,k=Math.min(1,(performance.now()-dive.t)/1150),e=k*k*(3-2*k)*(.35+.65*k),tan=Math.tan(cam.fov*Math.PI/360);o.g.updateMatrixWorld();v.set(0,.7+o.h/2,.33).applyMatrix4(o.g.matrixWorld);
  goal.copy(v).addScaledVector(c3.set(0,0,1).applyQuaternion(o.g.quaternion),o.h*H/(2*tan*f.h));cam.position.lerp(goal,e);look.copy(tg).lerp(v,Math.min(1,e*1.5));const m=1-e;mob?cam.setViewOffset(W,H,0,H*.17*m,W,H):cam.setViewOffset(W,H,-W*.17*m,0,W,H);cam.lookAt(look);
  root.style.setProperty('--ui',Math.max(0,1-e*4));
  // the real screenshot rides on the 3D screen and takes over from it before the end
  cam.updateMatrixWorld();dive.img.style.transform=k==1?`translate(${f.x}px,${f.y}px)`:onto(f.w,f.h,[[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>{v.set(x*o.w/2,.7+o.h/2+y*o.h/2,.33).applyMatrix4(o.g.matrixWorld).project(cam);return[(v.x+1)/2*W,(1-v.y)/2*H]}));
  dive.img.style.opacity=ss((k-.35)/.35);if(k==1)land()}
 skyM.uniforms.a.value.lerpColors(a.top,b.top,f);skyM.uniforms.b.value.lerpColors(a.bot,b.bot,f);scene.fog.color.copy(skyM.uniforms.b.value);
 const high=ss((cam.position.y-20)/40);back.visible=glp.visible=high<.92;back.position.y=glp.position.y=-high*120;scene.fog.near=mix(34,mob?150:82*pull,high);scene.fog.far=mix(158,mob?230:150*pull,high);
 sun.color.lerpColors(a.sun,b.sun,f);sun.intensity=mix(a.si,b.si,f);hemi.intensity=mix(a.hi,b.hi,f);sun.position.fromArray(a.s).lerp(v.fromArray(b.s),f);
 backM.color.lerpColors(a.tw,b.tw,f);backM.emissive.copy(backM.color);backM.emissiveIntensity=.12;lm.opacity=n*.9;sm.opacity=Math.max(0,n*1.4-.4);
 c1.lerpColors(a.g,b.g,f);for(const[m,d,k]of glow)m.emissiveIntensity=mix(d,k,n);
 cornerM.forEach((m,k)=>{const near=Math.max(0,1-Math.abs(cur-k-1)*1.4);glowing[k]+=((over==k+1)-glowing[k])*.18;m.emissiveIntensity=1.5+near*1.2+glowing[k]*2.6});
 if(!still)screens.forEach((o,k)=>{if(!warm[k]&&Math.abs(cur-o.at)<.5&&Math.abs(want-o.at)<.5)preload(k)});
 for(const o of screens){const d=Math.abs(cur-o.at),near=ss(1.25-d*1.3),up=cur<.5||cur>4.5?1:near;o.g.position.y=.6-(1-up)*(o.h+2.5);o.l.intensity=(o.at==3?26:150)*up;const N=o.pl.length,q=still?0:(t/4.5)%N,j=Math.floor(q),f=ss((q-j-.82)/.18);o.pl.forEach((m,i)=>{if(i)m.opacity=i==j?1:i==(j+1)%N?f:0;m.visible=true});if(N>1&&j==N-1)o.pl[j].opacity=1-f}
 for(const o of bills){o.visible=!!o.material.map&&(cam.position.y>26||Math.abs(cur-o.userData.at)<.6);o.rotation.y=Math.atan2(cam.position.x-o.position.x,cam.position.z-o.position.z)}
 ycats.forEach((o,k)=>o.position.y=o.userData.y+Math.abs(Math.sin(t*2.4+k*1.3))**4*.7);cc.forEach((o,k)=>o.position.y=o.userData.y+Math.max(0,Math.sin(t*1.8-k*1.1))**6*.5);ball0.position.y=ball0.userData.y+Math.abs(Math.sin(t*1.9))*1.9;ball0.rotation.z=t*1.5;
 const fill=cur<1.2?2:ss((cur-2.1)/.9)*1.55;pieces.forEach((q,k)=>{const e=Math.min(1,Math.max(0,fill*1.05-k*.06)),u=1-e;q.position.set(Math.sin(k*2.3)*u*7,u*u*26+(e==1&&!still?Math.max(0,Math.sin(t*1.6-k*.63))**12*.25:0),u*9);q.rotation.z=u*(k%2?1.6:-1.6);q.visible=e>.01});tray.visible=cur<.6||cur>1.6;/* else it peeks into YarnToss's view */
 {const ph=still?.2:(t%11)/11,near=Math.abs(cur-4)<1;let a=0,z=1;if(ph>.42&&ph<.6)a=((ph-.42)/.18)**2.4*1.9;if(ph>=.6){a=1.9;z=1-ss((ph-.6)/.06)}if(ph>.86){a=0;z=ss((ph-.86)/.1)}
  tp.hp.rotation.z=-a;tp.hp.scale.setScalar(Math.max(.001,z));
  // the falling part feeds the blobs, and the houses get their colour
  const fed=ph<.62?0:ph>.95?1-ss((ph-.95)/.05):ss((ph-.62)/.12);
  tp.homes.forEach(([m,c],k)=>{const f=still?1:Math.max(0,Math.min(1,fed*2.2-k*.25));m[0].color.set('#a9a5b5').lerp(c1w,f);m[1].color.set('#8d8999').lerp(c,f)});
  tp.riders.forEach((b,k)=>{const q=((still?.1:t*.055)+k*.25)%1;tp.rail.getPoint(q,b.position);b.position.y+=.18;b.rotation.y=Math.atan2(cam.position.x-tp.g.position.x-b.position.x,cam.position.z-tp.g.position.z-b.position.z);b.scale.setScalar(.72*Math.min(1,q*14,(1-q)*14)+.001)});
  tp.crew.forEach((b,k)=>{const j=still?0:Math.max(0,Math.sin(t*3+k*1.9)),y=j*j*(fed>.05&&ph<.86?1.5:.6);b.position.y=y;b.rotation.y=Math.atan2(cam.position.x-tp.g.position.x-b.position.x,cam.position.z-tp.g.position.z-b.position.z);b.userData.b.scale.set(1-.12*j,1+.16*j,1-.12*j)})}
 // the cars drive in the opening view only, and are gone by the first game: less to draw
 const jam=1-ss((cur-.15)/.5);for(const[g,k]of cars){g.visible=jam>0;if(!jam)continue;const s=(t*6.5/LOOP+PHASE[k])%1*LOOP-LOOP/2;if(Math.abs(s)>=23){g.visible=false;continue}const l=k%2?1.4:-1.4;if(k<2){g.position.set(k%2?s:-s,.7+Math.sin(t*3+k)*.08,l);g.rotation.y=k%2?0:Math.PI}else{g.position.set(-l,.7,k%2?s:-s);g.rotation.y=k%2?-Math.PI/2:Math.PI/2}const e=jam*Math.min(1,(23-Math.abs(s))/3);g.scale.setScalar(Math.max(.001,e))}
 ui();
 if(scrollY<$('#contact').offsetTop)post.draw(t)}
// each corner as a box, tall enough for what stands on it
const glowing=[0,0,0,0],ray=new T.Raycaster(),blocks=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>new T.Box3(new T.Vector3(x<0?-25:3,0,z<0?-25:3),new T.Vector3(x<0?-3:25,4,z<0?-3:25)));
pick=(x,y)=>{ray.setFromCamera(new T.Vector2(x/W*2-1,1-y/H*2),cam);let n=0,d=1e9;blocks.forEach((b,k)=>{const h=ray.ray.intersectBox(b,v);if(h){const q=h.distanceTo(cam.position);if(q<d){d=q;n=k+1}}});return n};
let queued=0;function kick(){if(still&&!queued){queued=1;requestAnimationFrame(t=>{queued=0;draw(t)})}}
if(!still)OPEN.forEach((_,k)=>link(k).addEventListener('click',e=>{if(flatOn||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;e.preventDefault();if(!dive)start(k)}));
addEventListener('pageshow',e=>{if(e.persisted&&dive&&!flatOn){dive.img.remove();dive=null;root.style.setProperty('--ui',1);gl.setAnimationLoop(draw)}});
size();cur=still?where():seat=near();paint('fresh');addEventListener('resize',()=>{size();kick()});addEventListener('scroll',kick,{passive:true});
if(!still){addEventListener('pointermove',e=>{if(e.pointerType!='mouse')return;px+=((e.clientX/W-.5)-px)*.2;py+=((e.clientY/H-.5)-py)*.2});gl.setAnimationLoop(draw)}else kick();
}catch(e){console.warn(e);flat()}
}

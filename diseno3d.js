// ================= 2.43: DISEÑO 3D · EL ESTUDIO (three.js) =================
// Toma una escena (diseno-motor.js) y la dibuja. La vista y el archivo que guardas salen de la misma función, así que son iguales.
// Solo dibuja cuando algo cambia: con la pestaña abierta y quieta no gasta GPU.
import * as T from './vendor/three.module.min.js';
import {SVGLoader} from './vendor/diseno/SVGLoader.js';
import {RoundedBoxGeometry} from './vendor/diseno/RoundedBoxGeometry.js';
const M=window.DisenoMotor,D=window.Diseno;
const ARCH={orbitron:'orbitron',audiowide:'audiowide',anton:'anton',montserrat:'montserrat',playfair:'playfair-display',pacifico:'pacifico',marker:'permanent-marker',pixel:'press-start-2p'};
const rad=g=>g*Math.PI/180,V2=(x,y)=>new T.Vector2(x,y);

// ---------- letras ----------
let otP=null;const opentype=()=>otP||(otP=new Promise((ok,no)=>{const s=document.createElement('script');s.src='./vendor/diseno/opentype.min.js';s.onload=()=>ok(window.opentype);s.onerror=()=>{otP=null;no(new Error('no cargaron las letras'));};document.head.appendChild(s);}));
const fuentes={};const fuente=k=>fuentes[k]||(fuentes[k]=(async()=>{const ot=await opentype(),r=await fetch('./vendor/diseno/fuentes/'+ARCH[k]+'.woff');if(!r.ok)throw new Error('no cargó la letra '+k);return ot.parse(await r.arrayBuffer());})().catch(e=>{delete fuentes[k];throw e;}));
const listas={};   // ya cargadas
const cargaFuentes=e=>Promise.all([...new Set(e.objetos.filter(o=>o.tipo==='texto').map(o=>o.fuente))].map(async k=>{listas[k]=listas[k]||await fuente(k);}));

// contornos (nonzero, huecos incluidos) → formas con y hacia arriba
function aFormas(sp,seg,fy=-1){const f=(q)=>q.map(p=>V2(p.x,p.y*fy));
  return SVGLoader.createShapes(sp).map(s=>{const {shape,holes}=s.extractPoints(seg);const r=new T.Shape(f(shape));r.holes=holes.map(h=>new T.Path(f(h)));return r;});}
function formasTexto(o){const F=listas[o.fuente],may=F.charToGlyph('H').getMetrics().yMax||F.unitsPerEm*.7,sz=F.unitsPerEm/may,k=1/F.unitsPerEm*sz,alto=1.38,out=[];
  o.texto.split('\n').forEach((ln,i)=>{const gs=F.stringToGlyphs(ln);let x=0;const fila=[];gs.forEach((g,j)=>{if(j)x+=F.getKerningValue(gs[j-1],g)*k;
      const sp=new T.ShapePath();let hay=false;for(const c of g.getPath(x,0,sz).commands){hay=true;if(c.type==='M')sp.moveTo(c.x,c.y);else if(c.type==='L')sp.lineTo(c.x,c.y);else if(c.type==='Q')sp.quadraticCurveTo(c.x1,c.y1,c.x,c.y);else if(c.type==='C')sp.bezierCurveTo(c.x1,c.y1,c.x2,c.y2,c.x,c.y);}
      if(hay)fila.push(...aFormas(sp,o.texto.length>30?5:9));x+=(g.advanceWidth||0)*k+(o.fuente==='pacifico'?0:.045);});
    for(const s of fila)out.push(muevePts(s,-x/2,-i*alto,1));});
  return out;}
// quita puntos que casi no cambian el contorno: curvas lisas sin miles de puntos de más
function adelgaza(ps,tol){if(ps.length<9)return ps;const out=[ps[0]];let a=0;for(let i=2;i<=ps.length;i++){const A=ps[a],B=ps[i%ps.length],dx=B.x-A.x,dy=B.y-A.y,L=Math.hypot(dx,dy)||1e-9;let ok=L>1e-9;for(let j=a+1;ok&&j<i;j++)ok=Math.abs((ps[j].x-A.x)*dy-(ps[j].y-A.y)*dx)/L<tol;if(!ok){a=i-1;out.push(ps[a]);}}return out.length>2?out:ps;}
function muevePts(s,dx,dy,k){const f=p=>V2((p.x+dx)*k,(p.y+dy)*k),r=new T.Shape(s.getPoints(12).map(f));r.holes=s.holes.map(h=>new T.Path(h.getPoints(12).map(f)));return r;}
function caja2(ss){let a=1/0,b=1/0,c=-1/0,d=-1/0;for(const s of ss)for(const p of s.getPoints(12)){a=Math.min(a,p.x);b=Math.min(b,p.y);c=Math.max(c,p.x);d=Math.max(d,p.y);}return {x:(a+c)/2,y:(b+d)/2,w:c-a,h:d-b};}
const escalaDe=b=>1/(b.h>b.w*.02?b.h:b.w||1);
const centra=(ss,k)=>{const b=caja2(ss),e=k||escalaDe(b);return ss.map(s=>muevePts(s,-b.x,-b.y,e));};

// ---------- figuras planas ----------
const poli=(...p)=>new T.Shape(p.map(q=>V2(q[0],q[1])));
const reg=(n,a0=Math.PI/2)=>poli(...Array.from({length:n},(_,i)=>[Math.cos(a0+i*2*Math.PI/n),Math.sin(a0+i*2*Math.PI/n)]));
const disco=(r,h)=>{const s=new T.Shape();s.absarc(0,0,r,0,Math.PI*2);const p=s.getPoints(80);p.pop();const x=new T.Shape(p);if(h){const q=new T.Path();q.absarc(0,0,h,0,Math.PI*2,true);const u=q.getPoints(80);u.pop();x.holes=[new T.Path(u)];}return x;};
const deD=(d,seg=10)=>new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="'+d+'"/></svg>').paths.flatMap(p=>aFormas(p,seg));   // d ya viene revisado por el motor: solo números y letras de trazo
const PLANAS={
 estrella:o=>[poli(...Array.from({length:o.puntas*2},(_,i)=>{const r=i%2?(o.puntas<5?.4:.5):1,a=Math.PI/2+i*Math.PI/o.puntas;return [Math.cos(a)*r,Math.sin(a)*r];}))],
 corazon:()=>deD('M50 90 C20 65 2 46 2 27 C2 12 13 2 27 2 C37 2 46 8 50 17 C54 8 63 2 73 2 C87 2 98 12 98 27 C98 46 80 65 50 90 Z',18),
 rayo:()=>deD('M58 0 L12 56 L44 56 L34 100 L84 38 L51 38 Z'),luna:()=>deD('M62 4 A48 48 0 1 0 96 70 A40 40 0 0 1 62 4 Z',24),
 gota:()=>deD('M50 0 C58 20 86 44 86 66 A36 34 0 0 1 14 66 C14 44 42 20 50 0 Z',18),flecha:()=>deD('M0 34 L55 34 L55 8 L100 50 L55 92 L55 66 L0 66 Z'),
 escudo:()=>deD('M50 0 L92 14 L92 50 C92 76 72 92 50 100 C28 92 8 76 8 50 L8 14 Z',18),corona:()=>deD('M4 88 L4 24 L28 52 L50 8 L72 52 L96 24 L96 88 Z'),
 cruz:()=>deD('M35 0 H65 V35 H100 V65 H65 V100 H35 V65 H0 V35 H35 Z'),
 hexagono:()=>[reg(6)],triangulo:()=>[reg(3)],circulo:()=>[disco(.5)],aro:o=>[disco(.5,.5*(1-o.grosor))],
 engrane:o=>{const n=o.puntas,p=[];for(let i=0;i<n;i++)for(const [f,r] of [[-.27,.78],[-.17,1],[.17,1],[.27,.78]]){const a=(i+f)*2*Math.PI/n;p.push([Math.cos(a)*r,Math.sin(a)*r]);}const s=poli(...p);s.holes=disco(1,.34).holes;return [s];},
 trazo:o=>deD(o.d)};

// suaviza las curvas y deja filosas las esquinas (> 32°): sin esto el cromo se ve facetado
function suaviza(g){g=g.index?g.toNonIndexed():g;g.computeVertexNormals();const p=g.attributes.position,nn=g.attributes.normal,mapa=new Map(),N=p.count,lim=Math.cos(rad(32)),out=new Float32Array(N*3);
  const key=i=>Math.round(p.getX(i)*2e4)+','+Math.round(p.getY(i)*2e4)+','+Math.round(p.getZ(i)*2e4);
  const area=new Float32Array(N/3),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();for(let t=0;t<N/3;t++){a.fromBufferAttribute(p,t*3);b.fromBufferAttribute(p,t*3+1).sub(a);c.fromBufferAttribute(p,t*3+2).sub(a);area[t]=b.cross(c).length();}
  for(let i=0;i<N;i++){const k=key(i);let l=mapa.get(k);if(!l)mapa.set(k,l=[]);l.push(i);}
  for(const l of mapa.values())for(const i of l){const x=nn.getX(i),y=nn.getY(i),z=nn.getZ(i);let sx=0,sy=0,sz=0;for(const j of l){const u=nn.getX(j),v=nn.getY(j),w=nn.getZ(j);if(x*u+y*v+z*w>=lim){const s=area[j/3|0];sx+=u*s;sy+=v*s;sz+=w*s;}}
    const L=Math.hypot(sx,sy,sz)||1;out[i*3]=sx/L||x;out[i*3+1]=sy/L||y;out[i*3+2]=sz/L||z;}
  g.setAttribute('normal',new T.BufferAttribute(out,3));return g;}
function extruye(ss,o){const b=Math.min(o.bisel,o.prof*.49),tz=Math.max(o.prof-2*b,.001);const g=new T.ExtrudeGeometry(ss,{depth:tz,curveSegments:12,bevelEnabled:b>.001,bevelThickness:b,bevelSize:b,bevelOffset:-b*.6,bevelSegments:4});g.translate(0,0,-tz/2);return suaviza(g);}
function hazGeo(o){const S=48;switch(o.tipo){
  case 'texto':{const ss=formasTexto(o);if(!ss.length)throw new Error('esa letra no tiene esos símbolos');const b=caja2(ss);return extruye(ss.map(s=>muevePts(s,-b.x,-b.y,1)),o);}
  case 'caja':return new RoundedBoxGeometry(1,1,o.prof,5,Math.min(o.bisel,.49,o.prof*.49));
  case 'esfera':return new T.SphereGeometry(.5,64,40);
  case 'cilindro':{const r=.5,b=Math.min(o.bisel,.4),p=[V2(0,-.5)];for(let i=0;i<=6;i++){const a=i/6*Math.PI/2;p.push(V2(r-b+Math.sin(a)*b,-.5+b-Math.cos(a)*b));}for(let i=0;i<=6;i++){const a=i/6*Math.PI/2;p.push(V2(r-b+Math.cos(a)*b,.5-b+Math.sin(a)*b));}p.push(V2(0,.5));const g=new T.LatheGeometry(p,64);g.scale(1,1,o.prof);return suaviza(g);}
  case 'cono':return suaviza(new T.ConeGeometry(.5,1,64,1));
  case 'capsula':return new T.CapsuleGeometry(.25,.5,16,40);
  case 'dona':{const t=o.grosor*.25;return new T.TorusGeometry(.5-t,t,28,90);}
  case 'nudo':return new T.TorusKnotGeometry(.32,.105,220,28);
  case 'gema':{const p=[];const A=(r,y)=>Array.from({length:8},(_,i)=>new T.Vector3(Math.cos(i*Math.PI/4+(y>.3?Math.PI/8:0))*r,y,Math.sin(i*Math.PI/4+(y>.3?Math.PI/8:0))*r));const top=A(.34,.42),mid=A(.6,.16),bot=new T.Vector3(0,-.58,0),c=new T.Vector3(0,.42,0);
    for(let i=0;i<8;i++){const j=(i+1)%8;p.push(c,top[j],top[i],top[i],mid[j],mid[i],top[i],top[j],mid[j],mid[i],mid[j],bot);}
    const g=new T.BufferGeometry().setFromPoints(p);g.computeVertexNormals();return g;}
  case 'torno':return suaviza(new T.LatheGeometry(o.puntos.map(p=>V2(Math.max(p[0],0),p[1])),72));
  case 'tubo':{const c=new T.CatmullRomCurve3(o.puntos.map(p=>new T.Vector3(...p)),o.cerrado);return new T.TubeGeometry(c,Math.min(400,o.puntos.length*20),o.grosor,20,o.cerrado);}
  default:{const ss=centra(PLANAS[o.tipo](o));if(!ss.length)throw new Error('esa figura quedó vacía');return extruye(ss,o);}}}
const geos=new Map();
function geo(o){const {pos,rot,tam,material,color,color2,nombre,oculto,repite,...g}=o;const k=JSON.stringify(g)+(color2?color+color2:'');let x=geos.get(k);if(x){geos.delete(k);geos.set(k,x);return x;}
  x=hazGeo(o);if(color2){x.computeBoundingBox();const {min,max}=x.boundingBox,p=x.attributes.position,a=new T.Color(color),b=new T.Color(color2),c=new T.Color(),arr=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){c.lerpColors(a,b,(p.getY(i)-min.y)/(max.y-min.y||1));c.toArray(arr,i*3);}x.setAttribute('color',new T.BufferAttribute(arr,3));}
  geos.set(k,x);return x;}
const podaGeos=()=>{for(const [k,g] of geos){if(geos.size<=90)break;g.dispose();geos.delete(k);}};

// ---------- materiales ----------
function mat(o){const c=o.color2?'#ffffff':o.color,b={color:c,vertexColors:!!o.color2,side:o.tipo==='torno'?T.DoubleSide:T.FrontSide};switch(o.material){
  case 'mate':return new T.MeshStandardMaterial({...b,roughness:.92,metalness:0,envMapIntensity:.8});
  case 'metal':return new T.MeshStandardMaterial({...b,roughness:.34,metalness:1,envMapIntensity:1.25});
  case 'cromo':return new T.MeshStandardMaterial({...b,roughness:.045,metalness:1,envMapIntensity:1.35});
  case 'oro':return new T.MeshPhysicalMaterial({...b,roughness:.17,metalness:1,envMapIntensity:1.35,clearcoat:.4,clearcoatRoughness:.1});
  case 'vidrio':return new T.MeshPhysicalMaterial({...b,roughness:.03,metalness:0,transparent:true,opacity:.42,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:2.2,side:T.DoubleSide,depthWrite:false});
  case 'neon':return new T.MeshStandardMaterial({color:'#000000',roughness:.5,emissive:o.color2?o.color:c,emissiveIntensity:1.25});
  case 'goma':return new T.MeshPhysicalMaterial({...b,roughness:.45,metalness:0,sheen:1,sheenRoughness:.35,sheenColor:new T.Color(o.color).lerp(new T.Color('#fff'),.6),clearcoat:.35,clearcoatRoughness:.4});
  default:return new T.MeshPhysicalMaterial({...b,roughness:.28,metalness:0,clearcoat:1,clearcoatRoughness:.08});}}

// ---------- escena ----------
let R=null,esc3,cam,grupo,luces,sol,relleno,piso,envs={};
function inicia(){if(R)return;R=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});R.setPixelRatio(1);R.setClearColor(0,0);R.toneMapping=T.NeutralToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
  R.domElement.addEventListener('webglcontextlost',e=>e.preventDefault());R.domElement.addEventListener('webglcontextrestored',()=>{envs={};pideDibujo();});
  esc3=new T.Scene();cam=new T.PerspectiveCamera(26,1,.1,500);grupo=new T.Group();esc3.add(grupo);luces=new T.Group();esc3.add(luces);
  sol=new T.DirectionalLight('#fff',2);sol.castShadow=true;sol.shadow.mapSize.set(2048,2048);sol.shadow.radius=7;sol.shadow.bias=-.0004;sol.shadow.normalBias=.02;relleno=new T.DirectionalLight('#fff',1);luces.add(sol,sol.target,relleno,relleno.target);
  piso=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({opacity:.38}));piso.rotation.x=-Math.PI/2;piso.receiveShadow=true;esc3.add(piso);}
// cada luz es un cuartito con paneles que brillan: eso es lo que se refleja en el cromo y el vidrio
const PRE={estudio:{b:['#ffffff',2.2,'#c9ced6',1.05,'#6a7078',.5,'#2b2e33',.6],p:[['#ffffff',9,[0,6,1],[7,4]],['#ffffff',6,[-6,1.5,3],[2.2,6]],['#ffffff',4.5,[6,1,2],[1.4,6]],['#ffffff',2.2,[0,0,7],[5,1]],['#1a1c20',1,[0,-6,0],[9,9]]],sol:['#ffffff',2.1],rel:['#dfe8ff',.7]},
 neon:{b:['#7a3dff',1.6,'#c04aff',.62,'#1a0c2e',.6,'#ff1f7a',.5],p:[['#ff1f7a',11,[-6,1,2],[2,7]],['#19d8ff',11,[6,1,2],[2,7]],['#7a3dff',5,[0,6,-1],[7,3]],['#ffffff',2.5,[0,3.5,6],[4,.7]],['#ff1f7a',2,[2,-5,2],[4,3]]],sol:['#ff5fa8',1.8],rel:['#35dcff',2]},
 calida:{b:['#fff0d8',2.4,'#ffd9a6',1.15,'#8a5a38',.5,'#5a3218',.7],p:[['#ffdcb0',9,[-4,5,3],[5,4]],['#ff9a52',5,[6,1,1],[2,6]],['#fff3e0',4,[0,1,7],[4,1.2]],['#3a2418',1,[0,-6,0],[9,9]]],sol:['#ffd9a8',2.6],rel:['#ff9e66',.7]},
 dramatica:{b:['#aab4c4',.8,'#8d97a8',.34,'#0a0b0e',.4,'#050506',.5],p:[['#ffffff',14,[-6,3,1],[1.4,7]],['#cfe0ff',4,[5,4,-4],[2,5]],['#ffffff',1.6,[1,0,7],[3,.5]]],sol:['#ffffff',3.2],rel:['#a9c4ff',.25]}};
function env(k){if(envs[k])return envs[k];const P=PRE[k],s=new T.Scene();
  const dg=new T.SphereGeometry(20,48,32),dp=dg.attributes.position,dc=new Float32Array(dp.count*3),C=i=>new T.Color(P.b[i]).multiplyScalar(P.b[i+1]),[up,fr,bk,dn]=[C(0),C(2),C(4),C(6)],x=new T.Color();
  for(let i=0;i<dp.count;i++){const y=dp.getY(i)/20,z=dp.getZ(i)/20;x.copy(bk).lerp(fr,T.MathUtils.smoothstep(z,-.5,.7));x.lerp(y>0?up:dn,T.MathUtils.smoothstep(Math.abs(y),.02,.75));x.toArray(dc,i*3);}
  dg.setAttribute('color',new T.BufferAttribute(dc,3));s.add(new T.Mesh(dg,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
  for(const [c,i,p,t] of P.p){const m=new T.Mesh(new T.PlaneGeometry(...t),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(...p);m.lookAt(0,0,0);s.add(m);}
  const g=new T.PMREMGenerator(R);envs[k]=g.fromScene(s,.025).texture;g.dispose();s.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});return envs[k];}
let fallas=[];
function arma(e){inicia();fallas=[];for(const g of [...grupo.children]){g.traverse(m=>{if(m.isMesh)m.material.dispose();});grupo.remove(g);}
  e.objetos.forEach((o,i)=>{if(o.oculto)return;let g;try{g=geo(o);}catch(err){fallas.push((o.nombre||M.FORMAS[o.tipo])+': '+err.message);return;}
    const m=mat(o),G=new T.Group(),n=o.repite?.n||1;G.userData.i=i;G.position.set(...o.pos);G.rotation.set(...o.rot.map(rad));
    for(let k=0;k<n;k++){const x=new T.Mesh(g,m);x.scale.set(...o.tam);x.castShadow=x.receiveShadow=o.material!=='neon'&&o.material!=='vidrio';x.userData.neon=o.material==='neon'?(o.color2||o.color):null;
      if(n>1){if(o.repite.modo==='fila')x.position.x=(k-(n-1)/2)*o.repite.paso;else{const a=k/n*Math.PI*2;x.position.set(Math.sin(a)*o.repite.paso,Math.cos(a)*o.repite.paso,0);x.rotation.z=-a;}}G.add(x);}
    grupo.add(G);});
  grupo.updateMatrixWorld(true);podaGeos();
  esc3.environment=env(e.luz);esc3.environmentIntensity=.75*e.brillo;const P=PRE[e.luz];sol.color.set(P.sol[0]);sol.intensity=P.sol[1]*e.brillo;relleno.color.set(P.rel[0]);relleno.intensity=P.rel[1]*e.brillo;}
const caja=new T.Box3(),cen=new T.Vector3(),tam3=new T.Vector3(),pv=new T.Vector3();
// encuadra: la distancia justa para que las esquinas de cada pieza quepan (así lo largo y lo alto llenan bien el cuadro)
function encuadra(e,asp){caja.setFromObject(grupo);if(caja.isEmpty())caja.set(new T.Vector3(-1,-1,-1),new T.Vector3(1,1,1));caja.getCenter(cen);caja.getSize(tam3);const r=tam3.length()/2;
  const g=rad(e.camara.giro),a=rad(e.camara.alto);const dir=new T.Vector3(Math.sin(g)*Math.cos(a),Math.sin(a),Math.cos(g)*Math.cos(a));cam.aspect=asp;cam.position.copy(dir);cam.up.set(0,1,0);cam.lookAt(0,0,0);cam.updateMatrixWorld();
  const inv=cam.quaternion.clone().invert(),th=Math.tan(rad(cam.fov/2)),b=new T.Box3();let d=.5;const u=[];
  for(const G of grupo.children)for(const m of G.children){if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();b.copy(m.geometry.boundingBox);for(let i=0;i<8;i++){pv.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(m.matrixWorld).sub(cen).applyQuaternion(inv);u.push(pv.clone());}}
  let x0=1/0,x1=-1/0,y0=1/0,y1=-1/0;for(const p of u){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y);}
  const off=u.length?new T.Vector3((x0+x1)/2,(y0+y1)/2,0):new T.Vector3();for(const p of u){d=Math.max(d,p.z+Math.abs(p.x-off.x)/(th*asp),p.z+Math.abs(p.y-off.y)/th);}
  d*=1.16/e.camara.zoom;const mira=cen.clone().add(off.applyQuaternion(cam.quaternion));cam.position.copy(mira).addScaledVector(dir,d);cam.near=Math.max(.01,d-r*2.5);cam.far=d+r*6+10;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  sol.target.position.copy(cen);sol.position.copy(cen).add(new T.Vector3(-.45,1.15,.8).normalize().multiplyScalar(r*3+1));relleno.target.position.copy(cen);relleno.position.copy(cen).add(new T.Vector3(1,.2,.6).multiplyScalar(r*2+1));
  const q=sol.shadow.camera,s=r*1.35+.2;q.left=q.bottom=-s;q.right=q.top=s;q.near=.01;q.far=r*7+3;q.updateProjectionMatrix();
  piso.visible=e.sombra;piso.position.set(cen.x,caja.min.y-.002,cen.z);piso.scale.setScalar(r*10+2);}
const tapa=new T.MeshBasicMaterial({color:0,opacity:0,transparent:true,blending:T.NoBlending});
const lienzoB=document.createElement('canvas');
function dibuja(e,cv,w,h){R.setSize(w,h,false);cv.width=w;cv.height=h;const x=cv.getContext('2d');
  if(e.fondo.tipo==='color'){x.fillStyle=e.fondo.c1;x.fillRect(0,0,w,h);}else if(e.fondo.tipo==='degradado'){const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,e.fondo.c1);g.addColorStop(1,e.fondo.c2);x.fillStyle=g;x.fillRect(0,0,w,h);}
  if(!grupo.children.length)return cv;encuadra(e,w/h);R.render(esc3,cam);x.drawImage(R.domElement,0,0);
  // resplandor del neón: se dibuja solo lo que brilla (lo demás tapa), se desenfoca y se suma. También sale en el PNG transparente
  const ms=grupo.children.flatMap(g=>g.children);if(ms.some(m=>m.userData.neon)&&'filter' in x){const ant=ms.map(m=>m.material),pv0=piso.visible,ev=esc3.environment;piso.visible=false;
    const k=Math.min(1,1024/Math.max(w,h)),bw=Math.max(1,Math.round(w*k)),bh=Math.max(1,Math.round(h*k)),tmp=[];ms.forEach(m=>{if(m.userData.neon){const c=new T.MeshBasicMaterial({color:m.userData.neon,toneMapped:false});tmp.push(c);m.material=c;}else if(!m.material.transparent)m.material=tapa;else m.visible=false;});
    R.setSize(bw,bh,false);R.render(esc3,cam);lienzoB.width=bw;lienzoB.height=bh;lienzoB.getContext('2d').drawImage(R.domElement,0,0);
    ms.forEach((m,i)=>{m.material=ant[i];m.visible=true;});tmp.forEach(c=>c.dispose());piso.visible=pv0;esc3.environment=ev;
    x.save();x.globalCompositeOperation='lighter';const u=Math.max(w,h);for(const [r,a] of [[.006,.55],[.02,.5],[.055,.45]]){x.filter=`blur(${r*u}px)`;x.globalAlpha=a;x.drawImage(lienzoB,0,0,w,h);}x.restore();}
  return cv;}
const medidas=(e,lado)=>{const [a,b]=M.FORMATOS[e.formato],k=lado/Math.max(a,b);return [Math.round(a*k),Math.round(b*k)];};
// una foto de cualquier escena, sin tocar la que está en pantalla
export async function foto(e,lado=640){e=M.limpia(e);await cargaFuentes(e);arma(e);const mal=fallas.slice();inicia();const mx=Math.min(R.capabilities.maxTextureSize,R.getContext().getParameter(R.getContext().MAX_RENDERBUFFER_SIZE),lado);const nuevo=()=>document.createElement('canvas');let c;
  if(mx<1500){const g=dibuja(e,nuevo(),...medidas(e,mx*2));c=nuevo();[c.width,c.height]=medidas(e,mx);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(g,0,0,c.width,c.height);}   // chica: al doble y reducida, para que la orilla salga limpia
  else c=dibuja(e,nuevo(),...medidas(e,mx));
  sucio=true;pideDibujo();if(mal.length&&mal.length===e.objetos.filter(o=>!o.oculto).length)throw new Error(mal[0]);return c;}
export async function png(e,lado){const c=await foto(e,lado);return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('la imagen salió vacía')),'image/png'));}
async function soloPiezas(e){e=M.limpia(e);await cargaFuentes(e);arma(e);const g=grupo.clone(true);g.traverse(m=>{if(m.isMesh)m.material=m.material.clone();});sucio=true;pideDibujo();return g;}
export async function glb(e){const {GLTFExporter}=await import('./vendor/diseno/GLTFExporter.js');const g=await soloPiezas(e);g.name=e.nombre;return new Blob([await new GLTFExporter().parseAsync(g,{binary:true})],{type:'model/gltf-binary'});}
// STL: lo más largo mide 10 cm y queda parado (Z hacia arriba), como lo esperan los programas de impresión
export async function stl(e){const {STLExporter}=await import('./vendor/diseno/STLExporter.js');const g=await soloPiezas(e),r=new T.Group();r.add(g);const b=new T.Box3().setFromObject(g),s=b.getSize(new T.Vector3());r.scale.setScalar(100/Math.max(s.x,s.y,s.z));r.rotation.x=Math.PI/2;r.updateMatrixWorld(true);return new Blob([new STLExporter().parse(r,{binary:true})],{type:'model/stl'});}
// SVG → una pieza por color, en su lugar
export function deSVG(txt,nombre){const ds=new SVGLoader().parse(txt),porColor=new Map();let sinRelleno=0;
  for(const p of ds.paths){const st=p.userData?.style||{};if(st.fill==='none'||st.fillOpacity===0||st.opacity===0){sinRelleno++;continue;}const ss=aFormas(p,32);if(!ss.length)continue;const c='#'+p.color.getHexString();if(!porColor.has(c))porColor.set(c,[]);porColor.get(c).push(...ss);}
  const todo=[...porColor.values()].flat();if(!todo.length)throw new Error(sinRelleno?'ese SVG solo tiene líneas sin relleno; conviértelas a contornos y vuelve a intentarlo':'no encontré figuras en ese SVG');
  const B=caja2(todo),K=2.4/Math.max(B.w,B.h),tol=Math.max(B.w,B.h)*.0005;const objetos=[];let i=0;
  for(const [color,ss] of porColor){const b=caja2(ss),e=escalaDe(b),f=q=>{const v=q.map(p=>[((p.x-b.x)*e).toFixed(3),(-(p.y-b.y)*e).toFixed(3)]);const w=v.filter((p,j)=>!j||p[0]!==v[j-1][0]||p[1]!==v[j-1][1]);return w.length>2?'M'+w.map(p=>p.join(' ')).join('L')+'Z':'';};
    const d=ss.map(s=>f(adelgaza(s.getPoints(12),tol))+s.holes.map(h=>f(adelgaza(h.getPoints(12),tol))).join('')).join('');objetos.push({tipo:'trazo',nombre:'Logo '+color,d,color,pos:[(b.x-B.x)*K,(b.y-B.y)*K,i*.012],tam:[K/e,K/e,1],prof:.3,bisel:.02});i++;}
  const largo=objetos.filter(o=>o.d.length>60000).length;const e=M.limpia({nombre:nombre||'Logo',objetos});if(!e.objetos.length)throw new Error('ese SVG es demasiado detallado; simplifícalo');
  return {e,aviso:[sinRelleno?sinRelleno+' línea(s) sin relleno no entraron':'',largo||objetos.length>e.objetos.length?(objetos.length-e.objetos.length)+' pieza(s) muy detalladas no entraron':''].filter(Boolean).join(' · ')};}

// ================= PESTAÑA DISEÑO =================
const css=document.createElement('style');css.textContent=`#vDiseno{padding:14px 18px}.di{display:grid;grid-template-columns:250px minmax(0,1fr) 262px;gap:16px;height:100%;min-height:520px;font:13px/1.45 var(--mono);color:#ffd9dc}
.di>*{min-width:0;min-height:0}.di .col{overflow:auto;display:flex;flex-direction:column;gap:12px;padding-right:2px}.di h2{font:700 26px/1 var(--sans);letter-spacing:.14em;color:var(--hr,#ff4d5e);margin:0}
.di h3{font:600 13px/1.2 var(--sans);letter-spacing:.06em;color:var(--hr,#ff4d5e);margin:0 0 7px}.di .bx{background:#0f0b0e;border:1px solid #3b1418;padding:11px 12px}.di .mut{color:#c07880;font-size:12px;margin:0}
.di textarea,.di input[type=text],.di select{width:100%;box-sizing:border-box;background:#0a0709;border:1px solid #3b1418;color:#fff;font:13px/1.4 var(--mono);padding:7px;outline:0}.di textarea{resize:vertical;min-height:64px}
.di :is(textarea,input,select,button):focus-visible{outline:2px solid #5ef6ff;outline-offset:1px}
.di button{background:#1a0e12;border:1px solid #ff4d5e77;color:#ffd9dc;font:12px var(--mono);padding:7px 10px;cursor:pointer}.di button:hover:not(:disabled){border-color:#5ef6ff;color:#fff}.di button:disabled{opacity:.4;cursor:default}.di button.c{border-color:#5ef6ff;color:#5ef6ff}.di button.on{background:#5ef6ff;color:#061014;border-color:#5ef6ff}
.di .fl{display:flex;flex-wrap:wrap;gap:6px}.di .ob{display:flex;gap:4px;margin-bottom:4px}.di .ob button:first-child{flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.di .ob.off button:first-child{opacity:.45}
.di .med{display:flex;flex-direction:column;gap:10px}.di .lz{flex:1;min-height:0;display:grid;place-items:center;position:relative;overflow:hidden}.di canvas{max-width:100%;max-height:100%;cursor:grab;touch-action:none;background:repeating-conic-gradient(#1d171b 0 25%,#141014 0 50%) 0 0/22px 22px}.di canvas:active{cursor:grabbing}
.di .av{min-height:18px;color:#ffd9dc;font-size:12.5px}.di .rw{display:grid;grid-template-columns:78px minmax(0,1fr) 44px;gap:8px;align-items:center;margin:5px 0;font-size:12px}.di .rw.s{grid-template-columns:78px minmax(0,1fr)}.di .rw output{text-align:right;color:#5ef6ff}
.di input[type=range]{width:100%;accent-color:#ff4d5e}.di input[type=color]{width:100%;height:28px;padding:0;border:1px solid #3b1418;background:none;cursor:pointer}.di .gu{display:grid;grid-template-columns:1fr 1fr;gap:6px}.di .gu div{position:relative}.di .gu .a{padding:0;width:100%;aspect-ratio:1;background:#120e11 center/contain no-repeat;font-size:0}.di .gu .x{position:absolute;top:2px;right:2px;padding:1px 6px}
@media (max-width:1100px){.di{grid-template-columns:220px minmax(0,1fr)}.di .der{grid-column:1/-1}}@media (max-width:760px){.di{grid-template-columns:minmax(0,1fr);height:auto}.di .med{order:-1}.di .lz{height:62vw;min-height:260px;flex:none}}`;document.head.appendChild(css);
const EJ=[['Letras en cromo',{nombre:'CAPRI',luz:'neon',objetos:[{tipo:'texto',texto:'CAPRI',fuente:'orbitron',material:'cromo',prof:.45,bisel:.05}]}],
 ['Letrero de neón',{nombre:'Night City',luz:'neon',fondo:{tipo:'degradado',c1:'#12060f',c2:'#2a0a24'},camara:{giro:-16,alto:4},objetos:[{tipo:'texto',texto:'Night\nCity',fuente:'pacifico',material:'neon',color:'#ff2f8f',prof:.12,bisel:.04},{tipo:'aro',pos:[0,0,-.35],tam:[4.9,4.9,1],grosor:.05,prof:.12,bisel:.04,material:'neon',color:'#22e0ff'}]}],
 ['Medalla de oro',{nombre:'Medalla',luz:'calida',objetos:[{tipo:'circulo',material:'oro',tam:[3,3,1],prof:.3,bisel:.07},{tipo:'aro',material:'oro',tam:[2.75,2.75,1],pos:[0,0,.17],grosor:.09,prof:.12,bisel:.03},{tipo:'estrella',material:'plastico',color:'#c1121f',tam:[1.5,1.5,1],pos:[0,.03,.24],prof:.22,bisel:.05}]}],
 ['Ícono de app',{nombre:'Ícono',objetos:[{tipo:'caja',tam:[2.6,2.6,1],prof:.5,bisel:.22,color:'#5b1fd6',color2:'#ff2f7d'},{tipo:'rayo',tam:1.6,pos:[0,0,.42],prof:.28,bisel:.06,color:'#ffffff',material:'goma'}]}]];
let el=null,cv=null,sel=-1,sucio=true,raf=0,edAntes=null;
const E=()=>D.escena,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const visible=()=>el&&el.isConnected&&window.hudView?.()==='diseno';
const aviso=t=>{const a=el?.querySelector('#diAv');if(a)a.textContent=t||'';};
function pideDibujo(){if(raf||!visible())return;raf=requestAnimationFrame(()=>{raf=0;pinta3d();});}
let cargando=false;
async function pinta3d(){if(!visible()||cargando)return;const e=E();if(sucio){cargando=true;try{await cargaFuentes(e);}catch(err){aviso('No pude cargar la letra: '+err.message);cargando=false;return;}cargando=false;if(!visible())return;sucio=false;arma(E());if(fallas.length)aviso('No pude dibujar '+fallas.join('; ')+'.');}
  const L=el.querySelector('.lz').getBoundingClientRect(),[a,b]=M.FORMATOS[E().formato],k=Math.min(L.width/a,L.height/b),dpr=Math.min(devicePixelRatio||1,2);if(k<=0)return;
  cv.style.width=Math.floor(a*k)+'px';cv.style.height=Math.floor(b*k)+'px';dibuja(E(),cv,Math.max(2,Math.floor(a*k*dpr)),Math.max(2,Math.floor(b*k*dpr)));}
const rango=(k,n,v,a,b,p,u='')=>`<label class="rw"><span>${n}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${p}" value="${v}"><output>${+(+v).toFixed(2)}${u}</output></label>`;
const lista=(k,n,ops,v)=>`<label class="rw s"><span>${n}</span><select data-k="${k}">${Object.entries(ops).map(([a,b])=>`<option value="${a}"${a===v?' selected':''}>${h(b)}</option>`).join('')}</select></label>`;
const color=(k,n,v)=>`<label class="rw s"><span>${n}</span><input type="color" data-k="${k}" value="${v}"></label>`;
const nomObj=o=>o.nombre||(o.tipo==='texto'?'«'+o.texto.replace(/\n/g,' ')+'»':M.FORMAS[o.tipo]);
function paneles(){if(!el)return;const e=E();if(sel>=e.objetos.length)sel=-1;const o=e.objetos[sel];
  el.querySelector('#diObs').innerHTML=e.objetos.map((x,i)=>`<div class="ob${x.oculto?' off':''}"><button data-s="${i}" class="${i===sel?'c':''}" aria-pressed="${i===sel}">${h(nomObj(x))}</button><button data-ver="${i}" title="${x.oculto?'Mostrar':'Ocultar'}" aria-label="${x.oculto?'Mostrar':'Ocultar'} ${h(nomObj(x))}">${x.oculto?'○':'●'}</button><button data-del="${i}" title="Quitar" aria-label="Quitar ${h(nomObj(x))}">✕</button></div>`).join('')||'<p class="mut">Todavía no hay nada. Pídeselo a Capri, agrega una pieza o abre un ejemplo.</p>';
  el.querySelector('#diGu').innerHTML=D.guardados.map(g=>`<div><button class="a" data-g="${h(g.id)}" title="${h(g.escena?.nombre)}" aria-label="Abrir ${h(g.escena?.nombre)}">${h(g.escena?.nombre)}</button><button class="x" data-gx="${h(g.id)}" aria-label="Borrar ${h(g.escena?.nombre)}">✕</button></div>`).join('')||'<p class="mut" style="grid-column:1/-1">Lo que guardes aquí lo puedes volver a abrir y cambiar.</p>';
  D.guardados.forEach(g=>{const b=[...el.querySelectorAll('[data-g]')].find(x=>x.dataset.g===g.id);if(b&&/^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(g.mini))b.style.backgroundImage=`url(${g.mini})`;});
  el.querySelector('#diPz').innerHTML=o?`<h3>${h(nomObj(o))}</h3>${o.tipo==='texto'?`<textarea data-k="o.texto" aria-label="Texto" maxlength="120" style="min-height:44px">${h(o.texto)}</textarea>${lista('o.fuente','Letra',M.FUENTES,o.fuente)}`:''}
   ${lista('o.material','Material',M.MATERIALES,o.material)}${color('o.color','Color',o.color)}<label class="rw s"><span>Degradado</span><span><input type="checkbox" data-k="o.deg"${o.color2?' checked':''}> hacia otro color</span></label>${o.color2?color('o.color2','Arriba',o.color2):''}
   ${rango('o.tam','Tamaño',Math.max(...o.tam),.1,6,.05)}${o.prof!=null?rango('o.prof','Grosor',o.prof,.02,2,.01):''}${o.bisel!=null?rango('o.bisel','Orilla',o.bisel,0,.3,.005):''}${o.grosor!=null?rango('o.grosor','Ancho',o.grosor,.01,.95,.01):''}${o.puntas!=null?rango('o.puntas','Puntas',o.puntas,3,24,1):''}
   ${rango('o.pos.0','Izq / der',o.pos[0],-6,6,.05)}${rango('o.pos.1','Abajo / arriba',o.pos[1],-6,6,.05)}${rango('o.pos.2','Atrás / frente',o.pos[2],-4,4,.05)}
   ${rango('o.rot.0','Inclinar',o.rot[0],-180,180,1,'°')}${rango('o.rot.1','Girar',o.rot[1],-180,180,1,'°')}${rango('o.rot.2','Ladear',o.rot[2],-180,180,1,'°')}<div class="fl"><button data-a="dup">Duplicar</button></div>`:'<h3>Pieza</h3><p class="mut">Toca una pieza en la imagen o en la lista para cambiarle color, material, tamaño y posición.</p>';
  el.querySelector('#diEs').innerHTML=`<h3>Fondo y luz</h3>${lista('e.fondo','Fondo',{transparente:'Transparente',color:'Color',degradado:'Degradado'},e.fondo.tipo)}${e.fondo.tipo!=='transparente'?color('e.c1',e.fondo.tipo==='color'?'Color':'Arriba',e.fondo.c1):''}${e.fondo.tipo==='degradado'?color('e.c2','Abajo',e.fondo.c2):''}
   ${lista('e.luz','Luz',M.LUCES,e.luz)}${rango('e.brillo','Intensidad',e.brillo,.2,3,.05)}<label class="rw s"><span>Sombra</span><span><input type="checkbox" data-k="e.sombra"${e.sombra?' checked':''}> en el piso</span></label>
   ${lista('e.formato','Formato',{'1:1':'Cuadrado 1:1','16:9':'Horizontal 16:9','9:16':'Historia 9:16','4:5':'Publicación 4:5','3:1':'Banner 3:1'},e.formato)}`;
  el.querySelector('#diAt').disabled=!D.hayAtras;el.querySelector('#diAd').disabled=!D.hayAdelante;for(const b of el.querySelectorAll('[data-out]'))b.disabled=!e.objetos.length;}
// aplica un control a la escena; devuelve true si hay que volver a pintar los paneles
function aplica(k,t){const e=E(),v=t.type==='checkbox'?t.checked:t.type==='range'?+t.value:t.value,o=e.objetos[sel],p=k.split('.');
  if(p[0]==='o'){if(!o)return;if(p[1]==='texto'){if(v.trim())o.texto=v;}else if(p[1]==='deg'){o.color2=v?'#ffffff':null;return true;}
    else if(p[1]==='tam'){const m=Math.max(...o.tam);o.tam=o.tam.map(x=>x*v/m);}else if(p[2]!=null)o[p[1]][+p[2]]=v;
    else if(p[1]==='material'){const s=M.objeto({tipo:'esfera',material:v}).color,ant=M.objeto({tipo:'esfera',material:o.material}).color;if(v==='oro'||v==='cromo'){o.color=s;o.color2=null;}else if((o.material==='oro'||o.material==='cromo')&&o.color===ant)o.color=s;o.material=v;return true;}else o[p[1]]=v;}
  else if(k==='e.fondo'){e.fondo.tipo=v;return true;}else if(k==='e.c1'||k==='e.c2')e.fondo[p[1]]=v;else e[p[1]]=v;}
async function ocupa(txt,f){aviso(txt);try{const r=await f();aviso(typeof r==='string'?r:'');}catch(e){aviso('No pude: '+e.message);log('diseño 3D: '+e.message,'w');}}
async function pide(){const q=el.querySelector('#diQ'),b=el.querySelector('#diGo'),t=q.value.trim();if(!t||b.disabled)return;b.disabled=true;b.textContent='Modelando…';aviso('Capri lo está armando…');
  try{const r=await D.pide(t);aviso(r.msj);if(r.ok)q.value='';}catch(e){aviso('No pude: '+e.message);}finally{b.disabled=false;b.textContent='Hazlo';}}
const agrega=o=>{const e=JSON.parse(JSON.stringify(E()));e.objetos.push(o);if(e.objetos.length>40)return aviso('Ya son 40 piezas, es el máximo.');sel=e.objetos.length-1;D.pon(e);};
function eventos(){
  el.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const d=b.dataset,e=E();
    if(d.s!=null){sel=+d.s===sel?-1:+d.s;return paneles();}
    if(d.ver!=null||d.del!=null){const c=JSON.parse(JSON.stringify(e)),i=+(d.ver??d.del);if(d.ver!=null)c.objetos[i].oculto=!c.objetos[i].oculto;else{c.objetos.splice(i,1);sel=sel===i?-1:sel>i?sel-1:sel;}return D.pon(c);}
    if(d.g){const g=D.guardados.find(x=>x.id===d.g);if(g){sel=-1;D.pon(g.escena);}return;}
    if(d.gx){const g=D.guardados.find(x=>x.id===d.gx);if(g&&confirm('¿Borrar «'+g.escena.nombre+'» de tus guardados?'))D.borraGuardado(d.gx);return;}
    if(d.ej!=null){sel=-1;return D.pon(EJ[+d.ej][1]);}
    if(d.cam){const [g,a]=d.cam.split(',').map(Number),c=JSON.parse(JSON.stringify(e));c.camara={giro:g,alto:a,zoom:1};return D.pon(c);}
    if(d.out){const n=e.nombre;if(d.out==='png')return ocupa('Sacando la imagen…',async()=>{D.baja(await png(e,+el.querySelector('#diPx').value),'png');return '«'+n+'» se guardó en Descargas.';});
      if(d.out==='glb')return ocupa('Armando el modelo…',async()=>{D.baja(await glb(e),'glb');return 'Modelo GLB en Descargas. Ábrelo en Blender o súbelo a una página.';});
      if(d.out==='stl')return ocupa('Armando el STL…',async()=>{D.baja(await stl(e),'stl');return 'STL en Descargas: el lado más largo mide 10 cm.';});
      if(d.out==='copia')return ocupa('Copiando…',async()=>{await navigator.clipboard.write([new ClipboardItem({'image/png':await png(e,2048)})]);return 'Imagen copiada. Pégala donde quieras.';});
      if(d.out==='guarda')return ocupa('Guardando…',async()=>{const c=await foto(e,150);return D.guardar(c.toDataURL('image/webp',.8))?'Guardado en Capri.':'Ya no cabe: borra algún guardado.';});}
    switch(b.id){case 'diGo':return pide();case 'diAt':return D.deshacer();case 'diAd':return D.rehacer();case 'diNu':sel=-1;return D.pon({});case 'diSv':return el.querySelector('#diSf').click();
      case 'diTx':return agrega({tipo:'texto',texto:'TEXTO',pos:[0,E().objetos.length?-1.4:0,0]});}
    if(d.a==='dup'&&e.objetos[sel]){const o=JSON.parse(JSON.stringify(e.objetos[sel]));o.pos[0]+=.6;agrega(o);}});
  el.addEventListener('input',ev=>{const k=ev.target.dataset?.k;if(!k||ev.target.tagName==='SELECT'||ev.target.type==='checkbox')return;edAntes=edAntes||JSON.parse(JSON.stringify(E()));aplica(k,ev.target);const out=ev.target.parentNode.querySelector('output');if(out)out.textContent=ev.target.value+(k.startsWith('o.rot')?'°':'');sucio=true;pideDibujo();});
  el.addEventListener('change',ev=>{const t=ev.target;if(t.id==='diMas'){if(t.value)agrega({tipo:t.value,pos:[0,0,E().objetos.length?.6:0]});t.value='';return;}
    if(t.id==='diSf'){const f=t.files[0];t.value='';if(f)importa(f);return;}
    const k=t.dataset?.k;if(!k)return;const a=edAntes||JSON.parse(JSON.stringify(E()));edAntes=null;aplica(k,t);D.pon(E(),a);});
  el.querySelector('#diQ').addEventListener('keydown',ev=>{if(ev.key==='Enter'&&!ev.shiftKey){ev.preventDefault();pide();}});
  el.addEventListener('keydown',ev=>{if((ev.ctrlKey||ev.metaKey)&&/^[zy]$/i.test(ev.key)&&!ev.target.matches('textarea,input[type=text]')){ev.preventDefault();(/y/i.test(ev.key)||ev.shiftKey)?D.rehacer():D.deshacer();}});
  // arrastrar gira; Mayús o botón derecho mueve la pieza elegida; rueda o dos dedos acercan; tocar elige
  const pts=new Map();let ini=null,movio=0,pin=0;
  cv.addEventListener('contextmenu',ev=>ev.preventDefault());
  cv.addEventListener('pointerdown',ev=>{cv.setPointerCapture(ev.pointerId);pts.set(ev.pointerId,[ev.clientX,ev.clientY]);if(pts.size===1){movio=0;ini={antes:JSON.parse(JSON.stringify(E())),mueve:(ev.shiftKey||ev.button===2)&&!!E().objetos[sel]};}pin=0;});
  cv.addEventListener('pointermove',ev=>{const p=pts.get(ev.pointerId);if(!p||!ini)return;const dx=ev.clientX-p[0],dy=ev.clientY-p[1];p[0]=ev.clientX;p[1]=ev.clientY;const c=E().camara;
    if(pts.size===2){const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pin)c.zoom=Math.min(6,Math.max(.2,c.zoom*d/pin));pin=d;movio=99;return pideDibujo();}
    movio+=Math.abs(dx)+Math.abs(dy);if(movio<4)return;
    if(ini.mueve){const o=E().objetos[sel],alto=cv.clientHeight,k=2*Math.tan(rad(cam.fov/2))*cam.position.distanceTo(cen)/alto,v=new T.Vector3(dx*k,-dy*k,0).applyQuaternion(cam.quaternion);o.pos=[o.pos[0]+v.x,o.pos[1]+v.y,o.pos[2]+v.z];sucio=true;}
    else{c.giro=((c.giro-dx*.4+540)%360)-180;c.alto=Math.min(85,Math.max(-85,c.alto+dy*.4));}pideDibujo();});
  const fin=ev=>{if(!pts.delete(ev.pointerId)||pts.size||!ini)return;const i=ini;ini=null;if(movio>=4)return D.pon(E(),i.antes);
    if(ev.type!=='pointerup')return;const r=cv.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(V2((ev.clientX-r.left)/r.width*2-1,1-(ev.clientY-r.top)/r.height*2),cam);const q=rc.intersectObjects(grupo.children,true)[0];sel=q?q.object.parent.userData.i:-1;paneles();};
  cv.addEventListener('pointerup',fin);cv.addEventListener('pointercancel',fin);
  let rt=0,ra=null;cv.addEventListener('wheel',ev=>{ev.preventDefault();ra=ra||JSON.parse(JSON.stringify(E()));const c=E().camara;c.zoom=Math.min(6,Math.max(.2,c.zoom*Math.exp(-ev.deltaY*.0012)));pideDibujo();clearTimeout(rt);rt=setTimeout(()=>{D.pon(E(),ra);ra=null;},350);},{passive:false});
  const lz=el.querySelector('.lz');lz.addEventListener('dragover',ev=>ev.preventDefault());lz.addEventListener('drop',ev=>{ev.preventDefault();ev.stopPropagation();const f=ev.dataTransfer.files[0];if(f)importa(f);});
  new ResizeObserver(pideDibujo).observe(lz);}
const importa=f=>ocupa('Leyendo tu logo…',async()=>{if(!/svg/i.test(f.type+f.name))throw new Error('por ahora solo abro logos en SVG');if(f.size>3e6)throw new Error('ese archivo es muy pesado (máximo 3 MB)');const {e,aviso:a}=deSVG(await f.text(),f.name.replace(/\.svg$/i,''));sel=-1;D.pon(e);return 'Tu logo ya está en 3D.'+(a?' Ojo: '+a+'.':'');});
export function monta(donde){if(el!==donde||!cv){el=donde;
  el.innerHTML=`<div class="di"><div class="col"><h2>DISEÑO 3D</h2><div class="bx"><h3>Pídeselo a Capri</h3><textarea id="diQ" aria-label="Qué quieres" placeholder="letras KIGA en oro con fondo negro… o un cambio: más gruesas"></textarea><div class="fl" style="margin-top:8px"><button class="c" id="diGo">Hazlo</button></div></div>
   <div class="bx"><h3>Piezas</h3><div id="diObs"></div><div class="fl" style="margin-top:8px"><button id="diTx">+ Texto</button><button id="diSv" title="Convierte un logo en SVG a 3D">Abrir logo SVG</button><input type="file" id="diSf" accept=".svg,image/svg+xml" hidden></div><select id="diMas" aria-label="Agregar una figura" style="margin-top:6px"><option value="">+ Agregar figura…</option>${Object.entries(M.FORMAS).filter(([k])=>!['texto','trazo','torno','tubo'].includes(k)).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></div>
   <div class="bx"><h3>Ejemplos</h3><div class="fl">${EJ.map(([n],i)=>`<button data-ej="${i}">${n}</button>`).join('')}</div></div>
   <div class="bx"><h3>Guardados</h3><div class="gu" id="diGu"></div></div></div>
   <div class="med"><div class="fl"><button id="diAt" title="Ctrl+Z">Deshacer</button><button id="diAd" title="Ctrl+Y">Rehacer</button><button data-cam="0,0">Frente</button><button data-cam="-22,10">Tres cuartos</button><button data-cam="-25,50">Arriba</button><button id="diNu">Empezar de cero</button></div>
   <div class="lz"><canvas id="diCv" role="img" aria-label="Vista del diseño 3D"></canvas></div><div class="av" id="diAv" role="status"></div><p class="mut">Arrastra para girar · rueda para acercar · toca una pieza para elegirla · Mayús + arrastrar la mueve</p></div>
   <div class="col der"><div class="bx"><h3>Guardar</h3><label class="rw s"><span>Imagen</span><select id="diPx"><option value="1080">1080 px</option><option value="2048" selected>2048 px</option><option value="4096">4096 px</option></select></label>
   <div class="fl"><button class="c" data-out="png">Guardar PNG</button><button data-out="copia">Copiar</button><button data-out="guarda" title="Para volver a abrirlo y cambiarlo">Guardar en Capri</button><button data-out="glb" title="Modelo para Blender o la web">Modelo GLB</button><button data-out="stl" title="Modelo para imprimir en 3D">STL</button></div></div><div class="bx" id="diPz"></div><div class="bx" id="diEs"></div></div></div>`;
  cv=el.querySelector('#diCv');eventos();}
  sucio=true;paneles();pideDibujo();}
addEventListener('diseno:cambio',()=>{sucio=true;if(el){paneles();pideDibujo();}});

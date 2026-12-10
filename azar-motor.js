// ================= 2.35: MOTOR DE AZAR (sin IA, exacto) =================
// Kiga quiere que Capri sea buena «prediciendo» cartas, apuestas y videojuegos. El azar no se adivina: nadie sabe qué
// carta sale. Lo que sí se puede es saber EXACTAMENTE qué tan probable es cada cosa, cuándo una apuesta vale la pena
// (valor esperado), cuál es la mejor jugada (estrategia básica) y cuántos intentos te va a costar un drop o un gacha.
// Este archivo es solo matemáticas (sin pantalla): lo usan la pestaña AZAR y el chat (azar.js), y se prueba en Node.
// Nada de trampas: no lee memoria de juegos, no cuenta cartas en línea, no toca servidores. Solo cuentas.
(function(raiz){
'use strict';
const A={};

// ---------- básicos ----------
const lnF=[0];for(let i=1;i<=2000;i++)lnF[i]=lnF[i-1]+Math.log(i);
const lnC=(n,k)=>k<0||k>n?-Infinity:lnF[n]-lnF[k]-lnF[n-k];
A.comb=(n,k)=>{if(k<0||k>n)return 0;if(n<=60){let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return Math.round(r);}return Math.exp(lnC(n,k));};
A.binom=(n,k,p)=>k<0||k>n?0:p<=0?(k===0?1:0):p>=1?(k===n?1:0):Math.exp(lnC(n,k)+k*Math.log(p)+(n-k)*Math.log(1-p));
A.pct=(p,d)=>{if(!isFinite(p))return '—';const x=p*100;if(d==null)d=x===0||x===100?0:x<0.01?4:x<1?3:x<10?2:1;const t=x.toFixed(d);return (t.includes('.')?t.replace(/\.?0+$/,''):t)+'%';};
A.unoEn=p=>{if(p<=0)return 'nunca';if(p>=1)return 'siempre';const n=1/p;return '1 de cada '+(n<10?n.toFixed(1).replace(/\.0$/,''):Math.round(n).toLocaleString('es-MX'));};

// ---------- drops / loot (intentos independientes) ----------
// p = probabilidad por intento, n = intentos
A.alMenosUno=(p,n)=>1-Math.pow(1-p,n);
A.alMenosK=(p,n,k)=>{let s=0;for(let i=0;i<k;i++)s+=A.binom(n,i,p);return Math.max(0,1-s);};
A.intentosPara=(p,conf)=>p<=0?Infinity:p>=1?1:Math.ceil(Math.log(1-conf)/Math.log(1-p));
A.drop=(p,n,k=1)=>{const r={p,n,k,prob:k===1?A.alMenosUno(p,n):A.alMenosK(p,n,k),esperados:p*n,promedio:1/p,
  mediana:A.intentosPara(p,.5),p90:A.intentosPara(p,.9),p99:A.intentosPara(p,.99)};
  // «llevo n y no sale»: qué tan mala suerte es (porcentaje de jugadores que siguen sin él a estas alturas)
  r.malaSuerte=Math.pow(1-p,n);return r;};

// ---------- dados / tiradas ----------
// NdS + mod. Devuelve distribución exacta {suma: prob}
A.dados=(N,S,mod=0)=>{let d=new Map([[0,1]]);for(let i=0;i<N;i++){const nd=new Map();for(const [s,pr] of d)for(let f=1;f<=S;f++)nd.set(s+f,(nd.get(s+f)||0)+pr/S);d=nd;}
  const out=new Map();for(const [s,pr] of d)out.set(s+mod,pr);return out;};
A.dadosInfo=(N,S,mod=0,meta=null,modo='normal')=>{
  if(N>200||S>1000)throw new Error('demasiados dados');
  let dist=A.dados(N,S,mod);
  if(modo!=='normal'){ // ventaja / desventaja: tira dos veces y quédate con la mejor / peor
    const ks=[...dist.keys()].sort((a,b)=>a-b),cdf=new Map();let c=0;for(const k of ks){c+=dist.get(k);cdf.set(k,c);}
    const nd=new Map();let prev=0;for(const k of ks){const F=cdf.get(k),Fp=prev;nd.set(k,modo==='ventaja'?F*F-Fp*Fp:(1-Fp)*(1-Fp)-(1-F)*(1-F));prev=F;}dist=nd;}
  let media=0,v=0;for(const [s,p] of dist)media+=s*p;for(const [s,p] of dist)v+=p*(s-media)**2;
  const ks=[...dist.keys()].sort((a,b)=>a-b);
  const r={N,S,mod,modo,dist,min:ks[0],max:ks.at(-1),media,desv:Math.sqrt(v)};
  if(meta!=null){let p=0;for(const [s,pr] of dist)if(s>=meta)p+=pr;r.meta=meta;r.pMeta=p;}
  return r;};
// 'NdS+M' → {N,S,mod}
A.leeDados=t=>{const m=String(t).replace(/\s/g,'').match(/^(\d*)d(\d+)([+-]\d+)?$/i);if(!m)return null;return {N:+(m[1]||1),S:+m[2],mod:+(m[3]||0)};};

// ---------- cartas: hipergeométrica (TCG, mazos) ----------
// mazo de M cartas, K copias de lo que quieres, robas n → probabilidad de tener al menos k
A.hiper=(M,K,n,k)=>A.comb(K,k)*A.comb(M-K,n-k)/A.comb(M,n);
A.hiperAlMenos=(M,K,n,k=1)=>{let s=0;for(let i=k;i<=Math.min(K,n);i++)s+=A.hiper(M,K,n,i);return Math.min(1,s);};
A.JUEGOS_CARTAS={
  pokemon:{n:'Pokémon TCG',mazo:60,mano:7,max:4,turno:1,nota:'7 en mano + 6 premios (los premios no se pueden robar al inicio). Robas 1 por turno.'},
  pocket:{n:'Pokémon TCG Pocket',mazo:20,mano:5,max:2,turno:1,nota:'20 cartas, 5 en mano, máximo 2 copias.'},
  yugioh:{n:'Yu-Gi-Oh!',mazo:40,mano:5,max:3,turno:1,nota:'40–60 cartas; 5 en mano (6 si vas segundo).'},
  magic:{n:'Magic: The Gathering',mazo:60,mano:7,max:4,turno:1,nota:'60 en construido (99+1 en Commander, 1 copia).'},
  commander:{n:'MTG Commander',mazo:99,mano:7,max:1,turno:1,nota:'99 + comandante, 1 copia de cada carta.'},
  hearthstone:{n:'Hearthstone',mazo:30,mano:3,max:2,turno:1,nota:'3 cartas si vas primero, 4 si vas segundo (más la Moneda).'},
  lorcana:{n:'Disney Lorcana',mazo:60,mano:7,max:4,turno:1,nota:'60 cartas, 7 en mano.'},
  onepiece:{n:'One Piece TCG',mazo:50,mano:5,max:4,turno:1,nota:'50 cartas, 5 en mano.'},
  marvelsnap:{n:'Marvel Snap',mazo:12,mano:3,max:1,turno:1,nota:'12 cartas, 3 al inicio, robas 1 por turno (turno 6 = 9 cartas vistas).'},
  clashroyale:{n:'Clash Royale',mazo:8,mano:4,max:1,turno:1,nota:'8 cartas, 4 en mano, ciclo fijo.'}};
// prob de tener al menos k copias antes del turno t (contando mano inicial + robos)
A.cartaEnTurno=(M,K,mano,t,k=1,porTurno=1)=>A.hiperAlMenos(M,K,Math.min(M,mano+Math.max(0,t-1)*porTurno),k);

// ---------- gacha con pity ----------
// base: prob por tiro; blandoDesde: tiro en que empieza a subir; sube: cuánto sube por tiro; duro: pity seguro;
// mitad: prob de ganar el 50/50 (sale el destacado); garant: si pierdes, el siguiente es el destacado seguro.
// Valores de la comunidad (los juegos no publican la curva exacta del pity blando); se pueden cambiar en la pestaña.
A.GACHA={
  genshin_pj:{n:'Genshin Impact · personaje',base:.006,blandoDesde:74,sube:.06,duro:90,mitad:.55,garant:true,nota:'50/50 con «Captura del resplandor» (~55% efectivo).'},
  genshin_arma:{n:'Genshin Impact · arma',base:.007,blandoDesde:63,sube:.07,duro:80,mitad:.75,garant:true,nota:'75/25 y Camino Épitomo (2 fallos máx. desde 5.0: se trata como garantía tras 1 fallo).'},
  hsr_pj:{n:'Honkai: Star Rail · personaje',base:.006,blandoDesde:74,sube:.06,duro:90,mitad:.5,garant:true,nota:'50/50, garantía al perder.'},
  hsr_cono:{n:'Honkai: Star Rail · cono de luz',base:.008,blandoDesde:66,sube:.07,duro:80,mitad:.75,garant:true,nota:'75/25, garantía al perder.'},
  zzz_pj:{n:'Zenless Zone Zero · agente S',base:.006,blandoDesde:74,sube:.06,duro:90,mitad:.5,garant:true,nota:'50/50, garantía al perder.'},
  zzz_motor:{n:'Zenless Zone Zero · W-Engine S',base:.01,blandoDesde:65,sube:.07,duro:80,mitad:.75,garant:true,nota:'75/25, garantía al perder.'},
  wuwa_pj:{n:'Wuthering Waves · resonador',base:.008,blandoDesde:66,sube:.06,duro:80,mitad:.5,garant:true,nota:'50/50, garantía al perder. Curva blanda aproximada.'},
  wuwa_arma:{n:'Wuthering Waves · arma',base:.008,blandoDesde:66,sube:.06,duro:80,mitad:1,garant:true,nota:'Siempre sale el arma destacada.'},
  sinpity:{n:'Sin pity (tasa fija)',base:.01,blandoDesde:0,sube:0,duro:0,mitad:1,garant:false,nota:'Pon la tasa de tu juego (ej. 1%, 3%).'}};
A.gachaTasa=(g,i)=>{ // prob del 5★ en el tiro número i (1..duro) desde el último 5★
  if(g.duro&&i>=g.duro)return 1;let p=g.base;if(g.blandoDesde&&i>=g.blandoDesde)p+=g.sube*(i-g.blandoDesde+1);return Math.min(1,p);};
// distribución del tiro en que sale el siguiente 5★ (sin importar cuál), empezando con «pity» tiros acumulados
A.gacha5=(g,pity=0,max=2000)=>{const d=[];let vivo=1;for(let i=pity+1;vivo>1e-12&&d.length<max;i++){const p=A.gachaTasa(g,i);d.push(vivo*p);vivo*=1-p;}return d;};// d[j] = prob de que salga en el tiro j+1 desde ahora
// prob de conseguir C copias del DESTACADO en T tiros, con pity actual y si ya tienes garantía
A.gacha=(g,T,{pity=0,garantizado=false,copias=1}={})=>{
  // estado: [tiros usados][copias obtenidas][garantía] — se hace con convolución sobre «cuándo sale el siguiente 5★»
  const primero=A.gacha5(g,pity),resto=A.gacha5(g,0);
  // f[t][c][gar] = prob de haber usado exactamente t tiros justo al salir un 5★, con c destacados y gar
  let cur=new Map();cur.set('0|0|'+(garantizado?1:0),1);let exito=0;let esperado=0;
  for(let paso=0;paso<copias*2+2&&cur.size;paso++){const nx=new Map();
    for(const [key,pr] of cur){const [t,c,gar]=key.split('|').map(Number);const d=paso===0?primero:resto;
      for(let j=0;j<d.length;j++){const tt=t+j+1;if(tt>T)break;const q=pr*d[j];if(q<1e-15)continue;
        const pGana=gar?1:g.mitad;
        // gana: destacado
        const c2=c+1;if(c2>=copias){exito+=q*pGana;esperado+=q*pGana*tt;}else{const k=tt+'|'+c2+'|0';nx.set(k,(nx.get(k)||0)+q*pGana);}
        if(pGana<1){const k=tt+'|'+c+'|'+(g.garant?1:0);nx.set(k,(nx.get(k)||0)+q*(1-pGana));}}}
    cur=nx;}
  return Math.min(1,exito);};
// cuántos tiros esperas para 1 destacado (promedio) y para 50% / 90% / peor caso
A.gachaResumen=(g,{pity=0,garantizado=false,copias=1}={})=>{
  const peor=g.duro?(g.duro-pity)+(garantizado||g.mitad>=1?0:g.garant?g.duro:Infinity)+(copias-1)*(g.mitad>=1?g.duro:g.garant?2*g.duro:Infinity):Infinity;
  const tope=isFinite(peor)?peor:Math.min(20000,Math.ceil(A.intentosPara(g.base*g.mitad,.999))*copias);
  let medio=null,p90=null,prev=0,esperado=0;const paso=Math.max(1,Math.floor(tope/600));
  for(let T=1;T<=tope;T+=(T<200?1:paso)){const p=A.gacha(g,T,{pity,garantizado,copias});esperado+=(p-prev)*T;prev=p;if(medio==null&&p>=.5)medio=T;if(p90==null&&p>=.9){p90=T;}if(p>=.9999)break;}
  return {medio,p90,peor:isFinite(peor)?peor:null,promedio:Math.round(esperado)};};

// ---------- apuestas: cuotas ----------
// acepta decimal (2.10), americana (+150 / -120) o fraccional (5/2)
A.leeCuota=t=>{const s=String(t).trim().replace(',','.');let m;
  if((m=s.match(/^([+-])(\d+(?:\.\d+)?)$/))){const v=+m[2];if(v<100)return null;return m[1]==='+'?1+v/100:1+100/v;}
  if((m=s.match(/^(\d+)\s*\/\s*(\d+)$/)))return 1+(+m[1])/(+m[2]);
  const v=parseFloat(s);return v>1?v:null;};
A.cuotaInfo=dec=>{const imp=1/dec;const am=dec>=2?'+'+Math.round((dec-1)*100):'-'+Math.round(100/(dec-1));
  return {decimal:dec,americana:am,fraccional:A.fraccion(dec-1),implicita:imp};};
A.fraccion=x=>{let best=[Math.round(x),1],err=Math.abs(x-best[0]);for(let d=2;d<=20;d++){const n=Math.round(x*d);const e=Math.abs(x-n/d);if(e<err-1e-9){err=e;best=[n,d];}}const g=(a,b)=>b?g(b,a%b):a;const k=g(best[0],best[1])||1;return best[0]/k+'/'+best[1]/k;};
// mercado completo (todas las salidas de un partido): margen de la casa y cuotas justas
A.mercado=cuotas=>{const imp=cuotas.map(c=>1/c),s=imp.reduce((a,b)=>a+b,0);return {margen:s-1,justas:imp.map(p=>p/s),cuotasJustas:imp.map(p=>s/p)};};
// valor esperado por cada $1 apostado, con TU probabilidad estimada
A.ve=(dec,p)=>p*(dec-1)-(1-p);
// Kelly: fracción del bankroll (0 si no tiene valor)
A.kelly=(dec,p)=>Math.max(0,(p*(dec-1)-(1-p))/(dec-1));
A.parlay=(cuotas,probs)=>{const dec=cuotas.reduce((a,b)=>a*b,1);const pr=probs?probs.reduce((a,b)=>a*b,1):cuotas.reduce((a,c)=>a/c,1);return {decimal:dec,prob:pr,ve:pr*dec-1};};

// ---------- fútbol: modelo de Poisson ----------
// λ = goles esperados de cada equipo (promedio). No adivina: da probabilidades con un modelo simple y conocido.
A.poisson=(l,k)=>Math.exp(-l+k*Math.log(l)-lnF[k]);
A.futbol=(lL,lV,max=10)=>{let L=0,E=0,V=0,o25=0,ambos=0;const marcadores=[];
  for(let i=0;i<=max;i++)for(let j=0;j<=max;j++){const p=A.poisson(lL,i)*A.poisson(lV,j);if(i>j)L+=p;else if(i===j)E+=p;else V+=p;if(i+j>2.5)o25+=p;if(i>0&&j>0)ambos+=p;marcadores.push([i+'-'+j,p]);}
  marcadores.sort((a,b)=>b[1]-a[1]);return {local:L,empate:E,visita:V,mas25:o25,menos25:1-o25,ambos,top:marcadores.slice(0,5)};};

// ---------- casino ----------
A.CASINO=[
  {k:'ruleta_eu',n:'Ruleta europea (un 0)',ventaja:1/37,nota:'Cualquier apuesta: la casa gana 2.70% de lo que apuestes, a la larga.'},
  {k:'ruleta_us',n:'Ruleta americana (0 y 00)',ventaja:2/38,nota:'5.26%. La de cinco números (0-00-1-2-3) es 7.89%.'},
  {k:'blackjack',n:'Blackjack con estrategia básica',ventaja:.005,nota:'~0.5% con reglas buenas (3:2, la banca se planta en 17 suave). Con 6:5 sube a ~2%.'},
  {k:'blackjack_mal',n:'Blackjack jugando «a la intuición»',ventaja:.02,nota:'~2–4% si no sigues la estrategia.'},
  {k:'baccarat_b',n:'Baccarat · banca',ventaja:.0106,nota:'1.06% (con 5% de comisión).'},
  {k:'baccarat_j',n:'Baccarat · jugador',ventaja:.0124,nota:'1.24%.'},
  {k:'baccarat_e',n:'Baccarat · empate',ventaja:.1436,nota:'14.4% con pago 8:1. Evítala.'},
  {k:'craps',n:'Craps · pase',ventaja:.0141,nota:'1.41%.'},
  {k:'tragamonedas',n:'Tragamonedas',ventaja:.06,nota:'Normalmente 2–15% (RTP 85–98%). Cada giro es independiente: no «se calientan».'},
  {k:'keno',n:'Keno',ventaja:.25,nota:'20–35%.'},
  {k:'loteria',n:'Lotería',ventaja:.5,nota:'~50%: la mitad de lo vendido no regresa en premios.'}];
// simula N apuestas de $a con ventaja de la casa h (pago 1:1) → cuánto pierdes en promedio y qué tanto varía
A.bankroll=(a,N,h,sims=4000)=>{const p=(1-h)/2;let res=[];for(let s=0;s<sims;s++){let b=0;for(let i=0;i<N;i++)b+=Math.random()<p?a:-a;res.push(b);}res.sort((x,y)=>x-y);
  return {esperado:-h*a*N,mediana:res[sims>>1],p10:res[Math.floor(sims*.1)],p90:res[Math.floor(sims*.9)],gana:res.filter(x=>x>0).length/sims};};
A.loteria=(n,k,extra=1)=>1/(A.comb(n,k)*extra);

// ---------- blackjack: estrategia básica ----------
// 4–8 mazos, la banca se planta en 17 suave (S17), doblar después de dividir (DAS). H pedir, S plantarse, D doblar
// (si no se puede, pedir), Ds doblar (si no, plantarse), P dividir, R rendirse (si no se puede, pedir)
const BJ_DUR={5:'HHHHHHHHHH',6:'HHHHHHHHHH',7:'HHHHHHHHHH',8:'HHHHHHHHHH',9:'HDDDDHHHHH',10:'DDDDDDDDHH',11:'DDDDDDDDDH',12:'HHSSSHHHHH',
  13:'SSSSSHHHHH',14:'SSSSSHHHHH',15:'SSSSSHHHRH',16:'SSSSSHHRRR',17:'SSSSSSSSSS'};
const BJ_SUAVE={13:'HHHDDHHHHH',14:'HHHDDHHHHH',15:'HHDDDHHHHH',16:'HHDDDHHHHH',17:'HDDDDHHHHH',18:'SDsDsDsDsSSHHH',19:'SSSSSSSSSS',20:'SSSSSSSSSS'};
const BJ_PAR={2:'PPPPPPHHHH',3:'PPPPPPHHHH',4:'HHHPPHHHHH',5:'DDDDDDDDHH',6:'PPPPPHHHHH',7:'PPPPPPHHHH',8:'PPPPPPPPPP',9:'PPPPPSPPSS',10:'SSSSSSSSSS',11:'PPPPPPPPPP'};
const fila=s=>s.match(/Ds|./g);
const BJ_N={H:'PEDIR carta',S:'PLANTARSE',D:'DOBLAR (si no se puede: pedir)',Ds:'DOBLAR (si no se puede: plantarse)',P:'DIVIDIR',R:'RENDIRSE (si no se puede: pedir)'};
A.BJ_N=BJ_N;
A.cartaBJ=t=>{t=String(t).trim().toUpperCase();if(/^(A|AS|1|11)$/.test(t))return 11;if(/^(K|Q|J|10|T|R|REY|REINA|JOTA|DAMA)$/.test(t))return 10;const n=+t;return n>=2&&n<=10?n:null;};
// mano = lista de valores (11 = As); banca = valor 2..11
A.bjJugada=(mano,banca)=>{const col=banca===11?9:banca-2;if(col<0||col>9)return null;
  let tot=mano.reduce((a,b)=>a+b,0),ases=mano.filter(x=>x===11).length;while(tot>21&&ases){tot-=10;ases--;}
  if(tot>21)return {c:'X',n:'te pasaste (más de 21)',tot};
  if(mano.length===2&&mano[0]===mano[1]){const c=fila(BJ_PAR[mano[0]])[col];return {c,n:BJ_N[c],tot,tipo:'par de '+(mano[0]===11?'ases':mano[0])};}
  const suave=ases>0&&tot<=21;
  if(suave&&tot>=13&&tot<=20){let c=fila(BJ_SUAVE[tot])[col];if(c==='D'&&mano.length>2)c='H';if(c==='Ds'&&mano.length>2)c='S';return {c,n:BJ_N[c],tot,tipo:'suave '+tot};}
  if(tot>=17||tot===21)return {c:'S',n:BJ_N.S,tot,tipo:'duro '+tot};
  let c=fila(BJ_DUR[Math.max(5,tot)])[col];if(c==='D'&&mano.length>2)c='H';if(c==='R'&&mano.length>2)c='H';
  return {c,n:BJ_N[c],tot,tipo:'duro '+tot};};
A.bjTabla=()=>({duro:BJ_DUR,suave:BJ_SUAVE,par:BJ_PAR,fila});

// ---------- póker Texas Hold'em ----------
const RANGOS='23456789TJQKA',PALOS='shdc';
A.leeCartas=t=>{const s=String(t).replace(/10/g,'T').replace(/[♠]/g,'s').replace(/[♥]/g,'h').replace(/[♦]/g,'d').replace(/[♣]/g,'c').toUpperCase().replace(/[^2-9TJQKASHDC]/g,'');
  const out=[];for(let i=0;i+1<s.length;i+=2){const r=RANGOS.indexOf(s[i]),p=PALOS.indexOf(s[i+1].toLowerCase());if(r<0||p<0)return null;out.push(r*4+p);}
  return new Set(out).size===out.length?out:null;};
A.nombreCarta=c=>RANGOS[c>>2].replace('T','10')+'♠♥♦♣'[c&3];
// evalúa 5–7 cartas → número comparable (más grande = mejor)
A.evalua=cs=>{const cnt=new Array(13).fill(0),pal=[0,0,0,0],porPalo=[[],[],[],[]];
  for(const c of cs){cnt[c>>2]++;pal[c&3]++;porPalo[c&3].push(c>>2);}
  const recta=rs=>{const b=new Set(rs);if(b.has(12))b.add(-1);for(let h=12;h>=3;h--){let ok=true;for(let k=0;k<5;k++)if(!b.has(h-k)){ok=false;break;}if(ok)return h;}return -1;};
  const f=pal.findIndex(x=>x>=5);
  if(f>=0){const rs=porPalo[f].sort((a,b)=>b-a);const sf=recta(rs);if(sf>=0)return 8e10+sf;}
  const grupos=[];for(let r=12;r>=0;r--)if(cnt[r])grupos.push([cnt[r],r]);grupos.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  const kick=(excl,n)=>{const ks=[];for(let r=12;r>=0&&ks.length<n;r--)if(cnt[r]&&!excl.includes(r))ks.push(r);return ks;};
  const v=(cat,arr)=>cat*1e10+arr.reduce((a,x,i)=>a+x*Math.pow(13,4-i),0);
  if(grupos[0][0]===4)return v(7,[grupos[0][1],...kick([grupos[0][1]],1)]);
  if(grupos[0][0]===3&&grupos[1]&&grupos[1][0]>=2)return v(6,[grupos[0][1],grupos[1][1]]);
  if(f>=0)return v(5,porPalo[f].sort((a,b)=>b-a).slice(0,5));
  const r=recta(cnt.map((n,i)=>n?i:-9).filter(x=>x>=0));if(r>=0)return v(4,[r]);
  if(grupos[0][0]===3)return v(3,[grupos[0][1],...kick([grupos[0][1]],2)]);
  if(grupos[0][0]===2&&grupos[1]&&grupos[1][0]===2)return v(2,[grupos[0][1],grupos[1][1],...kick([grupos[0][1],grupos[1][1]],1)]);
  if(grupos[0][0]===2)return v(1,[grupos[0][1],...kick([grupos[0][1]],3)]);
  return v(0,kick([],5));};
A.MANOS=['carta alta','par','doble par','tercia','escalera','color','full','póker','escalera de color'];
A.nombreMano=v=>A.MANOS[Math.floor(v/1e10)];
// equidad por Montecarlo contra «rivales» oponentes con cartas al azar
A.equidad=(mias,mesa=[],rivales=1,sims=20000,rnd=Math.random)=>{const usadas=new Set([...mias,...mesa]);const mazo=[];for(let c=0;c<52;c++)if(!usadas.has(c))mazo.push(c);
  let gana=0,empata=0;const faltan=5-mesa.length,nec=faltan+2*rivales;const tipos=new Array(9).fill(0);
  for(let s=0;s<sims;s++){for(let i=0;i<nec;i++){const j=i+Math.floor(rnd()*(mazo.length-i));const t=mazo[i];mazo[i]=mazo[j];mazo[j]=t;}
    const m=mesa.concat(mazo.slice(0,faltan));const yo=A.evalua(mias.concat(m));tipos[Math.floor(yo/1e10)]++;let mejor=0,emp=0;
    for(let r=0;r<rivales;r++){const o=A.evalua([mazo[faltan+2*r],mazo[faltan+2*r+1]].concat(m));if(o>mejor){mejor=o;emp=0;}if(o===mejor)emp++;}
    if(yo>mejor)gana++;else if(yo===mejor)empata+=1/(emp+1);}
  return {gana:gana/sims,empata:empata/sims,equidad:(gana+empata)/sims,tipos:tipos.map(x=>x/sims)};};
// outs: cartas que te sirven. Prob de pegar en el siguiente robo y en los dos (flop → river)
A.outs=(o,vistas=5)=>{const quedan=52-vistas;const uno=o/quedan;const dos=vistas===5?1-((quedan-o)/quedan)*((quedan-1-o)/(quedan-1)):uno;
  return {siguiente:uno,hastaRiver:dos,regla:vistas===5?o*4:o*2};};
// pot odds: ¿conviene pagar? necesitas equidad ≥ pagar/(bote+pagar)
A.potOdds=(bote,pagar)=>pagar/(bote+pagar);

// ---------- los juegos de Kiga (2026-12-09) ----------
// Apex: fragmentos de reliquia 0.045% por sobre y seguro a los 500 sin ellos (tasa publicada por EA).
A.GACHA.apex_reliquia={n:'Apex Legends · fragmentos de reliquia',base:.00045,blandoDesde:0,sube:0,duro:500,mitad:1,garant:false,nota:'0.045% por sobre (EA) y seguros si llegas a 500 sobres sin ellos.'};
// Project Zomboid (B42, transmisión normal): mordida 100%, laceración 25%, rasguño 7% por herida de zombi
A.zomboid=(rasgunos=0,laceraciones=0,mordidas=0)=>mordidas>0?1:1-Math.pow(.93,rasgunos)*Math.pow(.75,laceraciones);
// Among Us: probabilidad de que te toque impostor
A.amongus=(jugadores,impostores,partidas=1)=>{const p=impostores/jugadores;return {porPartida:p,alMenosUna:A.alMenosUno(p,partidas),esperadas:p*partidas};};
// Card-Jitsu (Club Penguin): fuego le gana a nieve, nieve a agua, agua a fuego; mismo elemento → número más alto.
// Ganas con 3 del mismo elemento y colores distintos, o 3 elementos distintos con colores distintos.
A.CJ_GANA={fuego:'nieve',nieve:'agua',agua:'fuego'};A.CJ_PIERDE={fuego:'agua',nieve:'fuego',agua:'nieve'};
A.leeCJ=t=>{const out=[];const E={f:'fuego',fu:'fuego',fire:'fuego',a:'agua',ag:'agua',water:'agua',n:'nieve',ni:'nieve',snow:'nieve'};
  for(const w of String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').split(/[,;\n]+/)){const m=w.trim().match(/(fuego|fire|agua|water|nieve|snow|\bf\b|\ba\b|\bn\b)\s*([a-z]+)?/);if(!m)continue;
    const el=E[m[1]]||m[1].replace('fire','fuego').replace('water','agua').replace('snow','nieve');out.push({e:['fuego','agua','nieve'].includes(el)?el:E[el],c:(m[2]||'?')});}
  return out.filter(x=>x.e);};
// ¿qué cartas te faltan para ganar? lista de [elemento, colores prohibidos] que te dan la victoria con una carta
A.cjFaltan=gan=>{const res=new Map();const els=['fuego','agua','nieve'];
  const add=(e,motivo,usados)=>{const k=e;if(!res.has(k))res.set(k,[]);res.get(k).push({motivo,usados});};
  for(let i=0;i<gan.length;i++)for(let j=i+1;j<gan.length;j++){const a=gan[i],b=gan[j];if(a.c!=='?'&&a.c===b.c)continue;
    if(a.e===b.e)add(a.e,'tres de '+a.e,[a.c,b.c]);else{const e=els.find(x=>x!==a.e&&x!==b.e);add(e,'uno de cada elemento',[a.c,b.c]);}}
  return [...res].map(([e,l])=>({e,formas:l}));};
A.cjConsejo=(mias,suyas)=>{const yo=A.cjFaltan(mias),el=A.cjFaltan(suyas);
  return {yo,el,bloquea:el.map(x=>({necesita:x.e,juega:A.CJ_PIERDE[x.e]})),ataca:yo.map(x=>x.e)};};

if(typeof module!=='undefined'&&module.exports)module.exports=A;else raiz.Azar=A;
})(typeof window!=='undefined'?window:globalThis);

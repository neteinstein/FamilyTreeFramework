{
const TREE=/*TREE*/null;
const CONF=Object.assign({titulo:'Árvore genealógica',ficheiro:'arvore',egos:[],lados:{p:'Um lado',m:'O outro lado'},ramos:{p:'Um ramo',m:'O outro ramo'}},TREE.config||{});
const people=TREE.people,couples=TREE.couples,sibl=TREE.sibl,CAS=TREE.cas,CASN=TREE.casn||{};
const API=/*API*/false,SHARE=/*SHARE*/null,WHO=/*WHO*/"",ME=/*ME*/"",EDITS=/*EDITS*/null||{},PERM=/*PERM*/null||{},CONTACT=/*CONTACT*/null||{};
if(!PERM.admin)document.getElementById('p-adm')?.remove();
people.forEach(p=>{const c=CONTACT[p.id];if(c&&c.pf)p.pf=c.pf});
people.forEach(p=>{const e=EDITS[p.id];if(e)for(const k in e){if(k[0]==='_')continue;if(e[k]===''||e[k]===null)delete p[k];else p[k]=e[k]}});
const fotoURL=p=>SHARE&&SHARE.fotos?SHARE.fotos[p.id]||'':(SHARE?'/p/'+SHARE.t+'/foto/':'/foto/')+p.id+'?v='+p.foto;
// r em tree.json: 0 = tetravós do casal central, 5 = o casal central; gerações mais antigas têm r negativo.
// g guarda esse valor; r passa a contar a partir da geração mais antiga (0 = linha de cima).
const R0=Math.min(...people.map(p=>p.r)),GEN=['Tetravós','Trisavós','Bisavós','Avós','Pais','Vocês','Filhos','Netos'],OLD=['Pentavós','Hexavós','Heptavós','Octavós','Eneavós','Decavós','Undecavós','Dodecavós','Tridecavós','Tetradecavós','Pentadecavós','Hexadecavós','Heptadecavós','Octadecavós','Eneadecavós','Icosavós'];
const genLabel=g=>g>=0?(GEN[g]||''):(OLD[-g-1]||(5-g)+'.ª geração acima');
people.forEach(p=>{p.gen=p.r;p.r-=R0});
people.forEach(p=>{if(p.gen<=2||p.d||(CONF.falecidos||[]).includes(p.id))p.dec=true});
const rows=[...Array(Math.max(...people.map(p=>p.r))+1)].map((_,i)=>genLabel(i+R0));
function casOf(a,b){return CAS[a+'|'+b]||CAS[b+'|'+a]||null}
function casnOf(a,b){return CASN[a+'|'+b]||CASN[b+'|'+a]||null}
function WED(){return Object.entries(CAS).map(([k,t])=>{const[a,b]=k.split('|');if(!byId[a]||!byId[b])return null;const{y,m,d}=pd(t);return{A:byId[a],B:byId[b],t,x:{y,m,d}}}).filter(Boolean)}
{const S=new Set(people.map(p=>p.id));for(let i=couples.length-1;i>=0;i--){const c=couples[i];if(!S.has(c[0])){c[0]=c[1];c[1]=null}if(c[1]&&!S.has(c[1]))c[1]=null;c[2]=c[2].filter(x=>S.has(x));if(!c[0]||!S.has(c[0])||(!c[1]&&!c[2].length))couples.splice(i,1)}for(let i=sibl.length-1;i>=0;i--)if(!S.has(sibl[i][0])||!S.has(sibl[i][1]))sibl.splice(i,1);if(SHARE){const r0=Math.min(...people.map(p=>p.r));people.forEach(p=>p.r-=r0);rows.splice(0,r0);rows.length=Math.max(...people.map(p=>p.r))+1}}
// Tamanho do cartão por geração: dos avós para baixo o normal (l); bisavós e trisavós médio (m); os mais antigos pequeno (s).
// GREF é a geração do casal central (5); numa página partilhada só com gerações antigas, é a mais nova que lá estiver.
const GREF=Math.min(5,Math.max(...people.map(p=>p.gen))),szOf=p=>p.gen>=GREF-2?'l':p.gen>=GREF-4?'m':'s';
const CWS={l:156,m:132,s:104},CHS={l:96,m:72,s:58},cw=p=>CWS[szOf(p)],ch=p=>CHS[szOf(p)];
// As posições são calculadas pela página em arruma(): p.L é a esquerda do cartão e TOP[r] o topo de cada linha (px).
// O x do tree.json só dá a ordem de partida em cada linha.
let stageW=1200,stageH=600;const TOP=[],ROWH=[],PADL=28,PADT=62,PADR=60,PADB=72;
// O casal ao centro do desenho: os lados (s: p/m) e a linha direta contam-se a partir dele.
const CEN=CONF.egos.slice(0,2).map(e=>e.id);
const byId=Object.fromEntries(people.map(p=>[p.id,p]));
const cx=p=>p.L+cw(p)/2,top=p=>TOP[p.r]||0,cy=p=>top(p)+ch(p)/2;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return{y,m,d}};
const fmt=s=>{const{y,m,d}=pd(s);return String(d).padStart(2,'0')+'/'+String(m).padStart(2,'0')+'/'+y};
const age=s=>{const{y,m,d}=pd(s),t=new Date();let a=t.getFullYear()-y;if(t.getMonth()+1<m||(t.getMonth()+1===m&&t.getDate()<d))a--;return a};

const stage=document.getElementById('stage'),svg=document.getElementById('lines'),sizer=document.getElementById('sizer'),wrap=document.getElementById('wrap'),info=document.getElementById('info'),gens=document.getElementById('gens');

const known=people.filter(p=>p.n).length;
document.getElementById('prog').style.width=(known/people.length*100)+'%';
document.getElementById('progt').innerHTML='<b>'+known+' de '+people.length+'</b> pessoas preenchidas';

// Décadas de cada geração: da década em que nasceu o mais velho da linha à do mais novo ("1840–1880"; numa só década, "anos 1650").
// O ano de cada pessoa é o do nascimento ou do batismo e, sem eles, o ano aproximado da ficha (cy, ca). Quem não tem nenhum e casou
// antes de CASATE entra pelo primeiro casamento, CASID anos antes: é uma estimativa e, se for ela a dar uma das pontas, o intervalo
// leva "c.". Depois de CASATE há quase sempre a data de nascimento, e a idade ao casar já varia de mais para se estimar por ela.
const CASID=25,CASATE=1900;
// decTxt: as décadas de nascimento de um grupo de pessoas ("1850–1890"; "c. …" se for estimativa pelos casamentos); DEC: as de cada linha.
const decTxt=(()=>{const cas={};for(const k in CAS){const y=+String(CAS[k]).slice(0,4);if(y&&y<CASATE)k.split('|').forEach(id=>{cas[id]=Math.min(cas[id]||y,y)})}
 const dec=y=>Math.floor(y/10)*10;
 return ps=>{const L=ps.filter(p=>p.n).map(p=>{const m=String(p.b||p.bap||p.cy||p.ca||'').match(/\d{4}/);return m?[+m[0],0]:cas[p.id]?[cas[p.id]-CASID,1]:null}).filter(Boolean);
  if(!L.length)return null;const a=L.reduce((m,x)=>x[0]<m[0]?x:m),b=L.reduce((m,x)=>x[0]>m[0]?x:m),da=dec(a[0]),db=dec(b[0]),ap=!!(a[1]||b[1]);
  return{t:(ap?'c. ':da===db?'anos ':'')+da+(da===db?'':'–'+db),h:(da===db?'Nasceram na década de '+da:'Nasceram entre as décadas de '+da+' e '+db)+(ap?' (estimativa pelos casamentos)':'')}}})();
const DEC=rows.map((_,r)=>decTxt(people.filter(p=>p.r===r)));
// Nomes das gerações: numa coluna fixa à esquerda da caixa da árvore (#gens), sempre à vista ao andar para os lados.
// Cada um tem o nome (.rn, que muda com a pessoa ao centro) e, por baixo, as décadas da linha (.rd), quando há datas.
gens.innerHTML=rows.map((r,i)=>'<div class="rl" role="button" tabindex="0" aria-pressed="false" title="Realçar esta geração" data-r="'+i+'"><span class="rn">'+r+'</span>'+(DEC[i]?'<small class="rd" title="'+DEC[i].h+'">'+DEC[i].t+'</small>':'')+'</div>').join('');
/** O nome da geração de uma linha da coluna (sem as décadas). */
const rlNome=l=>l?l.querySelector('.rn').textContent:'';
/** Numa linha baixa de mais para o nome e as décadas (árvore muito pequena, nome em duas linhas), fica só o nome (.sd).
 *  Mede-se tudo de uma vez, antes de mexer nas classes. */
function rlCabe(){const L=[...gens.querySelectorAll('.rl')];L.forEach(l=>l.classList.remove('sd'));L.filter(l=>!l.hidden&&l.scrollHeight>l.clientHeight+1).forEach(l=>l.classList.add('sd'))}
// Anos de vida como "1931 – 2017"; só um deles conhecido: "n. 1931" ou "f. 2017".
const anos=p=>{const b=p.b?pd(p.b).y:p.cy||'',d=p.d?pd(p.d).y:'';return b&&d?b+' – '+d:b?'n. '+b:d?'f. '+d:''};
// Por baixo do nome: os anos e a terra, cada um na sua linha. Se o nome ocupar duas linhas, a terra deixa de caber e não aparece
// (ver ".p small" no CSS). Nos cartões médios e pequenos a terra vai sem a freguesia e o concelho.
function subOf(p){if(!p.n)return[p.hint?'Apelido provável: '+p.hint:'Por preencher'];
 const y=anos(p),bd=!p.b&&p.bd?'aniv. '+p.bd.replace(/ de (\S{3})\S*/,' $1.'):'',pl=p.pl?(szOf(p)==='l'?p.pl:p.pl.split(',')[0]):'',l=[y||bd,pl].filter(Boolean);
 return l.length?l:['Data por saber']}
/** Marca de quem foi abandonado em bebé (`rod`: enjeitado ou exposto da roda): fica no lugar da linha dos pais, que não se conhecem. */
const semPais=p=>!!p.rod&&!couples.some(c=>c[2].includes(p.id));
const rodM=p=>semPais(p)?'<i class="rod" role="img" title="'+esc(rodT(p))+'" aria-label="'+esc(rodT(p))+'">✕</i>':'';
const rodT=p=>'Pais desconhecidos: foi '+(p.g==='f'?'abandonada':'abandonado')+' em bebé e '+(p.g==='f'?'criada':'criado')+' por outros';
/** Fim dos registos (`fim`: porquê): a linha para aqui e não vai andar mais para trás. No lugar dos pais fica uma caixa a desfazer-se. */
const semReg=p=>!!p.fim&&!p.rod&&!couples.some(c=>c[2].includes(p.id));
const fimT=p=>'A memória perdeu-se aqui: '+p.fim;
const fimR=(i,j,s)=>{const x=Math.sin(i*127.1+j*311.7+s*74.7)*43758.5453;return x-Math.floor(x)};
/** Ruído suave (manchas), para a caixa se desfazer aos bocados e não numa linha direita. */
const fimN=(x,y,s)=>{const i=Math.floor(x),j=Math.floor(y),q=t=>t*t*(3-2*t),u=q(x-i),v=q(y-j),r=(a,b)=>fimR(i+a,j+b,s);return(r(0,0)*(1-u)+r(1,0)*u)*(1-v)+(r(0,1)*(1-u)+r(1,1)*u)*v};
/** Quanto já se desfez em cada ponto: 0 inteiro, 1 desaparecido. u vai para onde a caixa se desfaz, v é a altura (0 em cima); x e y são o ponto em píxeis. */
const fimQ=(u,v,x,y)=>Math.max(0,Math.min(1,(u*1.25+(1-v)*.28-.72+(fimN(x/11,y/11,5)-.5)*.55)/.55));
/** Uma caixa de pais como as outras (w por h), a desfazer-se em pó para a direita e para cima. O acaso é sempre o mesmo, para o desenho não mudar de cada vez.
 *  O recorte (máscara) de cada tamanho desenha-se uma só vez e serve para todas. */
const FIMC=new Map();
function fimCx(w,h,esq){const k=w+'x'+h,n=v=>+v.toFixed(1);
 if(!FIMC.has(k)){const c=2;let m='';const P=['','','',''];
  for(let j=0;j*c<h+2;j++){let ini=-1;for(let i=0;i*c<=w+2;i++){const x=i*c,y=j*c,q=fimQ((x+1)/w,(y+1)/h,x,y),fica=x<w+1&&fimR(i,j,1)>=q;
    if(fica&&ini<0)ini=x;if(!fica&&ini>=0){m+='M'+(ini-1)+' '+(y-1)+'H'+(x-1)+'v2.6H'+(ini-1)+'z';ini=-1}
    // O pó: sai de onde a caixa já se desfez, mais longe e mais pequeno quanto mais desfeita está.
    if(x<w&&y<h&&q>.12&&fimR(i,j,2)<.2){const d=q*(.3+fimR(i,j,3)),z=Math.max(.7,2.6*(1-.6*d)*(.6+.6*fimR(i,j,4))),px=Math.min(w+9-z,x+d*13),py=y-d*17,l=fimR(i,j,6)<.45?2+(fimR(i,j,7)<.5?1:0):fimR(i,j,8)<.5?1:0;
     P[l]+='M'+n(px)+' '+n(py)+'l'+n(z)+' '+n(z*.25)+'l'+n(-z*.25)+' '+n(z)+'l'+n(-z)+' '+n(-z*.25)+'z'}}}
  let D=document.getElementById('fimD');if(!D){document.body.insertAdjacentHTML('beforeend','<svg id="fimD" width="0" height="0" aria-hidden="true"><defs></defs></svg>');D=document.getElementById('fimD')}
  D.firstChild.insertAdjacentHTML('beforeend','<mask id="fim'+k+'" maskUnits="userSpaceOnUse" x="-2" y="-2" width="'+(w+4)+'" height="'+(h+4)+'"><path fill="#fff" d="'+m+'"/></mask>');
  FIMC.set(k,P.map((d,i)=>'<path class="po p'+i+'" d="'+d+'"/>').join(''))}
 const g=w<100;
 return'<g mask="url(#fim'+k+')"><rect class="cx" x="'+(esq?0:.5)+'" y="'+(esq?0:.5)+'" width="'+(esq?w:w-1)+'" height="'+(esq?h:h-1)+'" rx="9"/>'+
  (esq?'':'<path class="ri" d="M9 0A9 9 0 0 0 0 9V'+(h-9)+'A9 9 0 0 0 9 '+h+'C6 '+h+' 4 '+(h-3)+' 4 '+(h-8)+'V8C4 3 6 0 9 0z"/>')+
  '<text class="t1" x="'+(g?10:13)+'" y="'+(g?28:24)+'">Sem</text><text class="t1" x="'+(g?10:13)+'" y="'+(g?45:41)+'">registos</text></g>'+FIMC.get(k)}
const FIML=14; // traço entre a pessoa e a caixa dos pais
const fimM=p=>{if(!semReg(p))return'';const w=cw(p),h=ch(p);
 return'<svg class="fim" width="'+w+'" height="'+(h+FIML)+'" viewBox="0 0 '+w+' '+(h+FIML)+'" role="img" aria-label="'+esc(fimT(p))+'"><title>'+esc(fimT(p))+'</title><path class="fh" d="M'+w/2+' '+h+'v'+FIML+'"/>'+fimCx(w,h)+'</svg>'};
/** A mesma caixa num esquema em SVG: canto em (x, y), tamanho w por h; e: escala; li: o traço que a liga à pessoa. */
const fimE=(p,x,y,w,h,e,li)=>'<g class="fimE"><title>'+esc(fimT(p))+'</title>'+(li?'<path class="fh" d="'+li+'"/>':'')+'<g transform="translate('+x+' '+y+')'+(e?' scale('+e+')':'')+'">'+fimCx(w,h,1)+'</g></g>';
const fimLG=()=>'<span class="fimLg"><svg width="46" height="28" viewBox="0 -6 112 66" aria-hidden="true">'+fimCx(104,58)+'</svg>Memória perdida: não há registos para andar mais para trás</span>';
let html='<div class="lbl ls" id="lsP">'+esc(CONF.lados.p)+'<i style="background:var(--pside)"></i></div><div class="lbl ls" id="lsM">'+esc(CONF.lados.m)+'<i style="background:var(--mside)"></i></div>';
html+=people.map(p=>{const e=!p.n;
 return '<button class="p'+(e?' empty':'')+(p.ex?' ex':'')+'" data-id="'+p.id+'" data-s="'+p.s+'" data-r="'+p.r+'" data-sz="'+szOf(p)+'">'+
 (p.foto?'<img class="ph" src="'+fotoURL(p)+'" alt="" loading="lazy">':'')+'<b>'+(p.dec&&szOf(p)==='l'?'† ':'')+esc(e?p.ph:p.sh)+'</b><small>'+subOf(p).map(t=>'<span>'+esc(t)+'</span>').join('')+'</small><em></em>'+rodM(p)+fimM(p)+'</button>'}).join('');
stage.insertAdjacentHTML('beforeend',html);
// Carregar no título de uma geração realça essa linha e esbate as outras; carregar outra vez volta ao normal.
// A geração realçada também se vê no minimapa e fica no endereço da página.
var rowSel=null;
function setRowTo(r){rowSel=r;document.getElementById('wrap').classList.toggle('row-on',rowSel!==null);
 gens.querySelectorAll('.rl').forEach(l=>{const on=l.dataset.r===rowSel;l.classList.toggle('on',on);l.setAttribute('aria-pressed',on)});
 stage.querySelectorAll('.p[data-r]').forEach(b=>b.classList.toggle('onr',b.dataset.r===rowSel));
 const M=document.getElementById('mini');if(M){M.classList.toggle('row-on',rowSel!==null);M.querySelectorAll('rect[data-r]').forEach(x=>x.classList.toggle('onr',x.dataset.r===rowSel))}
 if(typeof updHash==='function')updHash()}
{const setRow=r=>setRowTo(rowSel===r?null:r);
 gens.addEventListener('click',e=>{const l=e.target.closest('.rl');if(l)setRow(l.dataset.r)});
 gens.addEventListener('keydown',e=>{const l=e.target.closest('.rl');if(l&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setRow(l.dataset.r)}})}

const LIGA=SHARE&&SHARE.liga;var COMUM=new Map();
// COL: ramos fechados (descendentes); UP: pessoas com os ascendentes escondidos; AUTO: as de UP que a página recolheu sozinha ao abrir;
// HID: quem está escondido agora; LN: altura (y) da faixa de cada casal, pelo índice em couples; LNS: as faixas de cada linha.
var COL=new Set(),UP=new Set(),AUTO=new Set(),HID=new Set(),CFG='',LN=new Map(),LNS=[];
// Espaço entre duas gerações: LANE0 por cima e por baixo das faixas, LANES entre faixas; nunca menos de GAPMIN.
const LANE0=17,LANES=6,GAPMIN=54;
/** Faixas das linhas pais→filhos da linha r: cada casal com filhos à vista tem a sua altura entre as duas gerações.
 *  A ordem evita cruzamentos: quem desce dos pais dentro do vão de outra ligação passa por cima dela, quem chega aos filhos
 *  dentro do vão de outra passa por baixo; sem razão para escolher, a mais curta fica por cima. lv é o nível (0 = em cima). */
function lanes(r,V){const cons=[];
 couples.forEach((c,ci)=>{if(byId[c[0]].r!==r)return;const ps=[c[0],c[1]].filter(x=>x&&V(x)),kids=c[2].filter(V);if(!ps.length||!kids.length)return;
  const m=ps.reduce((t,x)=>t+cx(byId[x]),0)/ps.length,ks=kids.map(k=>cx(byId[k]));cons.push({ci,c,ps,kids,m,ks,lo:Math.min(m,...ks),hi:Math.max(m,...ks),lv:0})});
 const n=cons.length,up=cons.map(()=>[]),ins=(x,o)=>x>o.lo+3&&x<o.hi-3;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const A=cons[i],B=cons[j];if(A.hi<B.lo-10||B.hi<A.lo-10)continue;let t=0;
  if(ins(B.m,A))t--;for(const k of B.ks)if(ins(k,A))t++;if(ins(A.m,B))t++;for(const k of A.ks)if(ins(k,B))t--;
  if(t>0||(t===0&&A.hi-A.lo<=B.hi-B.lo))up[j].push(i);else up[i].push(j)}
 // O nível é o caminho mais comprido de quem tem de ficar por cima (os ciclos, raros, cortam-se).
 const lv=new Array(n).fill(-1),st=new Array(n).fill(0),f=i=>{if(lv[i]>=0)return lv[i];if(st[i])return 0;st[i]=1;let m=0;for(const j of up[i])m=Math.max(m,f(j)+1);st[i]=0;return lv[i]=m};
 for(let i=0;i<n;i++)cons[i].lv=f(i);return{cons,n:n?Math.max(...lv)+1:0}}
/** Caminho em esquadria pelos pontos dados, com os cantos arredondados (raio q). */
function rpath(pts,q){const F=n=>+n.toFixed(1);let d='M'+F(pts[0][0])+' '+F(pts[0][1]);
 for(let i=1;i<pts.length-1;i++){const a=pts[i-1],b=pts[i],c=pts[i+1],l1=Math.hypot(b[0]-a[0],b[1]-a[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]),k=Math.min(q,l1/2,l2/2);
  if(k<1){d+='L'+F(b[0])+' '+F(b[1]);continue}
  d+='L'+F(b[0]+(a[0]-b[0])/l1*k)+' '+F(b[1]+(a[1]-b[1])/l1*k)+'Q'+F(b[0])+' '+F(b[1])+' '+F(b[0]+(c[0]-b[0])/l2*k)+' '+F(b[1]+(c[1]-b[1])/l2*k)}
 const e=pts[pts.length-1];return d+'L'+F(e[0])+' '+F(e[1])}
/** Ramo de cada antepassado da pessoa central (0–3, um por avô) e do cônjuge (4–7), como nos esquemas; -1 para os dois e os pais. */
let RAM=null;
function ramos(){if(RAM&&RAM.e===ego)return RAM.B;const B=esqBr(ego,0);esqConj().forEach(x=>esqBr(x,4).forEach((v,k)=>{if(!B.has(k))B.set(k,v)}));RAM={e:ego,B};return B}
/** Desenha as linhas: casais, pais→filhos (finas; a linha direta da pessoa central mais forte, e dos avós para cima com a cor do ramo) e irmãos sem pais. */
function drawLines(){const V=x=>!HID.has(x),B=ramos();let dl='',dc='',dx='',dots='';const dd={},db={};LN=new Map();
 for(const L of LNS)if(L)for(const o of L.cons){const A=byId[o.c[0]],y0=top(A)+ch(A),ly=y0+LANE0+o.lv*LANES,ys=o.ps.length>1?cy(A):y0;LN.set(o.ci,ly);
  o.kids.forEach((k,i)=>{const K=byId[k],kx=o.ks[i],d=Math.abs(kx-o.m)<1.5?rpath([[o.m,ys],[o.m,top(K)]],0):rpath([[o.m,ys],[o.m,ly],[kx,ly],[kx,top(K)]],7),br=B.has(k)?B.get(k):null;
   if(br!==null&&br>=0)db[br]=(db[br]||'')+d;else if(br!==null&&o.ps.some(x=>B.has(x))){const c=sideOf(o.ps[0]);dd[c]=(dd[c]||'')+d}else dl+=d})}
 for(const[a,b]of couples){if(!b||!V(a)||!V(b))continue;const A=byId[a],Bq=byId[b],y=cy(A),x1=Math.min(A.L,Bq.L)+cw(A),x2=Math.max(A.L,Bq.L),d='M'+x1+' '+y+'H'+x2;
  if(isEx(a,b)||isNc(a,b))dx+=d;else dc+=d;dots+='<circle cx="'+(x1+x2)/2+'" cy="'+y+'" r="'+(szOf(A)==='l'?4:3)+'"/>'}
 // Irmãos sem pais desenhados: linha tracejada por cima. Se estiverem em gerações diferentes, a linha sai do de baixo e chega ao fundo da caixa do de cima.
 const ds=sibl.map(([a,b],i)=>{if(!V(a)||!V(b))return'';let A=byId[a],Bq=byId[b];if(A.r<Bq.r)[A,Bq]=[Bq,A];const y=top(A)-12-8*i;return 'M'+cx(A)+' '+top(A)+'V'+y+'H'+cx(Bq)+'V'+(Bq.r<A.r?top(Bq)+ch(Bq):top(Bq))}).join('')+dx;
 svg.innerHTML='<path class="ll" d="'+dl+'"/><path class="ll" d="'+dc+'"/><path class="ll lx" d="'+ds+'"/>'+Object.keys(db).map(b=>'<path class="lb" style="stroke:var(--r'+b+')" d="'+db[b]+'"/>').join('')+
  Object.keys(dd).map(c=>'<path class="ld" style="stroke:'+SIDEC[c]+'" d="'+dd[c]+'"/>').join('')+'<g class="ldot">'+dots+'</g><path id="hl" fill="none" stroke="var(--gold)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'}

const parentsOf=id=>couples.find(c=>c[2].includes(id));
const childrenOf=id=>couples.filter(c=>c[0]===id||c[1]===id).flatMap(c=>c[2]);
const nm=id=>{const p=byId[id];return p.n?p.sh:p.ph};
const FN=CONF.nomesProprios||{};
people.forEach(p=>p.g=p.g==='f'||p.g==='m'?p.g:'m');
const par={},sp={};
couples.forEach(([a,b,k])=>{k.forEach(c=>par[c]=[a,b].filter(Boolean));if(b){(sp[a]=sp[a]||[]).push(b);(sp[b]=sp[b]||[]).push(a)}});
sibl.forEach(([a,b],i)=>{const k=par[a]||par[b]||['_s'+i];if(!par[a])par[a]=k;if(!par[b])par[b]=k});
const AC={};
// --- referências a pessoas nos textos da ficha ("casado com a Teresa" → ficha da Teresa)
const ref=id=>'<button type="button" class="ref" data-ref="'+id+'">'+esc(nm(id))+'</button>';
let REFIX=null;
function refIndex(){if(REFIX)return REFIX;
 const keys=new Map(),add=(k,id,one)=>{k=(k||'').trim();if(k.length<3)return;const e=keys.get(k)||{ids:new Set(),one};e.ids.add(id);if(!one)e.one=false;keys.set(k,e)};
 // Nomes próprios que também aparecem no fim de outros nomes ("Ana Maria") mas que, sozinhos, são o nome de alguém.
 const GIVEN=new Set(['Maria','Conceição','Isabel','Paulo','Manuel','Manoel','José','António','João','Francisco']);
 const last=new Set(people.filter(p=>p.n&&p.n.includes(' ')).map(p=>p.n.split(' ').pop()));
 people.forEach(p=>{if(!p.n)return;add(p.n,p.id,!p.n.includes(' '));if(p.sh!==p.n)add(p.sh,p.id,true);if(FN[p.id])add(FN[p.id],p.id,true);
  const f=p.n.split(' ')[0];if(f!==p.n&&(!last.has(f)||GIVEN.has(f)))add(f,p.id,true);const g=givenOf(p);if(g&&g!==f)add(g,p.id,true)});
 const adj={},link=(a,b)=>{if(!a||!b||a===b)return;(adj[a]=adj[a]||new Set()).add(b);(adj[b]=adj[b]||new Set()).add(a)};
 couples.forEach(([a,b,k])=>{link(a,b);k.forEach(c=>{link(a,c);link(b,c);k.forEach(d=>link(c,d))})});sibl.forEach(([a,b])=>link(a,b));
 const ks=[...keys.keys()].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 return REFIX={keys,adj,re:ks.length?new RegExp('(?<![\\p{L}\\p{N}])('+ks.join('|')+')(?![\\p{L}\\p{N}])','gu'):null}}
function dist(from){const d=new Map([[from,0]]),q=[from],{adj}=refIndex();while(q.length){const x=q.shift();for(const y of adj[x]||[])if(!d.has(y)){d.set(y,d.get(x)+1);q.push(y)}}return d}
/** Texto com os nomes de outras pessoas da árvore como botões. O nome completo liga sempre; um nome curto (ex.: "Teresa")
 só liga se houver um único familiar próximo (até 4 ligações) com esse nome. */
// O parente mais próximo com esse nome (menos ligações na árvore); empatados, primeiro o de sangue e depois o da mesma geração.
function nearest(ids,D,self,k){const S=byId[self],ex=x=>k&&byId[x].n&&givenOf(byId[x])===k?0:1,c=ids.filter(x=>D.has(x)).map(x=>[x,D.get(x),blood(self,x)?0:1,Math.abs(byId[x].r-S.r),ex(x)]);c.sort(k?(a,b)=>a[4]-b[4]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3]:(a,b)=>a[1]-b[1]||a[2]-b[2]||a[3]-b[3]);return c.length?c[0][0]:null}
// Para um nome curto, a relação escrita antes dele diz quem pode ser: "avô da X" (alguém de quem esta pessoa é avô),
// "filha X" / "Filhos conhecidos: X" (filhos), "neto X" (netos), "passou à X" (descendentes). Sem ninguém que cumpra, fica sem link.
const RELW='pai|mãe|avô|avó|bisavô|bisavó|trisavô|trisavó|filho|filha|irmão|irmã|tio|tia|tio-avô|tia-avó|sobrinho|sobrinha|primo|prima|marido|mulher|neto|neta|sogro|sogra|genro|nora|cunhado|cunhada|padrasto|madrasta';
const fold=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// Descendentes de id, num Set. Tem de haver só uma definição: uma segunda, que devolvia um array, substituía esta e partia o .has.
function descOf(id){const S=new Set(),q=[id];while(q.length){const x=q.shift();for(const k of childrenOf(x))if(byId[k]&&!S.has(k)){S.add(k);q.push(k)}}return S}
// last: a pessoa do link anterior; em "Pai do X, avô da Y" o avô pode ser o X.
function relCands(before,self,last){let m=before.match(new RegExp('(?:^|[^\\p{L}])('+RELW+')(?:\\s+(?:materno|materna|paterno|paterna|direito|direita))?\\s+d[aoe]s?\\s+$','iu'));
 if(m){const w=fold(m[1]),ap=last&&last!==self&&/[,(]\s*\S+(?:\s+\S+)?\s+d[aoe]s?\s+$/u.test(before),f=who=>x=>fold(relOf(x,who)).startsWith(w);return ap?[f(last),f(self)]:f(self)}
 if(/(?:^|[^\p{L}])net[oa]s?\s+$/iu.test(before)){const G=new Set(childrenOf(self).flatMap(childrenOf));return x=>G.has(x)}
 const sent=before.slice(before.lastIndexOf('. ')+1);
 if(/(?:^|[^\p{L}])passou(?=\s)[^.;]*\s(ao|à|aos|às)\s+$/iu.test(sent)){const D=descOf(self);return x=>D.has(x)}
 if(/(?:^|[^\p{L}])filh[oa]s?(?![\p{L}])(?!\s+d[aoe]s?\s)[^.;]*$/iu.test(sent)){if(/tiveram|tinham/i.test(sent))return()=>false;const K=new Set(childrenOf(self));return x=>K.has(x)}
 return null}
// Quem não pode ter sido padrinho ou madrinha da pessoa: os pais, o cônjuge e os descendentes (um homónimo destes não liga).
const padNo=id=>new Set([...(par[id]||[]),...(sp[id]||[]),...descOf(id)]);
// Irmãos (mesmos pais ou ligados em sibl), mais os cônjuges e filhos deles: quem a lista de irmãos pode nomear.
function sibCircle(id){const k=(par[id]||[]).join('|'),S=new Set(k?people.filter(q=>q.id!==id&&(par[q.id]||[]).join('|')===k).map(q=>q.id):[]);sibl.forEach(([a,b])=>{if(a===id)S.add(b);if(b===id)S.add(a)});[...S].forEach(x=>{(sp[x]||[]).forEach(y=>S.add(y));childrenOf(x).forEach(y=>S.add(y))});return S}
// Nas notas, [[id|Nome]] liga sempre a essa pessoa (para os casos ambíguos); o resto do texto segue as regras automáticas.
const XREF=/\[\[([\w-]+)\|([^\]]+)\]\]/g,plainT=t=>String(t).replace(XREF,'$2');
// no: quem o texto não pode nomear (nos padrinhos, os pais, o cônjuge e os descendentes): se o nome cair num deles, fica sem link.
function linkify(text,self,pref,strict,no){text=String(text);if(!text.includes('[['))return linkify0(text,self,pref,strict,no);let o='',i=0;
 for(const m of text.matchAll(XREF)){o+=linkify0(text.slice(i,m.index),self,pref,strict,no)+(byId[m[1]]&&m[1]!==self?'<button type="button" class="ref" data-ref="'+m[1]+'">'+esc(m[2])+'</button>':esc(m[2]));i=m.index+m[0].length}
 return o+linkify0(text.slice(i),self,pref,strict,no)}
function linkify0(text,self,pref,strict,no){if(!text)return'';const {keys,re}=refIndex();if(!re)return esc(text);let out='',i=0,D=null,lastRef=null;
 for(const m of text.matchAll(re)){const k=m[1],e=keys.get(k);let id=null;const ids=[...e.ids].filter(x=>x!==self);
  const before=text.slice(0,m.index),after=text.slice(m.index+k.length);
  const pc=pref?ids.filter(x=>pref.has(x)):[];
  // O começo do nome da própria pessoa ("Ana Maria" na ficha da Ana Maria Silva) é ela, não uma homónima.
  if(e.ids.has(self)||(byId[self]&&(byId[self].n+' ').startsWith(k+' ')))id=null;
  else if(pc.length===1)id=pc[0];
  else if(e.one&&strict)id=pc.length?nearest(pc,D=D||dist(self),self,k):null;
  else if(e.one&&k.indexOf(' ')<0&&(/\p{Lu}\p{L}*\)?\s+$/u.test(before)||/^\s+(\(\p{L}+\)\s+)?(de |da |do |dos |das )?\p{Lu}/u.test(after)))id=null;
  else if(e.one&&k.indexOf(' ')<0&&relCands(before,self,lastRef)){const rc=relCands(before,self,lastRef);let c=[];for(const ok of [].concat(rc)){c=ids.filter(ok);if(c.length)break}id=c.length?nearest(c,D=D||dist(self),self,k)||c[0]:null}
  else if(e.one){const one=k.indexOf(' ')<0;if(one&&(/\p{Lu}\p{L}*\s+$/u.test(before)||/^\s+(de |da |do |dos |das )?\p{Lu}/u.test(after))){}else{D=D||dist(self);D=D||dist(self);id=nearest(ids.filter(x=>D.has(x)&&D.get(x)<=4),D,self)}}
  else if(ids.length===1)id=ids[0];
  else id=nearest(ids,D=D||dist(self),self);
  if(id&&no&&no.has(id))id=null;
  if(id)lastRef=id;
  out+=esc(text.slice(i,m.index))+(id?'<button type="button" class="ref" data-ref="'+id+'">'+esc(k)+'</button>':esc(k));i=m.index+k.length}
 return out+esc(text.slice(i))}
function anc(id){if(AC[id])return AC[id];const m=new Map([[id,0]]),q=[id];while(q.length){const x=q.shift();for(const p of par[x]||[])if(!m.has(p)){m.set(p,m.get(x)+1);q.push(p)}}return AC[id]=m}
function blood(e,t){const A=anc(e),B=anc(t);let r=null;for(const[k,a]of A)if(B.has(k)){const c=B.get(k);if(!r||a+c<r[0]+r[1])r=[a,c,k]}return r}
const gf=(g,m,f)=>g==='f'?f:m;
const first=p=>{if(FN[p.id])return FN[p.id];const w=(p.sh||p.ph).split(' ');return w[0]==='Maria'&&w.length>2?w.slice(0,w[1].length<4?3:2).join(' '):w[0]};
const de=p=>(p.g==='f'?'da ':'do ')+first(p);
const LV=[['pai','mãe'],['avô','avó'],['bisavô','bisavó'],['trisavô','trisavó'],['tetravô','tetravó'],['pentavô','pentavó'],['hexavô','hexavó'],['heptavô','heptavó'],['octavô','octavó'],['eneavô','eneavó'],['decavô','decavó'],['undecavô','undecavó'],['dodecavô','dodecavó'],['tridecavô','tridecavó'],['tetradecavô','tetradecavó'],['pentadecavô','pentadecavó'],['hexadecavô','hexadecavó'],['heptadecavô','heptadecavó'],['octadecavô','octadecavó'],['eneadecavô','eneadecavó'],['icosavô','icosavó']];
const cap=t=>t[0].toUpperCase()+t.slice(1);
function bl(e,g,[a,c,k]){
 if(!a&&!c)return 'Tu';
 if(!a)return gf(g,...([['Filho','Filha'],['Neto','Neta'],['Bisneto','Bisneta'],['Trineto','Trineta']][c-1]||['Descendente','Descendente']));
 if(!c)return cap(gf(g,...(LV[a-1]||['antepassado','antepassada'])));
 if(a===1&&c===1)return gf(g,'Irmão','Irmã');
 if(a===1)return gf(g,...([['Sobrinho','Sobrinha'],['Sobrinho-neto','Sobrinha-neta'],['Sobrinho-bisneto','Sobrinha-bisneta']][c-2]||['Sobrinho','Sobrinha']));
 if(c===1)return gf(g,...([['Tio','Tia'],['Tio-avô','Tia-avó'],['Tio-bisavô','Tia-bisavó']][a-2]||['Tio','Tia']));
 const P=gf(g,'Primo','Prima'),n=Math.min(a,c),deg=n===2?'':' em '+(n-1)+'.º grau';
 if(a===c)return n===2?P+gf(g,' direito',' direita'):P+deg;
 if(a>c){const up=a-c,x=[...anc(e)].find(([id,dd])=>dd===up&&id[0]!=='_'&&anc(id).get(k)===c);
  return x&&LV[up-1]?P+deg+' '+(byId[x[0]].g==='f'?'da ':'do ')+LV[up-1][byId[x[0]].g==='f'?1:0]:P+gf(g,' afastado',' afastada')}
 return gf(g,...([['Filho','Filha'],['Neto','Neta']][c-a-1]||['Descendente','Descendente']))+' de primo'+deg;
}
function isPt(a,b){const E=['jst|mjb','it1|atx'];return E.includes(a+'|'+b)||E.includes(b+'|'+a)}
function isEx(a,b){const E=[];return E.includes(a+'|'+b)||E.includes(b+'|'+a)}
// Casais que tiveram filhos sem nunca casarem nem viverem juntos: não são marido e mulher, nem sogros ou cunhados um do outro.
function isNc(a,b){const E=[];return E.includes(a+'|'+b)||E.includes(b+'|'+a)}
const wed=(g,a,b)=>isEx(a,b)?gf(g,'Ex-marido','Ex-mulher'):isPt(a,b)?gf(g,'Companheiro','Companheira'):isNc(a,b)?gf(g,'Pai do filho','Mãe do filho'):gf(g,'Marido','Mulher');
function relOf(e,t){
 if(e===t)return LIGA?'Pessoa central':'Tu';
 const g=byId[t].g,b=blood(e,t);if(b)return bl(e,g,b);
 if((sp[e]||[]).includes(t))return wed(g,e,t);
 for(const s of sp[e]||[]){const b2=blood(s,t);if(b2){if(!isNc(e,s)){if(b2[0]===1&&!b2[1])return gf(g,'Sogro','Sogra');if(b2[0]===1&&b2[1]===1)return gf(g,'Cunhado','Cunhada')}return bl(s,g,b2)+' '+de(byId[s])}}
 for(const s of sp[t]||[]){const b3=blood(e,s);if(b3){const S=byId[s];if(isEx(t,s)||isNc(t,s))return wed(g,t,s)+' '+de(S);if(!b3[0]&&b3[1]===1)return gf(g,'Genro','Nora');if(b3[0]===1&&b3[1]===1)return gf(g,'Cunhado','Cunhada');
  if(b3[1]===1&&b3[0]>=2)return bl(e,g,b3)+' ('+gf(g,'marido','mulher')+' '+de(S)+')';return wed(g,t,s)+' '+de(S)}}
 for(const s of sp[e]||[])for(const s2 of sp[t]||[])if(blood(s,s2))return wed(g,t,s2)+' '+de(byId[s2]);
 for(const s2 in sp){if(s2===t||s2===e)continue;const b4=blood(s2,t);if(b4&&sp[s2].some(r=>blood(e,r)||(sp[e]||[]).some(z=>blood(z,r))))return bl(s2,g,b4)+' '+de(byId[s2])}
 return 'Família';
}
const EGOS={};CONF.egos.forEach(e=>{EGOS[e.key||e.id]=e.id});
const E0=CONF.egos.length?(CONF.egos[0].key||CONF.egos[0].id):'',CASAL=CONF.egos.slice(0,2).map(e=>e.key||e.id);
const RL={'-21':'Icosavós','-20':'Eneadecavós','-19':'Octadecavós','-18':'Heptadecavós','-17':'Hexadecavós','-16':'Pentadecavós','-15':'Tetradecavós','-14':'Tridecavós','-13':'Dodecavós','-12':'Undecavós','-11':'Decavós','-10':'Eneavós','-9':'Octavós','-8':'Heptavós','-7':'Hexavós','-6':'Pentavós','-5':'Tetravós','-4':'Trisavós','-3':'Bisavós','-2':'Avós','-1':'Pais','1':'Filhos','2':'Netos'};
let ego=E0,R={},selId=E0;
// Cor de cada lado (s do tree.json): p e m são os dois lados do casal central, k os filhos dos dois.
const SIDEC={p:'var(--pside)',m:'var(--mside)',k:'var(--gold)',x:'var(--xside)'},sideOf=id=>(byId[id]&&byId[id].s)||'p';
const KEY={};for(const k in EGOS)KEY[EGOS[k]]=k;
const egoId=k=>{const v=EGOS[k]||k;return byId[v]&&byId[v].n?v:null};
// Num link partilhado ou numa árvore ligada, o casal central pode não estar: começa em quem lá está.
if(!byId[ego])ego=selId=(SHARE&&byId[SHARE.root]||people.find(p=>p.n)||people[0]).id;
const egoSel=document.getElementById('egoSel');
egoSel.innerHTML=CONF.egos.map(e=>'<option value="'+esc(e.key||e.id)+'">'+esc(e.nome||e.id)+'</option>').join('');
document.title=CONF.titulo;{const h=document.getElementById('titulo');if(h)h.textContent=CONF.titulo;const d=document.getElementById('desc');if(d&&CONF.descricao)d.textContent=CONF.descricao}
// Onde dois ramos se unem: para cada casal entre os antepassados da pessoa central, e para ela com o cônjuge,
// os antepassados comuns aos dois (também por irmãos ligados em sibl, sem pais desenhados). O conjunto tem os mais
// próximos (o ponto em que os ramos se unem); out.both tem os que ficam para trás, comuns aos mesmos ramos.
function meetOf(e){const out=new Set();out.both=new Set();
 const casais=[...[e,...ancOf(e)].map(x=>(par[x]||[]).filter(y=>byId[y])),...(sp[e]||[]).filter(y=>byId[y]).map(y=>[e,y])];
 for(const[a,b]of casais){if(!b)continue;const A=new Set([a,...ancOf(a)]);
  const C=[b,...ancOf(b)].filter(y=>A.has(y));if(!C.length)continue;
  const up=new Set(C.flatMap(ancOf));for(const c of C)(up.has(c)?out.both:out).add(c)}
 for(const c of out)out.both.delete(c);
 return out}
/** Por onde chega um antepassado repetido a quem se está a ver: desce pelos filhos dele que são antepassados de `e` até onde a linha
 *  se divide, e diz em que casal as linhas se voltam a juntar. Texto com [[id|nome]]; '' se não for antepassado repetido. */
function viaMeet(id,e){const E=new Set([e,...ancOf(e)]),nm=x=>'[['+x+'|'+(byId[x].n||byId[x].ph)+']]';if(!E.has(id))return'';let z=id,k=[];
 for(let i=0;i<60;i++){k=childrenOf(z).filter(x=>byId[x]&&E.has(x));if(k.length!==1)break;z=k[0]}if(k.length<2)return'';
 const D=k.map(x=>new Set([x,...descOf(x)])),cp=couples.filter(c=>c[0]&&c[1]&&E.has(c[0])&&E.has(c[1])&&D.some((A,i)=>D.some((B,j)=>i!==j&&A.has(c[0])&&B.has(c[1])))).sort((x,y)=>(byId[x[0]].r??0)-(byId[y[0]].r??0))[0];
 const se=byId[e].sh||givenOf(byId[e])||byId[e].n,t=cp&&(CAS[cp[0]+'|'+cp[1]]||CAS[cp[1]+'|'+cp[0]]);
 return 'Aparece mais de uma vez: '+(byId[id].g==='f'?'é antepassada':'é antepassado')+' de [['+e+'|'+se+']] '+'por '+(k.length===2?'dois':k.length)+' filhos'+(z===id?'':' de '+nm(z))+', '+k.map(nm).join(' e ')+(cp?', cujas linhas se voltam a juntar no casamento de '+nm(cp[0])+' e '+nm(cp[1])+(t?' ('+pd(t).y+')':''):'')+'.'}
/** Tom (0–7) de cada antepassado comum: um por ramo, igual em todos os sítios. O ramo começa no casal em que os dois ramos se unem
 *  e leva a mesma cor até ao cimo, porque tudo o que está para trás é comum também; um ramo comum dentro de outro fica com a cor
 *  do mais próximo de hoje. O 0 é o mais vermelho: quanto mais longe de hoje se unem, menos vermelho (ver [data-m] em style.css). */
const TONS=8;let MCOR=new Map();
function meetCor(M){const S=new Set([...M,...M.both]),de=new Map(),T=new Map(),raiz=[];
 for(const id of S){if(de.has(id))continue;const c=couples.find(c=>c[1]&&(c[0]===id||c[1]===id)&&S.has(c[0])&&S.has(c[1])&&!de.has(c[0])&&!de.has(c[1])),g=c?[c[0],c[1]]:[id];g.forEach(x=>de.set(x,g))}
 for(const g of [...new Set([...M].map(x=>de.get(x)))].sort((a,b)=>byId[b[0]].r-byId[a[0]].r||byId[a[0]].x-byId[b[0]].x)){if(T.has(g[0]))continue;
  const n=raiz.push(g)-1,q=[...g];while(q.length){const x=q.pop();if(T.has(x)||!S.has(x))continue;for(const y of de.get(x)){T.set(y,n);q.push(...(par[y]||[]))}}}
 const passo=Math.min(2,(TONS-1)/Math.max(1,raiz.length-1));
 return new Map([...T].map(([id,n])=>[id,Math.round(n*passo)]))}
function setEgo(key,keep,focus){if(!egoId(key))key=SHARE&&egoId(SHARE.root)?SHARE.root:egoId(E0)?E0:(people.find(p=>p.n&&p.gen===5)||people.find(p=>p.n)).id;if(KEY[key])key=KEY[key];ego=egoId(key);const E=byId[ego];
 for(const p of people)R[p.id]=relOf(ego,p.id);
 if(LNS.length){drawLines();pills()}
 // Cor de cada cartão: a do lado; os antepassados diretos, dos avós para cima, têm a cor do seu ramo (a mesma das linhas).
 {const B=ramos();CARDS.forEach(b=>{b.dataset.s=sideOf(b.dataset.id);const br=B.get(b.dataset.id);if(br>=0)b.dataset.b=br;else delete b.dataset.b});
  document.querySelectorAll('#mini rect[data-id]').forEach(r=>{const br=B.get(r.dataset.id);r.dataset.f=br>=0?'var(--r'+br+')':SIDEC[sideOf(r.dataset.id)];r.setAttribute('fill',r.dataset.f)})}
 document.querySelectorAll('.p').forEach(b=>{b.querySelector('em').textContent=R[b.dataset.id]});
 document.querySelectorAll('.rl').forEach(l=>{const o=+l.dataset.r-E.r;l.querySelector('.rn').textContent=o===0?(CASAL.includes(KEY[ego]||ego)?'Vocês':'Irmãos e primos'):RL[o]||''});rlCabe();
 document.querySelectorAll('.p').forEach(b=>b.classList.toggle('me',b.dataset.id===ego));
 {const M=meetOf(ego);MCOR=meetCor(M);document.querySelectorAll('#stage .p').forEach(b=>{const t=MCOR.get(b.dataset.id);if(t>=0)b.dataset.m=t;else delete b.dataset.m;b.classList.toggle('meet',M.has(b.dataset.id));b.classList.toggle('both',M.both.has(b.dataset.id))});
  lgUpd()}
 const og=document.getElementById('egoOther');if(og)og.remove();
 if(!EGOS[key]&&![...egoSel.options].some(o=>o.value===key))egoSel.insertAdjacentHTML('beforeend','<optgroup id="egoOther" label="Pessoa central"><option value="'+key+'">'+esc(E.sh)+'</option></optgroup>');
 egoSel.value=key;
 document.getElementById('egoNote').textContent=EGOS[key]?'':'Pessoa central: '+E.sh;
 try{localStorage.setItem('arvore-ego:'+WHO,key)}catch(err){}
 renderAll();kolor();
 show(keep&&byId[selId]?selId:ego);
 if(focus)center(ego,true);
}
// Num esquema, a ficha e a vista vão para a nova pessoa central: a que estava aberta pode não estar lá desenhada.
egoSel.addEventListener('change',()=>ESQ?setEgo(egoSel.value,false,true):setEgo(egoSel.value,true));
// Endereço: #central[/pessoa aberta[/geração realçada]], ex.: #ana/rui/avos. Guardar ou partilhar o link volta à mesma vista.
const slug=t=>norm(t).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function rowSlug(r){const l=gens.querySelector('.rl[data-r="'+r+'"]');return(l&&slug(rlNome(l)))||'g'+r}
function rowOf(sl){if(!sl)return null;const l=[...gens.querySelectorAll('.rl')].find(x=>rowSlug(x.dataset.r)===sl);return l?l.dataset.r:/^g\d+$/.test(sl)?sl.slice(1):null}
function hashNow(){const k=KEY[ego]||ego,s=selId&&selId!==ego?selId:'',rw=rowSel!==null?rowSlug(rowSel):'';return k+(s||rw?'/'+(s||k):'')+(rw?'/'+rw:'')}
function updHash(){try{const h=hashNow();if(decodeURIComponent(location.hash.slice(1))!==h)history.replaceState(null,'','#'+h)}catch(err){}}
const readHash=()=>{let h='';try{h=decodeURIComponent(location.hash.slice(1))}catch(err){}const[k,s,rw]=h.split('/');return{k,s,rw}};
function applyHash(first,H){const{k,s,rw}=H||readHash();if(!first&&egoId(k)&&egoId(k)!==ego)setEgo(k,true);
 const id=s&&byId[s]?(EGOS[s]&&egoId(s))||s:null;if(id&&(first||id!==selId)){show(id);center(id)}
 const r=rowOf(rw);if(r!==rowSel)setRowTo(r)}
addEventListener('hashchange',()=>applyHash(false));
function center(id,smooth,keep){if(ESQ)return esqCenter(id,smooth);if(!keep)reveal(id);const p=byId[id],rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 scrollToPt(cx(p),cy(p),smooth&&!rm?'smooth':'auto');
 if(smooth)wrap.scrollIntoView({block:'nearest',behavior:rm?'auto':'smooth'})}

// O que falta saber de cada pessoa. Essenciais (contam para "Só incompletas"): nome, data e local de nascimento.
// Os outros só aparecem na ficha: fotografia, pais e, para quem nasceu antes de 1911, um registo (fonte).
function missing(p){const M=[];if(!p.n)return[['Nome',1]];
 if(!p.b&&!p.bd&&!p.ca&&!p.cy)M.push(['Data de nascimento',1]);if(!p.pl)M.push(['Local de nascimento',1]);
 if(!parentsOf(p.id)&&!p.rod&&!p.fim)M.push(['Pais',0]);if(!p.foto&&p.gen>=2)M.push(['Fotografia',0]);
 const y=p.b?pd(p.b).y:p.gen<2?1800:null;if(y&&y<1911&&!(p.src||[]).length)M.push(['Registo (fonte)',0]);
 if(p.dec&&!p.d&&p.gen>=1)M.push(['Data de falecimento',0]);return M}
const incomplete=p=>missing(p).some(x=>x[1]);
// Ficha de uma pessoa. tl: versão da linha do tempo (só com "Ver na árvore").
function card(id,tl){
 const p=byId[id];
 const par=parentsOf(id),kids=childrenOf(id);
 let h='<div class="hd">'+(p.foto?'<img class="bigph" src="'+fotoURL(p)+'" alt="Fotografia de '+esc(p.n||p.ph)+'">':'')+'<p class="rel">'+esc(R[id])+'</p><h2>'+esc(p.n||p.ph)+'</h2><div class="acts">'+(tl?'<button type="button" class="mk" data-go="'+id+'">Ver na árvore</button><button type="button" class="mk2" data-tlx>Fechar</button>':(id===ego?'<p class="central">Pessoa central da árvore</p>':p.n?'<button type="button" class="mk" data-mk="'+id+'">Tornar central</button>':'')+(API&&!SHARE?(PERM.editar?'<button type="button" class="mk2" data-ed="'+id+'">Editar dados</button>':'')+(p.n&&PERM.partilhar?'<button type="button" class="mk2" data-sh="'+id+'">Partilhar este ramo</button>':''):'')+(ancOf(id).length?'<button type="button" class="mk2" data-up="'+id+'">'+(UP.has(id)?'Mostrar ascendentes':'Esconder ascendentes')+'</button>':'')+(childrenOf(id).length?'<button type="button" class="mk2" data-col="'+id+'">'+(COL.has(id)?'Mostrar descendentes':'Esconder descendentes')+'</button>':''))+'</div></div><div><dl>';
 if(p.alc)h+='<dt>Conhecido por</dt><dd>'+esc(p.alc)+'</dd>';
 if(p.n){h+='<dt>Nascimento</dt><dd>'+(p.ca&&/^entre /.test(p.ca)?'Entre '+esc(p.ca.replace(/^entre /,''))+' (pela idade no casamento)':p.bd?esc(p.bd)+' (ano por saber)':p.b?fmt(p.b)+(pd(p.b).y>=1945?' ('+age(p.b)+' anos)':''):p.ca||p.cy?esc(p.ca||'c. '+p.cy)+' (ano aproximado)':'Por saber')+'</dd><dt>Nasceu em</dt><dd>'+esc(p.pl||'Por saber')+'</dd>'+(p.bh?'<dt>Hora</dt><dd>'+esc(p.bh)+'</dd>':'')+(p.bap?'<dt>Batismo</dt><dd>'+fmt(p.bap)+(p.bapl?', '+esc(p.bapl):'')+'</dd>':'')+(p.pad?'<dt>Padrinhos</dt><dd>'+linkify(p.pad,id,null,false,padNo(id))+'</dd>':'')+(p.pf?'<dt>Profissão</dt><dd>'+esc(p.pf)+'</dd>':'')+(p.ofi?'<dt>Ofício nos registos</dt><dd>'+p.ofi.map(o=>esc(ofTxt(o))).join('<br>')+'</dd>':'')+(p.res?'<dt>'+(p.dec?'Viveu em':'Vive em')+'</dt><dd>'+esc(p.res)+'</dd>':'')+(p.mor?'<dt>Moradas nos registos</dt><dd>'+p.mor.map(esc).join('<br>')+'</dd>':'')+(p.fis?'<dt>Descrição física</dt><dd>'+linkify(p.fis,id)+'</dd>':'')+(p.esc!==undefined?'<dt>Sabia escrever</dt><dd>'+(p.esc?'Sim (assinou)':'Não')+'</dd>':'')}
 else{h+='<dt>Dados</dt><dd>Por preencher</dd>';if(p.hint)h+='<dt>Apelido provável</dt><dd>'+esc(p.hint)+'</dd>'}
 h+=(sp[id]||[]).map(s=>{const c=casOf(id,s);const cn=casnOf(id,s);return c?'<dt>Casamento</dt><dd>'+fmt(c)+' com '+ref(s)+(p.dec||byId[s].dec?'':' ('+age(c)+' anos)')+(cn?'<br><small>'+linkify(cn,id)+'</small>':'')+'</dd>':''}).join('');
 if(CONTACT[id]){const c=CONTACT[id];if(c.a)h+='<dt>Morada</dt><dd>'+esc(c.a)+'</dd>';if(c.e)h+='<dt>Email</dt><dd>'+c.e.map(x=>'<a href="mailto:'+esc(x)+'">'+esc(x)+'</a>').join('<br>')+'</dd>'}
 if(p.dec)h+=(p.d?'<dt>Falecimento</dt><dd>'+fmt(p.d)+'</dd>':'<dt>Estado</dt><dd>'+(p.g==='f'?'Falecida':'Falecido')+'</dd>')+(p.dl?'<dt>Morreu em</dt><dd>'+esc(p.dl)+'</dd>':'');
 if(p.ob)h+='<dt>Óbito</dt><dd>'+linkify(p.ob,id)+'</dd>';
 if(p.cm)h+='<dt>Causa da morte</dt><dd>'+linkify(p.cm,id)+'</dd>';
 if(p.sep)h+='<dt>Sepultura</dt><dd>'+linkify(p.sep,id)+'</dd>';
 if(par&&!par[1]&&p.mae)h+='<dt>Pai</dt><dd>'+ref(par[0])+'</dd><dt>Mãe</dt><dd>'+esc(p.mae)+'</dd>';
 else if(par)h+=par[1]?'<dt>Pais</dt><dd>'+ref(par[0])+' e '+ref(par[1])+'</dd>':/a$/.test(nm(par[0]).split(' ')[0])?'<dt>Mãe</dt><dd>'+ref(par[0])+'</dd><dt>Pai</dt><dd>Por saber</dd>':'<dt>Pai</dt><dd>'+ref(par[0])+'</dd><dt>Mãe</dt><dd>Por saber</dd>';
 if(p.rod&&!par)h+='<dt>Pais</dt><dd>'+esc(rodT(p).replace('Pais desconhecidos: foi','Desconhecidos: foi'))+'</dd>';
 if(semReg(p))h+='<dt>Pais</dt><dd>'+esc(fimT(p))+'</dd>';
 if(p.sib)h+='<dt>Irmãos</dt><dd>'+linkify(p.sib,id,sibCircle(id),true)+'</dd>';
 if(kids.length)h+='<dt>Filhos</dt><dd>'+kids.map(k=>ref(k)).join(', ')+'</dd>';
 if(p.ofil)h+='<dt>'+(kids.length?'Outros filhos':'Filhos')+'</dt><dd>'+linkify(p.ofil,id,new Set(childrenOf(id)),true)+'</dd>';
 if(p.hist)h+='<dt>Relevância histórica</dt><dd>'+linkify(p.hist,id)+'</dd>';
 {const v=viaMeet(id,ego);if(v)h+='<dt>Ramo em comum</dt><dd>'+linkify(v,id)+'</dd>'}
 if(p.emi)h+='<dt>Emigração</dt><dd>'+p.emi.map(x=>linkify(x,id)).join('<br>')+'</dd>';
 if(p.mil)h+='<dt>Serviço militar</dt><dd>'+p.mil.map(x=>linkify(x,id)).join('<br>')+'</dd>';
 h+='</dl></div><div>'+comumTxt(id);
 if(p.bio)h+='<h3>Biografia</h3><p class="bio">'+linkify(p.bio,id)+'</p>';
 {const so=surOrig(id).filter(o=>!o.solo||o.pk);
  if(p.note||so.length){h+='<h3>Apelidos</h3>'+(p.note?'<p>'+linkify(p.note,id)+'</p>':'');
   if(so.length)h+='<ul class="sorig">'+so.map(o=>{const O=byId[o.o],f=O.g==='f';
    const quem=o.solo?'começa '+(p.g==='f'?'nela':'nele')+': os pais não o usavam':
     (o.cas?'do casamento com '+ref(o.cas)+(o.o!==o.cas?', que o tinha '+(byId[o.o].g==='f'?'da ':'do ')+ref(o.o):''):
     (o.nome?'do nome próprio '+(f?'da mãe, ':'do pai, ')+ref(o.o):
     ref(o.o)+' <small>('+ancN(o.n,f)+(O.b?', n. '+pd(O.b).y:'')+')</small>'+(o.comeca?', '+(f?'a primeira':'o primeiro')+' a usá-lo':', '+(f?'a mais antiga conhecida':'o mais antigo conhecido')+' até agora')));
    return '<li><b>'+esc(o.w)+'</b>: '+quem+(o.dub?' <small>(passa por uma ligação ainda por confirmar)</small>':'')+'</li>'}).join('')+'</ul>'}}
 if(p.tip)h+='<h3>Nota</h3><p>'+linkify(p.tip,id)+'</p>';
 if(p.disp)h+='<h3>Casamentos com dispensa</h3><ul>'+p.disp.map(([t,u])=>'<li>'+linkify(t,id)+' (<a href="'+esc(u)+'" target="_blank" rel="noopener">registo</a>)</li>').join('')+'</ul>';
 if(p.soc)h+='<h3>Redes sociais</h3><ul>'+p.soc.map(([t,u])=>'<li><a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t)+'</a></li>').join('')+'</ul>';
 if(p.src)h+='<h3>Fontes</h3><ul>'+p.src.map(([t,u])=>'<li><a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t)+'</a></li>').join('')+'</ul>';
 {const M=missing(p);if(M.length)h+='<h3>Por preencher</h3><p class="miss">'+M.map(([t,e])=>'<span'+(e?' class="ess"':'')+'>'+esc(t)+'</span>').join('')+'</p>'}
 if(p.look)h+='<h3>Onde procurar</h3><ul>'+p.look.map(l=>'<li>'+linkify(l,id)+'</li>').join('')+'</ul>';
 return h+'</div>';
}
function paint(el,id,tl){const p=byId[id],k=kOf(id);el.style.setProperty('--c',k?'var(--k'+k+')':p.s==='m'?'var(--mside)':p.s==='k'?'var(--gold)':'var(--pside)');el.innerHTML=card(id,tl)}
// Botões de janela na ficha: minimizar para uma linha e voltar ao normal. Como no sistema: à esquerda e redondos no Mac, à direita nos outros.
const MAC=/Mac|iPhone|iPad/.test((navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||navigator.userAgent);
// No telemóvel começa minimizada (fica no fundo do ecrã, sempre à vista); a escolha de cada pessoa fica guardada.
const FONE=matchMedia('(max-width:700px)');
let infoMin=FONE.matches;try{const v=localStorage.getItem('arvore-ficha-min');if(v!==null)infoMin=v==='1'}catch(err){}
function winCtl(){info.classList.toggle('min',infoMin);info.classList.toggle('wmac',MAC);info.classList.toggle('wwin',!MAC);
 const b=infoMin?['max','Mostrar a ficha toda','Aumentar']:['min','Minimizar a ficha para uma linha','Minimizar'];
 info.insertAdjacentHTML('afterbegin','<div class="wctl"><button type="button" class="wb '+b[0]+'" data-win aria-label="'+b[1]+'" title="'+b[2]+'" aria-expanded="'+!infoMin+'"></button></div>')}
// Minimizada, um toque em qualquer sítio da linha abre a ficha (no telemóvel o botão é pequeno para o dedo).
info.addEventListener('click',e=>{const b=e.target.closest('[data-win]');if(!b&&!(infoMin&&!e.target.closest('a,button,select,input')))return;infoMin=!infoMin;try{localStorage.setItem('arvore-ficha-min',infoMin?'1':'0')}catch(err){}
 info.querySelector('.wctl')?.remove();winCtl();fitH();info.querySelector('[data-win]')?.focus({preventScroll:true});
 if(!infoMin&&FONE.matches&&info.parentElement!==fsT)info.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
function show(id){
 selId=id;
 document.querySelectorAll('.p').forEach(b=>b.classList.toggle('sel',b.dataset.id===id));
 paint(info,id);winCtl();
 hl(id);
 if(ESQ)esqSel(id);
 updHash();
}
stage.addEventListener('click',e=>{const b=e.target.closest('.p');if(!b)return;if(b.classList.contains('col')){COL.delete(b.dataset.id);UP.delete(b.dataset.id);AUTO.delete(b.dataset.id);applyCol();center(b.dataset.id,false,true)}show(b.dataset.id)});
info.addEventListener('click',e=>{const b=e.target.closest('[data-mk]');if(b){setEgo(b.dataset.mk,false,true);const m=info.querySelector('.central');if(m){m.tabIndex=-1;m.focus({preventScroll:true})}}});
// --- Mapas: onde nasceram, viveram ou morreram (dados de src/data/lugares.json e mapas.json, juntos no build)
const MAPAS=/*@MAPAS*/null;
// O que se vê: nascimento (pl), onde viveram (res, que pode ter "; depois …"), óbito (dl) ou todos os lugares.
const MAPT={n:{k:['pl'],o:'onde nasceram',f:'lugar de nascimento'},v:{k:['res'],o:'onde viveram',f:'lugar onde viveram'},m:{k:['dl'],o:'onde morreram',f:'lugar de óbito'},t:{k:['pl','res','dl'],o:'todos os lugares',f:'algum lugar (nascimento, residência ou óbito)'}},MAPK={pl:'n.',res:'v.',dl:'†'};
const mapPl=(p,k)=>String(p[k]||'').split(';').map(x=>x.replace(/^\s*depois\s+/,'').trim()).filter(Boolean);
var MAPV='n';
// MAPUSER: quem está a ver mudou a escolha à mão; até lá, os mapas mostram a linha direta da pessoa central.
var MAPF=null,MAPUSER=false,MAPW='a';
function mapsRender(){const el=document.getElementById('maps');if(!el)return;
 if(!MAPAS){el.innerHTML='<p>Sem dados de mapas.</p>';return}
 if(!el.dataset.init){el.dataset.init=1;const f=document.getElementById('mapsf'),opts=people.filter(p=>p.n).sort((a,b)=>a.n.localeCompare(b.n,'pt'));
  if(f){f.innerHTML='<label>Ver <select id="mapt">'+Object.entries(MAPT).map(([k,v])=>'<option value="'+k+'">'+v.o+'</option>').join('')+'</select></label><label>Mostrar <select id="mapw"><option value="a">só ascendentes de…</option><option value="d">só descendentes de…</option><option value="">todas as pessoas</option></select></label><label id="mapl" hidden>Pessoa <select id="mapp">'+opts.map(p=>'<option value="'+p.id+'">'+esc(p.n)+'</option>').join('')+'</select></label>';
   const w=document.getElementById('mapw'),pp=document.getElementById('mapp'),upd=()=>{document.getElementById('mapl').hidden=!w.value;MAPW=w.value;MAPF=w.value?pp.value:null;mapsRender()};
   w.addEventListener('change',()=>{MAPUSER=true;if(w.value&&!byId[pp.value])pp.value=ego;upd()});pp.addEventListener('change',()=>{MAPUSER=true;upd()});
   document.getElementById('mapt').addEventListener('change',e=>{MAPV=MAPT[e.target.value]?e.target.value:'n';mapsRender()})}
  const goZone=i=>{const t=document.getElementById('map-z'+i);if(t)t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})};
  el.addEventListener('click',e=>{const b=e.target.closest('[data-zone]');if(b)goZone(b.dataset.zone)});
  el.addEventListener('keydown',e=>{const b=e.target.closest('g[data-zone]');if(b&&(e.key==='Enter'||e.key===' ')){e.preventDefault();goZone(b.dataset.zone)}})}
 if(!MAPUSER&&byId[ego]){MAPF=ego;const w=document.getElementById('mapw'),pp=document.getElementById('mapp');if(w&&pp){w.value=MAPW='a';pp.value=ego;document.getElementById('mapl').hidden=false}}
 // Só ascendentes (o que abre) ou só descendentes da pessoa escolhida; com "todas as pessoas" não há filtro.
 const line=MAPF&&byId[MAPF]?new Set([MAPF,...(MAPW==='d'?descOf(MAPF):ancOf(MAPF))]):null,base=people.filter(p=>p.n&&(!line||line.has(p.id)));
 const L=MAPAS.lugares,CC=MAPAS.concelhos,KM=111.2,dist=(a,b)=>Math.hypot((a.lon-b.lon)*Math.cos(a.lat*Math.PI/180),a.lat-b.lat)*KM;
 // Os lugares de cada pessoa, do tipo escolhido: uma pessoa pode estar em mais de um (nasceu num, viveu noutro).
 const T=MAPT[MAPV],prs=base.map(p=>({p,pls:T.k.flatMap(k=>mapPl(p,k).map(pl=>({pl,k})))})).filter(x=>x.pls.length);
 const onMap=prs.filter(x=>x.pls.some(y=>L[y.pl])),off=[...new Set(prs.flatMap(x=>x.pls.filter(y=>!L[y.pl]).map(y=>y.pl)))];
 const uniq=a=>[...new Set(a)],avg=(a,f)=>a.reduce((t,o)=>t+f(o)*o.ps.length,0)/a.reduce((t,o)=>t+o.ps.length,0);
 // Lugares (juntando os que caem no mesmo ponto) e concelhos com as pessoas de cada um; `ks` diz o que liga cada pessoa ao lugar.
 // Região: '' no continente; Açores, Madeira ou o país (`pais` em lugares.json) fora dele.
 const rgOf=l=>l.pais||(l.lon<-20?'Açores':l.lat<34?'Madeira':'');
 const spots={};prs.forEach(({p,pls})=>pls.forEach(({pl,k})=>{const l=L[pl];if(!l)return;const key=l.lat+','+l.lon,s=spots[key]=spots[key]||{lat:l.lat,lon:l.lon,c:l.concelho,rg:rgOf(l),names:new Set(),ps:[],ks:new Map()};s.names.add(pl.split(',')[0].replace(/\s*\(.*$/,'').trim());if(!s.ks.has(p.id)){s.ks.set(p.id,new Set());s.ps.push(p)}s.ks.get(p.id).add(k)}));
 const con={};Object.values(spots).forEach(s=>{const c=con[s.c]=con[s.c]||{name:s.c,rg:s.rg,spots:[]};c.spots.push(s)});
 Object.values(con).forEach(c=>{c.ps=uniq(c.spots.flatMap(s=>s.ps));c.lat=avg(c.spots,s=>s.lat);c.lon=avg(c.spots,s=>s.lon)});
 // Zonas: concelhos a menos de 35 km uns dos outros.
 const zs=[];Object.values(con).sort((a,b)=>b.ps.length-a.ps.length).forEach(c=>{const z=zs.find(z=>z.rg===c.rg&&z.cs.some(d=>dist(c,d)<35));if(z)z.cs.push(c);else zs.push({rg:c.rg,cs:[c]})});
 zs.forEach((z,i)=>{z.i=i;z.ps=uniq(z.cs.flatMap(c=>c.ps));z.lat=avg(z.cs,c=>c.lat);z.lon=avg(z.cs,c=>c.lon);z.name=z.cs[0].name;z.full=z.cs.length>1?z.cs.slice(0,-1).map(c=>c.name).join(', ')+' e '+z.cs.at(-1).name:z.name});
 zs.sort((a,b)=>b.ps.length-a.ps.length);
 const proj=(bb,w)=>{const k=Math.cos((bb[1]+bb[3])/2*Math.PI/180),s=w/((bb[2]-bb[0])*k);return{w,h:(bb[3]-bb[1])*s,x:lon=>(lon-bb[0])*k*s,y:lat=>(bb[3]-lat)*s,s}};
 const path=(rings,P)=>rings.map(r=>'M'+r.map(([lo,la])=>P.x(lo).toFixed(1)+' '+P.y(la).toFixed(1)).join('L')+'Z').join('');
 const bbOf=rings=>{const b=[180,90,-180,-90];rings.forEach(r=>r.forEach(([lo,la])=>{b[0]=Math.min(b[0],lo);b[1]=Math.min(b[1],la);b[2]=Math.max(b[2],lo);b[3]=Math.max(b[3],la)}));return b};
 const pad=(b,f)=>{const dx=(b[2]-b[0])*f,dy=(b[3]-b[1])*f;return[b[0]-dx,b[1]-dy,b[2]+dx,b[3]+dy]};
 // Em "todos os lugares", cada nome leva o que o liga ao lugar: n. (nasceu), v. (viveu), † (morreu).
 const mark=(p,ss)=>MAPV!=='t'?'':' <small class="map-k">'+T.k.filter(k=>ss.some(s=>s.ks.get(p.id)?.has(k))).map(k=>MAPK[k]).join(' ')+'</small>';
 const listPs=(ps,ss)=>ps.slice().sort((a,b)=>(a.b||'9').localeCompare(b.b||'9')).map(p=>whoB(p)+mark(p,ss)).join(', ');
 // Rótulos: à direita, à esquerda, por cima ou por baixo do círculo, sem tapar outros rótulos; se não couber, fica só o número.
 const labels=(items,fs,pre,W,H)=>{const boxes=(pre||[]).slice();return items.map(it=>{const w=it.t.length*fs*.56,h=fs*1.1;for(const[dx,dy,an]of[[it.r+4,0,'start'],[-it.r-4,0,'end'],[0,-it.r-h*.6,'middle'],[0,it.r+h*.9,'middle']]){const x0=an==='start'?it.x+dx:an==='end'?it.x+dx-w:it.x-w/2,y0=it.y+dy-h*.7,b=[x0,y0,x0+w,y0+h];if(b[0]>=2&&b[2]<=W-2&&b[1]>=0&&b[3]<=H&&!boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1])&&!items.some(o=>o!==it&&Math.hypot(Math.max(b[0]-o.x,0,o.x-b[2]),Math.max(b[1]-o.y,0,o.y-b[3]))<o.r)){boxes.push(b);return '<text class="ml" x="'+(it.x+dx).toFixed(1)+'" y="'+(it.y+dy+fs*.35).toFixed(1)+'" text-anchor="'+an+'" font-size="'+fs+'">'+esc(it.t)+'</text>'}}return ''}).join('')};
 const pin=(x,y,r,n,attrs,title,fs)=>'<g class="pin"'+attrs+'><title>'+esc(title)+'</title><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+r.toFixed(1)+'"/><text x="'+x.toFixed(1)+'" y="'+(y+fs*.36).toFixed(1)+'" text-anchor="middle" font-size="'+fs+'">'+n+'</text></g>';
 const sum=(line?(MAPW==='d'?'Descendentes de ':'Ascendentes de ')+esc(byId[MAPF].n)+' ('+base.length+' pessoas, com '+gf(byId[MAPF].g,'ele','ela')+'): ':'')+onMap.length+' de '+base.length+' pessoas têm '+T.f+' no mapa.'+(MAPV==='t'?' Ao lado de cada nome: n. nasceu, v. viveu, † morreu.':'')+(off.length?' Sem coordenadas: '+off.map(esc).join('; ')+'.':'');
 // Mapa de Portugal continental; os Açores, a Madeira e os outros países têm cada um o seu mapa pequeno ao lado.
 const pt=MAPAS.portugal,P=proj(pad(bbOf(pt),.03),420),zBtn=z=>' data-zone="'+z.i+'" tabindex="0" role="button" aria-label="'+esc(z.full+': '+z.ps.length+(z.ps.length===1?' pessoa':' pessoas')+'. Ver mapa da zona')+'"',nP=n=>n+(n===1?' pessoa':' pessoas');
 const rgRings=rg=>(MAPAS.ilhas||{})[rg]||(MAPAS.paises||{})[rg]||[];
 const rgs=[...new Set(zs.filter(z=>z.rg).map(z=>z.rg))];
 const ins=rgs.map(rg=>{const Z=zs.filter(z=>z.rg===rg),rr=rgRings(rg),n=Z.reduce((a,z)=>a+z.ps.length,0);
  const bb=rr.length?bbOf(rr):[Math.min(...Z.map(z=>z.lon))-.3,Math.min(...Z.map(z=>z.lat))-.3,Math.max(...Z.map(z=>z.lon))+.3,Math.max(...Z.map(z=>z.lat))+.3],Q=proj(pad(bb,.08),300);
  const it=Z.map(z=>({z,x:Q.x(z.lon),y:Q.y(z.lat),r:7+2.2*Math.sqrt(z.ps.length),t:z.name}));
  return '<figure class="map-in"><figcaption>'+esc(rg)+' <small>· '+nP(n)+'</small></figcaption><svg viewBox="0 0 300 '+Q.h.toFixed(0)+'" role="img" aria-label="Mapa de '+esc(rg)+' com o número de pessoas por zona"><path class="m-pt" d="'+path(rr,Q)+'"/>'+
   it.slice().sort((a,b)=>b.r-a.r).map(o=>pin(o.x,o.y,o.r,o.z.ps.length,zBtn(o.z),o.z.full+': '+nP(o.z.ps.length),12)).join('')+labels(it,13,[],300,Q.h)+'</svg></figure>'}).join('');
 const zp=zs.filter(z=>!z.rg).map(z=>({z,x:P.x(z.lon),y:P.y(z.lat),r:7+2.2*Math.sqrt(z.ps.length),t:z.name}));
 let h='<div class="map-top"><div class="map-l"><figure class="map"><svg viewBox="0 0 '+P.w+' '+P.h.toFixed(0)+'" role="img" aria-label="Mapa de Portugal com o número de pessoas por zona"><path class="m-pt" d="'+path(pt,P)+'"/>'+
  Object.keys(con).map(c=>CC[c]?'<path class="m-cc" d="'+path(CC[c],P)+'"/>':'').join('')+
  zp.slice().sort((a,b)=>b.r-a.r).map(o=>pin(o.x,o.y,o.r,o.z.ps.length,zBtn(o.z),o.z.full+': '+nP(o.z.ps.length),12)).join('')+labels(zp,13,[],P.w,P.h)+
  '</svg></figure>'+(ins?'<div class="map-ins">'+ins+'</div>':'')+'</div><div class="map-list"><h3>Por zona</h3><ul>'+zs.map(z=>'<li><b><button type="button" class="who" data-zone="'+z.i+'">'+esc(z.full)+'</button></b> · '+nP(z.ps.length)+(z.ps.length>5?'':'<br><small>'+listPs(z.ps,z.cs.flatMap(c=>c.spots))+'</small>')+'</li>').join('')+'</ul>'+
  '<p id="map-sum"><small>'+sum+'</small></p></div></div>';
 // Mapa de cada zona, com todos os lugares. Fora do continente, por baixo, a ilha ou o país.
 zs.forEach(z=>{const rings=z.cs.flatMap(c=>CC[c.name]||[]),sp=z.cs.flatMap(c=>c.spots);
  const rr=rgRings(z.rg).filter(r=>{const b=pad(bbOf([r]),.05);return sp.some(s=>s.lon>=b[0]&&s.lon<=b[2]&&s.lat>=b[1]&&s.lat<=b[3])});
  const bb=rings.length?bbOf(rings):rr.length?bbOf(rr):[Math.min(...sp.map(s=>s.lon))-.05,Math.min(...sp.map(s=>s.lat))-.05,Math.max(...sp.map(s=>s.lon))+.05,Math.max(...sp.map(s=>s.lat))+.05],Q=proj(pad(bb,.04),900);
  const items=sp.map(s=>({s,x:Q.x(s.lon),y:Q.y(s.lat),r:7+2.4*Math.sqrt(s.ps.length),t:[...s.names].join(', ')})).sort((a,b)=>b.s.ps.length-a.s.ps.length);
  const cl=z.cs.filter(c=>CC[c.name]).map(c=>{const b=bbOf(CC[c.name]),x=Q.x((b[0]+b[2])/2),y=Q.y((b[1]+b[3])/2),w=c.name.length*15*.56;return{x,y,t:c.name,box:[x-w/2,y-12,x+w/2,y+4]}});
  h+='<section class="map-z" id="map-z'+z.i+'"><h3>'+esc(z.full)+' <small>· '+nP(z.ps.length)+'</small></h3><div class="map-top"><figure class="map wide"><svg viewBox="0 0 900 '+Q.h.toFixed(0)+'" role="img" aria-label="Mapa de '+esc(z.full)+' com o número de pessoas por lugar">'+
   (rr.length?'<path class="m-pt" d="'+path(rr,Q)+'"/>':'')+z.cs.map(c=>CC[c.name]?'<path class="m-cz" d="'+path(CC[c.name],Q)+'"/>':'').join('')+cl.map(c=>'<text class="m-cn" x="'+c.x.toFixed(0)+'" y="'+c.y.toFixed(0)+'" text-anchor="middle">'+esc(c.t)+'</text>').join('')+
   items.slice().sort((a,b)=>b.r-a.r).map(o=>pin(o.x,o.y,o.r,o.s.ps.length,'',o.t+': '+o.s.ps.map(p=>p.n).join(', '),14)).join('')+labels(items,16,cl.map(c=>c.box),900,Q.h)+
   '</svg></figure><div class="map-list"><ul>'+items.map(o=>'<li><b>'+esc(o.t)+'</b> <small>('+esc(o.s.c)+')</small> · '+o.s.ps.length+'<br><small>'+listPs(o.s.ps,[o.s])+'</small></li>').join('')+'</ul></div></div></section>'});
 h+='<p class="map-src"><small>'+esc(MAPAS._fonte)+' Os lugares que só se encontraram pela freguesia ficam no centro dela.</small></p>';
 el.innerHTML=zs.length?h:'<p id="map-sum">'+sum+'</p>'}
const tabs=[...document.querySelectorAll('[role=tab]')];
let EXP={},exRoot=null;
function tab(t,f){tabs.forEach(b=>{const on=b===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;document.getElementById(b.getAttribute('aria-controls')).hidden=!on});if(t===tabs[0])fitH();if(t.id==='t-ex')exRender();if(t.id==='t-map')mapsRender();if(f)t.focus()}
tabs.forEach((b,i)=>{b.addEventListener('click',()=>tab(b));b.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();tab(tabs[(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length],true)}})});
// De que lado está cada pessoa, visto da pessoa central: com o casal central, o lado dos dados; com outra pessoa, a família de sangue
// dela (p), a do cônjuge (m), as duas (k) ou nenhuma (x).
let SIDE={},SPO=null;
function computeSides(){SIDE={};SPO=null;
 if(CEN.includes(ego)||!byId[ego]){people.forEach(p=>SIDE[p.id]=p.s);return}
 SPO=(sp[ego]||[]).find(x=>byId[x])||null;
 people.forEach(p=>{const a=!!blood(ego,p.id),b=!!(SPO&&blood(SPO,p.id));SIDE[p.id]=p.id===ego?'p':p.id===SPO?'m':a&&b?'k':a?'p':b?'m':'x'})}
// As tabs seguem a pessoa central (ego): primeiro os antepassados dela, depois a família de sangue e por fim os outros.
const parOrd=()=>{const A=anc(ego),l=!SPO&&ego===CEN[1]?'m':'p',g=p=>A.has(p.id)?0:SIDE[p.id]===l||SIDE[p.id]==='k'?1:2,G=new Map(people.map(p=>[p.id,g(p)]));return(a,b)=>G.get(a.id)-G.get(b.id)||a.r-b.r||a.x-b.x};
const parR=p=>p.id===ego?'':R[p.id]||'';
function renderGaps(){const by=parOrd(),who=p=>'<button type="button" class="who" data-go="'+p.id+'">'+esc(p.n||p.ph)+'</button>';
 const unk=people.filter(p=>!p.n).sort(by),lk=people.filter(p=>p.n&&p.look).sort(by),nd=people.filter(p=>p.n&&!p.look&&!p.b&&!p.bd).sort(by);
 let g='';
 if(unk.length)g+='<div><h3>Por identificar</h3><ul>'+unk.map(p=>'<li>'+who(p)+'<small>'+esc(p.hint?'Apelido provável: '+p.hint:'Nome por saber')+'</small></li>').join('')+'</ul></div>';
 if(lk.length)g+='<div><h3>Com pistas para seguir</h3><ul>'+lk.map(p=>'<li>'+who(p)+'<small>'+p.look.map(x=>esc(plainT(x))).join(' ')+'</small></li>').join('')+'</ul></div>';
 if(nd.length)g+='<div><h3>Sem data de nascimento</h3><div class="chips">'+nd.map(who).join('')+'</div></div>';
 const G=document.getElementById('gaps');if(G)G.innerHTML=g;}
document.getElementById('gaps')?.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){tab(tabs[0]);go(b.dataset.go)}});
function renderSN(){const S=document.getElementById('sn');if(!S)return;const GV=new Set(['Maria','Miguel','Manuel','Raquel','Inês','Isabel','Paulo','Nuno','Jorge','Clara','Catarina','Augusto','Ana']),PT=new Set(['de','da','do','dos','das','e']);
 const sur=p=>{if(!p.n)return[];let w=p.n.split(' ').slice(1);if(w[0]==='do'&&w[1]==='Céu')w=w.slice(2);while(w.length&&GV.has(w[0]))w=w.slice(1);return[...new Set(w.filter(x=>!PT.has(x)&&!/\.$/.test(x)))]};
 const key=p=>p.b||((p.gen>=0?[1830,1875,1900,1932,1960,1988,2015][p.gen]:1830+40*p.gen)+'-07-01');
 const who=p=>'<button type="button" class="who" data-go="'+p.id+'">'+esc(p.sh||p.n)+'</button>'+(p.b?' <small>'+pd(p.b).y+'</small>':'');
 // Com o casal central, os dois ramos de sempre (o de quem está ao centro primeiro); com outra pessoa, a família dela, a do cônjuge e os outros.
 let BR;if(!SPO&&CEN.includes(ego)){BR=[[CONF.ramos.p,p=>p.s!=='m'],[CONF.ramos.m,p=>p.s!=='p']];if(ego===CEN[1])BR.reverse()}
 else BR=[['Família '+esc(de(byId[ego])),p=>SIDE[p.id]==='p'||SIDE[p.id]==='k'],...(SPO?[['Família '+esc(de(byId[SPO])),p=>SIDE[p.id]==='m'||SIDE[p.id]==='k']]:[]),['Outros familiares',p=>SIDE[p.id]==='x']].filter(([,f])=>people.some(f));
 S.innerHTML=BR.map(([t,f])=>{const M={};people.filter(f).forEach(p=>sur(p).forEach(n=>(M[n]=M[n]||[]).push(p)));
  const rows=Object.entries(M).map(([n,l])=>[n,l.sort((a,b)=>key(a).localeCompare(key(b)))]).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'pt'));
  return '<div><h3>'+t+'</h3><table><thead><tr><th scope="col">Apelido</th><th scope="col" class="n">Pessoas</th><th scope="col">Primeiro</th><th scope="col">Último</th></tr></thead><tbody>'+rows.map(([n,l])=>'<tr><td>'+esc(n)+'</td><td class="n">'+l.length+'</td><td>'+who(l[0])+'</td><td>'+(l.length>1?who(l[l.length-1]):'<small>—</small>')+'</td></tr>').join('')+'</tbody></table></div>'}).join('');
 }
// --- Ofícios: os dos registos (ofi, públicos) e as profissões de hoje (pf, só com permissão)
// profN: forma masculina, sem notas entre parênteses nem o local ("na câmara"); pfL: separa "A, B e C"
// Ofícios em que o resto é só o sítio ou o patrão: "Motorista da câmara" e "Motorista de táxi" são ambos Motorista.
const PROF_DET=/^(cobrador|cobradora|vendedor|vendedora)$/i;
function profP(o){const n=(o.match(/\((.*?)\)/)||[])[1]||'',s=o.replace(/\s*\(.*?\)/g,'').trim(),w=s.split(/\s+/),m=PROF_DET.test(w[0])&&w.length>1?[s,w[0],w.slice(1).join(' ')]:s.match(/^(.*?)\s+((?:no|na|nos|nas|num|numa|em)\s+.*)$/);return{base:m?m[1]:s,extra:m?m[2]+(n?' ('+n+')':''):n}}
function profN(o){const w=profP(o).base.split(/\s+/),st=w.findIndex(x=>/^(de|do|da|dos|das)$/i.test(x));
 const r=w.map((x,i)=>st>=0&&i>=st?x:x.replace(/ora$/,'or').replace(/eira$/,'eiro').replace(/ária$/,'ário').replace(/ica$/,'ico')).join(' ');return r.charAt(0).toUpperCase()+r.slice(1).toLowerCase().replace(/\b(edp|isec)\b/g,x=>x.toUpperCase())}
function ofN(o){return profN(o).toLowerCase()}
// pfL: separa "A, B e C" sem partir o que está entre parênteses ("Professora (1990–2015), Diretora (2015)")
function pfL(s){s=String(s||'');const out=[];let d=0,cur='';for(let i=0;i<s.length;i++){const c=s[i];if(c==='(')d++;else if(c===')')d=Math.max(0,d-1);if(!d&&c===','){out.push(cur);cur='';continue}if(!d&&/\s/.test(c)&&/^\s+e\s+/.test(s.slice(i))){out.push(cur);cur='';i+=s.slice(i).match(/^\s+e\s+/)[0].length-1;continue}cur+=c}out.push(cur);return out.map(x=>x.trim()).filter(Boolean)}
// ofP: um ofício da lista `ofi` → {o, q, de, ate, nota}. Formatos: "ofício", "ofício (1890)", "ofício (1890–1902)",
// com "c. ", "antes de " ou "depois de " antes do ano e "; nota" no fim: "jornaleiro (c. 1881; no óbito do filho)".
function ofP(o){const m=String(o).match(/^(.*?)\s*\((.*)\)\s*$/),r={o:m?m[1]:String(o).trim(),q:'',de:'',ate:'',nota:''};if(!m)return r;const x=m[2].match(/^(c\.|antes de|depois de)? ?(\d{4})(?:–(\d{4}))?(?:; (.*))?$/);if(x){r.q=x[1]||'';r.de=x[2];r.ate=x[3]||'';r.nota=x[4]||''}else r.nota=m[2];return r}
function ofTxt(o){const r=ofP(o),y=r.de?(r.q?r.q+' ':'')+(r.ate?r.de+' a '+r.ate:r.de):'';return r.o+(y?' — '+y:'')+(r.nota?' ('+r.nota+')':'')}
function profItems(p){return[...(p.ofi||[]).map(o=>({o,k:ofN(o),old:1})),...pfL(p.pf).map(o=>({o,k:ofN(o)}))]}
function profRoots(p){return[...new Set(profItems(p).map(x=>x.k.split(' ')[0]))]}
function renderOF(){const O=document.getElementById('of');if(O){const by=parOrd(),yr=o=>(o.match(/\((.*)\)/)||[])[1]||'';
 const who=(p,x)=>'<li><button type="button" class="who" data-go="'+p.id+'">'+esc(p.n||p.ph)+'</button>'+(x||parR(p)?'<small>'+esc([parR(p),x].filter(Boolean).join(' · '))+'</small>':'')+'</li>';
 const G={},H={},T={};people.forEach(p=>{(p.ofi||[]).forEach(o=>{const k=ofN(o);T[k]=T[k]||profN(o);(G[k]=G[k]||[]).push([p,yr(o)])});
  pfL(p.pf).forEach(o=>{const k=ofN(o),x=profP(o).extra;T[k]=T[k]||profN(o);const L=H[k]=H[k]||[],e=L.find(y=>y[0]===p);if(e)e[1]=[e[1],x].filter(Boolean).join('; ');else L.push([p,x])})});
 const card=([k,l])=>'<div><h3>'+esc(T[k])+' <small>'+l.length+(l.length===1?' pessoa':' pessoas')+'</small></h3><ul>'+l.sort((a,b)=>by(a[0],b[0])).map(([p,x])=>who(p,x)).join('')+'</ul></div>';
 const sort=M=>Object.entries(M).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'pt'));
 const mv=people.filter(p=>(p.ofi||[]).length>1).sort(by);
 let h='';if(Object.keys(H).length)h+='<h3 class="ofh">Profissões</h3><div class="ofc">'+sort(H).map(card).join('')+'</div>';
 if(Object.keys(G).length)h+='<h3 class="ofh">Nos registos antigos</h3><div class="ofc">'+sort(G).map(card).join('')+'</div>';
 if(mv.length)h+='<h3 class="ofh">Mudanças de ofício nos registos</h3><div class="ofc"><div><ul>'+mv.map(p=>who(p,p.ofi.join(' → '))).join('')+'</ul></div></div>';
 O.innerHTML=h||'<p>Ainda não há ofícios na árvore.</p>'}}
document.getElementById('of')?.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){tab(tabs[0]);go(b.dataset.go)}});
const norm=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// --- Publicações: notícias, teses, necrologias, currículos e redes sociais. Os registos (FamilySearch, arquivos) ficam de fora.
const PUB_REG=/(^|\.)(familysearch\.org|arquivos\.pt|tombo\.pt|auc\.uc\.pt|geneall\.net|geni\.com|myheritage\.[a-z.]+|ancestry\.[a-z.]+)$/i;
const PUB_T=[['Notícias','notícia','notícias'],['Teses','tese','teses'],['Necrologias','necrologia','necrologias'],['Currículos e perfis','currículo ou perfil','currículos e perfis'],['Outros links','outro link','outros links'],['Redes sociais','rede social','redes sociais']];
const pubHost=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(err){return''}};
function pubTipo(d){const s=norm(d);return/^(noticia|fotogaleria|entrevista|reportagem|artigo)/.test(s)?0:/^tese/.test(s)?1:/^(necrologia|obituario)/.test(s)?2:/^(curriculo|ficha|perfil|registo orcid|autor|pagina)/.test(s)?3:4}
function pubLinks(p){return[...(p.src||[]).filter(([,u])=>pubHost(u)&&!PUB_REG.test(pubHost(u))).map(([d,u])=>({t:pubTipo(d),d:String(d).replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g,'$1'),u})),...(p.soc||[]).map(([d,u])=>({t:5,d,u}))]}
function renderPUB(){const O=document.getElementById('pub');if(O){const by=parOrd(),ab=new Set([...O.querySelectorAll('details[open]')].map(d=>d.dataset.id)),L=people.filter(p=>p.n).map(p=>[p,pubLinks(p)]).filter(x=>x[1].length).sort((a,b)=>by(a[0],b[0]));
 const nl=(n,i)=>n+' '+PUB_T[i][n===1?1:2];
 O.innerHTML=L.length?L.map(([p,l])=>{const c=PUB_T.map((x,i)=>l.filter(y=>y.t===i).length);
  return'<details class="pubp" data-id="'+p.id+'"'+(ab.has(p.id)?' open':'')+'><summary><b>'+esc(p.n)+'</b>'+(parR(p)?' <small>'+esc(parR(p))+'</small>':'')+'<span class="pubc">'+c.map((n,i)=>n?nl(n,i):'').filter(Boolean).join(' · ')+'</span></summary><div class="pubb">'
  +PUB_T.map((x,i)=>c[i]?'<h3>'+x[0]+'</h3><ul>'+l.filter(y=>y.t===i).map(y=>'<li><a href="'+esc(y.u)+'" target="_blank" rel="noopener">'+esc(y.d)+'</a> <small>'+esc(pubHost(y.u))+'</small></li>').join('')+'</ul>':'').join('')
  +'<p><button type="button" class="who" data-go="'+p.id+'">Ver '+esc(p.sh||p.n)+' na árvore</button></p></div></details>'}).join(''):'<p>Ainda não há notícias nem outras publicações na árvore.</p>';
 const n=L.reduce((a,x)=>a+x[1].length,0),N=document.getElementById('pubn'),B=document.getElementById('pubAll');
 if(N)N.textContent=L.length?L.length+(L.length===1?' pessoa':' pessoas')+' com '+n+(n===1?' link.':' links.'):'';
 if(B)B.hidden=!L.length}}
{const O=document.getElementById('pub'),B=document.getElementById('pubAll');if(O&&B){B.addEventListener('click',()=>{const d=[...O.querySelectorAll('details')],op=!d.every(x=>x.open);d.forEach(x=>x.open=op);B.textContent=op?'Fechar todas':'Abrir todas'});
  O.addEventListener('toggle',()=>{const d=[...O.querySelectorAll('details')];B.textContent=d.length&&d.every(x=>x.open)?'Fechar todas':'Abrir todas'},true)}}
const q=document.getElementById('q'),res=document.getElementById('res');
// No telemóvel o texto de ajuda é curto (sem o atalho de teclado), para caber ao lado do "Ir para…".
if(FONE.matches)q.placeholder='Procurar pessoa';
let hits=[],cur=0;
function go(id){const p=byId[id];reveal(id);show(id);q.value='';res.innerHTML='';
 if(isList()){document.querySelector('#list [data-id='+id+']')?.scrollIntoView({block:'center'});return}
 if(ESQ){esqCenter(id,true);return}
 const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 scrollToPt(cx(p),cy(p),rm?'auto':'smooth');
 wrap.scrollIntoView({block:'nearest',behavior:rm?'auto':'smooth'});}
function list(){const v=norm(q.value.trim());cur=0;
 if(!v){res.innerHTML='';hits=[];return}
 hits=people.filter(p=>norm((p.n||p.ph)+' '+R[p.id]+' '+(p.mae||'')+' '+(p.alc||'')).includes(v)).slice(0,8);
 res.innerHTML=hits.length?hits.map((p,i)=>'<button type="button" role="option" data-id="'+p.id+'"'+(i?'':' class="on"')+'>'+esc(p.n||p.ph)+'<small>'+esc(R[p.id])+'</small></button>').join(''):'<p>Ninguém encontrado</p>'}
q.addEventListener('input',list);
q.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&hits[cur]){e.preventDefault();go(hits[cur].id)}
 else if(e.key==='Escape'){q.value='';res.innerHTML=''}
 else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&hits.length){e.preventDefault();cur=(cur+(e.key==='ArrowDown'?1:hits.length-1))%hits.length;res.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',i===cur))}});
res.addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(b.dataset.id)});
document.addEventListener('click',e=>{if(!e.target.closest('.search'))res.innerHTML=''});

let sc=1,mmU=()=>{};
// A coluna fixa das gerações (#gens) tapa a esquerda da caixa: a árvore começa depois dela. vw: largura que sobra para a árvore.
const gut=()=>gens.offsetWidth||0,vw=()=>Math.max(0,wrap.clientWidth-gut());
/** Põe o ponto (x, y) da árvore à vista: ao meio na horizontal e, na vertical, à fração fy da altura (0,5 = meio). */
function scrollToPt(x,y,beh,fy){wrap.scrollTo({left:x*sc-vw()/2,top:y*sc-wrap.clientHeight*(fy??.5),behavior:beh||'auto'})}
/** Escala do desenho (k) com um desvio vertical (dy, só na impressão). Os nomes das gerações acompanham as linhas sem mudar de tamanho. */
function scale(k,dy){stage.style.transform=(dy?'translate(0,'+dy+'px) ':'')+'scale('+k+')';sizer.style.width=gut()+stageW*k+'px';sizer.style.height=stageH*k+'px';
 gens.querySelectorAll('.rl').forEach(l=>{const r=+l.dataset.r,on=TOP[r]!==undefined;l.hidden=!on;if(on){l.style.top=((TOP[r]+ROWH[r]/2)*k+(dy||0))+'px';l.style.maxHeight=Math.max(18,(ROWH[r]+GAPMIN-10)*k)+'px'}});rlCabe()}
function zoom(v){sc=Math.min(1.6,Math.max(.4,v));scale(sc);mmU()}
const fit=()=>zoom(Math.max(.6,(vw()-16)/stageW));
document.getElementById('zi').addEventListener('click',()=>ESQ?esqZoom(EZ+.15):zoom(sc+.15));
document.getElementById('zo').addEventListener('click',()=>ESQ?esqZoom(EZ-.15):zoom(sc-.15));
document.getElementById('fit').addEventListener('click',()=>ESQ?esqZoom(esqAjusta()):fit());
// "Árvore pequena" (menu Ver): a árvore toda fica pequena, no mínimo que ainda se lê. Desligar volta ao tamanho de antes.
// Fica guardado para a próxima visita.
{const b=document.getElementById('verT'),VZ=.7;let prev=null;
 window.setVer=on=>{window.verOn=on;b.checked=on;try{localStorage.setItem('arvore-ver',on?'1':'')}catch(err){}
  if(on){prev=sc;if(sc>VZ)zoom(VZ)}else{zoom(prev&&prev>VZ?prev:Math.max(sc,1));prev=null}};
 b.addEventListener('change',()=>setVer(b.checked))}
// Menu "Ver" (as opções de desenho da árvore): fecha com Esc e ao carregar fora dele.
{const m=document.getElementById('verM');document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false});
 m.addEventListener('keydown',e=>{if(e.key==='Escape'&&m.open){e.preventDefault();e.stopPropagation();m.open=false;m.querySelector('summary').focus()}})}
zoom(innerWidth>=1700?1.2:innerWidth>=1100?1.1:innerWidth<600?.85:1);
// Quando a caixa muda de tamanho (janela alargada ou estreitada), o ponto da árvore que estava no meio continua no meio.
{let mid=null,busy=false;const keep=()=>{if(wrap.clientWidth&&!busy)mid=[(wrap.scrollLeft+vw()/2)/sc,(wrap.scrollTop+wrap.clientHeight/2)/sc]};
 wrap.addEventListener('scroll',keep,{passive:true});
 let lw=0,lh=0;const back=()=>{busy=true;scrollToPt(mid[0],mid[1]);setTimeout(()=>{busy=false;keep()},60)};
 const re=()=>{const w=wrap.clientWidth,h=wrap.clientHeight;if(!mid||!w||(w===lw&&h===lh))return;lw=w;lh=h;back()};
 new ResizeObserver(re).observe(wrap);addEventListener('resize',re);
 // Com `at` ([x, y] da árvore e [x, y] na caixa), esse ponto da árvore fica nesse sítio da caixa; sem ele, fica o que estava no meio.
 const z0=zoom;zoom=(v,at)=>{const m=mid;z0(v);if(!wrap.clientWidth)return;if(at){wrap.scrollTo(at[0]*sc+gut()-at[2],at[1]*sc-at[3]);if(!busy)keep()}else if(m){mid=m;back()}}}
// Dois dedos na árvore: afastar aumenta e juntar diminui, com o ponto entre os dedos sempre debaixo deles (o browser já não amplia a página toda).
{let P=null;const md=t=>{const r=wrap.getBoundingClientRect();return{d:Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)||1,x:(t[0].clientX+t[1].clientX)/2-r.left,y:(t[0].clientY+t[1].clientY)/2-r.top}};
 wrap.addEventListener('touchstart',e=>{if(e.touches.length!==2){P=null;return}const a=md(e.touches);P={d:a.d,z:sc,x:(wrap.scrollLeft+a.x-gut())/sc,y:(wrap.scrollTop+a.y)/sc}},{passive:true});
 wrap.addEventListener('touchmove',e=>{if(!P||e.touches.length!==2)return;if(e.cancelable)e.preventDefault();const a=md(e.touches);zoom(P.z*a.d/P.d,[P.x,P.y,a.x,a.y])},{passive:false});
 const fim=e=>{if(e.touches.length<2)P=null};wrap.addEventListener('touchend',fim);wrap.addEventListener('touchcancel',fim)}
// A caixa da árvore cabe no ecrã: vai até ao fundo da janela. Se o cabeçalho ocupar mais de metade do ecrã (ou no telemóvel),
// fica com a altura que cabe depois de descer a página até às ferramentas.
// No telemóvel descontam-se a faixa por baixo da árvore ("Ver como" e legendas) e a ficha minimizada, que ficam sempre à vista.
function fitH(){const wrap=document.getElementById(ESQ?'esqV':'wrap');if(!wrap.offsetParent)return;const tb=document.querySelector('.tbar'),fx=getComputedStyle(tb).position==='absolute'?0:tb.offsetHeight;
 {const T=wrap.parentElement;if(T.classList.contains('fsOn')||document.fullscreenElement===T){const c=info.parentElement===T?getComputedStyle(info):null;
  wrap.style.height=innerHeight-fx-(c&&c.position==='relative'&&c.display!=='none'?info.offsetHeight+parseFloat(c.marginBottom):0)+'px';return}}
 const ex=fx+(getComputedStyle(info).position==='sticky'?info.offsetHeight+28:0);const sec=wrap.closest('section'),t=wrap.getBoundingClientRect().top+scrollY,above=wrap.getBoundingClientRect().top-sec.getBoundingClientRect().top;
 const h=t<innerHeight/2&&!FONE.matches?innerHeight-t-16:innerHeight-above-16;wrap.style.height=Math.max(ex?340:420,Math.round(h-ex))+'px'}
addEventListener('resize',fitH);
// Ecrã completo: a árvore ocupa o ecrã todo. Usa a API do browser; onde não houver (iPhone), a caixa fica fixa por cima da página.
const fsB=document.getElementById('fsB'),fsT=wrap.parentElement;
// Em ecrã completo só se vê o que está dentro da caixa da árvore: a ficha passa para lá, a flutuar à direita, e no fim volta ao seu lugar.
const fsMark=document.createComment('ficha');
function fsInfo(on){if(on&&info.parentElement!==fsT){info.before(fsMark);fsT.appendChild(info)}else if(!on&&fsMark.parentNode){fsMark.replaceWith(info)}}
function fsSet(on){fsInfo(on);fsB.setAttribute('aria-pressed',on);fsB.setAttribute('aria-label',on?'Sair do ecrã completo':'Ecrã completo');fsB.title=on?'Sair do ecrã completo (Esc)':'Ver a árvore em ecrã completo (Esc para sair)';fitH()}
fsB.addEventListener('click',()=>{const on=document.fullscreenElement===fsT||fsT.classList.contains('fsOn');
 if(on){if(document.fullscreenElement)document.exitFullscreen();else{fsT.classList.remove('fsOn');fsSet(false)}return}
 if(fsT.requestFullscreen)fsT.requestFullscreen().catch(()=>{fsT.classList.add('fsOn');fsSet(true)});else{fsT.classList.add('fsOn');fsSet(true)}});
document.addEventListener('fullscreenchange',()=>fsSet(document.fullscreenElement===fsT));
addEventListener('keydown',e=>{if(e.key==='Escape'&&fsT.classList.contains('fsOn')){fsT.classList.remove('fsOn');fsSet(false)}});
// ===== Extra features =====
const MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const GV2=new Set(['Maria','Miguel','Manuel','Raquel','Inês','Isabel','Paulo','Nuno','Jorge','Clara','Catarina','Augusto','Ana']),PT2=new Set(['de','da','do','dos','das','e']);
function surOf(p){if(!p.n)return[];let w=p.n.split(' ').slice(1);if(w[0]==='do'&&w[1]==='Céu')w=w.slice(2);while(w.length&&GV2.has(w[0]))w=w.slice(1);return w.filter(x=>!PT2.has(x)&&!/\.$/.test(x))}
// De onde vem cada apelido: sobe pelos pais que o usam até ao mais antigo. As grafias com z/s e ç/ss e as formas no feminino (-a/-o) contam como o mesmo.
// Se nenhum dos pais o usa, pode vir do nome próprio de um deles (um filho que usa como apelido o nome do pai) ou do casamento.
const snK=w=>norm(String(w).toLowerCase().replace(/ç/g,'ss')).replace(/z$/,'s').replace(/a$/,'o');
const ANC_N=['','pai','avô','bisavô','trisavô','tetravô','pentavô','hexavô','heptavô','octavô','eneavô','decavô','undecavô','duodecavô'];
function ancN(n,f){const w=ANC_N[n]||(n+'.º avô');return f?(n===1?'mãe':w.replace(/ô$/,'ó')):w}
function surOrig(id){const P=byId[id];if(!P||!P.n)return[];const out=[];
 const has=(x,k)=>byId[x]&&surOf(byId[x]).some(w=>snK(w)===k),given=(x,k)=>byId[x]&&byId[x].n&&givenOf(byId[x]).split(' ').some(w=>snK(w)===k);
 // dub: o caminho passa por alguém cuja ligação aos pais ainda está por confirmar (dito na nota).
 const dubOf=x=>/liga[cç][aã]o (aos pais )?por confirmar/i.test((byId[x]&&byId[x].note)||'');
 const up=(x,k,seen)=>{let best={o:x,n:0,dub:false};for(const q of (par[x]||[]))if(has(q,k)&&!seen.has(q)){seen.add(q);const r=up(q,k,seen);if(r.n+1>best.n||(r.n+1===best.n&&byId[r.o].r<byId[best.o].r))best={o:r.o,n:r.n+1,dub:r.dub||dubOf(x)}}return best};
 for(const w of [...new Set(surOf(P))]){const k=snK(w);if(out.some(o=>o.k===k))continue;
  let r=up(id,k,new Set([id])),via='';
  if(!r.n){const g=(par[id]||[]).find(q=>given(q,k));const s=(sp[id]||[]).find(q=>has(q,k));
   if(g)r={o:g,n:1,nome:true,dub:dubOf(id)};else if(s){const t=up(s,k,new Set([s]));r={o:t.o,n:t.n,cas:s,dub:t.dub}}}
  const O=byId[r.o],pk=(par[r.o]||[]).filter(q=>byId[q]);
  out.push({w,k,o:r.o,n:r.n,nome:!!r.nome,cas:r.cas||null,dub:!!r.dub,comeca:r.o!==id&&!r.nome&&pk.length>0&&!pk.some(q=>has(q,k)&&!given(q,k)),solo:r.o===id&&!r.cas,pk:pk.length>0})}
 return out}
function givenOf(p){if(!p.n)return'';const s=surOf(p),w=p.n.split(' ');let i=1;if(w[1]==='do'&&w[2]==='Céu')i=3;while(i<w.length&&GV2.has(w[i]))i++;return w.slice(0,i).join(' ')}
function md(p){if(p.b){const{y,m,d}=pd(p.b);return{m,d,y}}if(p.bd){const r=p.bd.match(/(\d+)\s+de\s+(\S+)/i);if(r){const m=MES.indexOf(r[2].toLowerCase())+1;if(m)return{m,d:+r[1],y:null}}}return null}
const whoB=p=>'<button type="button" class="who" data-go="'+p.id+'">'+esc(p.n||p.ph)+'</button>';
function goTree(id){tab(tabs[0]);go(id)}
document.addEventListener('click',e=>{const b=e.target.closest('.xp [data-go]');if(!b)return;if(b.closest('#tl'))tlShow(b.dataset.go,b);else goTree(b.dataset.go)});
// Linha do tempo: a ficha abre ao lado (em ecrãs estreitos, fixa em cima) sem sair da lista.
var tlSel=null;const tlInfo=document.getElementById('tlinfo');
function tlShow(id,from){if(!byId[id])return;tlSel=id;paint(tlInfo,id,true);tlInfo.classList.remove('empty');tlInfo.scrollTop=0;
 document.querySelectorAll('#tl [data-go]').forEach(b=>b.classList.toggle('on',b.dataset.go===id));
 // Em ecrãs estreitos a ficha fica fixa em cima: o nome em que se carregou passa para logo abaixo dela.
 if(from&&getComputedStyle(tlInfo).order==='-1'){const y=from.getBoundingClientRect().top,h=tlInfo.getBoundingClientRect().bottom+12;if(y<h)scrollBy(0,y-h)}}
function tlClose(){tlSel=null;tlInfo.classList.add('empty');tlInfo.removeAttribute('style');tlInfo.innerHTML='<p class="tlph">Carrega num nome para ver a ficha aqui.</p>';document.querySelectorAll('#tl .on').forEach(b=>b.classList.remove('on'))}
tlInfo.addEventListener('click',e=>{if(e.target.closest('[data-tlx]'))tlClose();const r=e.target.closest('[data-ref]');if(r)tlShow(r.dataset.ref)});
info.addEventListener('click',e=>{const r=e.target.closest('[data-ref]');if(r){go(r.dataset.ref);center(r.dataset.ref,true)}});

// --- highlight the line between the central person and the selected one
function chainUp(e,k){const out=[e];let cur=e,g=0;while(cur!==k&&g++<12){const dk=anc(cur).get(k);const nx=(par[cur]||[]).find(p=>anc(p).get(k)===dk-1);if(!nx)break;out.push(nx);cur=nx}return out}
function link(e,t){const b=blood(e,t);if(!b)return null;const up=chainUp(e,b[2]),dn=chainUp(t,b[2]);dn.pop();return up.concat(dn.reverse())}
function route(e,t){if(e===t)return[e];let r=link(e,t);if(r)return r;
 for(const s of sp[e]||[]){r=link(s,t);if(r)return[e].concat(r)}
 for(const s of sp[t]||[]){r=link(e,s);if(r)return r.concat([t])}
 for(const s of sp[e]||[])for(const s2 of sp[t]||[]){r=link(s,s2);if(r)return[e].concat(r,[t])}return null}
function seg(a,b){const A=byId[a],B=byId[b];
 if(A.r===B.r){if((sp[a]||[]).includes(b))return 'M'+cx(A)+' '+cy(A)+'H'+cx(B);const y=top(A)-14;return 'M'+cx(A)+' '+top(A)+'V'+y+'H'+cx(B)+'V'+top(B)}
 const[C,P]=A.r>B.r?[A,B]:[B,A],pc=parentsOf(C.id),mY=(pc&&LN.get(couples.indexOf(pc)))||top(P)+ch(P)+LANE0;
 if(pc&&pc[1]&&!HID.has(pc[0])&&!HID.has(pc[1])){const mx=(cx(byId[pc[0]])+cx(byId[pc[1]]))/2,y=cy(P);return rpath([[cx(C),top(C)],[cx(C),mY],[mx,mY],[mx,y],[cx(P),y]],7)}
 return rpath([[cx(C),top(C)],[cx(C),mY],[cx(P),mY],[cx(P),top(P)+ch(P)]],7)}
const hlT=document.getElementById('hlT');
function hl(id){const el=document.getElementById('hl');if(!el)return;
 const r=hlT.checked&&id!==ego?route(ego,id):null,nodes=(r||[]).filter(x=>byId[x]);
 // Também os ascendentes diretos (pais, avós, …) de quem está selecionado. Com a pessoa central aberta não se realça nada:
 // a linha direta dela já vem desenhada mais forte e com a cor de cada ramo.
 const up=hlT.checked&&byId[id]&&id!==ego?ancOf(id):[],all=new Set(nodes);if(up.length)[id,...up].forEach(x=>all.add(x));
 // Se o antepassado onde a ligação sobe se liga por mais de um caminho (ramos que se unem), realçam-se todos os caminhos.
 const pairs=new Set(),k=nodes.length?nodes.reduce((a,x)=>byId[x].r<byId[a].r?x:a):null,ka=k?new Set():null;
 if(k)for(const x of nodes)if(x!==k&&ancOf(x).includes(k))for(const y of [x,...ancOf(x)])if(y===k||ancOf(y).includes(k)){all.add(y);ka.add(y)}
 let d='';const add=(a,b)=>{const key=a<b?a+'|'+b:b+'|'+a;if(pairs.has(key)||HID.has(a)||HID.has(b))return;pairs.add(key);d+=seg(a,b)};
 for(let i=1;i<nodes.length;i++)add(nodes[i-1],nodes[i]);
 if(ka)for(const x of ka)for(const p of par[x]||[])if(ka.has(p))add(x,p);
 for(const x of up.length?[id,...up]:[])for(const p of par[x]||[])if(byId[p])add(x,p);
 el.setAttribute('d',d);wrap.classList.toggle('hl-on',all.size>1);
 let n=0;document.querySelectorAll('.p').forEach(b=>{const on=all.has(b.dataset.id);b.classList.toggle('onp',on);if(on&&!HID.has(b.dataset.id))n++});
 // Quantas caixas à vista ficaram realçadas, ao lado do "Ver como".
 const hn=document.getElementById('hlN');if(hn){const on=all.size>1&&n>0;hn.hidden=!on;hn.textContent=on?n+(n===1?' caixa realçada':' caixas realçadas'):''}}
hlT.addEventListener('change',()=>hl(selId));
// --- Ajuda de cores: a pessoa central e o cônjuge mantêm o verde/castanho; os outros têm a cor da ligação a um deles
function kOn(){const c=document.getElementById('clT');return!!c&&c.checked}
function kBl(id,base){let best=null;for(const e of base){const b=blood(e,id);if(b&&(!best||b[0]+b[1]<best[0]+best[1]))best=b}
 if(!best)return null;const[a,c]=best;return!c?(a===1?'pais':a===2?'avos':'ante'):!a?(c===1?'filhos':'netos'):a===1?(c===1?'irm':'sob'):c===1?'tios':'primos'}
function kOf(id){if(!kOn())return null;const base=[ego,...(sp[ego]||[])].filter(x=>byId[x]);if(base.includes(id))return null;
 const k=kBl(id,base);if(k)return k;
 return(sp[id]||[]).some(s2=>['pais','avos','ante','filhos','netos','irm','sob'].includes(kBl(s2,base)))?'afp':'afim'}
function kolor(){const on=kOn();document.getElementById('clg').hidden=!on;fitH();if(window.incApply)window.incApply();
 const E=byId[ego],S=(sp[ego]||[]).filter(x=>byId[x]).map(x=>first(byId[x]));document.getElementById('clgE').textContent=first(E)+(S.length?' e '+S.join(', '):'');
 document.querySelectorAll('.p[data-id],.li[data-id]').forEach(b=>{const k=on&&kOf(b.dataset.id);if(k)b.dataset.k=k;else delete b.dataset.k});
 document.querySelectorAll('#mini rect[data-id]').forEach(r=>{if(!r.dataset.f)r.dataset.f=r.getAttribute('fill');const k=on&&kOf(r.dataset.id);r.setAttribute('fill',k?'var(--k'+k+')':r.dataset.f)});show(selId)}
{const c=document.getElementById('clT');try{c.checked=localStorage.getItem('arvore-cores')==='1'}catch(err){}
 c.addEventListener('change',()=>{try{localStorage.setItem('arvore-cores',c.checked?'1':'0')}catch(err){}kolor()});if(c.checked)kolor()}

// --- Só incompletas: esbate quem já tem nome, data e local de nascimento
{const c=document.getElementById('incT');{const n=people.filter(incomplete).length,l=c.closest('label');if(l)l.lastChild.textContent=' Só incompletas ('+n+')'}const apply=()=>{const on=c.checked;document.getElementById('wrap').classList.toggle('inc-on',on);listEl.classList.toggle('inc-on',on);
  document.querySelectorAll('.p[data-id],.li[data-id]').forEach(b=>b.classList.toggle('inc',incomplete(byId[b.dataset.id])))};
 c.addEventListener('change',apply);window.incApply=apply}
// --- atalhos de teclado (só no separador da árvore e fora de campos de texto)
function stepTo(id,k){const p=byId[id];if(!p)return null;const V=x=>byId[x]&&!HID.has(x);
 if(k==='ArrowUp')return(par[id]||[]).filter(V).sort((a,b)=>cx(byId[a])-cx(byId[b]))[0]||null;
 if(k==='ArrowDown'){const K=childrenOf(id).filter(V);return K.sort((a,b)=>Math.abs(cx(byId[a])-cx(p))-Math.abs(cx(byId[b])-cx(p)))[0]||null}
 const d=k==='ArrowRight'?1:-1,row=people.filter(q=>q.r===p.r&&V(q.id)&&(cx(q)-cx(p))*d>0);return row.sort((a,b)=>Math.abs(cx(a)-cx(p))-Math.abs(cx(b)-cx(p)))[0]?.id||null}
function openKeys(){openDlg('Atalhos de teclado','<dl class="keys"><dt><kbd>/</kbd></dt><dd>Procurar pessoa pelo nome</dd><dt><kbd>↑</kbd></dt><dd>Ir para o pai ou a mãe</dd><dt><kbd>↓</kbd></dt><dd>Ir para um filho ou filha</dd><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Ir para quem está ao lado, na mesma geração</dd><dt><kbd>Esc</kbd></dt><dd>Tirar o realce da geração e o filtro "Só incompletas"</dd><dt><kbd>?</kbd></dt><dd>Mostrar estes atalhos</dd></dl><p class="hint">Carregar no nome de uma geração, à esquerda, realça essa linha.</p>')}
document.getElementById('keys').addEventListener('click',openKeys);
document.addEventListener('keydown',e=>{if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||document.getElementById('p-arvore').hidden||dlg.open)return;
 const t=e.target,typing=!!(t.closest&&t.closest('input,textarea,select,[contenteditable=true]'));
 if(e.key==='/'&&!typing){e.preventDefault();q.focus();q.select();return}
 if(typing||(t.closest&&t.closest('[role=tab]')))return;
 if(e.key==='?'){e.preventDefault();openKeys();return}
 if(e.key==='Escape'){const c=document.getElementById('incT');let did=false;if(rowSel!==null){setRowTo(null);did=true}if(c.checked){c.checked=false;window.incApply();did=true}if(did)e.preventDefault();return}
 if(isList()||!/^Arrow(Up|Down|Left|Right)$/.test(e.key))return;const lr=/Left|Right/.test(e.key),nx=ESQ&&lr?esqLado(selId,e.key==='ArrowRight'?1:-1):stepTo(selId,e.key);if(nx){e.preventDefault();go(nx);if(ESQ){esqC.querySelector('.eq.sel')?.focus({preventScroll:true});return}const b=stage.querySelector('.p[data-id="'+nx+'"]');if(b)b.focus({preventScroll:true})}});
// --- jump to a branch
{const J=TREE.jump.filter(([i])=>byId[i]);
 const s=document.getElementById('jump');s.insertAdjacentHTML('beforeend',J.map(([i,t])=>'<option value="'+i+'">'+esc(t)+'</option>').join(''));
 s.addEventListener('change',()=>{if(s.value){if(isList()){document.querySelector('#list [data-id='+s.value+']')?.scrollIntoView({block:'center'})}else center(s.value,true)}s.value=''})}

// --- minimap (as posições e o tamanho vêm de arruma())
{const M=document.getElementById('mini');
 M.innerHTML='<svg viewBox="0 0 '+stageW+' '+stageH+'" width="220" height="40">'+people.map(p=>'<rect data-id="'+p.id+'" data-r="'+p.r+'" rx="12" fill="'+SIDEC[sideOf(p.id)]+'" opacity=".55"/>').join('')+'<rect id="mmv" fill="none" stroke="var(--gold)"/></svg>';
 const v=M.querySelector('#mmv');
 mmU=()=>{v.setAttribute('x',wrap.scrollLeft/sc);v.setAttribute('y',wrap.scrollTop/sc);v.setAttribute('width',vw()/sc);v.setAttribute('height',wrap.clientHeight/sc)};
 wrap.addEventListener('scroll',mmU,{passive:true});addEventListener('resize',mmU);
 let drag=false;const to=e=>{const r=M.querySelector('svg').getBoundingClientRect();scrollToPt((e.clientX-r.left)/r.width*stageW,(e.clientY-r.top)/r.height*stageH)};
 M.addEventListener('pointerdown',e=>{drag=true;M.setPointerCapture(e.pointerId);to(e)});M.addEventListener('pointermove',e=>{if(drag)to(e)});M.addEventListener('pointerup',()=>drag=false);mmU()}

// --- list view
const tw=document.querySelector('.tw'),listEl=document.getElementById('list'),vT=document.getElementById('vTree'),vL=document.getElementById('vList');
function isList(){return !listEl.hidden}
function renderList(){const L=[...document.querySelectorAll('.rl')].map(rlNome);
 listEl.innerHTML=rows.map((_,r)=>r).map(r=>{const ps=people.filter(p=>p.r===r).sort((a,b)=>a.x-b.x);if(!ps.length)return'';
  return '<section><h3>'+esc(L[r]||rows[r])+'</h3><div class="lg">'+ps.map(p=>'<button type="button" class="li'+(p.id===ego?' me':'')+'" data-id="'+p.id+'" data-s="'+p.s+'">'+(p.foto?'<img src="'+fotoURL(p)+'" alt="">':'')+'<b>'+(p.dec?'† ':'')+esc(p.n?p.sh:p.ph)+'</b><small>'+esc(R[p.id]||'')+'</small></button>').join('')+'</div></section>'}).join('')}
listEl.addEventListener('click',e=>{const b=e.target.closest('.li');if(b){show(b.dataset.id);info.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}});
function setView(list){listEl.hidden=!list;tw.hidden=list;vT.setAttribute('aria-pressed',!list);vL.setAttribute('aria-pressed',list);try{localStorage.setItem('arvore-vista2',list?'lista':'arvore')}catch(err){}if(!list){mmU();fitH();esqRender()}}
vT.addEventListener('click',()=>setView(false));vL.addEventListener('click',()=>setView(true));

// --- birthdays
function bdays(){const t=new Date(),T=new Date(t.getFullYear(),t.getMonth(),t.getDate());
 return people.filter(p=>p.n&&!p.dec).map(p=>{const x=md(p);if(!x)return null;let n=new Date(T.getFullYear(),x.m-1,x.d);if(n<T)n=new Date(T.getFullYear()+1,x.m-1,x.d);return{p,x,n,days:Math.round((n-T)/864e5),turns:x.y?n.getFullYear()-x.y:null}}).concat(WED().map(w=>{let n=new Date(T.getFullYear(),w.x.m-1,w.x.d);if(n<T)n=new Date(T.getFullYear()+1,w.x.m-1,w.x.d);return{p:w.A,w,x:w.x,n,days:Math.round((n-T)/864e5),turns:n.getFullYear()-w.x.y}})).filter(Boolean).sort((a,b)=>a.days-b.days)}
// "Só vivos" (ligado por omissão): esconde quem já morreu e os casamentos em que um dos dois já morreu.
function vivo(o){const c=document.getElementById('bdVivos');return !(c&&c.checked)||(o.w?!o.w.A.dec&&!o.w.B.dec:!o.p.dec)}
document.getElementById('bdVivos')?.addEventListener('change',()=>renderBD());
function renderBD(){const B=bdays().filter(vivo),up=B.slice(0,5);
 document.getElementById('bday').innerHTML=up.length?'<span>Próximos aniversários</span>'+up.map(o=>'<button type="button" class="bd" data-go="'+o.p.id+'"><b>'+(o.w?esc(givenOf(o.w.A))+' e '+esc(givenOf(o.w.B)):esc(o.p.sh))+'</b> '+o.x.d+' '+MES[o.x.m-1].slice(0,3)+' · '+(o.days===0?'hoje':o.days===1?'amanhã':'daqui a '+o.days+' dias')+(o.turns?(o.w?' · '+o.turns+' anos de casamento':' · faz '+o.turns):'')+'</button>').join(''):'';
 const cm=new Date().getMonth();
 document.getElementById('bdm').innerHTML=MES.map((m,i)=>{const l=people.filter(p=>p.n).map(p=>({p,x:md(p)})).concat(WED().map(w=>({p:w.A,w,x:w.x}))).filter(o=>o.x&&o.x.m===i+1&&vivo(o)).sort((a,b)=>a.x.d-b.x.d);
  return '<div class="'+(i===cm?'now':'')+'"><h3>'+m[0].toUpperCase()+m.slice(1)+(i===cm?' <small>este mês</small>':'')+'</h3>'+(l.length?'<ul>'+l.map(o=>{const y=o.x.y,ag=y&&!o.p.dec?new Date().getFullYear()-y:null;if(o.w)return '<li class="wd"><span class="dd">'+o.x.d+'</span> Casamento de '+whoB(o.w.A)+' e '+whoB(o.w.B)+' <small>faz '+(new Date().getFullYear()-o.x.y)+' anos</small></li>';return '<li><span class="dd">'+o.x.d+'</span> '+(o.p.dec?'† ':'')+whoB(o.p)+(ag||parR(o.p)?' <small>'+esc([ag?'faz '+ag:'',parR(o.p)].filter(Boolean).join(' · '))+'</small>':'')+'</li>'}).join('')+'</ul>':'<p>Sem datas conhecidas.</p>')+'</div>'}).join('')}

// --- timeline
function renderTL(){const ev=[];people.forEach(p=>{if(!p.n)return;if(p.b)ev.push({t:p.b,k:'b',p});if(p.d)ev.push({t:p.d,k:'d',p})});WED().forEach(w=>ev.push({t:w.t,k:'c',p:w.A,w}));ev.sort((a,b)=>a.t.localeCompare(b.t));
 let h='',dec=null;for(const e of ev){const y=pd(e.t).y,dc=Math.floor(y/10)*10;if(dc!==dec){if(dec!==null)h+='</ol>';h+='<h3>Década de '+dc+'</h3><ol>';dec=dc}
  if(e.k==='c'){h+='<li class="c"><time datetime="'+e.t+'">'+fmt(e.t)+'</time><span>Casam '+whoB(e.w.A)+' e '+whoB(e.w.B)+'</span></li>';continue}
  h+='<li class="'+e.k+'"><time datetime="'+e.t+'">'+fmt(e.t)+'</time><span>'+(e.k==='b'?gf(e.p.g,'Nasce','Nasce'):gf(e.p.g,'Morre','Morre'))+' '+whoB(e.p)+(e.k==='b'&&e.p.pl?' <small>em '+esc(e.p.pl)+'</small>':'')+' <small class="r">'+esc(R[e.p.id]||'')+'</small></span></li>'}
 document.getElementById('tl').innerHTML=h?h+'</ol>':'<p>Ainda não há datas.</p>';
 if(tlSel&&byId[tlSel])tlShow(tlSel);else if(tlSel)tlClose()}

// --- trivia
// Número de filhos de cada casal: o maior entre os que estão na árvore e o que os dados dizem (ver "A maior ninhada").
function ninhadas(){const NW={um:1,uma:1,dois:2,duas:2,'três':3,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,catorze:14,quinze:15},
 num=w=>/^\d+$/.test(w)?+w:NW[w.toLowerCase()]||0,NR='(\\d+|'+Object.keys(NW).join('|')+')',IR='irm(?:[ãa]os?|[ãa]s?)',FL='filh[oa]s?',F=new Map();
 const put=(c,n,min,why)=>{if(!c||!n)return;const f=F.get(c)||{c,n:0,min:false,why:''};if(n>f.n){f.n=n;f.min=min;f.why=why}F.set(c,f)};
 couples.forEach(c=>{if(c[2].length)put(c,c[2].length,false,'')});
 people.forEach(p=>{if(!p.sib)return;const c=couples.find(c=>c[2].includes(p.id));if(!c)return;const t=String(p.sib);
  let m=t.match(new RegExp('\\bd[oa]s\\s+'+NR+'\\s+'+IR+'(?![\\p{L}])','iu'));if(m)return put(c,num(m[1]),false,p.id);
  m=t.match(new RegExp('^(pelo menos\\s+)?'+NR+'\\s+'+IR+'(?:\\s+e\\s+'+NR+'\\s+'+IR+')?(?![\\p{L}])','iu'));if(m)put(c,num(m[2])+(m[3]?num(m[3]):0)+1,!!m[1],p.id)});
 people.forEach(p=>{const cs=couples.filter(c=>c[0]===p.id||c[1]===p.id);if(!cs.length)return;const c=cs.slice().sort((a,b)=>b[2].length-a[2].length)[0];
  if(p.ofil){const o=String(p.ofil).replace(/\([^)]*\)/g,'').split(/,|;|\se\s/).filter(x=>/^\s*\p{Lu}/u.test(x)).length;put(c,c[2].length+o,false,p.id)}
  for(const t of [p.note,p.tip])if(t){const m=String(t).match(new RegExp('(?:tem|teve|tiveram|pelo menos)\\s+(pelo menos\\s+)?'+NR+'\\s+'+FL+'(?:\\s+e\\s+'+NR+'\\s+'+FL+')?(?![\\p{L}])','iu'));
   if(m)put(c,num(m[2])+(m[3]?num(m[3]):0),/pelo menos/i.test(m[0]),p.id)}});
 return [...F.values()].sort((a,b)=>b.n-a.n||b.c[2].length-a.c[2].length)}
// Nascimentos escritos em texto corrido nos "Outros filhos" e nos "Irmãos": "Fulano (n. 1/02/1870; …)", "Beltrano (1872)", "Sicrano, batizado a 3/04/1875".
// Ficam de fora os dos netos ("mãe de Fulano, n. c. 1901"), os meios-irmãos, os casamentos e tudo o que o texto dá como incerto.
function nascEm(t){const out=[];
 plainT(t||'').replace(/(?<!\p{L})(?:mãe|pai|filh[oa]s?)(?!\p{L})[^);]*/giu,'').split(/;|\.\s+(?=\p{Lu})/u).forEach(s=>{
  if(/confirmar|provavelmente|talvez|mei[oa]s?-irm|\?/i.test(s))return;let fim=-1;
  for(const m of s.matchAll(/(?:(?<!\p{L})(n\.|nascid[oa]|nasceu|bat\.|bap\.|batizad[oa])[^;(),\d]*?|(\p{Lu}[\p{L} ]*)\()(?:(\d{1,2})\/(\d{1,2})\/)?(\d{4})(?!\d)/gu)){
   if(m[2]&&/casad|casou|mulher|marido|viúv/i.test(s.slice(s.lastIndexOf(')',m.index)+1,m.index+m[2].length)))continue;
   // O batizado de quem já teve o nascimento contado não é outro filho.
   if(/^ba/.test(m[1]||'')&&fim>=0&&!/\)/.test(s.slice(fim,m.index)))continue;
   if(m[1]&&/^–\d{4}/.test(s.slice(m.index+m[0].length)))continue; // "n. 1701–1719": vários irmãos juntos
   fim=m.index+m[0].length;out.push({y:+m[5],m:+m[4]||0,d:+m[3]||0,ap:!m[3]})}});
 return out}
// Idade de cada pessoa no nascimento do primeiro e do último filho conhecidos: [{p, n, ult, pri}], com ult e pri = {a, y, ap, k}
// (ap: idade aproximada, porque falta uma das datas certas). "pri" só existe quando os dados mostram que foi mesmo o primeiro:
// a ficha di-lo, ou nasceu até dois anos depois do casamento de quem só casou uma vez.
function idadesFilhos(){const NN=ninhadas(),W=WED(),
 dt=p=>{if(p.b)return{...pd(p.b),ap:false};const m=String(p.bap||p.cy||p.ca||'').match(/\d{4}/);return m?{y:+m[0],m:0,d:0,ap:true}:null},
 ord=x=>x.y*1e4+x.m*100+x.d;
 return people.filter(p=>p.n).map(p=>{const P=dt(p),cs=couples.filter(c=>c[0]===p.id||c[1]===p.id);if(!P||!cs.length)return null;
  const ks=cs.flatMap(c=>c[2]).filter(x=>byId[x]),n=Math.max(ks.length,...NN.filter(f=>cs.includes(f.c)).map(f=>f.n));
  const B=[...ks.map(k=>{const x=dt(byId[k]);return x&&{...x,k}}).filter(Boolean),...nascEm(p.ofil),...ks.flatMap(k=>nascEm(byId[k].sib))]
   .map(x=>{const ap=x.ap||P.ap;return{...x,ap,a:x.y-P.y-(!ap&&(x.m<P.m||(x.m===P.m&&x.d<P.d))?1:0)}}).filter(x=>x.a>=12&&x.a<=(p.g==='f'?52:85)).sort((a,b)=>ord(a)-ord(b));
  if(!B.length)return null;const pri=B[0],ult=B[B.length-1],k=pri.k&&byId[pri.k],tx=x=>plainT([x.note,x.bio,x.sib].filter(Boolean).join(' '));
  const w=W.filter(w=>w.A===p||w.B===p),umaVez=cs.length===1&&!/segund[ao]s? (?:casamento|núpcias|mulher|marido)|primeir[ao] (?:casamento|mulher|marido)|(?:era|já|ficou) viúv/i.test(tx(p));
  const dito=k&&/(?:filh[oa] mais velh[oa]|primeir[oa] filh[oa])(?! (?:com este|conhecid))|[Ee]ra o mais velho/.test(plainT([k.note,k.sib].filter(Boolean).join(' '))),logo=umaVez&&w.length===1&&pri.y-w[0].x.y<=2;
  return{p,n,ult,pri:dito||logo?pri:null}}).filter(Boolean)}
// Resumo curto de um nome muito repetido: os nomes compostos que se repetem (ex.: "Maria de X (3)") e a lista
// completa só quando se abre "Ver as N".
function nameSum(g,l){const cm={},re=new RegExp('^'+g.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\s+(?:d[aoe]s?\\s+)?\\S+)?');
 l.forEach(p=>{const m=p.n.match(re);if(m&&m[0]!==g)cm[m[0]]=(cm[m[0]]||0)+1});
 const rep=Object.entries(cm).filter(x=>x[1]>1).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 return(rep.length?' Repetem-se:'+trL(rep.map(([k,n])=>'<b>'+esc(k)+'</b>: '+n+' pessoas')):'')+'<details class="trd"><summary>Ver as '+l.length+' pessoas</summary>'+trL(l.map(whoB),true)+'</details>'}
// Curiosidades que listam muita gente: uma linha por pessoa ou por grupo (lista com marcas), para se ler bem.
// trG: um grupo (mês, ano) numa linha, com as pessoas escondidas num abrir/fechar.
// Uma lista com mais de 12 linhas mostra as 8 primeiras; as outras ficam em "Mais N", para abrir.
const trL=(a,all)=>{const li=l=>l.map(x=>'<li>'+x+'</li>').join('');return '<ul class="trl">'+(a.length>12&&!all?li(a.slice(0,8))+'<li class="trm"><details><summary>Mais '+(a.length-8)+'</summary><ul class="trl">'+li(a.slice(8))+'</ul></details></li>':li(a))+'</ul>'},trG=(t,a)=>'<details><summary>'+t+'</summary>'+trL(a)+'</details>',
 // trT: tabela (cabeçalho e linhas); com mais de 12 linhas, as 8 primeiras à vista e as outras em "Mais N".
 trT=(h,rows)=>{const tb=r=>'<table class="nta trt"><thead><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+r.map(c=>'<tr>'+c.map((x,i)=>i?'<td>'+x+'</td>':'<th>'+x+'</th>').join('')+'</tr>').join('')+'</tbody></table>';return rows.length>12?tb(rows.slice(0,8))+'<details class="trm"><summary>Mais '+(rows.length-8)+'</summary>'+tb(rows.slice(8))+'</details>':tb(rows)};
// Cada curiosidade divide-se pelos dois lados da família, sempre pela mesma ordem; os filhos do casal central contam nos dois.
// Só fica por dividir o que não é de nenhum lado (ou só existe juntando os dois), quando só se vê um dos lados,
// e quando a pessoa central descende dos dois: para ela, os dois lados são a sua família.
function renderTR(){
 const S=['p','m'],WE=WED(),NI=ninhadas(),IF=idadesFilhos(),faz=l=>{const no=p=>!l||p.s===l||p.s==='k',tem=c=>[c[0],c[1]].some(x=>x&&byId[x]&&no(byId[x])),M=new Map();
  curios(people.filter(no),couples.filter(tem),WE.filter(w=>no(w.A)||no(w.B)),NI.filter(x=>tem(x.c)),IF.filter(o=>no(o.p)),!l).forEach(([t,x])=>{if(!M.has(t))M.set(t,[]);M.get(t).push(x)});
  // Curiosidades com o mesmo título juntam-se numa só caixa, uma por linha.
  return new Map([...M].map(([t,xs])=>[t,xs.length>1?trL(xs):xs[0]]))};
 // Uma lista (ul) não pode ficar dentro de um p.
 const cx=x=>x.includes('<ul')||x.includes('<details')||x.includes('<table')?'<div class="trx">'+x+'</div>':'<p>'+x+'</p>';
 const T=faz(''),D=!LIGA&&byId[ego].s!=='k'&&S.every(l=>people.filter(p=>p.n&&p.s===l).length>3)?S.map(l=>[l,faz(l)]):[];
 document.getElementById('tr').innerHTML=[...new Set([...T.keys(),...D.flatMap(([,m])=>[...m.keys()])])].map(t=>{const d=D.filter(([,m])=>m.has(t));
  return '<div><h3>'+t+'</h3>'+(d.length?d.map(([l,m])=>'<h4 class="trs ld-'+l+'">'+esc(CONF.lados[l])+'</h4>'+cx(m.get(t))).join(''):cx(T.get(t)))+'</div>'}).join('')}
// As curiosidades de um conjunto de pessoas: [título, texto]. `todos`: é a árvore inteira.
function curios(people,couples,WE,NI,IF,todos){const N=people.filter(p=>p.n),out=[];
 if(todos){const E=byId[ego],A=[...anc(ego)].filter(([x,d])=>d&&byId[x]),g=Math.max(0,...A.map(x=>x[1])),lj=A.filter(x=>x[1]===g&&byId[x[0]].n).map(x=>byId[x[0]]),sg=people.filter(p=>p.id!==ego&&blood(ego,p.id)).length;
  if(A.length)out.push(['À volta '+de(E),whoB(E)+' tem '+A.length+(A.length===1?' antepassado':' antepassados')+' na árvore, até '+g+(g===1?' geração':' gerações')+' para trás'+(lj.length?', onde '+(lj.length>1?'estão ':'está ')+lj.slice(0,2).map(whoB).join(' e '):'')+'. Ao todo, '+sg+(sg===1?' pessoa é da sua família':' pessoas são da sua família')+' de sangue.'])}
 const born=N.filter(p=>p.b).sort((a,b)=>a.b.localeCompare(b.b));
 if(born.length>1){const a=born[0],z=born[born.length-1];out.push(['Do mais antigo ao mais recente','De <b>'+pd(a.b).y+'</b> a <b>'+pd(z.b).y+'</b>: entre o nascimento mais antigo conhecido, '+whoB(a)+', e o mais recente, '+whoB(z)+', passaram '+(pd(z.b).y-pd(a.b).y)+' anos.'])}
 const gens=new Set(people.map(p=>p.r)).size;out.push(['Quantos somos','<b>'+gens+' gerações</b> e '+people.length+' pessoas na árvore, '+N.length+' com nome conhecido, dos antepassados mais antigos que conhecemos aos filhos e sobrinhos.'])
 const gc={};N.forEach(p=>{const g=givenOf(p).split(' ')[0];if(g)(gc[g]=gc[g]||[]).push(p)});const topG=Object.entries(gc).sort((a,b)=>b[1].length-a[1].length);
 if(topG[0]&&topG[0][1].length>1){const tg=topG.filter(x=>x[1].length===topG[0][1].length);out.push(['O nome mais repetido',tg.map(x=>'<b>'+esc(x[0])+'</b>').join(' e ')+', em '+topG[0][1].length+' pessoas'+(tg.length>1?' cada':'')+'.'+tg.map(x=>nameSum(x[0],x[1])).join('')])}
 const mar=N.filter(p=>/^Maria\b/.test(p.n));if(mar.length>2&&topG[0][0]!=='Maria')out.push(['Tantas Marias','<b>'+mar.length+'</b> pessoas começam o nome por Maria.'+nameSum('Maria',mar)]);
 const sc={};N.forEach(p=>new Set(surOf(p)).forEach(s=>(sc[s]=sc[s]||[]).push(p)));const topS=Object.entries(sc).sort((a,b)=>b[1].length-a[1].length)[0];
 if(topS)out.push(['O apelido mais comum','<b>'+esc(topS[0])+'</b>, em '+topS[1].length+' pessoas.']);
 // Nomes que na árvore são ao mesmo tempo nome próprio e apelido: uma tabela pequena, só com as contagens.
 {const bg={};N.forEach(p=>{const f=p.n.split(' ')[0];if(sc[f])bg[f]=(bg[f]||0)+1});const L=Object.entries(bg).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  if(L.length)out.push(['Nome próprio e apelido',(L.length>1?L.length+' nomes que são':'Um nome que é')+' ao mesmo tempo nome próprio e apelido (número de pessoas):<table class="nta"><thead><tr><th></th><th>Nome</th><th>Apelido</th></tr></thead><tbody>'+L.map(([f,n])=>'<tr><th>'+esc(f)+'</th><td>'+n+'</td><td>'+sc[f].length+'</td></tr>').join('')+'</tbody></table>'])}
 // A maior ninhada: não só os filhos que estão na árvore, mas também o que está escrito nos dados: na ficha de um filho
 // ("6 irmãos: …", "2 irmãs e 1 irmão", "Pelo menos 9 irmãos", "dos quatro irmãos") e na de um dos pais ("Outros filhos",
 // "Teve pelo menos 9 filhos", "Tem uma filha e dois filhos"). Fica o maior número de cada casal.
 {const n=NI,f=n[0];if(f&&f.n>1){const[a,b,k]=f.c,nm2=c=>whoB(byId[c[0]])+(c[1]?' e '+whoB(byId[c[1]]):''),q=x=>(x.min?'pelo menos ':'')+x.n;
  let t=nm2(f.c)+' tiveram '+q(f)+' filhos.';
  t+=(k.length>=f.n?' Estão todos na árvore:':' Na árvore '+(k.length===1?'só está':'só estão')+(f.why&&!k.includes(f.why)?' (o número vem da ficha de '+whoB(byId[f.why])+')':'')+':')+trL(k.map(i=>whoB(byId[i])));
  const nx=n.slice(1,4).filter(x=>x.n>1);if(nx.length)t+='A seguir:'+trL(nx.map(x=>nm2(x.c)+': '+q(x)+' filhos'));
  out.push(['A maior ninhada',t])}}
 // Padres com filhos na árvore: quem tem um ofício de clérigo (padre, presbítero, cura, prior, abade, vigário, cónego) e filhos.
 {const CL=/\b(padre|presb[ií]tero|sacerdote|cl[eé]rigo|cura|prior|abade|vig[aá]rio|c[oó]nego)\b/i,PD=N.filter(p=>(p.ofi||[]).some(o=>CL.test(o))&&childrenOf(p.id).some(k=>byId[k]));
  if(PD.length)out.push(['Padres com filhos','O celibato não impediu que '+(PD.length>1?'estes padres tivessem':'este padre tivesse')+' descendência, que chegou até à família:'+trL(PD.map(p=>whoB(p)+' <small>('+(p.ofi||[]).filter(o=>CL.test(o)).map(o=>esc(ofTxt(o))).join('; ')+')</small>, pai de '+childrenOf(p.id).filter(k=>byId[k]).map(k=>whoB(byId[k])).join(', ')))])}
 // Os pais e as mães mais velhos, cada um no seu cartão: ao nascer o último filho, nas famílias com muitos (5 ou mais),
 // e ao nascer o primeiro, quando se sabe que foi mesmo o primeiro.
 {const top=(L,f,c)=>L.sort((a,b)=>f(b).a-f(a).a).slice(0,3).map(o=>{const x=f(o);return whoB(o.p)+' '+(x.ap?'com cerca de ':'aos ')+x.a+' anos ('+(x.k?whoB(byId[x.k])+', ':'')+x.y+(c?'; pelo menos '+o.n+' filhos':'')+')'});
  [['m','Os pais mais velhos'],['f','As mães mais velhas']].forEach(([g,t])=>{const G=IF.filter(o=>(o.p.g==='f')===(g==='f')),U=G.filter(o=>o.n>=5),I=G.filter(o=>o.pri);
   const h=[U.length?'<b>No último filho</b> (famílias com 5 ou mais):'+trL(top(U,o=>o.ult,true)):'',I.length?'<b>No primeiro filho</b> (quando se sabe qual foi):'+trL(top(I,o=>o.pri)):''].filter(Boolean);
   if(h.length)out.push([t,h.join('')])})}
 const bm={};N.forEach(p=>{const x=md(p);if(x){const k=x.m+'-'+x.d;(bm[k]=bm[k]||[]).push(p)}});const bs=Object.entries(bm).filter(x=>x[1].length>1).sort((a,b)=>{const[m1,d1]=a[0].split('-'),[m2,d2]=b[0].split('-');return m1-m2||d1-d2});if(bs.length)out.push(['Aniversários partilhados',trT(['Dia','Quem faz anos'],bs.map(([k,l])=>{const[m,d]=k.split('-');return [d+' de '+MES[m-1],l.map(whoB).join('<br>')]}))]);
 const by={};born.forEach(p=>{const y=pd(p.b).y;(by[y]=by[y]||[]).push(p)});const cy=Object.entries(by).filter(x=>x[1].length>1).sort((a,b)=>a[0]-b[0]);if(cy.length)out.push(['Colheitas (nascidos no mesmo ano)',trT(['Ano','Quem nasceu'],cy.map(([y,l])=>[y,l.map(whoB).join('<br>')]))]);
 const pl={};N.filter(p=>p.pl).forEach(p=>(pl[p.pl]=pl[p.pl]||[]).push(p));const tp=Object.entries(pl).sort((a,b)=>b[1].length-a[1].length)[0];if(tp&&tp[1].length>1)out.push(['Terra natal','<b>'+esc(tp[0])+'</b> é a terra com mais nascimentos registados ('+tp[1].length+'):'+(tp[1].length>3?trL(tp[1].map(whoB)):' '+tp[1].map(whoB).join(', ')+'.')]);
 const dc={};born.forEach(p=>{const d=Math.floor(pd(p.b).y/10)*10;dc[d]=(dc[d]||0)+1});const td=Object.entries(dc).sort((a,b)=>b[1]-a[1])[0];if(td)out.push(['A década mais fértil','Os anos '+td[0]+' têm '+td[1]+' nascimentos conhecidos, mais do que qualquer outra década.']);
 const ages=N.filter(p=>p.b&&!p.dec).map(p=>[p,age(p.b)]).sort((a,b)=>b[1]-a[1]);if(ages.length)out.push(['Decano da família',whoB(ages[0][0])+' é a pessoa viva mais velha com data conhecida: '+ages[0][1]+' anos.']);
 const pairs=couples.filter(c=>c[1]&&byId[c[0]].b&&byId[c[1]].b).map(c=>[c,Math.abs(new Date(byId[c[0]].b)-new Date(byId[c[1]].b))/864e5]).sort((a,b)=>a[1]-b[1]);if(pairs.length){const[c,dd]=pairs[0];out.push(['O casal mais "sincronizado"',whoB(byId[c[0]])+' e '+whoB(byId[c[1]])+' nasceram com apenas '+Math.round(dd)+' dias de diferença.'])}
 const WD=WE.sort((a,b)=>a.t.localeCompare(b.t));if(WD.length){const w=WD[0];out.push(['O casamento mais antigo',whoB(w.A)+' e '+whoB(w.B)+' casaram a '+fmt(w.t)+', há '+age(w.t)+' anos.'])}
 {const LV=WD.filter(w=>!w.A.dec&&!w.B.dec);if(LV.length){const w=LV[0];out.push(['O casamento mais longo',whoB(w.A)+' e '+whoB(w.B)+' casaram a '+fmt(w.t)+': já lá vão '+age(w.t)+' anos.'])}}
 if(WD.length>1){const w=WD[WD.length-1];out.push(['O casamento mais recente',whoB(w.A)+' e '+whoB(w.B)+' casaram a '+fmt(w.t)+'.'])}
 {const wy={};WD.forEach(w=>(wy[w.x.y]=wy[w.x.y]||[]).push(w));const ys=Object.entries(wy).filter(x=>x[1].length>1).sort((a,b)=>a[0]-b[0]);if(ys.length)out.push(['Anos de casamentos',(()=>{const g=([y,l])=>trG('<b>'+y+'</b>: '+l.length+' casamentos',l.sort((a,b)=>a.x.m-b.x.m||a.x.d-b.x.d).map(w=>whoB(w.A)+' e '+whoB(w.B)+' <small>('+w.x.d+' de '+MES[w.x.m-1]+')</small>'));
  // À vista só os anos com mais casamentos; os de dois ficam juntos numa linha, para a caixa não crescer sem fim.
  const mx=Math.max(...ys.map(x=>x[1].length)),big=ys.filter(x=>x[1].length>2),two=mx>2?ys.filter(x=>x[1].length===2):[];
  return (mx>2?'Anos com mais casamentos:':'Anos com mais de um casamento:')+trL([...(mx>2?big:ys).map(g),...(two.length?[trG('Mais '+two.length+(two.length===1?' ano':' anos')+' com 2 casamentos',two.map(([y,l])=>'<b>'+y+'</b>: '+l.map(w=>whoB(w.A)+' e '+whoB(w.B)).join('; ')))]:[])])})()])}
 {const wm={};WD.forEach(w=>(wm[w.x.m]=wm[w.x.m]||[]).push(w));const mx=Math.max(0,...Object.values(wm).map(l=>l.length)),ms=Object.entries(wm).filter(x=>x[1].length>1).sort((a,b)=>a[0]-b[0]);if(mx>2)out.push(['O mês dos casamentos',trL(ms.map(([m,l])=>trG('<b>'+cap(MES[m-1])+'</b>: '+l.length+' casamentos'+(l.length===mx?' <small>(o mais escolhido)</small>':''),l.sort((a,b)=>a.x.y-b.x.y).map(w=>whoB(w.A)+' e '+whoB(w.B)+' <small>('+w.x.y+')</small>'))))])}
 {const hs=N.filter(p=>p.hist);if(hs.length)out.push(['Relevância histórica',trL(hs.map(p=>whoB(p)+': '+esc(plainT(p.hist))))])}
 {const em=N.filter(p=>p.emi),EL=em.map(p=>whoB(p)+': '+esc(plainT(p.emi.join('; '))));
  // Irmãos e filhos que emigraram e não estão na árvore: o que as fichas dizem em "Irmãos" (sib) e "Outros filhos" (ofil).
  // Cada texto parte-se por pessoa (em ";", ". " ou ") e " fora de parênteses); fica o mais curto de cada nome.
  const DEST=/passaporte|emigr|Brasil|Rio de Janeiro|São Paulo|Améric|Angola|Moçambique|França|Alemanha|Suíça|Canadá/,parte=t=>{const o=[];let d=0,c='';t=plainT(t);
   for(let i=0;i<t.length;i++){const ch=t[i];if(ch==='(')d++;if(ch===')')d=Math.max(0,d-1);c+=ch;
    if(!d&&(ch===';'||(ch===')'&&/^(,| e) [A-ZÁÉÍÓÚ]/.test(t.slice(i+1,i+5))))){o.push(c);c=''}}o.push(c);
   return o.map(x=>x.trim().replace(/^[,;]\s*/,'').replace(/^(e|e o|e a|o|a)\s+/,'').replace(/[;.]$/,'').replace(/^[^:;]{0,80}?:\s+(?=[A-ZÁÉÍÓÚ])/,'')).filter(Boolean)};
  const FX=new Map();N.forEach(p=>[['ofil','filho'],['sib','irmão']].forEach(([k,r])=>{if(!p[k])return;parte(p[k]).forEach(x=>{if(!DEST.test(x)||/pai de (dois|uns|os) emigrantes/.test(x))return;
   const nm=x.split(/[ ,(]/)[0];if(!/^[A-ZÁÉÍÓÚ]/.test(nm))return;const pa=r==='filho'?[p.id,...(sp[p.id]||[])]:(par[p.id]||[p.id]),key=nm+'|'+pa.slice().sort().join('|');
   const nome=x.split(/\s*[(,;]/)[0].trim(),cl=x.slice(nome.length).split(/\s*[;(),]\s*|\.\s+(?=[A-ZÁÉÍÓÚ])/).map(y=>y.replace(/^(?:(?:que|e)\s+)?/,'').trim()).filter(y=>DEST.test(y)),y=cl.length?nome+': '+cl.join(', '):x;
   const o=FX.get(key)||{t:y,de:[]};if(y.length<o.t.length)o.t=y;if(!o.de.some(d=>d[0]===p))o.de.push([p,r]);FX.set(key,o)})}));
  const FL=[...FX.values()].map(o=>{const pa=o.de.filter(d=>d[1]==='filho'),q=pa.length?pa:o.de;return esc(o.t.length>220?o.t.slice(0,217)+'…':o.t)+' <small>('+(pa.length?'na ficha dos pais, ':'na ficha '+(q[0][0].g==='f'?'da irmã ':'do irmão '))+q.map(d=>whoB(d[0])).join(' e ')+')</small>'});
  if(EL.length||FL.length)out.push(['Emigração',(EL.length?trL(EL):'')+(FL.length?(EL.length?'<b>Irmãos e filhos que não estão na árvore:</b>':'Irmãos e filhos que emigraram e não estão na árvore:')+trL(FL):'')])}
 {const ml=N.filter(p=>p.mil);if(ml.length)out.push(['Serviço militar',trL(ml.map(p=>whoB(p)+': '+esc(plainT(p.mil.join('; ')))))])}
 {const al=N.filter(p=>p.alc);if(al.length)out.push(['Alcunhas',trL(al.map(p=>whoB(p)+' é '+(p.g==='f'?'a':'o')+' <b>'+esc(p.alc.replace(/^[oa] /,''))+'</b>'))])}
 {const T0=new Date(),bv=[];WD.forEach(w=>{let n=new Date(T0.getFullYear(),w.x.m-1,w.x.d);if(n<T0)n=new Date(T0.getFullYear()+1,w.x.m-1,w.x.d);const k=n.getFullYear()-w.x.y;if([10,15,20,25,30,40,50,60,70,75].includes(k))bv.push([n,k,w])});bv.sort((a,b)=>a[0]-b[0]);if(bv.length)out.push(['Bodas à vista',trL(bv.map(([n,k,w])=>'<b>'+w.x.d+' de '+MES[w.x.m-1]+' de '+n.getFullYear()+'</b> ('+k+' anos): '+whoB(w.A)+' e '+whoB(w.B)))])}
 // --- locais: freguesia de cada pessoa (res e pl "lugar, freguesia, concelho" ou "freguesia, concelho"; bapl "igreja, freguesia")
 const fr=(str,k)=>{const seg=str.split(';').map(x=>x.replace(/^\s*depois\s+/,'').split(',').map(y=>y.trim()).filter(Boolean)).filter(x=>x.length);
  const last=[...seg].reverse().find(x=>x.length>1);return seg.map(x=>k!=='bapl'?(x.length>2?{f:x[1],l:x[0]}:{f:x[0]}):x.length>1?{f:x[x.length-1],l:null}:last?{f:last[last.length-1],l:x[0]}:{f:x[0]})};
 const FR={},home={};N.forEach(p=>{const L=[...(p.res?fr(p.res,'res'):[]),...(p.pl?fr(p.pl,'pl'):[]),...(p.bapl?fr(p.bapl,'bapl'):[])];if(!L.length)return;home[p.id]=L[0].f;
  L.forEach(({f,l})=>{const o=FR[f]=FR[f]||{ps:new Set(),ls:new Set()};o.ps.add(p.id);if(l)o.ls.add(l)})});
 {const tf=Object.entries(FR).sort((a,b)=>b[1].ps.size-a[1].ps.size)[0];if(tf&&tf[1].ps.size>2)out.push(['A freguesia da família','Em <b>'+esc(tf[0])+'</b> nasceram, foram batizadas ou viveram '+tf[1].ps.size+' pessoas da árvore'+(tf[1].ls.size?', em '+tf[1].ls.size+' lugares: '+[...tf[1].ls].map(esc).join(', '):'')+'.'])}
 {const lc={};N.forEach(p=>{const L=[...(p.res?fr(p.res,'res'):[]),...(p.pl?fr(p.pl,'pl'):[])].filter(x=>x.l);new Set(L.map(x=>x.l+', '+x.f)).forEach(k=>(lc[k]=lc[k]||[]).push(p))});const tl=Object.entries(lc).sort((a,b)=>b[1].length-a[1].length)[0];
  if(tl&&tl[1].length>2)out.push(['O lugar com mais gente','<b>'+esc(tl[0])+'</b>: '+tl[1].length+' pessoas nasceram ou viveram lá.'])}
 {const ch={},run=id=>{if(ch[id])return ch[id];let best=[id];for(const q of (par[id]||[]))if(byId[q]&&home[q]&&home[q]===home[id]){const c=run(q);if(c.length+1>best.length)best=[...c,id]}return ch[id]=best};
  const top=N.filter(p=>home[p.id]).map(p=>run(p.id)).sort((a,b)=>b.length-a.length)[0];
  if(top&&top.length>2){const yr=p=>p.b?' ('+pd(p.b).y+')':'';out.push(['Gerações na mesma terra',top.length+' gerações seguidas de um ramo da família em <b>'+esc(home[top[0]])+'</b>: '+top.map(i=>whoB(byId[i])+yr(byId[i])).join(' → ')+'.'])}}
 // --- casamentos entre famílias
 {const sk=x=>(par[x]||[]).join('|'),sib=(x,y)=>x!==y&&sk(x)&&sk(x)===sk(y),C=couples.filter(c=>c[1]&&byId[c[0]]&&byId[c[1]]),hit=[];
  for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const[a,b]=C[i],[c,d]=C[j];if((sib(a,c)&&sib(b,d))||(sib(a,d)&&sib(b,c)))hit.push([a,b,c,d])}
  if(hit.length)out.push(['Irmãos casados com irmãos','Famílias ligadas duas vezes:'+trL(hit.map(([a,b,c,d])=>whoB(byId[a])+' casou com '+whoB(byId[b])+' e '+whoB(byId[c])+' com '+whoB(byId[d])))]);
  {const DS=new Map();N.forEach(p=>(p.disp||[]).forEach(([t,u])=>{const k=t+'|'+u;if(!DS.has(k))DS.set(k,[t,u,[]]);DS.get(k)[2].push(p)}));const DL=[...DS.values()].sort((x,y)=>x[0].localeCompare(y[0]));if(DL.length)out.push(['Casamentos com dispensa','Casar com um parente ou com um cunhado precisava de licença da Igreja (dispensa matrimonial, às vezes do próprio Papa). Na árvore há '+DL.length+' casamento'+(DL.length>1?'s':'')+' assim:'+trL(DL.map(([t,u,ps])=>esc(t)+' (ver '+ps.map(whoB).join(', ')+'; <a href="'+esc(u)+'" target="_blank" rel="noopener">registo</a>)'))])}
  // Grau de parentesco: o nome (primos direitos, tio e sobrinha…) e o grau como nas dispensas (direito canónico: o número de gerações
  // até ao antepassado comum, do lado mais afastado; "2.º e 3.º grau" quando os dois lados são diferentes).
  const ORD=['','primeiro','segundo','terceiro','quarto','quinto','sexto'],grau=(a,b,x,y)=>{const m=Math.min(x,y),M=Math.max(x,y),pe=m===x?a:b,po=m===x?b:a,fm=p=>p.g==='f';
   let n;if(m===1){const t=['','',fm(pe)?'tia':'tio',fm(pe)?'tia-avó':'tio-avô',fm(pe)?'tia-bisavó':'tio-bisavô'][M]||(fm(pe)?'tia':'tio')+' em '+M+'.º grau',s=['','',fm(po)?'sobrinha':'sobrinho',fm(po)?'sobrinha-neta':'sobrinho-neto',fm(po)?'sobrinha-bisneta':'sobrinho-bisneto'][M]||(fm(po)?'sobrinha':'sobrinho');n=t+' e '+s}
   else if(m===M)n=m===2?'primos direitos':'primos em '+(ORD[m-1]||(m-1)+'.º')+' grau';else n='primos em '+(ORD[m-1]||(m-1)+'.º')+' grau, a '+(M-m===1?'uma geração':(M-m)+' gerações')+' de distância';
   return n+' ('+(m===M?M+'.º grau':m+'.º e '+M+'.º grau')+')'};
  const cf=[];C.forEach(([a,b])=>{const r=blood(a,b);if(r&&r[0]&&r[1])cf.push(whoB(byId[a])+' e '+whoB(byId[b])+': <b>'+grau(byId[a],byId[b],r[0],r[1])+'</b>'+(r[2]&&byId[r[2]]?' <small>— antepassado comum: '+whoB(byId[r[2]])+'</small>':''))});
  if(cf.length)out.push(['Casamento em família',(cf.length>1?'Casais que já eram parentes antes de casar':'Casal que já era parente antes de casar')+' (entre parênteses, o grau como se contava nas dispensas de casamento):'+trL(cf)])}
 // --- profissões (as de hoje só para quem tem permissão; as dos registos para todos)
 {const RT={};N.forEach(p=>profRoots(p).forEach(r=>(RT[r]=RT[r]||[]).push(p)));  const top=Object.entries(RT).filter(x=>x[1].length>1).sort((a,b)=>b[1].length-a[1].length).slice(0,4);
  if(top.length&&people.some(p=>p.pf))out.push(['As profissões mais frequentes',trL(top.map(([r,l])=>trG('<b>'+esc(r)+'</b>: '+l.length+(l.length===1?' pessoa':' pessoas'),l.map(whoB))))]);
  const has=(p,r)=>profRoots(p).includes(r),PF=[];
  couples.forEach(([a,b,k])=>{const pa=[a,b].filter(x=>x&&byId[x]).map(x=>byId[x]),ks=k.filter(x=>byId[x]).map(x=>byId[x]);new Set(pa.flatMap(profRoots)).forEach(r=>{const kk=ks.filter(c=>has(c,r));if(kk.length)PF.push('<b>'+esc(r)+'</b>: '+pa.filter(p=>has(p,r)).map(whoB).join(' e ')+' → '+kk.map(whoB).join(', '))})});
  if(PF.length)out.push(['De pais para filhos','A mesma profissão passou de uma geração para a seguinte:'+trL(PF)]);
  const SB={};N.forEach(p=>{const k=(par[p.id]||[]).join('|');if(k)(SB[k]=SB[k]||[]).push(p)});const SI=[];Object.values(SB).forEach(l=>{const rc={};l.forEach(p=>profRoots(p).forEach(r=>(rc[r]=rc[r]||[]).push(p)));Object.entries(rc).filter(x=>x[1].length>1).forEach(([r,m])=>SI.push('<b>'+esc(r)+'</b>: '+m.map(whoB).join(', ')))});
  if(SI.length)out.push(['Irmãos com a mesma profissão',trL(SI)]);
  const CP=couples.filter(c=>c[1]&&byId[c[0]]&&byId[c[1]]).map(([a,b])=>{const r=profRoots(byId[a]).filter(x=>has(byId[b],x));return r.length?whoB(byId[a])+' e '+whoB(byId[b])+' ('+r.map(esc).join(', ')+')':null}).filter(Boolean);
  if(CP.length)out.push(['Casais com a mesma profissão',trL(CP)])}
 // --- nomes, ofícios e idades
 {const fn=p=>givenOf(p).split(' ')[0],L=[];N.forEach(p=>{const g=fn(p);if(!g||g==='Maria')return;const av=(par[p.id]||[]).flatMap(q=>par[q]||[]).map(q=>byId[q]).filter(q=>q&&q.n&&fn(q)===g);if(av.length)L.push(whoB(p)+' (como '+(av[0].g==='f'?'a avó ':'o avô ')+whoB(av[0])+')')});
  if(L.length)out.push(['Nome herdado dos avós',trL(L)])}
 {const oc={};N.forEach(p=>new Set((p.ofi||[]).map(ofN)).forEach(o=>(oc[o]=oc[o]||[]).push(p)));const to=Object.entries(oc).sort((a,b)=>b[1].length-a[1].length);
  if(to.length&&to[0][1].length>1)out.push(['Ofícios de antigamente','Nos registos antigos, o ofício mais comum é <b>'+esc(to[0][0])+'</b> ('+to[0][1].length+' pessoas)'+(to.length>1?', seguido de '+to.slice(1,4).map(x=>esc(x[0])+' ('+x[1].length+')').join(', '):'')+'.'])}
 {const yrs=(a,b)=>{const A=pd(a),B=pd(b);return B.y-A.y-((B.m<A.m||(B.m===A.m&&B.d<A.d))?1:0)};
  const lv=N.filter(p=>p.b&&p.d).map(p=>[p,yrs(p.b,p.d)]).sort((a,b)=>b[1]-a[1]).slice(0,10),li=([p,n])=>whoB(p)+': '+n+' anos <small>('+pd(p.b).y+'–'+pd(p.d).y+')</small>';if(lv.length)out.push(['As vidas mais longas conhecidas','De quem se sabe o dia do nascimento e o da morte:'+trL(lv.map(li))]);
  const ya=[];WD.forEach(w=>[w.A,w.B].forEach(p=>{if(p.b)ya.push([p,yrs(p.b,w.t),w])}));ya.sort((a,b)=>a[1]-b[1]);if(ya.length>1){
   // Todos os que casaram com menos de 18 anos; se forem muitos, com menos de 17 ou de 16. Sem nenhum, só o mais novo.
   let lim=18,L=ya.filter(x=>x[1]<lim);while(L.length>12&&lim>16){lim--;L=ya.filter(x=>x[1]<lim)}if(!L.length)L=[ya[0]];
   const ln=([p,a,w])=>whoB(p)+' aos <b>'+a+' anos</b>, com '+whoB(p===w.A?w.B:w.A)+' <small>('+w.x.y+')</small>';
   out.push(['Quem casou mais novo',L.length>1?'Casaram com menos de '+lim+' anos:'+trL(L.map(ln)):ln(L[0])+'.'])}}
 // --- apelidos no feminino (Pinheiro → Pinheira, Ruivo → Ruiva)
 {const FM=[];N.forEach(p=>{if(p.g!=='f')return;(par[p.id]||[]).map(q=>byId[q]).filter(q=>q&&q.n).forEach(q=>{p.n.split(' ').forEach(w=>{if(w.length>3&&/a$/.test(w)&&q.n.split(' ').includes(w.slice(0,-1)+'o'))FM.push(whoB(q)+' era <b>'+esc(w.slice(0,-1)+'o')+'</b> e a filha, '+whoB(p)+', <b>'+esc(w)+'</b>')})})});
  if(FM.length)out.push(['Apelidos no feminino','Até ao século XIX, os apelidos que soavam a nomes comuns ou adjetivos passavam para o feminino quando os usava uma mulher, por isso não são erros. Os patronímicos, como Peres, Vasques ou Álvares, não mudavam.'+trL(FM)])}
 // --- Mais curiosidades a partir dos campos recolhidos (assinatura, hora, óbito, sepultura, padrinhos, lugares…)
 {const yB=p=>p.b?pd(p.b).y:null,dd=(a,b)=>(new Date(b)-new Date(a))/864e5,txt=p=>[p.note,p.tip,p.bio].filter(Boolean).join(' '),
   yOf=p=>yB(p)||Math.min(...Object.entries(CAS).filter(([k])=>k.split('|').includes(p.id)).map(([,t])=>pd(t).y-25),Infinity),sec=y=>Math.floor((y-1)/100)+1,ROM=['','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI'];
  // Sabia assinar? Por século (do nascimento, ou do casamento menos 25 anos) e entre homens e mulheres.
  {const E=N.filter(p=>typeof p.esc==='boolean'&&isFinite(yOf(p))),S={};E.forEach(p=>{const s=sec(yOf(p)),k=p.g==='f'?'f':'m';S[s]=S[s]||{m:[0,0],f:[0,0]};S[s][k][p.esc?0:1]++});
   const c=([a,b])=>a+b?a+' de '+(a+b):'—';
   if(E.length>3)out.push(['Sabia assinar?','Nos registos, '+E.filter(p=>p.esc).length+' de '+E.length+' pessoas assinaram o nome; as outras não sabiam escrever (quem assinou, em cada grupo):'+trT(['Século','Homens','Mulheres'],Object.keys(S).sort((a,b)=>a-b).map(s=>['Séc. '+ROM[s],c(S[s].m),c(S[s].f)]))])}
  // A que horas nasciam.
  {const H=N.filter(p=>p.bh&&/^\d/.test(p.bh)),P=[['De madrugada (0h–6h)',0,6],['De manhã (6h–12h)',6,12],['À tarde (12h–19h)',12,19],['À noite (19h–24h)',19,24]];
   if(H.length>3){const G=P.map(([t,a,b])=>[t,H.filter(p=>{const h=parseInt(p.bh);return h>=a&&h<b})]).filter(x=>x[1].length),top=G.slice().sort((a,b)=>b[1].length-a[1].length)[0];
    out.push(['A que horas nasciam',H.length+' pessoas têm a hora do nascimento no registo; a maior parte nasceu '+top[0].split(' (')[0].toLowerCase()+':'+trL(G.map(([t,l])=>trG('<b>'+t+'</b>: '+l.length,l.sort((a,b)=>a.bh.localeCompare(b.bh)).map(p=>whoB(p)+' <small>('+esc(p.bh)+')</small>'))))])}}
  // Viúvos que voltaram a casar: quem está em mais de um casal com cônjuge conhecido.
  {const M={};couples.forEach(c=>{if(c[0]&&c[1]&&byId[c[0]]&&byId[c[1]])[[c[0],c[1]],[c[1],c[0]]].forEach(([a,b])=>(M[a]=M[a]||[]).push(b))});
   const V=Object.entries(M).filter(x=>x[1].length>1&&byId[x[0]].n).map(([a,l])=>whoB(byId[a])+' casou '+l.length+' vezes: com '+l.map(b=>{const t=CAS[a+'|'+b]||CAS[b+'|'+a];return whoB(byId[b])+(t?' <small>('+pd(t).y+')</small>':'')}).join(', depois com '));
   if(V.length)out.push(['Voltaram a casar','Ficaram viúvos e casaram outra vez:'+trL(V)])}
  // Diferença de idade nos casais; e os casais em que a mulher era a mais velha.
  {const C=couples.filter(c=>c[0]&&c[1]&&byId[c[0]]&&byId[c[1]]&&byId[c[0]].b&&byId[c[1]].b).map(c=>{const a=byId[c[0]],b=byId[c[1]],h=a.g==='f'?b:a,m=a.g==='f'?a:b;return{h,m,d:dd(h.b,m.b)/365.25}});
   const ln=x=>whoB(x.h)+' e '+whoB(x.m)+': '+Math.floor(Math.abs(x.d))+' anos';
   const big=C.slice().sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,5).filter(x=>Math.abs(x.d)>=8);if(big.length)out.push(['A maior diferença de idade','Os casais com mais anos entre os dois:'+trL(big.map(ln))]);
   const MV=C.filter(x=>x.d<=-1).sort((a,b)=>a.d-b.d);if(MV.length)out.push(['Ela era mais velha',(MV.length>1?MV.length+' casais em que':'Um casal em que')+' a mulher tinha mais um ano ou mais do que o marido:'+trL(MV.map(ln))])}
  // Filhos nascidos poucos meses depois do casamento (só de quem já morreu ou nasceu antes de 1950).
  {const L=[];couples.forEach(([a,b,k])=>{const t=a&&b&&(CAS[a+'|'+b]||CAS[b+'|'+a]);if(!t||t.length<10)return;k.map(i=>byId[i]).filter(c=>c&&c.b&&(c.dec||yB(c)<1950)).forEach(c=>{const n=dd(t,c.b);if(n>0&&n<240)L.push([n,whoB(c)+' nasceu '+Math.round(n)+' dias depois do casamento dos pais <small>('+pd(c.b).y+')</small>'])})});
   if(L.length)out.push(['Pressa de nascer','Filhos que nasceram menos de oito meses depois do casamento dos pais:'+trL(L.sort((a,b)=>a[0]-b[0]).map(x=>x[1]))])}
  // Padrinhos da família: avós ou tios que foram padrinhos de batismo.
  {const nm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),tem=(pad,q)=>pad.includes('[['+q.id+'|')||(q.n&&q.n.split(' ').length>1&&nm(pad).includes(nm(q.n))),L=[];
   N.filter(p=>p.pad).forEach(p=>{const pa=par[p.id]||[],av=pa.flatMap(x=>par[x]||[]),ti=[...new Set(av.flatMap(x=>childrenOf(x)))].filter(x=>!pa.includes(x));
    const f=[...av.map(x=>[x,byId[x]&&byId[x].g==='f'?'a avó':'o avô']),...ti.map(x=>[x,byId[x]&&byId[x].g==='f'?'a tia':'o tio'])].filter(([x])=>byId[x]&&tem(p.pad,byId[x]));
    if(f.length)L.push(whoB(p)+': '+f.map(([x,r])=>r+' '+whoB(byId[x])).join(' e '))});
   if(L.length)out.push(['Padrinhos da família','Avós e tios que foram padrinhos de batismo:'+trL(L)])}
  // Como e onde morriam, pelo que dizem os assentos de óbito.
  {const T=[['Em casa',/em casa/i],['No hospital',/hospital/i],['De repente',/de repente|repentin|s[uú]bit/i],['Sem sacramentos',/sem (os )?sacramentos|sem receber/i],['Com os sacramentos',/(recebeu|com) (os|todos os) sacramentos|sacramentad/i]],
    G=T.map(([t,re])=>[t,N.filter(p=>p.ob&&re.test(p.ob))]).filter(x=>x[1].length);
   if(G.length)out.push(['Como morriam','O que os assentos de óbito contam:'+trL(G.map(([t,l])=>trG('<b>'+t+'</b>: '+l.length+(l.length===1?' pessoa':' pessoas'),l.map(whoB))))])}
  // Onde ficaram sepultados.
  {const S={};N.filter(p=>p.sep).forEach(p=>{const k=p.sep.replace(/\s*\(.*?\)/g,'').replace(/[.,;]\s*$/,'').trim().replace(/^sepultad[oa] (\S)/i,(_,c)=>c.toUpperCase());if(k)(S[k]=S[k]||[]).push(p)});const L=Object.entries(S).filter(x=>x[1].length>1).sort((a,b)=>b[1].length-a[1].length);
   if(L.length)out.push(['Onde ficaram sepultados','Os lugares de enterro que se repetem na árvore:'+trL(L.map(([k,l])=>trG('<b>'+esc(k)+'</b>: '+l.length+' pessoas',l.map(whoB))))])}
  // Expostos (bebés deixados à roda ou à porta) e gémeos.
  {const X=N.filter(p=>p.rod);
   if(X.length)out.push(['Expostos','Bebés abandonados à roda ou à porta de alguém e criados por outros, de pais desconhecidos, que chegaram à família:'+trL(X.map(p=>whoB(p)+(childrenOf(p.id).some(k=>byId[k])?' <small>('+(p.g==='f'?'mãe':'pai')+' de '+childrenOf(p.id).filter(k=>byId[k]).map(k=>esc(byId[k].sh||byId[k].n)).join(', ')+')</small>':'')))]);
   // Gémeos: os dos dados (irmãos com o mesmo nascimento) e os que as notas contam ("as gémeas Ana e Rita", "o irmão gémeo, Rui").
   const GM=new Map(),nm=x=>x.replace(/\[\[\w+\|([^\]]+)\]\]/g,'$1'),add=(ns,pa,y)=>{const k=pa.slice().sort().join('|')+'#'+ns.slice().sort().join('|');if(!GM.has(k)||(!GM.get(k).y&&y))GM.set(k,{ns,pa,y})};
   const SB={};N.filter(p=>p.b&&p.b.length===10).forEach(p=>{const k=(par[p.id]||[]).join('|');if(k)(SB[k+'@'+p.b]=SB[k+'@'+p.b]||[]).push(p)});
   Object.values(SB).filter(l=>l.length>1).forEach(l=>add(l.map(p=>givenOf(p).split(' ')[0]),par[l[0].id]||[],pd(l[0].b).y));
   N.forEach(p=>{const t=nm(txt(p)),sp=couples.filter(c=>(c[0]===p.id||c[1]===p.id)&&c[2].length).map(c=>[c[0],c[1]].filter(Boolean))[0];
    for(const m of t.matchAll(/\b(?:os|as) g[eé]me[oa]s,? ([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+) e ([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)([^.]{0,60})/g)){const y=(m[3].match(/\b1\d{3}\b/)||[])[0],irm=/irm[ãa]/.test(t.slice(Math.max(0,m.index-60),m.index));add([m[1],m[2]],(!irm&&sp)||par[p.id]||[],y)}
    for(const m of t.matchAll(/irmão g[eé]meo,? (?:o )?([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)/g))add([givenOf(p).split(' ')[0],m[1]],par[p.id]||[],p.b?pd(p.b).y:null)});
   const GL=[...GM.values()].filter(g=>g.pa.length);
   if(GL.length)out.push(['Gémeos','Nascimentos de gémeos na família:'+trL(GL.map(g=>'<b>'+g.ns.map(esc).join(' e ')+'</b>, filhos de '+g.pa.map(x=>whoB(byId[x])).join(' e ')+(g.y?' <small>('+g.y+')</small>':'')))])}
  // Nomes próprios que se perderam: só os usou quem nasceu antes de 1800.
  {const G={},aq=new Set(N);TREE.people.filter(p=>p.n&&isFinite(yOf(p))).forEach(p=>{const g=givenOf(p).split(' ')[0];if(g)(G[g]=G[g]||[]).push(p)});
   const L=Object.entries(G).filter(([g,l])=>l.length>1&&l.every(p=>yOf(p)<1800)).map(([g,l])=>[g,l.filter(p=>aq.has(p))]).filter(x=>x[1].length).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
   if(L.length)out.push(['Nomes que se perderam','Nomes próprios que na árvore só aparecem em quem nasceu antes de 1800:'+trL(L.map(([g,l])=>trG('<b>'+esc(g)+'</b>: '+l.length+(l.length===1?' pessoa':' pessoas'),l.map(p=>whoB(p)+' <small>('+(yB(p)?'':'c. ')+yOf(p)+')</small>'))))])}
  // Quem foi viver ou morrer mais longe de onde nasceu (emigrantes incluídos): destino é o óbito ou, sem ele, o último lugar onde viveu;
  // sem lugar de nascimento, conta a terra de um dos pais.
  {const LG=(MAPAS&&MAPAS.lugares)||{},one=(p,k)=>mapPl(p,k).filter(x=>LG[x]),km=(a,b)=>Math.hypot((a.lon-b.lon)*Math.cos(a.lat*Math.PI/180),a.lat-b.lat)*111.2;
   const L=N.map(p=>{let o=one(p,'pl')[0],tp='';if(!o){const q=(par[p.id]||[]).map(x=>byId[x]).find(x=>x&&one(x,'pl')[0]);if(q){o=one(q,'pl')[0];tp=' (terra '+(q.g==='f'?'da mãe':'do pai')+')'}}
    const d=one(p,'dl')[0]||one(p,'res').at(-1);return o&&d?[p,km(LG[o],LG[d]),o+tp,d]:null}).filter(x=>x&&x[1]>=30).sort((a,b)=>b[1]-a[1]).slice(0,6);
   const n=k=>k>=1000?Math.round(k).toLocaleString('pt-PT'):Math.round(k);
   if(L.length)out.push(['Longe da terra','Quem foi viver ou morrer mais longe de onde nasceu (em linha reta):'+trL(L.map(([p,k,o,d])=>whoB(p)+': '+n(k)+' km <small>('+esc(o)+' → '+esc(d)+')</small>'))])}}
 return out}

function renderAll(){computeSides();MAPUSER=false;renderList();renderBD();renderTL();renderTR();renderGaps();renderSN();renderOF();renderPUB();esqRender()}

// --- GEDCOM export and print
// Com pub ('fora' ou 'anon') o ficheiro é para pôr num site de genealogia: passa tudo por pubP e sai sem casamentos de vivos nem textos livres.
function gedcom(ids,file,pub){const MM=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],gd=s=>{const{y,m,d}=pd(s);return d+' '+MM[m-1]+' '+y};
 const L=['0 HEAD','1 SOUR ARVORE-FAMILIA','1 SUBM @U1@','1 GEDC','2 VERS 5.5.1','2 FORM LINEAGE-LINKED','1 CHAR UTF-8'],note=(t,lv)=>{const c=[];for(let i=0;i<t.length;i+=200)c.push(t.slice(i,i+200));return c.map((x,i)=>(i?lv+1+' CONC ':lv+' NOTE ')+x)};
 const S=ids?new Set(ids):null,inS=x=>!!x&&!!byId[x]&&(!S||S.has(x));
 const F=couples.map(c=>[inS(c[0])?c[0]:null,inS(c[1])?c[1]:null,c[2].filter(inS)]).map(c=>c[0]?c:[c[1],null,c[2]]).filter(c=>c[0]&&(c[1]||c[2].length)).map((c,i)=>({id:'@F'+(i+1)+'@',c}));
 for(const p0 of people){if(!inS(p0.id))continue;const p=pub?pubP(p0):p0;L.push('0 @I'+p.id+'@ INDI');L.push('1 NAME '+(p.n?givenOf(p)+' /'+p.n.slice(givenOf(p).length).trim()+'/':(p.viva?'Pessoa viva':'('+p.ph+')')+' //'));if(p.alc)L.push('2 NICK '+p.alc);L.push('1 SEX '+(p.g==='f'?'F':'M'));
  if(p.pf)L.push('1 OCCU '+p.pf);(p.ofi||[]).forEach(o=>{const r=ofP(o);L.push('1 OCCU '+r.o);if(r.de)L.push('2 DATE '+(r.ate?'FROM '+r.de+' TO '+r.ate:({'c.':'ABT ','antes de':'BEF ','depois de':'AFT '}[r.q]||'')+r.de));if(r.nota&&!pub)L.push('2 NOTE '+r.nota)});if(p.res){L.push('1 RESI');L.push('2 PLAC '+p.res)}(p.mor||[]).forEach(m=>{L.push('1 RESI');L.push(...note(m,2))});if(p.fis)L.push(...note(plainT(p.fis),1).map(x=>x.replace(/^1 NOTE/,'1 DSCR')));(p.emi||[]).forEach(m=>{L.push('1 EMIG');L.push(...note(plainT(m),2))});(p.mil||[]).forEach(m=>{L.push('1 EVEN');L.push('2 TYPE Serviço militar');L.push(...note(plainT(m),2))});if(p.bap){L.push('1 BAPM');L.push('2 DATE '+gd(p.bap));if(p.bapl)L.push('2 PLAC '+p.bapl)}if(p.b||p.pl||p.cg){L.push('1 BIRT');if(p.b)L.push('2 DATE '+gd(p.b));else if(p.cg)L.push('2 DATE '+p.cg);if(p.pl)L.push('2 PLAC '+p.pl)}
  if(p.dec){L.push('1 DEAT'+(p.d||p.dl?'':' Y'));if(p.d)L.push('2 DATE '+gd(p.d));if(p.dl)L.push('2 PLAC '+p.dl);if(p.cm)L.push('2 CAUS '+plainT(p.cm))}if(p.sep){L.push('1 BURI');L.push(...note(plainT(p.sep),2))}
  F.filter(f=>f.c[2].includes(p.id)).forEach(f=>L.push('1 FAMC '+f.id));F.filter(f=>f.c[0]===p.id||f.c[1]===p.id).forEach(f=>L.push('1 FAMS '+f.id));
  const nt=plainT([p.bio,p.note,p.bd&&'Aniversário: '+p.bd,p.mae&&'Mãe: '+p.mae,p.bh&&'Hora de nascimento: '+p.bh,p.pad&&'Padrinhos: '+p.pad,p.esc!==undefined&&(p.esc?'Sabia escrever.':'Não sabia escrever.'),p.ob&&'Óbito: '+p.ob,p.ofil&&'Outros filhos: '+p.ofil,p.sib&&'Irmãos: '+p.sib].filter(Boolean).join(' '));if(nt)L.push(...note(nt,1))}
 for(const f of F){const[a,b,k]=f.c;L.push('0 '+f.id+' FAM');if(!pub||(faleceu(a)&&(!b||faleceu(b)))){const cd=b&&casOf(a,b),cn=!pub&&b&&casnOf(a,b);if(cd||cn){L.push('1 MARR');if(cd)L.push('2 DATE '+gd(cd));if(cn)L.push(...note(cn,2))}}[a,b].filter(Boolean).forEach(x=>L.push('1 '+(byId[x].g==='f'?'WIFE':'HUSB')+' @I'+x+'@'));k.forEach(x=>L.push('1 CHIL @I'+x+'@'))}
 L.push('0 @U1@ SUBM','1 NAME Árvore da família','0 TRLR');const u=URL.createObjectURL(new Blob([L.join('\r\n')],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=file||CONF.ficheiro+'.ged';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
document.getElementById('ged').addEventListener('click',()=>tab(document.getElementById('t-ex')));
// --- Publicar noutros sites: quem se pode dar como falecido e o que se pode dizer dessa pessoa
// Aqui não chega p.dec (na página, todas as gerações antigas contam como falecidas): é preciso um óbito, ou ter nascido há 110 anos ou mais.
// Sem data de nascimento, conta-se pelo casamento e pelos filhos, com 12 anos no mínimo entre pais e filhos. Na dúvida, a pessoa está viva.
const VIDA=110,PAIMIN=12;
/** O último ano em que a pessoa pode ter nascido; Infinity se nada o disser. */
function nasceuAte(id,seen=new Set()){const p=byId[id];if(!p||seen.has(id))return Infinity;seen=new Set(seen).add(id);
 const own=[p.b,p.bap,p.cg,p.ca,p.cy].map(x=>{const y=String(x||'').match(/\d{4}/g);return y?Math.max(...y.map(Number)):0}).find(Boolean);if(own)return own;
 return Math.min(Infinity,...(sp[id]||[]).map(x=>casOf(id,x)).filter(Boolean).map(c=>pd(c).y-PAIMIN),...childrenOf(id).map(k=>nasceuAte(k,seen)-PAIMIN))}
function faleceu(id){const p=byId[id];return !!(p.d||p.dl||(p.dec&&p.gen>2))||nasceuAte(id)<=new Date().getFullYear()-VIDA}
/** Cópia da ficha só com o que pode ser publicado. De vivos, nada além do género; dos outros, os campos desta lista
 *  (sem profissões atuais, moradas, causas de morte nem textos livres, que podem falar de pessoas vivas). */
function pubP(p){if(!faleceu(p.id))return{id:p.id,g:p.g,viva:true};
 const o={dec:true};for(const k of['id','g','ph','alc','ofi','res','bap','bapl','b','pl','cg','d','dl'])if(p[k])o[k]=p[k];
 if(p.n)o.n=p.n.replace(/\s*\([^)]*\)/g,'').trim();
 if(/liga[cç][aã]o [^.]*por confirmar/i.test(p.note||''))o.note='Ligação por confirmar.';return o}
// Os endereços e os limites vêm da ajuda de cada site (ver "Publicar noutros sites" no README, com a data em que foram vistos).
const SITES=[
 ['FamilySearch','https://www.familysearch.org/tree/import/files','https://www.familysearch.org/en/help/helpcenter/article/how-do-i-upload-my-gedcom-file','Entra na conta e carrega em "Upload GEDCOM". O ficheiro fica em Genealogies, onde outros o podem ver. Passar pessoas para a árvore comum é outro passo, uma a uma: vê primeiro se já lá estão.'],
 ['Ancestry','https://www.ancestry.com/family-tree/pt/uploadfile.aspx','https://help.ancestry.com/hc/en-us/articles/53933352542867-Uploading-and-Downloading-Trees','Em "Trees", "Create & Manage Trees", escolhe "Upload a GEDCOM file" e dá um nome à árvore. Fica pública se não tirares o visto de "Make my family tree public".'],
 ['MyHeritage','https://www.myheritage.com/import-family-tree','https://www.myheritage.com/help/en/articles/12852096-how-do-i-upload-import-a-gedcom-file-to-my-family-site-on-myheritage','No menu da árvore, escolhe "Import GEDCOM" e carrega o ficheiro. Recebes um email quando a árvore estiver pronta.'],
 ['Geni','https://www.geni.com/gedcom/import','https://www.geni.com/gedcom','É uma árvore única, partilhada por todos. Começa por alguém nascido depois de 1800; o Geni não importa os ramos de quem nasceu antes de 1600 e para em quem já lá estiver, para juntares os perfis.'],
 ['Geneanet','https://en.geneanet.org/create-your-family-tree/gedcom','https://en.geneanet.org/help/how-to-import-a-gedcom-file-to-geneanet','No menu "Family tree", escolhe "Import your Family Tree (GEDCOM)". Na primeira vez pergunta o nível de privacidade. Se já tens lá uma árvore, "Add a Branch" acrescenta sem apagar.'],
 ['Findmypast','https://www.findmypast.co.uk/','https://www.findmypast.co.uk/help/articles/115004853909-how-do-i-upload-my-family-tree-to-findmypast-with-a-gedcom-file','Entra na conta e, no menu "Family Tree", escolhe "Import a tree" e depois o ficheiro.'],
 ['WikiTree','https://www.wikitree.com/wiki/Special:UploadGedcom','https://www.wikitree.com/wiki/Help:GEDCOM','Também é uma árvore única. O ficheiro (até 5000 pessoas) não entra sozinho: o GEDCOMpare compara cada pessoa com as que lá estão, e para criar perfis é preciso assinar o Honor Code. Começa por um ramo pequeno.']];
/** As pessoas que vão no ficheiro para publicar, conforme as duas escolhas, e quantas são dadas como vivas. */
function pubIds(){const todos=document.getElementById('pubQ').value==='ramos'?exRender():people.map(p=>p.id),mortos=todos.filter(faleceu),viv=document.getElementById('pubV').value;
 return{viv,ids:viv==='anon'?todos:mortos,mortos:mortos.length,vivos:todos.length-mortos.length}}
function pubRender(){if(!document.getElementById('pubgo'))return;const{viv,mortos,vivos}=pubIds(),q=n=>n+(n===1?' pessoa':' pessoas');
 document.getElementById('pubct').textContent=mortos?'No ficheiro: '+q(mortos)+' com nome e datas. '+(!vivos?'Nenhuma pessoa viva.':q(vivos)+(vivos===1?' viva, ou que pode estar viva, ':' vivas, ou que podem estar vivas, ')+(viv==='anon'?(vivos===1?'vai':'vão')+' só como "Pessoa viva".':(vivos===1?'fica':'ficam')+' de fora.')):'Nesta escolha só há pessoas vivas, ou que podem estar vivas: não há nada para publicar.';
 document.getElementById('pubgo').disabled=!mortos}
if(document.getElementById('pubgo')){
 document.getElementById('pubs').innerHTML=SITES.map(([n,u,h,t])=>'<div><h3>'+n+'</h3><p>'+esc(t)+'</p><p><a href="'+u+'" target="_blank" rel="noopener noreferrer">Abrir '+n+'</a> · <a href="'+h+'" target="_blank" rel="noopener noreferrer">Ajuda do site</a></p></div>').join('');
 ['pubQ','pubV'].forEach(i=>document.getElementById(i).addEventListener('change',pubRender));
 document.getElementById('pubgo').addEventListener('click',()=>{const{ids,viv}=pubIds();gedcom(ids,viv==='anon'?'arvore-vivos-sem-nome.ged':'arvore-sem-vivos.ged',viv)})}
// --- Exportar: ramos escolhidos a partir da pessoa que se está a ver
const EXG=[['pais','Pais'],['conj','Cônjuges'],['filhos','Filhos'],['irmaos','Irmãos']];
function exRel(x,g){const ok=y=>y!==x&&!!byId[y];
 if(g==='pais')return(par[x]||[]).filter(ok);if(g==='conj')return(sp[x]||[]).filter(ok);if(g==='filhos')return childrenOf(x).filter(ok);
 const k=(par[x]||[]).join('|'),S=new Set(k?people.filter(p=>(par[p.id]||[]).join('|')===k).map(p=>p.id):[]);sibl.forEach(([a,b])=>{if(a===x)S.add(b);if(b===x)S.add(a)});return[...S].filter(ok)}
function exRender(){const el=document.getElementById('ex');if(!el)return [];const root=byId[selId]?selId:ego;if(root!==exRoot){EXP={};exRoot=root}
 const seen=new Set([root]),used=new Set(),nm=y=>esc(byId[y].n||byId[y].ph);
 const node=x=>{const gs=[];for(const[g,lab]of EXG){const c=exRel(x,g).filter(y=>!seen.has(y));if(!c.length)continue;const k=x+'|'+g,on=!!EXP[k];if(on){used.add(k);c.forEach(y=>seen.add(y))}gs.push([k,lab,c,on])}
  return '<span class="exn">'+nm(x)+' <small>'+esc(R[x]||'')+'</small></span>'+(gs.length?'<ul>'+gs.map(([k,lab,c,on])=>'<li class="exg"><label class="chk"><input type="checkbox" data-ex="'+esc(k)+'"'+(on?' checked':'')+'> '+lab+' <small>('+c.length+')</small></label>'+(on?'<ul>'+c.map(y=>'<li>'+node(y)+'</li>').join('')+'</ul>':'<small class="exw">'+c.map(nm).join(', ')+'</small>')+'</li>').join('')+'</ul>':'')};
 el.innerHTML='<li>'+node(root)+'</li>';for(const k in EXP)if(!used.has(k))delete EXP[k];
 const n=seen.size;document.getElementById('exroot').innerHTML='A partir de <strong>'+nm(root)+'</strong>. Para começar noutra pessoa, escolhe-a na árvore e volta aqui.';
 document.getElementById('exgo').textContent='Exportar GEDCOM ('+n+(n===1?' pessoa':' pessoas')+')';return[...seen]}
tabs.forEach(t=>t.addEventListener('click',()=>{if(t.id==='t-ex')pubRender()}));
document.getElementById('ex').addEventListener('change',e=>{const b=e.target.closest('[data-ex]');if(!b)return;if(b.checked)EXP[b.dataset.ex]=1;else delete EXP[b.dataset.ex];exRender();pubRender();const n=document.querySelector('#ex [data-ex="'+CSS.escape(b.dataset.ex)+'"]');if(n)n.focus()});
document.getElementById('exclr').addEventListener('click',()=>{EXP={};exRender();pubRender()});
// PDF do ramo: as mesmas pessoas do GEDCOM, por geração, com os dados da ficha (sem emails nem moradas).
function prxHTML(ids){const S=new Set(ids),r=byId[exRoot],L=[...ids].map(i=>byId[i]).sort((a,b)=>a.r-b.r||a.x-b.x),G=[...new Set(L.map(p=>p.r))];
 const lab=p=>{const l=stage.querySelector('.rl[data-r="'+p.r+'"]');return(l&&rlNome(l))||rows[p.r]||''};
 const nmx=i=>esc(byId[i].n||byId[i].ph);
 const row=p=>{const d=[];if(p.alc)d.push('Conhecido por '+esc(p.alc));
  const bn=p.b?fmt(p.b):p.bd?esc(p.bd):p.ca?'entre '+esc(p.ca.replace(/^entre /,'')):'';if(bn||p.pl)d.push('Nasceu'+(bn?' a '+bn:'')+(p.pl?' em '+esc(p.pl):''));
  if(p.bap)d.push('Batismo a '+fmt(p.bap)+(p.bapl?', '+esc(p.bapl):''));
  (sp[p.id]||[]).filter(x=>byId[x]).forEach(x=>{if(isNc(p.id,x)){const k=childrenOf(p.id).filter(y=>(par[y]||[]).includes(x));d.push('Teve '+(k.length===1?gf(byId[k[0]].g,'um filho','uma filha'):'filhos')+' com '+nmx(x)+', sem casarem');return}const c=casOf(p.id,x);d.push('Casou'+(c?' a '+fmt(c):'')+' com '+nmx(x))});
  if(p.res)d.push((p.dec?'Viveu em ':'Vive em ')+esc(p.res));
  if(p.d||p.dl)d.push('Faleceu'+(p.d?' a '+fmt(p.d):'')+(p.dl?' em '+esc(p.dl):'')+(p.cm?' ('+esc(plainT(p.cm))+')':''));if(p.emi)d.push('Emigração: '+esc(plainT(p.emi.join('; '))));
  const pa=(par[p.id]||[]).filter(x=>byId[x]);if(pa.length)d.push(gf(p.g,'Filho','Filha')+' de '+pa.map(nmx).join(' e '));
  if(p.pf)d.push(esc(p.pf));if(p.ofi)d.push(p.ofi.map(o=>esc(ofTxt(o))).join('; '));
  return '<li><b>'+(p.dec?'† ':'')+nmx(p.id)+'</b> <small>'+esc(R[p.id]||'')+'</small><br>'+d.join(' · ')+(p.bio?'<br>'+esc(plainT(p.bio)):'')+(p.note?'<br><small>'+esc(plainT(p.note))+'</small>':'')+'</li>'};
 return '<h1>'+(S.size>1?'Ramo de ':'')+esc(r.n||r.ph)+'</h1><p class="prxs">'+S.size+(S.size===1?' pessoa':' pessoas')+' · '+esc(CONF.titulo)+' · '+fmt(new Date().toISOString().slice(0,10))+'</p>'+
  G.map(g=>'<h2>'+esc(lab(L.find(p=>p.r===g)))+'</h2><ul>'+L.filter(p=>p.r===g).map(row).join('')+'</ul>').join('')}
document.getElementById('exprt').addEventListener('click',()=>{const ids=exRender(),P=document.getElementById('prx');P.innerHTML=prxHTML(ids);document.body.classList.add('prx');setTimeout(()=>print(),50)});
addEventListener('afterprint',()=>{if(document.body.classList.contains('prx')){document.body.classList.remove('prx');document.getElementById('prx').innerHTML=''}});
document.getElementById('exgo').addEventListener('click',()=>{const ids=exRender(),r=byId[exRoot],slug=(r.sh||r.ph||r.id).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');gedcom(ids,'arvore-'+slug+'.ged')});
// prtPg: a área da folha (px) quando se imprime a árvore em A0; sem ela, a árvore cabe em 1480 px de largura.
let psc=null,prtPg=null;
// PRT: enquanto se imprime a árvore desenhada, {keep} diz quem entra (null = toda a gente). Ver applyCol().
let PRT=null;
// A escala que enche a folha g: a coluna das gerações não encolhe, a árvore sim.
const prtFit=g=>Math.min((g.w-gut())/stageW,g.h/stageH);
addEventListener('beforeprint',()=>{if(document.body.classList.contains('prx'))return;psc=sc;scale(prtPg?Math.min(prtFit(prtPg),3):Math.min(1,(1480-gut())/stageW))});
// Ao imprimir, o browser pode desenhar a página mais larga do que a folha e depois encolhê-la (o Chromium usa 1,5×):
// já em modo de impressão, a escala da árvore A0 volta a ser feita com a largura real, para encher a folha.
matchMedia('print').addEventListener('change',e=>{if(!e.matches||!prtPg||document.body.classList.contains('prx'))return;const f=document.documentElement.clientWidth/prtPg.w;if(f>0)scale(Math.min(prtFit(prtPg),3)*f)});
addEventListener('afterprint',()=>{if(psc!==null)zoom(psc);psc=null;prtPg=null});
// Imprimir a árvore desenhada: toda ou só uma parte (um dos lados, ou os antepassados e descendentes da pessoa aberta),
// numa folha A0 ou numa folha à medida da árvore (escala 1, as letras como no ecrã, para enviar em PDF).
// O esquema de cores e a parte escolhida só valem para a impressão; depois volta tudo ao que estava.
const lsTxt=id=>(document.getElementById(id)?.textContent||'').trim();
function prtLabels(){const sel=document.getElementById('prtPart');if(!sel)return;const o=sel.options,A=byId[selId]?selId:ego;
 for(const x of o){if(x.value==='p'&&lsTxt('lsP'))x.textContent='Só o '+lsTxt('lsP').replace(/^L/,'l');if(x.value==='m'&&lsTxt('lsM'))x.textContent='Só o '+lsTxt('lsM').replace(/^L/,'l');
  if(x.value==='sel'&&byId[A])x.textContent='Antepassados e descendentes '+de(byId[A])}}
tabs.forEach(t=>t.addEventListener('click',()=>{if(t.id==='t-ex')prtLabels()}));prtLabels();
/** Quem entra na impressão de uma parte: um lado (com os filhos do casal, que são dos dois) ou o ramo da pessoa aberta. */
function prtKeep(part){if(!part)return null;
 if(part==='sel'){const A=byId[selId]?selId:ego;return new Set([A,...ancOf(A),...branchOf(A)])}
 return new Set(people.filter(p=>p.s===part||p.s==='k').map(p=>p.id))}
// Na impressão entra a árvore toda (ou a parte escolhida): os ramos que a página recolheu sozinha ao abrir aparecem; os que a pessoa
// fechou à mão continuam fechados. As linhas sem ninguém não ocupam espaço.
function prtShow(keep){PRT={keep};applyCol()}
document.getElementById('prt').addEventListener('click',()=>{tab(tabs[0]);setView(false);
 // A impressão é sempre a da árvore completa; no fim volta o esquema escolhido.
 const eq=ESQ;if(eq)setEsq('',true);
 const cor=document.getElementById('prtCor').value,part=document.getElementById('prtPart')?.value||'',tam=document.getElementById('prtTam')?.value||'a0',
  c=document.getElementById('clT'),was=c.checked,st=document.createElement('style'),lp=document.getElementById('lsP'),lm=document.getElementById('lsM'),lh=[lp?.hidden,lm?.hidden];
 prtShow(prtKeep(part));if(part){if(lp)lp.hidden=lh[0]||part!=='p';if(lm)lm.hidden=lh[1]||part!=='m'}
 const sH=stageH,G=gut();
 const mm=96/25.4;
 if(tam==='real'){
  // Escala 1, a não ser que a folha passe dos 5 m (limite dos leitores de PDF): aí encolhe o mínimo para caber.
  const k=Math.min(1,(5000*mm-G)/stageW,5000*mm/(sH+160));prtPg={w:G+stageW*k,h:sH*k};
  st.textContent='@page{size:'+Math.ceil(prtPg.w/mm+24)+'mm '+Math.ceil((prtPg.h+160)/mm+24)+'mm;margin:12mm}'}
 else{
  // A0 = 1189 × 841 mm, com 12 mm de margem; 96 px por polegada. Fica ao baixo ou ao alto, conforme a árvore fique maior.
  const L={w:1165*mm,h:817*mm-160},P={w:817*mm,h:1165*mm-160},land=prtFit(L)>=prtFit(P);
  prtPg=land?L:P;st.textContent='@page{size:'+(land?'1189mm 841mm':'841mm 1189mm')+';margin:12mm}'}
 document.head.appendChild(st);
 document.documentElement.classList.toggle('prt-pb',cor==='pb');
 if(c.checked!==(cor==='lig')){c.checked=cor==='lig';kolor()}
 addEventListener('afterprint',()=>{st.remove();document.documentElement.classList.remove('prt-pb');if(c.checked!==was){c.checked=was;kolor()}
  PRT=null;if(part){if(lp)lp.hidden=lh[0];if(lm)lm.hidden=lh[1]}applyCol();if(eq)setEsq(eq,true)},{once:true});
 setTimeout(()=>print(),150)});

// --- Estilo do site: moderno ou clássico (preto e branco). A classe já vem posta pelo script do <head>; aqui só se muda.
{const s=document.getElementById('estilo'),H=document.documentElement;s.value=H.classList.contains('classico')?'classico':'';
 s.addEventListener('change',()=>{H.classList.toggle('classico',s.value==='classico');try{localStorage.setItem('arvore-estilo',s.value)}catch(err){}fitH()})}
// --- account, editing, photos, sharing (only on the real site)
const dlg=document.getElementById('dlg'),dlgB=document.getElementById('dlgb');
function openDlg(title,body){document.getElementById('dlgt').textContent=title;dlgB.innerHTML=body;dlg.showModal()}
document.getElementById('dlgx').addEventListener('click',()=>dlg.close());
if(WHO)document.getElementById('acct').innerHTML=esc(WHO)+' · <a href="/cdn-cgi/access/logout">Sair</a>';
if(SHARE){document.querySelector('header h1').textContent=SHARE.label;document.title=SHARE.label;document.getElementById('shares').remove();document.querySelector('header .in>p').textContent=LIGA?'':SHARE.fotos?'Carrega numa pessoa para ver os detalhes.':'Uma parte da árvore da família, partilhada por link. Escolhe quem és, carrega numa pessoa ou procura-a pelo nome para ver os detalhes.'+(SHARE.exp?' '+expTxt(SHARE.exp).replace('Expira','O link expira')+'.':'');
 egoSel.innerHTML=people.filter(p=>p.n).sort((a,b)=>a.r-b.r||a.x-b.x).map(p=>'<option value="'+p.id+'">'+esc(p.sh)+'</option>').join('')}
// Oferecer a árvore: o Worker faz um ficheiro HTML só com esta família, a partir de alguém nascido até 1910 (a mesma regra de antigos() em prenda.ts).
{const sec=document.getElementById('prd');if(sec&&(!API||SHARE))sec.remove();else if(sec){
 const LIM=1910,ano=v=>+(String(v??'').match(/\d{4}/)||[0])[0],yr=p=>ano(p.b)||ano(p.bap)||ano(p.cy)||ano(p.ca),S=new Set(people.filter(p=>{const y=yr(p);return y&&y<=LIM}).map(p=>p.id)),sem=x=>byId[x]&&!yr(byId[x]);
 for(const k in CAS)if(ano(CAS[k])&&ano(CAS[k])<=LIM+18)k.split('|').forEach(x=>{if(sem(x))S.add(x)});
 for(let m=true;m;){m=false;couples.forEach(([a,b,k])=>{if(k.some(x=>S.has(x)))[a,b].forEach(x=>{if(x&&sem(x)&&!S.has(x)){S.add(x);m=true}})})}
 const se=document.getElementById('prdP'),st=document.getElementById('prdS'),bt=document.getElementById('prdG');
 se.insertAdjacentHTML('beforeend',[...S].map(x=>byId[x]).filter(p=>p.n).sort((a,b)=>a.n.localeCompare(b.n)||yr(a)-yr(b)).map(p=>'<option value="'+p.id+'">'+esc(p.n)+(yr(p)?' ('+(p.b||p.bap?'':'c. ')+yr(p)+')':'')+'</option>').join(''));
 // Ao abrir as Configurações, fica escolhida a pessoa que se estava a ver, se puder ser.
 document.getElementById('t-ex').addEventListener('click',()=>{if(!se.value&&S.has(selId)&&byId[selId].n)se.value=selId});
 document.getElementById('prdF').addEventListener('submit',async e=>{e.preventDefault();bt.disabled=true;st.textContent='A preparar…';
  try{const r=await fetch('/api/prenda/'+se.value+'?parte='+document.getElementById('prdQ').value,{credentials:'same-origin'});if(!r.ok)throw new Error((await r.text())||r.status);
   const u=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=u;a.download=((r.headers.get('content-disposition')||'').match(/filename="([^"]+)"/)||[0,'arvore.html'])[1];document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);st.textContent='Ficheiro '+a.download+' guardado.'}
  catch(err){st.textContent='Não foi possível fazer o ficheiro: '+err.message}bt.disabled=false})}}
function api(path,opt){return fetch(path,Object.assign({credentials:'same-origin'},opt)).then(async r=>{if(!r.ok)throw new Error((await r.text())||r.status);return r.json()})}
const FLD=[['n','Nome completo','text',120],['sh','Nome curto (aparece na caixa)','text',40],['b','Data de nascimento','date'],['bd','Aniversário, se não souber o ano (ex.: 12 de dezembro)','text',30],['pl','Onde nasceu (terra, freguesia, concelho)','text',80],['res','Onde vive ou viveu (a terra, não a morada)','text',80],['pf','Profissão; o ano ou os anos são opcionais (ex.: Professora (1990–2015), Diretora (2015), Pintora)','text',160],['d','Data de falecimento','date'],['dl','Onde morreu','text',80],['bio','Biografia (um parágrafo curto, só com o que se sabe)','area',900],['note','Notas','area',800]].filter(x=>x[0]!=='pf'||PERM.profissoes);
function editForm(id){const p=byId[id];
 openDlg('Editar '+(p.n||p.ph),'<form id="edf" class="edf"><p class="hint">As alterações ficam guardadas para toda a família. Deixa vazio para apagar um dado.</p>'+FLD.map(([k,l,t,mx])=>'<label>'+l+(t==='area'?'<textarea name="'+k+'" maxlength="'+mx+'" rows="4">'+esc(p[k]||'')+'</textarea>':'<input name="'+k+'" type="'+t+'"'+(mx?' maxlength="'+mx+'"':'')+' value="'+esc(p[k]||'')+'">')+'</label>').join('')+
  '<fieldset><legend>Fotografia</legend>'+(p.foto?'<img class="bigph" src="'+fotoURL(p)+'" alt="Fotografia atual"><label class="chk"><input type="checkbox" name="rmf"> Apagar a fotografia</label>':'')+'<label>Nova fotografia<input type="file" name="f" accept="image/*"></label></fieldset>'+
  '<p class="err" id="ede" role="alert"></p><div class="row"><button type="submit" class="mk">Guardar</button><button type="button" class="mk2" id="edc">Cancelar</button></div></form>');
 document.getElementById('edc').onclick=()=>dlg.close();
 document.getElementById('edf').onsubmit=async e=>{e.preventDefault();const f=e.target,bt=f.querySelector('[type=submit]'),er=document.getElementById('ede');bt.disabled=true;bt.textContent='A guardar…';er.textContent='';
  try{const ch={};FLD.forEach(([k])=>{const v=f.elements[k].value.trim();if(v!==(p[k]||''))ch[k]=v});
   if(Object.keys(ch).length)await api('/api/edit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,f:ch})});
   if(f.elements.rmf&&f.elements.rmf.checked)await api('/api/foto/'+id,{method:'DELETE'});
   const file=f.elements.f.files[0];if(file){const blob=await shrink(file);await api('/api/foto/'+id,{method:'POST',headers:{'content-type':'image/jpeg'},body:blob})}
   try{sessionStorage.setItem('arvore-sel',id)}catch(err){}location.reload()}catch(err){er.textContent='Não foi possível guardar: '+err.message;bt.disabled=false;bt.textContent='Guardar'}}}
function shrink(file){return new Promise((ok,ko)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const m=640,k=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?ok(b):ko(new Error('imagem inválida')),'image/jpeg',.82)};img.onerror=()=>ko(new Error('não consegui ler a imagem'));img.src=u})}
function branchOf(id){const S=new Set(),add=x=>{if(S.has(x))return;S.add(x);(sp[x]||[]).forEach(s=>S.add(s));childrenOf(x).forEach(add)};add(id);return[...S].filter(x=>byId[x])}
// ===== Arrumação automática da árvore completa =====
// As posições deixaram de vir das colunas x do tree.json (x só dá a ordem de partida em cada linha). Em cada linha:
//  - um casal (ou uma pessoa com vários cônjuges) é um bloco que anda junto;
//  - a linha direta do casal central fica ao meio, pela ordem do costado (pai à esquerda, mãe à direita); tios, primos e
//    cunhados ficam por fora, pela ordem dos pais; um lado nunca passa para a direita do casal central nem o outro para a esquerda;
//  - cada filho fica o mais possível por baixo do meio dos pais: mínimos quadrados, resolvidos linha a linha (regressão isotónica,
//    que respeita a ordem e os espaços mínimos), para cima e para baixo até estabilizar.
// As ligações dos avós para baixo pesam mais (a família próxima fica compacta); a dos bisavós aos pais deles pesa pouco, e é aí
// que a árvore abre em leque para caberem as gerações antigas.
let ARR=null;
/** O que não muda com o que está escondido: antepassados do casal central (A), ordem do costado (PK) e irmãos sem pais (SB). */
function arrBase(){if(ARR)return ARR;const A=new Set(),PK={},SB={};
 CEN.forEach((root,i)=>{if(!byId[root])return;A.add(root);PK[root]=i*2;
  const sobe=(id,k,d)=>{const c=parentsOf(id);if(!c)return;[c[0],c[1]].forEach((x,j)=>{if(!x||!byId[x]||PK[x]!==undefined)return;A.add(x);PK[x]=k+j/2**(d+1);sobe(x,PK[x],d+1)})};sobe(root,i*2,0)});
 sibl.forEach(([a,b])=>{if(byId[a].r!==byId[b].r)return;(SB[a]=SB[a]||[]).push(b);(SB[b]=SB[b]||[]).push(a)});
 return ARR={A,PK,SB}}
/** Regressão isotónica: os valores mais próximos de t (com pesos w) que não descem. */
function pav(t,w){const v=[],ww=[],n=[];for(let i=0;i<t.length;i++){v.push(t[i]);ww.push(w[i]);n.push(1);
  while(v.length>1&&v[v.length-2]>v[v.length-1]){const a=v.pop(),wa=ww.pop(),na=n.pop(),b=v.pop(),wb=ww.pop(),nb=n.pop();v.push((a*wa+b*wb)/(wa+wb));ww.push(wa+wb);n.push(na+nb)}}
 const out=[];for(let i=0;i<v.length;i++)for(let j=0;j<n[i];j++)out.push(v[i]);return out}
const CARDS=[...stage.querySelectorAll('.p')];
function arruma(){const{A,PK,SB}=arrBase(),V=id=>!HID.has(id),vis=people.filter(p=>V(p.id)),RW=[...new Set(vis.map(p=>p.r))].sort((a,b)=>a-b);
 const BL=new Map(),OF=new Map(),RB={},cgap=z=>z==='s'?8:12,fgap=z=>z==='s'?10:16,bgap=z=>z==='s'?24:40,SGAP=96;
 // 1. Blocos: cônjuges seguidos na ordem do tree.json andam juntos.
 for(const r of RW){const ps=vis.filter(p=>p.r===r).sort((a,b)=>a.x-b.x),z=szOf(ps[0]),w=CWS[z],bl=[];let cb=null;
  for(const p of ps){const pv=cb&&cb.m[cb.m.length-1];if(pv&&(sp[pv]||[]).includes(p.id))cb.m.push(p.id);else{cb={r,z,m:[p.id],pos:0,up:[],dn:[],sb:null,sbr:false,gap:0};bl.push(cb)}}
  for(const b of bl){b.w=b.m.length*w+(b.m.length-1)*cgap(z);b.m.forEach((id,i)=>{BL.set(id,b);OF.set(id,i*(w+cgap(z))+w/2)})}
  RB[r]=bl}
 const visPar=id=>{const c=parentsOf(id);return c&&[c[0],c[1]].some(x=>x&&V(x))?c:null};
 // O lado de um bloco é o de quem tem pais na árvore (o cônjuge que veio de fora não conta).
 const sideB=b=>{for(const id of b.m)if(parentsOf(id)||b.m.length===1)return byId[id].s;return byId[b.m[0]].s};
 const sblB=b=>{for(const id of b.m)for(const y of SB[id]||[])if(V(y)&&BL.get(y)!==b)return BL.get(y);return null};
 const dirB=b=>b.m.some(x=>A.has(x)),rank=b=>b.m.some(x=>CEN.includes(x))?1:sideB(b)==='p'?(dirB(b)?.5:0):sideB(b)==='m'?(dirB(b)?1.5:2):1;
 // 2. Ordem em cada linha, de cima para baixo e sem tentativas.
 for(const r of RW){const bl=RB[r],ix=new Map((RB[r-1]||[]).map((b,i)=>[b,i])),hand=new Map(bl.map((b,i)=>[b,i])),rk=new Map(bl.map(b=>[b,rank(b)])),K=new Map();
  for(const b of bl){if(dirB(b)&&rk.get(b)!==1){K.set(b,Math.min(...b.m.filter(x=>PK[x]!==undefined).map(x=>PK[x])));continue}
   const ks=[];for(const x of b.m){const c=visPar(x);if(!c)continue;const p=V(c[0])?c[0]:c[1],pb=BL.get(p);if(ix.has(pb))ks.push(ix.get(pb)+(pb.m.indexOf(p)+.5)/(pb.m.length+1))}
   if(ks.length)K.set(b,ks.reduce((t,x)=>t+x,0)/ks.length)}
  // Irmãos sem pais na árvore ficam junto do irmão; os restantes seguem o vizinho da mesma zona, pela ordem do tree.json.
  for(const b of bl){if(K.has(b))continue;const q=sblB(b);if(q&&K.has(q)&&rk.get(q)===rk.get(b)){const d=hand.get(b)-hand.get(q);K.set(b,K.get(q)+(d>0?1e-3:-1e-3)*(1+Math.abs(d)))}}
  bl.forEach((b,i)=>{if(K.has(b))return;let k=null;for(let j=i-1;j>=0&&k===null;j--)if(rk.get(bl[j])===rk.get(b)&&K.has(bl[j]))k=K.get(bl[j])+1e-4*(i-j);
   for(let j=i+1;j<bl.length&&k===null;j++)if(rk.get(bl[j])===rk.get(b)&&K.has(bl[j]))k=K.get(bl[j])-1e-4*(j-i);K.set(b,k===null?i:k)});
  RB[r]=bl.slice().sort((p,q)=>rk.get(p)-rk.get(q)||K.get(p)-K.get(q)||hand.get(p)-hand.get(q));
  // Espaço mínimo antes de cada bloco: irmãos mais juntos, famílias diferentes mais afastadas, e mais ainda entre os dois lados.
  const fam=(P,Q)=>P.m.some(x=>parentsOf(x)&&Q.m.some(y=>parentsOf(y)===parentsOf(x)))||sblB(P)===Q||sblB(Q)===P||(sblB(P)&&sblB(P)===sblB(Q));
  RB[r].forEach((b,i)=>{const a=RB[r][i-1];b.gap=!a?0:fam(a,b)?fgap(b.z):sideB(a)!==sideB(b)&&sideB(a)!=='k'&&sideB(b)!=='k'?SGAP:bgap(b.z);
   const q=sblB(b);if(q&&!b.m.some(x=>parentsOf(x))){b.sb=q;b.sbr=hand.get(b)>hand.get(q)}})}
 // 3. Ligações: o filho puxa para baixo do meio dos pais e os pais para cima do meio dos filhos.
 // A linha direta pesa mais, e tanto mais quanto mais perto do casal central: o casal fica o mais possível por baixo dos pais
 // (os dois casais de pais não cabem lado a lado mesmo por cima dele) e a folga que sobra vai para as gerações de cima.
 const CUT=GREF-3,dW=k=>!A.has(k)?1:byId[k].gen>=GREF?400:byId[k].gen===GREF-1?100:byId[k].gen===GREF-2?25:8;
 for(const c of couples){const ps=[c[0],c[1]].filter(x=>x&&V(x));if(!ps.length)continue;
  for(const k of c[2]){if(!V(k))continue;const l={k:BL.get(k),ko:OF.get(k),ps:ps.map(p=>[BL.get(p),OF.get(p)]),g:byId[k].gen,d:dW(k)};l.k.up.push(l);
   for(const pb of new Set(l.ps.map(x=>x[0]))){const o=l.ps.filter(x=>x[0]===pb).map(x=>x[1]);pb.dn.push([l,o.reduce((t,x)=>t+x,0)/o.length])}}}
 let mv=0;const place=(r,wt)=>{const bl=RB[r],n=bl.length,t=new Array(n),w=new Array(n),off=new Array(n);let o=0;
  for(let i=0;i<n;i++){const b=bl[i];if(i)o+=bl[i-1].w+b.gap;off[i]=o;let sw=0,st=0;
   for(const l of b.up){const q=wt(l.g)*l.d;let m=0;for(const[pb,po]of l.ps)m+=pb.pos+po;st+=q*(m/l.ps.length-l.ko);sw+=q}
   for(const[l,m0]of b.dn){const q=wt(l.g)*l.d;st+=q*(l.k.pos+l.ko-m0);sw+=q}
   if(b.sb){const q=wt(byId[b.m[0]].gen)*.5;st+=q*(b.sbr?b.sb.pos+b.sb.w+fgap(b.z):b.sb.pos-b.w-fgap(b.z));sw+=q}
   if(!sw){st=b.pos*1e-4;sw=1e-4}
   t[i]=st/sw-o;w[i]=sw}
  const y=pav(t,w);for(let i=0;i<n;i++){const v=y[i]+off[i];mv=Math.max(mv,Math.abs(v-bl[i].pos));bl[i].pos=v}};
 const wt=g=>g>CUT?60:g===CUT?.03:1,wt1=g=>Math.max(1,wt(g)),down=RW,upw=RW.slice().reverse();
 // Primeiro com todas as ligações a puxar a sério (junta tudo), depois com os pesos verdadeiros (abre o leque).
 // Cada fase pára quando uma volta completa (para baixo e para cima) já não mexe em nada, ou ao fim de max voltas.
 const solve=(w,max)=>{for(let it=0;it<max;it++){if(!(it%2))mv=0;for(const r of it%2?upw:down)place(r,w);if(it%2&&mv<.05)break}};
 solve(wt1,260);solve(wt,4000);
 let mn=Infinity;for(const r of RW)for(const b of RB[r])mn=Math.min(mn,b.pos);
 for(const r of RW)for(const b of RB[r]){const x=Math.round(b.pos-mn)+PADL;for(const id of b.m)byId[id].L=x+OF.get(id)-CWS[b.z]/2}
 // 4. Alturas: o espaço entre duas gerações cresce com o número de faixas de linhas que lá passam.
 // Por cima de quem tem a linha parada por falta de registos, as linhas dos casais ficam acima da caixa que se desfaz.
 const FR=new Set(vis.filter(semReg).map(p=>p.r));
 TOP.length=0;ROWH.length=0;LNS=[];let y=FR.has(RW[0])?CHS[RB[RW[0]][0].z]+FIML+60:PADT;const GP=[];
 for(const r of RW){TOP[r]=y;ROWH[r]=CHS[RB[r][0].z];LNS[r]=lanes(r,V);GP[r]=Math.max(GAPMIN,2*LANE0+Math.max(0,LNS[r].n-1)*LANES,FR.has(RW[RW.indexOf(r)+1])?LANE0+Math.max(0,LNS[r].n-1)*LANES+CHS[RB[RW[RW.indexOf(r)+1]][0].z]+FIML+22:0);y+=ROWH[r]+GP[r]}
 const last=RW[RW.length-1];stageH=RW.length?TOP[last]+ROWH[last]+PADB:PADT+PADB;stageW=Math.max(400,...vis.map(p=>p.L+cw(p)))+PADR;
 // 5. Desenho: cartões, faixas das gerações, lados, "+N" e minimapa.
 stage.style.width=stageW+'px';stage.style.height=stageH+'px';svg.setAttribute('width',stageW);svg.setAttribute('height',stageH);
 for(const b of CARDS){const p=byId[b.dataset.id];if(V(p.id)){b.style.left=p.L+'px';b.style.top=TOP[p.r]+'px'}}
 stage.querySelectorAll('.bnd').forEach(x=>x.remove());
 stage.insertAdjacentHTML('afterbegin',RW.filter(r=>r%2===0).map(r=>{const i=RW.indexOf(r),t=TOP[r]-(i?GP[RW[i-1]]:GAPMIN)/2;return '<div class="bnd" style="top:'+t+'px;height:'+(TOP[r]+ROWH[r]+(r===last?PADB:GP[r]/2)-t)+'px"></div>'}).join(''));
 {const P=byId[CEN[0]],M=byId[CEN[1]],lp=document.getElementById('lsP'),lm=document.getElementById('lsM'),ps=vis.filter(p=>p.s==='p'),ms=vis.filter(p=>p.s==='m');
  const bx=P&&M&&V(P.id)&&V(M.id)?(Math.min(P.L,M.L)+cw(P)+Math.max(P.L,M.L))/2:ps.length&&ms.length?(Math.max(...ps.map(p=>p.L+cw(p)))+Math.min(...ms.map(p=>p.L)))/2:ps.length?stageW:0;
  if(lp){lp.style.display=ps.length?'':'none';lp.style.left=PADL+'px';lp.style.width=Math.max(0,bx-PADL-10)+'px'}
  if(lm){lm.style.display=ms.length?'':'none';lm.style.left=(bx+10)+'px';lm.style.width=Math.max(0,stageW-bx-10-PADR/2)+'px'}}
 pills();
 const mi=document.querySelector('#mini svg');if(mi){mi.setAttribute('viewBox','0 0 '+stageW+' '+stageH);mi.setAttribute('height',Math.max(10,Math.round(stageH*220/stageW)));
  mi.querySelectorAll('rect[data-id]').forEach(q=>{const p=byId[q.dataset.id];if(!V(p.id)){q.style.display='none';return}q.style.display='';q.setAttribute('x',p.L);q.setAttribute('y',top(p));q.setAttribute('width',cw(p));q.setAttribute('height',ch(p))});
  mi.querySelector('#mmv').setAttribute('stroke-width',Math.round(3*stageW/220))}
 zoom(sc)}
/** As legendas dos antepassados comuns só aparecem enquanto houver algum à vista. */
function lgUpd(){const v=c=>!!stage.querySelector('.p.'+c+':not(.hid)'),lg=document.getElementById('meetLg');if(lg)lg.hidden=!v('meet')&&!v('both');
 const fl=document.getElementById('fimLg');if(fl){if(!fl.firstChild)fl.innerHTML=fimLG();fl.hidden=!stage.querySelector('.p:not(.hid) .fim')}if(window.fitH)fitH()}
/** "+N" por cima de quem tem os antepassados recolhidos: N é quantos estão escondidos; carregar abre esse ramo. */
function pills(){stage.querySelectorAll('.pil').forEach(x=>x.remove());const B=ramos();let h='';
 for(const id of UP){const p=byId[id];if(!p||HID.has(id))continue;const n=ancOf(id).filter(x=>HID.has(x)).length;if(!n)continue;const t=(n===1?'Mostrar o antepassado':'Mostrar os '+n+' antepassados')+' '+de(p);
  h+='<button type="button" class="pil" data-open="'+id+'" style="left:'+cx(p)+'px;top:'+(top(p)-15)+'px;--c:'+(B.get(id)>=0?'var(--r'+B.get(id)+')':SIDEC[sideOf(id)])+'" aria-label="'+esc(t)+'" title="'+esc(t)+'">+'+n+'</button>'}
 stage.insertAdjacentHTML('beforeend',h)}
// --- collapse branches
/** Pais, avós, … de id (só pessoas da árvore). */
function ancOf(id){const A=new Set(),q=[id];while(q.length){const x=q.shift();for(const p of par[x]||[])if(byId[p]&&!A.has(p)){A.add(p);q.push(p)}}return[...A]}
/** Quem fica escondido com "Esconder ascendentes": os ascendentes e os ramos que só deles descem (tios, primos…), e também os
 *  ramos ao lado que só se ligam a id através deles (famílias dos cônjuges dos tios, irmãos sem pais na árvore…).
 *  Ficam id, os irmãos e as famílias de cada um. */
function upHidden(id){return[...hidUp(new Set([id]))]}
/** Quem fica escondido com os ascendentes das pessoas de U recolhidos. Para cada uma escondem-se os ascendentes e o que só deles desce.
 *  Um antepassado comum a um ramo recolhido e a outro aberto continua à vista (só se esconde a descida para o ramo recolhido). */
function hidUp(U){const H=new Set();U=[...U].filter(x=>byId[x]);if(!U.length)return H;
 // ANC: todos os ascendentes de U; CP: os pais de cada pessoa de U (por eles não se sobe); kin: a pessoa e os irmãos (também os só de pai ou de mãe).
 const ANC=new Set(),CP=new Set(),kin=r=>{const S=new Set([r]);for(const p of par[r]||[])if(byId[p])childrenOf(p).forEach(k=>{if(byId[k])S.add(k)});return[...S]};
 for(const r of U){ancOf(r).forEach(a=>ANC.add(a));for(const p of par[r]||[])if(byId[p])CP.add(p)}
 // Ficam: cada pessoa de U que não seja antepassada de outra, os irmãos e as famílias de cada um (S0); e os antepassados de quem fica
  // a que se chega sem passar pelos pais de alguém de U (OA). Uma pessoa de U que seja um desses antepassados também passa a contar.
 const act=new Set(U.filter(r=>!ANC.has(r))),S0=new Set(),OA=new Set();let mais=true;
 while(mais){mais=false;for(const r of act)for(const k of kin(r))for(const y of branchOf(k))if(!ANC.has(y))S0.add(y);
  const q=[...S0,...OA],seen=new Set(q);while(q.length){const x=q.shift();for(const p of par[x]||[])if(byId[p]&&!CP.has(p)&&!seen.has(p)){seen.add(p);OA.add(p);q.push(p)}}
  for(const r of U)if(!act.has(r)&&OA.has(r)){act.add(r);mais=true}}
 const safe=x=>S0.has(x)||OA.has(x);
 for(const a of ANC)if(!OA.has(a))H.add(a);
 // Descem escondidos os filhos de quem está escondido, e os cônjuges que vieram de fora (sem pais à vista).
 {const q=[...H];while(q.length){const x=q.shift();for(const k of childrenOf(x))if(byId[k]&&!safe(k)&&!H.has(k)){H.add(k);q.push(k)}}}
 for(const x of[...H])for(const y of sp[x]||[]){if(!byId[y]||safe(y)||H.has(y))continue;const c=parentsOf(y);if(!c||![c[0],c[1]].some(p=>p&&byId[p]&&!H.has(p)))H.add(y)}
 // Quem deixa de se ligar a quem fica (por pais, filhos, cônjuges ou irmãos) sem passar pelas pessoas escondidas também fica escondido.
 const sb={};sibl.forEach(([x,y])=>{(sb[x]=sb[x]||[]).push(y);(sb[y]=sb[y]||[]).push(x)});
 const nb=x=>[...(par[x]||[]),...childrenOf(x),...(sp[x]||[]),...(sb[x]||[])].filter(y=>byId[y]);
 const reach=skip=>{const S=new Set([...S0,...OA].filter(x=>!skip.has(x))),q=[...S];while(q.length){const x=q.shift();for(const y of nb(x))if(!S.has(y)&&!skip.has(y)){S.add(y);q.push(y)}}return S};
 const liga=reach(H);for(const y of reach(new Set()))if(!liga.has(y))H.add(y);
 return H}
function applyCol(){const all=new Set();
 for(const r of COL)for(const x of branchOf(r))if(x!==r)all.add(x);
 // Na impressão não contam os ramos que a página recolheu sozinha, e entra só a parte escolhida.
 for(const x of hidUp(PRT?[...UP].filter(x=>!AUTO.has(x)):UP))all.add(x);
 HID=new Set([...all]);for(const r of COL)if(!all.has(r))HID.delete(r);
 if(PRT&&PRT.keep)for(const p of people)if(!PRT.keep.has(p.id))HID.add(p.id);
 CARDS.forEach(b=>{const id=b.dataset.id,c=COL.has(id)&&!HID.has(id);b.classList.toggle('hid',HID.has(id));b.classList.toggle('col',c);b.classList.toggle('upc',UP.has(id)&&!HID.has(id));
  let l=b.querySelector('.cxl');if(c){if(!l){l=document.createElement('i');l.className='cxl';b.appendChild(l)}l.innerHTML='Expandir<small>'+(branchOf(id).length+(UP.has(id)?upHidden(id).length:0))+' pessoas</small>';b.setAttribute('aria-label',UP.has(id)?'Expandir ascendentes e descendentes escondidos':'Expandir ramo fechado')}else{l?.remove();b.removeAttribute('aria-label')}});
 arruma();drawLines();lgUpd();if(typeof hl==='function')hl(selId);
 const xa=document.getElementById('xall');if(xa)xa.hidden=!COL.size&&!UP.size;
 const rc=document.getElementById('rec');if(rc)rc.hidden=!!(COL.size||UP.size)||!foldDef().length;
 if(!PRT)try{sessionStorage.setItem('arvore-col:'+WHO,JSON.stringify({cfg:CFG,col:[...COL],up:[...UP],auto:[...AUTO]}))}catch(err){}}
const keepSel=()=>{if(byId[selId]&&!HID.has(selId))center(selId,false,true)};
function setCol(id,on){if(on)COL.add(id);else COL.delete(id);applyCol();keepSel();if(selId===id||!on)show(selId)}
function setUp(id,on){if(on)UP.add(id);else UP.delete(id);AUTO.delete(id);applyCol();keepSel();show(selId)}
/** Põe id à vista: abre os ramos fechados que o escondem e, dos ascendentes recolhidos, só os que for preciso. */
function reveal(id){if(!HID.has(id)&&!COL.has(id))return;let ch=false;for(const r of [...COL])if(r===id||branchOf(r).includes(id)){COL.delete(r);ch=true}
 for(const r of [...UP]){if(!hidUp(UP).has(id))break;if(upHidden(r).includes(id)){UP.delete(r);AUTO.delete(r);ch=true}}
 if(ch)applyCol()}
/** Ao abrir, a árvore mostra dos bisavós do casal central para baixo; os ascendentes de cada bisavô ficam recolhidos atrás de um "+N".
 *  Só quando a árvore é grande (FOLDMIN pessoas ou mais acima dos bisavós) e nunca numa página partilhada. */
const FOLDMIN=80;
function foldDef(){if(SHARE||people.filter(p=>p.gen<GREF-3).length<FOLDMIN)return[];const{A}=arrBase();return people.filter(p=>p.gen===GREF-3&&A.has(p.id)&&ancOf(p.id).length).map(p=>p.id)}
// "+N": abre esse ramo sem tirar do sítio o cartão em que se carregou (os antepassados aparecem por cima dele).
stage.addEventListener('click',e=>{const b=e.target.closest('.pil');if(!b)return;const p=byId[b.dataset.open],x=cx(p)*sc-wrap.scrollLeft,y=top(p)*sc-wrap.scrollTop;
 UP.delete(p.id);AUTO.delete(p.id);applyCol();show(selId);wrap.scrollTo({left:cx(p)*sc-x,top:top(p)*sc-Math.max(y,wrap.clientHeight*.55),behavior:'auto'});
 stage.querySelector('.p[data-id="'+p.id+'"]')?.focus({preventScroll:true})});
info.addEventListener('click',e=>{const b=e.target.closest('[data-col]');if(b)setCol(b.dataset.col,!COL.has(b.dataset.col));const u=e.target.closest('[data-up]');if(u)setUp(u.dataset.up,!UP.has(u.dataset.up))});
document.getElementById('xall').addEventListener('click',()=>{COL.clear();UP.clear();AUTO.clear();applyCol();keepSel();show(selId)});
// "Recolher": volta à vista de abertura (dos bisavós para baixo). Se a pessoa aberta ficar escondida, abre-se a pessoa central.
document.getElementById('rec')?.addEventListener('click',()=>{foldDef().forEach(x=>{UP.add(x);AUTO.add(x)});applyCol();if(HID.has(selId))show(ego);else show(selId);center(selId,false,true)});
function upOf(id,g,down){const P=x=>(par[x]||[]).filter(y=>byId[y]),K=x=>childrenOf(x).filter(y=>byId[y]),Sb=x=>sibl.flatMap(([a,b])=>x===a?[b]:x===b?[a]:[]).filter(y=>byId[y]);
 const line=[id];for(let i=0;i<line.length;i++)P(line[i]).forEach(y=>{if(!line.includes(y))line.push(y)});if(down)branchOf(id).forEach(y=>{if(!line.includes(y))line.push(y)});
 const S=new Set(line);
 for(const x of line){const near=[...P(x),...K(x)];if(g>1){P(x).forEach(y=>near.push(...P(y),...K(y)));K(x).forEach(y=>near.push(...K(y)));near.push(...Sb(x))}near.forEach(y=>S.add(y))}
 for(const c of couples)if(c[1]&&c[2].some(k=>S.has(k))&&(S.has(c[0])||S.has(c[1]))){S.add(c[0]);S.add(c[1])}
 return[id,...[...S].filter(x=>x!==id&&byId[x])]}
function shareForm(id){const p=byId[id];let ids=branchOf(id);
 const lab=(d,g)=>d==='cima'?'Família de '+p.sh:d==='tudo'?'Árvore de '+p.sh:'Ramo de '+p.sh;
 openDlg('Partilhar a partir de '+p.sh,'<form id="shf" class="edf"><fieldset><legend>O que partilhar</legend><label class="chk"><input type="radio" name="dir" value="baixo" checked> Para baixo: '+esc(p.sh)+', os descendentes e os seus casais</label><label class="chk"><input type="radio" name="dir" value="cima"> Para cima: '+esc(p.sh)+', os antepassados e os parentes próximos de cada um</label><label class="chk"><input type="radio" name="dir" value="tudo"> Árvore completa: '+esc(p.sh)+', os antepassados, os descendentes e os seus casais, e os parentes próximos de cada um</label><label id="shg" hidden>Parentes próximos de cada um<select name="g"><option value="1">1.º grau: pais e filhos</option><option value="2">2.º grau: também avós, netos e irmãos</option></select></label></fieldset><p id="shn"></p><p class="names" id="shnames"></p><label>Título da página<input name="l" maxlength="80" value="'+esc(lab('baixo'))+'"></label><label>Validade do link<select name="ttl"><option value="1">1 hora</option><option value="8">8 horas</option><option value="24" selected>24 horas</option><option value="168">7 dias</option></select></label><p class="hint">O link não pede email e deixa de funcionar sozinho no fim da validade. Podes revogá-lo antes, quando quiseres. Nunca mostra moradas, emails, profissões nem outros dados que precisem de autorização.</p><p class="err" id="she" role="alert"></p><div class="row"><button type="submit" class="mk">Criar link</button></div></form><div id="shr"></div>');
 const f=document.getElementById('shf');let lastLab=lab('baixo');
 const upd=()=>{const d=f.elements.dir.value,g=+f.elements.g.value;document.getElementById('shg').hidden=d==='baixo';ids=d==='cima'?upOf(id,g):d==='tudo'?upOf(id,g,true):branchOf(id);
  document.getElementById('shn').innerHTML='O link mostra só estas <b>'+ids.length+' pessoas</b>:';document.getElementById('shnames').textContent=ids.map(i=>byId[i].n?byId[i].sh:byId[i].ph).join(', ');
  const nl=lab(d,g);if(f.elements.l.value===lastLab)f.elements.l.value=nl;lastLab=nl;document.getElementById('shr').innerHTML=''};
 f.addEventListener('change',e=>{if(e.target.name==='dir'||e.target.name==='g')upd()});upd();
 f.onsubmit=async e=>{e.preventDefault();const bt=f.querySelector('button[type=submit]');bt.disabled=true;
  try{if(ids.length>200)throw new Error('demasiadas pessoas (máximo 200)');const r=await api('/api/share',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ids,label:f.elements.l.value.trim()||lab(f.elements.dir.value),ttl:+f.elements.ttl.value})});const url=location.origin+'/p/'+r.t;
   document.getElementById('shr').innerHTML='<label>Link para partilhar<input readonly value="'+url+'" id="shu"></label><p class="hint">'+expTxt(r.exp)+'.</p><button type="button" class="mk" id="shc">Copiar link</button>';
   document.getElementById('shu').select();document.getElementById('shc').onclick=async()=>{try{await navigator.clipboard.writeText(url);document.getElementById('shc').textContent='Copiado'}catch(err){document.getElementById('shu').select()}};loadShares();bt.disabled=false}catch(err){document.getElementById('she').textContent='Não foi possível criar: '+err.message;bt.disabled=false}}}
info.addEventListener('click',e=>{const a=e.target.closest('[data-ed]'),b=e.target.closest('[data-sh]');if(a)editForm(a.dataset.ed);if(b)shareForm(b.dataset.sh)});
function expTxt(x){if(!x)return 'Sem validade';const d=new Date(x),z=n=>String(n).padStart(2,'0');return 'Expira a '+z(d.getDate())+'/'+z(d.getMonth()+1)+' às '+z(d.getHours())+':'+z(d.getMinutes())}
async function loadShares(){const el=document.getElementById('shl');if(!el||!API||SHARE||!PERM.partilhar)return;try{const l=await api('/api/share');
 el.innerHTML=l.length?'<ul>'+l.map(s=>'<li><b>'+esc(s.label)+'</b> <small>'+s.n+' pessoas · criado por '+esc(s.by||'?')+' em '+fmt(s.at.slice(0,10))+' · '+expTxt(s.exp)+'</small><span><input readonly value="'+location.origin+'/p/'+s.t+'" aria-label="Link de '+esc(s.label)+'">'+(s.by===WHO||PERM.admin?'<button type="button" class="mk2" data-rv="'+s.t+'">Revogar</button>':'')+'</span></li>').join('')+'</ul>':'<p>Ainda não há links partilhados. Para criar um, carrega numa pessoa na árvore e escolhe "Partilhar este ramo".</p>'}catch(err){el.textContent='Não foi possível carregar os links.'}}
document.addEventListener('click',async e=>{const b=e.target.closest('#shl [data-rv],#adml [data-rv]');if(b&&confirm('Revogar este link? Quem o tiver deixa de ver a árvore.')){b.disabled=true;try{await api('/api/share/'+b.dataset.rv,{method:'DELETE'});loadShares();loadAdmShares()}catch(err){b.disabled=false;alert('Não foi possível revogar: '+err.message)}}});
if(!API||SHARE||!PERM.partilhar)document.getElementById('shares')?.remove();
tabs.forEach(t=>t.addEventListener('click',()=>{if(t.id==='t-cont')loadShares();if(t.id==='t-ex')loadAdm()}));
async function loadAdmShares(){const el=document.getElementById('adml');if(!el||!PERM.admin)return;try{const l=await api('/api/share');
 el.innerHTML=l.length?'<ul>'+l.map(s=>'<li><b>'+esc(s.label)+'</b> <small>'+s.n+' pessoas · criado por '+esc(s.by||'?')+' em '+fmt(s.at.slice(0,10))+' · '+expTxt(s.exp)+'</small><span><input readonly value="'+location.origin+'/p/'+s.t+'" aria-label="Link de '+esc(s.label)+'"><button type="button" class="mk2" data-rv="'+s.t+'">Revogar</button></span></li>').join('')+'</ul>':'<p>Não há links partilhados.</p>'}catch(err){el.textContent='Não foi possível carregar os links: '+err.message}}
const ADMP=[['admin','Administrador'],['tudo','Ver tudo'],['moradas','Ver moradas'],['emails','Ver emails'],['editar','Editar dados'],['partilhar','Criar links'],['profissoes','Ver profissões']];
const feLbl=l=>(l&&l.length)?l.filter(i=>byId[i]).map(i=>esc(byId[i].sh)).join(', '):'Nenhum';
// "Ramos fechados" (a pessoa pode abri-los) e "Ramos ocultos" (o Worker não lhe manda essas pessoas) usam a mesma janela.
document.getElementById('adm')?.addEventListener('click',e=>{const b=e.target.closest('[data-fe],[data-oc]');if(!b)return;const oc=b.dataset.oc!==undefined,em=oc?b.dataset.oc:b.dataset.fe,cur=new Set(b.dataset.v?b.dataset.v.split(','):[]);
 // Não se oculta um ramo que leve a própria pessoa ou o casal central (o Worker também recusa).
 const fixo=[b.dataset.p,...CEN].filter(Boolean),C=people.filter(p=>childrenOf(p.id).length&&!(oc&&branchOf(p.id).some(x=>fixo.includes(x)))).sort((a,b)=>a.r-b.r||a.x-b.x);
 openDlg((oc?'Ramos ocultos para ':'Ramos fechados para ')+em,'<form id="fef" class="edf"><p class="hint">'+(oc?'Esta pessoa deixa de ver os ramos escolhidos: quem está neles, os cônjuges e quem só se liga à árvore por eles. Não aparecem na árvore, na pesquisa nem nas outras tabs, e nada lhe diz que existem. Os nomes escritos nas notas e biografias de outras pessoas continuam lá. A lista não tem os ramos que incluem a própria pessoa ou o casal central.':'Os ramos escolhidos aparecem fechados quando esta pessoa abre a árvore. Ela pode sempre abri-los.')+'</p>'+'<fieldset><legend>'+(oc?'Ocultar':'Fechar')+' o ramo a partir de</legend>'+C.map(p=>'<label class="chk"><input type="checkbox" name="f" value="'+p.id+'"'+(cur.has(p.id)?' checked':'')+'> '+esc(p.n?p.sh:p.ph)+' <small>('+esc(p.rel||'')+', '+branchOf(p.id).length+' pessoas)</small></label>').join('')+'</fieldset><p class="err" id="fee" role="alert"></p><div class="row"><button type="submit" class="mk">Guardar</button></div></form>');
 document.getElementById('fef').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,bt=f.querySelector('button[type=submit]'),ids=[...f.querySelectorAll('input[name=f]:checked')].map(x=>x.value);bt.disabled=true;
  try{await api('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:em,perm:oc?'ocultar':'fechar',ids})});dlg.close();loadAdm();if(!oc&&em===WHO){PERM.fechar=ids;CFG=ids.join(',');COL=new Set(ids.filter(x=>byId[x]&&childrenOf(x).length));applyCol()}}catch(err){document.getElementById('fee').textContent='Não foi possível guardar: '+err.message;bt.disabled=false}}});
// Adicionar e remover pessoas (só os administradores). Sem ACCESS_TOKEN no Worker, falta mudar a regra "Família" no Cloudflare.
{const f=document.getElementById('admN');if(f&&PERM.admin){const st=document.getElementById('admS'),se=document.getElementById('admP');
 se.insertAdjacentHTML('beforeend',people.filter(p=>p.n&&!p.dec).sort((a,b)=>a.n.localeCompare(b.n)).map(p=>'<option value="'+p.id+'">'+esc(p.n)+'</option>').join(''));
 const manda=async(o,t)=>{st.textContent='A guardar…';try{const r=await api('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)});st.textContent=t(r.regra);loadAdm();return true}catch(err){st.textContent='Não foi possível guardar: '+err.message;return false}};
 f.addEventListener('submit',async e=>{e.preventDefault();const m=document.getElementById('admE').value.trim();
  if(await manda({acao:'adicionar',email:m,id:se.value},r=>r==='feito'?m+' já pode entrar.':m+' ficou na lista, mas só entra depois de acrescentares este email à regra "Família" no Cloudflare Zero Trust.'))f.reset()});
 document.getElementById('adm').addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b||!confirm('Remover o acesso de '+b.dataset.rm+'? Deixa logo de entrar no site.'))return;b.disabled=true;manda({acao:'remover',email:b.dataset.rm},()=>b.dataset.rm+' já não entra no site.').then(ok=>{b.disabled=ok})})}}
// Configurações: o título do site (só o administrador)
{const f=document.getElementById('cfgT');if(f){const i=document.getElementById('cfgTi'),st=document.getElementById('cfgTs'),h=document.querySelector('header h1'),orig=h.textContent;i.value=h.textContent;
 f.addEventListener('submit',async e=>{e.preventDefault();st.textContent='A guardar…';try{const r=await api('/api/config',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({titulo:i.value})});
  const t=r.efetivo||r.titulo||orig;h.textContent=t;document.title=t;i.value=t;st.textContent='Guardado.'}catch(err){st.textContent='Não foi possível guardar: '+err.message}})}}
async function loadAdm(){const el=document.getElementById('adm');if(!el||!PERM.admin)return;loadAdmShares();try{const l=await api('/api/admin');
 el.innerHTML='<table><thead><tr><th>Email</th><th>Pessoa</th>'+ADMP.map(x=>'<th class="c">'+x[1]+'</th>').join('')+'<th>Ramos fechados</th><th>Ramos ocultos</th><th></th></tr></thead><tbody>'+l.map(u=>'<tr><td>'+esc(u.email)+'</td><td>'+(u.id&&byId[u.id]?whoB(byId[u.id]):'<small>sem pessoa</small>')+'</td>'+ADMP.map(([k,t])=>'<td class="c"><input type="checkbox" aria-label="'+t+': '+esc(u.email)+'" data-u="'+esc(u.email)+'" data-k="'+k+'"'+(u.p[k]?' checked':'')+((k==='admin'?u.fixo:u.admin)?' disabled':'')+'></td>').join('')+'<td><button type="button" class="mk2" data-fe="'+esc(u.email)+'" data-v="'+esc((u.p.fechar||[]).join(','))+'">'+feLbl(u.p.fechar)+'</button></td><td>'+(u.admin?'<small>vê tudo</small>':'<button type="button" class="mk2" data-oc="'+esc(u.email)+'" data-p="'+esc(u.id||'')+'" data-v="'+esc((u.p.ocultar||[]).join(','))+'">'+feLbl(u.p.ocultar)+'</button>')+'</td><td>'+(u.fixo?'':'<button type="button" class="mk2" data-rm="'+esc(u.email)+'">Remover</button>')+'</td></tr>').join('')+'</tbody></table>'}catch(err){el.textContent='Não foi possível carregar: '+err.message}}
document.getElementById('adm')?.addEventListener('change',async e=>{const c=e.target.closest('input[data-k]');if(!c)return;c.disabled=true;try{await api('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:c.dataset.u,perm:c.dataset.k,on:c.checked})});if(c.dataset.k==='admin')loadAdm()}catch(err){c.checked=!c.checked;alert('Não foi possível guardar: '+err.message)}c.disabled=false});
[...egoSel.options].forEach(o=>{if(!egoId(o.value))o.remove()});
// Quem entrou está sempre na lista, para poder voltar a si depois de escolher outra pessoa.
if(egoId(ME)&&!KEY[ME]&&![...egoSel.options].some(o=>o.value===ME))egoSel.insertAdjacentHTML('afterbegin','<option value="'+ME+'">'+esc(byId[ME].sh)+'</option>');

// ===== Esquemas: outras maneiras de desenhar a árvore, à escolha no topo da página =====
// '' é a árvore completa (a de sempre, em #wrap). Os outros desenham-se em #esqV a partir da pessoa central, com posições calculadas
// (não usam x/r do tree.json), por isso não há linhas cruzadas: foco, leque, corredores (um por avô) e ramo (um de cada vez).
// ABR: quem foi aberto à mão e quantas gerações para trás; IRM: quem tem os irmãos à vista; ESR: caminho no esquema "ramo".
var ESQ='',EZ=1,ABR=new Map(),IRM=new Set(),ESR=[],EN=[],ESQEGO=null;
const ESQS=['','foco','leque','corredores','ramo'],ESQG=4;
const esqV=document.getElementById('esqV'),esqC=document.getElementById('esqC'),esqTop=document.getElementById('esqTop'),esqMsg=document.getElementById('esqMsg'),esqLg=document.getElementById('esqLg'),esqSl=document.getElementById('esq');
/** Pais com o lugar de cada um: 0 à esquerda, 1 à direita (só um conhecido: a mãe fica à direita). */
function esqPais(id){const P=(par[id]||[]).filter(x=>byId[x]);return P.length===1?[[P[0],byId[P[0]].g==='f'?1:0]]:P.map((x,i)=>[x,i])}
function esqIrm(id){const c=parentsOf(id),S=new Set(c?c[2].filter(x=>x!==id&&byId[x]):[]);sibl.forEach(([a,b])=>{if(a===id&&byId[b])S.add(b);if(b===id&&byId[a])S.add(a)});return[...S]}
const esqConj=()=>(sp[ego]||[]).filter(x=>byId[x]);
/** Ramo (0–3 da pessoa central, 4–7 do cônjuge) de quem está a g gerações, pelo lugar do pai/mãe e do avô/avó; -1 antes disso. */
const esqRamo=(g,br,j,meio)=>g<2?-1:g===2?meio+j:br;
const esqCor=br=>br<0?'var(--rx)':'var(--r'+br+')';
const esqAnos=p=>{const b=p.b?pd(p.b).y:p.cy||'',d=p.d?pd(p.d).y:'';return b||d?(b||'?')+(d?' – '+d:''):''};
const esqNome=p=>p.n?p.sh:p.ph;
const esqCorta=(s,w,f)=>{const n=Math.max(3,Math.floor(w/(f*.56)));return s.length>n?s.slice(0,n-1).trimEnd()+'…':s};
function esqLin(p){const w=esqNome(p).split(' ');return w.length>1?[w[0],w[w.length-1]]:[w[0],'']}
const esqTxt=(x,y,s,f,c,w,ex)=>s?'<text x="'+x+'" y="'+y+'" font-size="'+f+'"'+(c?' class="'+c+'"':'')+(w?' font-weight="'+w+'"':'')+(ex||'')+'>'+esc(s)+'</text>':'';
/** Abre um elemento que se pode carregar: a pessoa (data-id) com o nome completo para leitores de ecrã e no título. */
const esqG=(id,cls,ex)=>'<g class="eq '+cls+'" data-id="'+id+'"'+(MCOR.has(id)?' data-m="'+MCOR.get(id)+'"':'')+' role="button" tabindex="-1" aria-label="'+esc((byId[id].n||byId[id].ph)+', '+(R[id]||''))+'"'+(ex||'')+'><title>'+esc((byId[id].n||byId[id].ph)+(esqAnos(byId[id])?' ('+esqAnos(byId[id])+')':'')+(R[id]?' · '+R[id]:'')+(MCOR.has(id)?'\n'+plainT(viaMeet(id,ego)):''))+'</title>';
const esqPil=(x,y,w,t,act,id,lab,cor)=>'<g class="epl'+(cor?' cor':'')+'" data-'+act+'="'+id+'" role="button" tabindex="0" aria-label="'+esc(lab)+'"'+(cor?' style="--c:'+cor+'"':'')+'><title>'+esc(lab)+'</title><rect x="'+x+'" y="'+y+'" width="'+w+'" height="20" rx="10"/><text x="'+(x+w/2)+'" y="'+(y+14)+'" font-size="'+(cor?12:11)+'">'+t+'</text></g>';

// --- foco e corredores: a árvore para cima, com cada ramo dentro do seu intervalo de colunas
const EB={h:58,H:84,gap:6,row:140};
const ebw=g=>g<=0?170:ESQ==='corredores'?(g<=2?170:70):g<=2?170:g===3?142:70,ebh=g=>ebw(g)<100?EB.H:EB.h;
const ebGap=g=>g<=1?40:g===2?24:EB.gap;
function esqNo(id,g,j,br,meio,lv,seen,prev){const n={id,g,j,br,prev,par:[],ab:false};
 lv=Math.max(lv,ABR.get(id)||0);n.sib=IRM.has(id)?esqIrm(id):[];
 if(seen){if(seen.has(id)){n.dup=true;n.sib=[];return n}seen.add(id)}
 if(lv>0)for(const[p,k]of esqPais(id))n.par.push(esqNo(p,g+1,k,esqRamo(g+1,br,k,g===1?meio+j*2:meio),meio,lv-1,seen,n));
 n.ab=n.par.length>0;return n}
function esqMede(n){n.par.forEach(esqMede);n.own=(ebw(n.g)+EB.gap)*(1+n.sib.length)-EB.gap;n.pw=n.par.reduce((s,p)=>s+p.w,0)+ebGap(n.g+1)*Math.max(0,n.par.length-1);n.w=Math.max(n.own,n.pw)}
function esqPoe(n,x0){let x=x0+(n.w-n.pw)/2;for(const p of n.par){esqPoe(p,x);x+=p.w+ebGap(n.g+1)}
 const w=ebw(n.g),s=n.own-w,l=n.j?0:s,r=n.j?s:0;
 n.x=n.par.length?n.par.reduce((a,p)=>a+p.x,0)/n.par.length:x0+(n.w-n.own)/2+l+w/2;
 n.x=Math.min(x0+n.w-r-w/2,Math.max(x0+l+w/2,n.x));
 n.sx=n.sib.map((_,i)=>n.x+(n.j?1:-1)*(i+1)*(w+EB.gap))}
const esqTodos=n=>[n,...n.par.flatMap(esqTodos)];
/** Monta a árvore: a pessoa central, os cônjuges ao lado (com os antepassados fechados até se abrirem) e os filhos por baixo. */
function esqArv(){const lv=ESQ==='corredores'?99:ESQG,seen=ESQ==='corredores'?new Set():null,raiz=esqNo(ego,0,0,-1,0,lv,seen,null);
 esqMede(raiz);esqPoe(raiz,0);const nos=esqTodos(raiz),R1=[raiz];let fim=raiz.w,ult=raiz.x+ebw(0)/2;
 for(const s of esqConj()){const n=esqNo(s,0,1,-1,4,ABR.has(s)?lv:0,seen,null);n.conj=true;esqMede(n);const ab=n.par.length>0;esqPoe(n,ab?Math.max(fim+60,ult+40):ult+40);nos.push(...esqTodos(n));R1.push(n);
  ult=Math.max(n.x+ebw(0)/2,...n.sx.map(x=>x+ebw(0)/2));if(ab)fim=n.w+Math.max(fim+60,ult-n.w)}
 const G=[];couples.filter(c=>(c[0]===ego||c[1]===ego)&&c[2].length).forEach(c=>{const o=c[0]===ego?c[1]:c[0],i=R1.findIndex(n=>n.id===o);
  G.push({de:i<1?raiz.x:i===1?(raiz.x+R1[1].x)/2:R1[i].x,meio:i===1,k:c[2].filter(x=>byId[x])})});
 let mx=-Infinity;const fl=[];G.sort((a,b)=>a.de-b.de).forEach((f,i)=>{const w=f.k.length*(142+10)-10;let x=Math.max(f.de-w/2,mx);f.x=f.k.map((id,k)=>{const X=x+k*152+71;fl.push({id,x:X,g:-1,filho:true});return X});mx=x+w+24;f.i=i});
 const todos=[...nos,...fl],xs=todos.flatMap(n=>{const w=n.filho?142:ebw(n.g);return[n.x-w/2,n.x+w/2,...(n.sx||[]).flatMap(x=>[x-w/2,x+w/2])]}),x0=Math.min(...xs);
 todos.forEach(n=>{n.x-=x0;if(n.sx)n.sx=n.sx.map(x=>x-x0)});G.forEach(f=>{f.de-=x0;f.x=f.x.map(x=>x-x0)});
 return{nos,fl,G,R1,w:Math.max(...xs)-x0,topo:Math.max(...nos.map(n=>n.g)),fundo:fl.length?1:0}}
const esqVW=()=>Math.max(280,esqV.clientWidth-24),esqVH=()=>Math.max(300,esqV.clientHeight-90);
let ESQM={w:1,h:1};
const esqAjusta=()=>Math.min(1,esqVW()/ESQM.w);
function esqDesArv(){const A=esqArv(),M=meetOf(ego),mini=EZ<.45,tp=A.nos.some(n=>n.g===A.topo&&!n.dup&&semReg(byId[n.id])),cls=n=>(M.has(n.id)?' meet':M.both.has(n.id)?' both':'')+(n.id===ego?' me':'')+(byId[n.id].n?'':' empty');
 if(tp&&!mini)A.topo++; // a linha de cima é a das caixas de pais a desfazer-se
 ESQM={w:A.w,h:(A.topo+1+A.fundo)*EB.row};
 const linhas=A.topo+1+A.fundo,P=mini?Math.max(EB.row*EZ,Math.min(64,esqVH()/linhas)):EB.row,z=mini?EZ:1,X=x=>+(x*z).toFixed(1),bh=n=>mini?Math.min(18,P*.36):n.filho?EB.h:ebh(n.g),bw=n=>mini?Math.max(3,(n.filho?142:ebw(n.g))*z):n.filho?142:ebw(n.g);
 const T0=mini?6:30,B=n=>T0+(A.topo-n.g)*P+(mini?bh({g:0}):EB.H),T=n=>B(n)-bh(n);
 let l='',b='';const L=(d,c,n,ex)=>{l+='<path class="el'+(ex||'')+'" style="--c:'+c+'"'+(n?' data-n="'+EN.indexOf(n)+'"':'')+' d="'+d+'"/>'};
 EN=[...A.nos,...A.fl];
 for(const n of A.nos){n.y=(T(n)+B(n))/2;const m2=T(n)-(mini?P*.2:14);
  for(const p of n.par){const m1=B(p)+(T(n)-B(p))*(mini?.5:.55);L('M'+X(p.x)+' '+B(p)+'V'+m1+'H'+X(n.x)+'V'+T(n),esqCor(p.br),p)}
  if(n.sib.length)L('M'+X(n.x)+' '+T(n)+'V'+m2+n.sx.map(x=>'M'+X(n.x)+' '+m2+'H'+X(x)+'V'+T(n)).join(''),esqCor(n.br),null,n.par.length?'':' tr')}
 for(let i=1;i<A.R1.length;i++){const a=A.R1[i-1],c=A.R1[i];L('M'+(X(a.x)+bw(a)/2)+' '+a.y+'H'+(X(c.x)-bw(c)/2),'var(--gold)',null)}
 for(const f of A.G){const y0=f.meio?A.R1[0].y:B(A.R1[0]),y1=T({g:-1,filho:true}),m=B(A.R1[0])+(y1-B(A.R1[0]))*(.6-.12*(f.i%3));L('M'+X(f.de)+' '+y0+'V'+m+f.x.map(x=>'M'+X(f.de)+' '+m+'H'+X(x)+'V'+y1).join(''),'var(--gold)',null)}
 const xs2=mini?A.nos.filter(n=>n.g<=2).flatMap(n=>[n.x,...n.sx].map(x=>[n.g,x,bw(n)])):[];
 const caixa=(id,x,n,extra)=>{const p=byId[id],w=bw(n),h=bh(n),t=T(n),q={id,g:n.g};let s=esqG(id,'cx'+cls(q)+(extra||''),' style="--c:'+(n.filho||id===ego?'var(--gold)':esqCor(n.br))+'"');
  if(mini){s+=n.dup?'<circle cx="'+X(x)+'" cy="'+(t+h/2)+'" r="4.5"/>':'<rect x="'+(X(x)-w/2)+'" y="'+t+'" width="'+w+'" height="'+h+'" rx="2"/>';
   if(n.g<=2&&!extra&&!n.filho){// O nome só ocupa o espaço livre até à caixa seguinte da mesma linha.
    const esq=id===ego&&A.R1.length>1,d=esq?-1:1,o=xs2.filter(q=>q[0]===n.g&&(q[1]-x)*d>0).map(q=>Math.abs(X(q[1])-X(x))-w/2-q[2]/2-12),liv=Math.min(400,...o),nm=esqVW()<800?esqLin(p)[0]:esqNome(p);
    if(liv>34)s+=esqTxt(X(x)+d*(w/2+5),t+h/2+5,esqCorta(nm,liv,13),13,esq?'esd':'esq',600)};return s+'</g>'}
  s+='<rect x="'+(x-w/2)+'" y="'+t+'" width="'+w+'" height="'+h+'" rx="9"/>';
  if(w<100){const[a,c]=esqLin(p);s+=esqTxt(x,t+24,esqCorta(a,w-6,12),12,'',600)+esqTxt(x,t+40,esqCorta(c,w-6,12),12,'',600)+esqTxt(x,t+61,esqAnos(p).split(' ')[0],11,'mu')}
  else s+=esqTxt(x,t+25,esqCorta(esqNome(p),w-12,14),14,'',600)+esqTxt(x,t+44,esqAnos(p)||R[id]||'',12,'mu');
  return s+'</g>'};
 for(const n of A.nos){b+=caixa(n.id,n.x,n,n.dup?' dup':'');n.sib.forEach((s,i)=>{b+=caixa(s,n.sx[i],{...n,dup:false},' irm')});
  if(mini)continue;const t=T(n),bo=B(n),na=ancOf(n.id).length,nome=esqNome(byId[n.id]);
  if(n.dup)b+=esqPil(n.x-18,t-24,36,'↗','ir',n.id,nome+' já está desenhado noutro ramo: ir para lá',esqCor(n.br));
  else if(!n.ab&&na)b+=esqPil(n.x-23,t-24,46,'+'+na,'abre',n.id,'Mostrar antepassados de '+nome+' ('+na+')',n.conj&&n.br<0?'var(--r4)':esqCor(n.br));
  else if(byId[n.id].rod&&!na)b+='<g class="rodE"><title>'+esc(rodT(byId[n.id]))+'</title><path d="M'+n.x+' '+t+'v-8"/><circle cx="'+n.x+'" cy="'+(t-17)+'" r="9"/><path class="x" d="M'+(n.x-3.5)+' '+(t-20.5)+'l7 7m0 -7l-7 7"/></g>';
  else if(semReg(byId[n.id])&&!na){const w=ebw(n.g+1),h=ebh(n.g+1),y=T({g:n.g+1});b+='<g style="--c:'+esqCor(n.br)+'">'+fimE(byId[n.id],n.x-w/2,y,w,h,0,'M'+n.x+' '+(y+h)+'V'+t)+'</g>'}
  else if(n.ab&&ABR.has(n.id))b+=esqPil(n.j?n.x-32:n.x+6,t-23,26,'−','fecha',n.id,'Esconder antepassados de '+nome);
  const ni=n.dup?0:esqIrm(n.id).length;if(ni){const cur=ebw(n.g)<100;b+=esqPil(n.x+5,bo+4,cur?32:76,(n.sib.length?'−':'+')+(cur?ni:n.sib.length?' irmãos':ni+(ni>1?' irmãos':' irmão')),'irm',n.id,(n.sib.length?'Esconder':'Mostrar')+' irmãos de '+nome+' ('+ni+')')}}
 for(const f of A.fl){f.y=(T(f)+B(f))/2;b+=caixa(f.id,f.x,f)}
 const W1=A.w*z+(mini?90:4),H1=B({g:-A.fundo})+(mini?14:30),k=mini?1:EZ;EN.forEach(n=>{n.px=X(n.x)*k;n.py=n.y*k});
 esqC.innerHTML='<svg width="'+Math.ceil(W1*k)+'" height="'+Math.ceil(H1*k)+'" viewBox="-2 0 '+W1+' '+H1+'" class="'+(mini?'mini':'')+'">'+l+b+'</svg>'}

// --- leque: só antepassados, cada geração num anel, todas as gerações
// Cada pessoa recebe um ângulo à medida dos antepassados que tem por trás (e nunca menos do que o preciso para se ver e
// ler o nome), em vez de metade do ângulo do filho: assim cabem todos, por mais gerações que haja.
// Os anéis a partir da 4.ª geração (nome ao longo do raio) alargam até o semicírculo chegar para todos.
const ELR0=66,ELMX=40,ELRD=24;
const elT=(g,s)=>g<=3?82:Math.round(64*s),elPx=g=>g<=2?96:g===3?72:13;
function esqLeque(){const M=meetOf(ego),F=n=>+n.toFixed(1);let d=0,rd=0,fd=0;const sobe=(id,g)=>{d=Math.max(d,g);if(semPais(byId[id]))rd=Math.max(rd,g);if(semReg(byId[id]))fd=Math.max(fd,g);if(g<ELMX)esqPais(id).forEach(([p])=>sobe(p,g+1))};sobe(ego,0);
 let s=1;const raio=g=>{let r=ELR0;for(let i=1;i<=g;i++)r+=elT(i,s);return r},rmd=g=>(raio(g-1)+raio(g))/2;
 // Ângulo de que cada um precisa (o dele ou o dos pais, o que for maior); um pai desconhecido guarda o seu lugar.
 let MEM=new Map();const dem=(id,g)=>{const k=id+'|'+g;if(MEM.has(k))return MEM.get(k);const P=g<ELMX?esqPais(id):[];let t=0;
  if(P.length)t=P.reduce((a,[p])=>a+dem(p,g+1),0)+(P.length===1?elPx(g+1)/rmd(g+1):0);const v=Math.max(g?elPx(g)/rmd(g):0,t);MEM.set(k,v);return v};
 const cabe=()=>{MEM=new Map();return dem(ego,0)<=Math.PI};
 if(!cabe()){let lo=1,hi=2;while(s=hi,!cabe()&&hi<64)hi*=2;for(let i=0;i<20;i++){s=(lo+hi)/2;if(cabe())hi=s;else lo=s}s=hi;cabe()}
 // A marca de quem foi abandonado em bebé fica no anel dos pais; se esse já for de fora do leque, abre-se espaço para ela.
 const Rm=raio(Math.max(d,1))+(fd&&fd===d?elT(d+1,s)+8:rd&&rd===d?ELRD:0),W1=2*Rm+8,cx0=W1/2,cy0=Rm+4,H1=cy0+ELR0+4,pt=(r,a)=>[F(cx0+r*Math.cos(a)),F(cy0-r*Math.sin(a))];
 // O ✕ fica sempre direito no ecrã: rodado com a fatia, parecia um +.
 // Quem tem a linha parada por falta de registos: a fatia dos pais, igual às outras, desfaz-se para fora.
 const fimL=(p,r0,a,lg)=>{const g=EN.length?EN.at(-1).g:0,ri=r0+3,H=elT(g+1,s)-3,w=lg-2,c=2.4,nu=Math.max(3,Math.round(w/c)),nv=Math.round(H/c),P=['','','',''];let m='';
  const at=(r,x)=>pt(r,a+(.5-x)*w/r0).join(' '),q4=(r1,r2,x1,x2)=>'M'+at(r1,x1)+'L'+at(r2,x1)+'L'+at(r2,x2)+'L'+at(r1,x2)+'z';
  for(let i=0;i<nu;i++){let ini=0,vivo=true;for(let j=0;j<=nv;j++){const v=j/nv,q=fimQ(v,1-Math.abs(i/nu-.5),i*c,j*c),fica=j<nv&&fimR(i,j,1)>=q;
    if(fica&&!vivo){ini=j;vivo=true}if(!fica&&vivo){if(j>ini)m+=q4(ri+ini/nv*H,ri+j/nv*H+.4,i/nu,(i+1)/nu+(i<nu-1?.3/w:0));vivo=false}
    if(j<nv&&q>.12&&fimR(i,j,2)<.24){const e=q*(.3+fimR(i,j,3)),z=Math.max(.7,2.6*(1-.6*e)),l=Math.floor(fimR(i,j,6)*4),x=(i+.5)/nu,r=ri+v*H+e*9;P[l]+=q4(r,r+z,x,x+z/w)}}}
  // O texto: numa linha ou em duas ao longo da fatia; nas fatias estreitas, ao longo do raio.
  const rt=a*180/Math.PI,L=w>=74?[['Sem registos',14]]:w>=44?[['Sem',26],['registos',13]]:w>=11?[['Sem registos',H/2]]:[];
  return'<g class="fimq"><title>'+esc(fimT(p))+'</title><path class="cx" d="'+m+'"/>'+P.map((d,i)=>'<path class="po p'+i+'" d="'+d+'"/>').join('')+
   L.map(([t,h])=>{const[x,y]=pt(ri+h,a);return'<text x="'+x+'" y="'+F(y+3.5)+'" text-anchor="middle" transform="rotate('+F(w>=44?90-rt:-rt+(a>Math.PI/2?180:0))+' '+x+' '+y+')"'+(w<44?' style="font-size:9.5px"':'')+'>'+t+'</text>'}).join('')+'</g>'};
 const marca=(p,r0,a,lg)=>{if(semReg(p))return fimL(p,r0,a,lg);if(!semPais(p))return'';const r=Math.min(8,lg/2),[x0,y0]=pt(r0,a),[x1,y1]=pt(r0+7,a),[x,y]=pt(r0+7+r,a),q=F(r*.42);
  return'<g class="rodq"><title>'+esc(rodT(p))+'</title><line x1="'+x0+'" y1="'+y0+'" x2="'+x1+'" y2="'+y1+'"/><circle cx="'+x+'" cy="'+y+'" r="'+F(r)+'"/>'+[q,-q].map(v=>'<line class="x" x1="'+F(x-q)+'" y1="'+F(y-v)+'" x2="'+F(x+q)+'" y2="'+F(y+v)+'"/>').join('')+'</g>'};
 let b='';EN=[];const OC=[],RP=[];const rec=(id,g,a0,a1,j,br)=>{const p=byId[id];
  if(g){const r0=raio(g-1),r1=raio(g)-3,am=(a0+a1)/2,rm=(r0+r1)/2,[x0,y0]=pt(r0,a0),[x1,y1]=pt(r1,a0),[x2,y2]=pt(r1,a1),[x3,y3]=pt(r0,a1),[x,y]=pt(rm,am),arc=(a0-a1)*rm,gr=am*180/Math.PI;
   EN.push({id,g,px:x*EZ,py:y*EZ});
   (OC[g]=OC[g]||[]).push([a1,a0]);(RP[g]=RP[g]||[]).push(p);
   b+=esqG(id,'ft'+(M.has(id)?' meet':M.both.has(id)?' both':'')+(p.n?'':' empty'),' style="--c:'+esqCor(br)+'"')+'<path d="M'+x0+' '+y0+'L'+x1+' '+y1+'A'+r1+' '+r1+' 0 0 1 '+x2+' '+y2+'L'+x3+' '+y3+'A'+r0+' '+r0+' 0 0 0 '+x0+' '+y0+'Z"/>';
   const[pn,ap]=esqLin(p);let V,f,w,rot;
   if(g<=3){f=g<=2?13:11;w=arc-8;rot=F(90-gr);V=[[g<=2&&p.n?givenOf(p):pn,f,600],[ap,f,600],[esqAnos(p),f-2,400]]}
   else{f=Math.min(10.5,arc-2);w=r1-r0-6;rot=F(-gr+(am>Math.PI/2?180:0));const nl=Math.max(1,Math.min(3,Math.floor(arc/(f+3))));
    V=(nl>=3?[[pn,f,600],[ap,f,600],[esqAnos(p),f-1.5,400]]:nl===2?[[pn,f,600],[ap,f,600]]:[[esqNome(p),f,500]])}
   V=V.filter(q=>q[0]);if(f>=6)V.forEach(([t,fs,wt],k)=>{b+=esqTxt(x,F(y+(k-(V.length-1)/2)*(f+3)+f*.35),esqCorta(t,w,fs),F(fs),'',wt,' transform="rotate('+rot+' '+x+' '+y+')"')});
   b+=marca(p,r1,am,(a0-a1)*r1)+'</g>'}
  if(g<ELMX){const P=esqPais(id),ph=P.length===1?elPx(g+1)/rmd(g+1):0,tot=P.reduce((a,[q])=>a+dem(q,g+1),0)+ph;let a=a0;
   // Os pais ficam lado a lado, o pai à esquerda; só um conhecido fica no seu lado, com o outro lado vazio.
   for(const[q,k]of P){const da=(a0-a1)*dem(q,g+1)/tot;if(P.length===1&&k)a-=(a0-a1)*ph/tot;rec(q,g+1,a,a-da,k,esqRamo(g+1,br,k,j*2));a-=da}}};
 // O ângulo começa em π (esquerda) e acaba em 0 (direita): o pai à esquerda, a mãe à direita.
 rec(ego,0,Math.PI,0,0,-1);EN.push({id:ego,g:0,px:cx0*EZ,py:cy0*EZ});
 // Fundo de cada anel, que desce um pouco abaixo da linha de base; aí, dos dois lados, as décadas em que nasceram os do anel.
 // As décadas também vão no próprio anel, ao meio do maior espaço livre.
 {let bg='',lb='';const EXT=Math.min(26,ELR0-30);for(let g=1;g<=d;g++){const r0=raio(g-1),r1=raio(g)-3,rm=(r0+r1)/2,di=Math.asin(EXT/r0),dx=Math.asin(EXT/r1),[ax,ay]=pt(r0,Math.PI+di),[bx,by]=pt(r1,Math.PI+dx),[c2,d2]=pt(r1,-dx),[e2,f2]=pt(r0,-di);
   bg+='<path class="lqb'+(g%2?'':' alt')+'" d="M'+ax+' '+ay+'L'+bx+' '+by+'A'+r1+' '+r1+' 0 1 1 '+c2+' '+d2+'L'+e2+' '+f2+'A'+r0+' '+r0+' 0 1 0 '+ax+' '+ay+'Z"/>';
   const D=decTxt(RP[g]||[]);if(!D)continue;const fs=g<=3?11:10,tw=D.t.length*fs*.6,w=r1-r0-6,yy=F(cy0+EXT/2+fs*.35);
   if(w>=tw*.7)[-1,1].forEach(sg=>{lb+=esqTxt(F(cx0+sg*rm),yy,esqCorta(D.t,w,fs),fs,'lqy',600,' text-anchor="middle"')});
   // Espaços livres no anel (entre π e 0): o texto fica ao meio do maior, onde caiba.
   const oc=(OC[g]||[]).slice().sort((x,y)=>y[1]-x[1]),need=(tw+10)/rm/2;let gaps=[],a=Math.PI;for(const[lo,hi]of oc){if(a-hi>2*need)gaps.push([hi,a]);a=Math.min(a,lo)}if(a>2*need)gaps.push([0,a]);
   const gp=gaps.sort((x,y)=>(y[1]-y[0])-(x[1]-x[0]))[0],best=gp?(gp[0]+gp[1])/2:null;
   if(best!==null){const[x,y]=pt(rm,best),rot=F(90-best*180/Math.PI);lb+=esqTxt(x,F(y+fs*.35),D.t,fs,'lqy',600,' text-anchor="middle" transform="rotate('+rot+' '+x+' '+y+')"')}}
  b=bg+b+lb}
 const E=byId[ego];b+=esqG(ego,'cx me',' style="--c:var(--gold)"')+'<circle cx="'+cx0+'" cy="'+cy0+'" r="'+(ELR0-4)+'"/>'+esqTxt(cx0,cy0-2,esqCorta(first(E),110,16),16,'',600)+esqTxt(cx0,cy0+18,esqAnos(E),12,'mu')+marca(E,ELR0-4,Math.PI/2,16)+'</g>';
 ESQM={w:W1,h:H1};
 if(!d)b+=esqTxt(cx0,24,'Ainda não há pais conhecidos',13,'mu');
 esqC.innerHTML='<svg width="'+Math.ceil(W1*EZ)+'" height="'+Math.ceil(H1*EZ)+'" viewBox="0 0 '+W1+' '+H1+'">'+b+'</svg>'}

// --- ramo: um ramo de cada vez, deitado (da esquerda, mais novo, para a direita)
function esqRamos(){const out=[];esqPais(ego).forEach(([p,j])=>esqPais(p).forEach(([a,k])=>out.push([a,j*2+k])));return out}
function esqBr(raiz,meio){const B=new Map([[raiz,-1]]),q=[[raiz,0,-1,0]];while(q.length){const[x,g,br,j]=q.shift();for(const[p,k]of esqPais(x))if(!B.has(p)){const c=esqRamo(g+1,br,k,meio+j*2);B.set(p,c);q.push([p,g+1,c,g===0?k:j])}}return B}
function esqDesRamo(){const M=meetOf(ego);if(!ESR.length||!byId[ESR[0]])ESR=[(esqRamos()[0]||[ego])[0]];const raiz=ESR.at(-1),ini=ESR[0],bm=esqBr(ego,0);esqConj().forEach(s=>esqBr(s,4).forEach((v,k)=>{if(!bm.has(k))bm.set(k,v)}));
 const chip=(id,t,c)=>'<button type="button" class="ech'+(ini===id?' on':'')+'" data-ram="'+id+'" aria-pressed="'+(ini===id)+'" style="--c:'+c+'">'+esc(t)+'</button>';
 const rs=esqRamos(),pn=rs.map(([x])=>esqLin(byId[x])[0]);
 esqTop.innerHTML='<div class="echs">'+chip(ego,'Todos','var(--rx)')+rs.map(([x,b],i)=>chip(x,pn.filter(n=>n===pn[i]).length>1?esqNome(byId[x]):pn[i],esqCor(b))).join('')+esqConj().map(s=>chip(s,first(byId[s]),'var(--r4)')).join('')+'</div>'+
  (ESR.length>1?'<nav class="ecr" aria-label="Caminho">'+ESR.map((x,i)=>i<ESR.length-1?'<button type="button" data-vol="'+i+'">'+(i?'':'‹ ')+esc(esqNome(byId[x]))+'</button>':'<b aria-current="true">'+esc(esqNome(byId[x]))+'</b>').join('<span>›</span>')+'</nav>':'');
 const VW=esqVW(),C=VW<620?3:4,gp=VW<620?14:34,cw=Math.min(270,(VW-(C-1)*gp-14)/C),R2=2**(C-1),rh=Math.max(66,Math.min(110,(esqV.clientHeight-esqTop.offsetHeight-90)/R2)),H1=rh*R2+12;
 let l='',b='';EN=[];const rec=(id,g,y0,y1,prev)=>{const p=byId[id],y=(y0+y1)/2,x=2+g*(cw+gp),c=esqCor(bm.has(id)?bm.get(id):-1),n={id,g,prev,px:x+cw/2,py:y};EN.push(n);
  const w=esqNome(p).split(' '),ap=w.length>1?w.pop():'',f=13;
  b+=esqG(id,'cx es'+(M.has(id)?' meet':M.both.has(id)?' both':'')+(id===ego?' me':'')+(p.n?'':' empty'),' style="--c:'+c+'"')+'<rect x="'+x+'" y="'+(y-29)+'" width="'+cw+'" height="58" rx="9"/>'+esqTxt(x+9,y-10,esqCorta(w.join(' '),cw-14,f),f,'',600)+esqTxt(x+9,y+6,esqCorta(ap,cw-14,f),f,'',600)+esqTxt(x+9,y+21,esqAnos(p),11,'mu')+'</g>';
  const na=ancOf(id).length;if(g===C-1&&na)b+=esqPil(x+cw-46,y+14,50,'+'+na+' ›','rec',id,'Recuar a partir de '+esqNome(p)+' ('+na+' antepassados)',c);
  if(semReg(p))b+='<g style="--c:'+c+'">'+(g<C-1?fimE(p,x+cw+gp,y-29,Math.min(142,Math.floor(cw)-8),58,0,'M'+(x+cw)+' '+y+'h'+gp):fimE(p,x+cw-70,y-13,104,58,.6))+'</g>';
  if(g<C-1)for(const[q,k]of esqPais(id)){const a=k?y:y0,z=k?y1:y,yy=(a+z)/2;const m=rec(q,g+1,a,z,n);l+='<path class="el" data-n="'+EN.indexOf(m)+'" style="--c:'+esqCor(bm.has(q)?bm.get(q):-1)+'" d="M'+(x+cw)+' '+y+'h'+gp/2+'V'+yy+'h'+gp/2+'"/>'}
  return n};
 rec(raiz,0,6,H1-6,null);ESQM={w:VW,h:H1};
 esqC.innerHTML='<svg width="'+VW+'" height="'+H1+'" viewBox="0 0 '+VW+' '+H1+'">'+l+b+'</svg>'}

/** Desenha o esquema escolhido. z: volta ao tamanho de partida desse esquema. */
function esqRender(z){if(!ESQ||!esqV.clientWidth)return;
 if(ESQEGO!==ego){ESQEGO=ego;ABR.clear();IRM.clear();ESR=[];z=true}
 if(ESQ!=='ramo')esqTop.innerHTML='';
 const rs=ESQ==='ramo'?[]:[...esqRamos(),...(ESQ!=='leque'?esqConj().filter(s=>ABR.has(s)).slice(0,1).flatMap(s=>esqPais(s).flatMap(([p,j])=>esqPais(p).map(([a,k])=>[a,4+j*2+k]))):[])];
 esqLg.hidden=!rs.length;esqLg.innerHTML=rs.map(([x,b])=>'<span><i style="background:'+esqCor(b)+'"></i><em>Ramo </em>'+esc(esqNome(byId[x]))+'</span>').join('')+(ESQ==='corredores'?'<span class="esqAt"><i></i>Atalho: já está desenhado noutro ramo</span>':'');
 fitH();
 const des=()=>ESQ==='leque'?esqLeque():ESQ==='ramo'?esqDesRamo():esqDesArv();
 if(z&&ESQ!=='ramo'){EZ=1;des();EZ=ESQ==='corredores'?esqAjusta():ESQ==='leque'?Math.max(.75,Math.min(1.15,esqVW()/ESQM.w,Math.max(.75,esqVH()/ESQM.h))):Math.max(.7,Math.min(esqAjusta(),(esqV.clientHeight-24)/ESQM.h))}
 des();
 // Os antepassados que aparecem mais de uma vez (dois ramos que se unem) vêm a vermelho: a legenda diz porquê.
 esqLg.querySelector('.esqMt')?.remove();if(esqC.querySelector('.eq.meet,.eq.both')){esqLg.insertAdjacentHTML('beforeend','<span class="esqMt"><i></i>Ramos em comum: antepassados que aparecem mais de uma vez (mais vermelho quanto mais perto de hoje)</span>');esqLg.hidden=false}
 esqLg.querySelector('.fimLg')?.remove();if(esqC.querySelector('.fimE,.fimq')){esqLg.insertAdjacentHTML('beforeend',fimLG());esqLg.hidden=false}
 esqSel(selId)}
/** Marca a pessoa aberta na ficha e o caminho até à pessoa central. */
function esqSel(id){if(!ESQ)return;let foc=false;
 esqC.querySelectorAll('.eq').forEach(g=>{const on=g.dataset.id===id;g.classList.toggle('sel',on);g.setAttribute('tabindex',on&&!foc?0:-1);if(on)foc=true});if(!foc)esqC.querySelector('.eq')?.setAttribute('tabindex',0);
 const on=new Set();EN.forEach(n=>{if(n.id===id)for(let x=n;x&&x.prev;x=x.prev)on.add(EN.indexOf(x))});
 esqC.querySelectorAll('.el[data-n]').forEach(l=>l.classList.toggle('on',on.has(+l.dataset.n)));
 const fora=byId[id]&&!foc&&id!==ego;esqMsg.hidden=!fora;if(fora)esqMsg.innerHTML='<span><b>'+esc(esqNome(byId[id]))+'</b> não aparece neste esquema.</span>'+(byId[id].n?'<button type="button" class="mk2" data-esmk="'+id+'">Tornar central</button>':'')+'<button type="button" class="mk2" data-escl="'+id+'">Ver na árvore completa</button>'}
/** Põe a pessoa à vista: abre o que for preciso (antepassados, irmãos, ramo) e centra-a. */
// No leque, centrar a pessoa do meio é descer até ao fim: ela e as décadas por baixo da linha de base ficam à vista.
function esqCenter(id,smooth){if(!ESQ||!byId[id])return;const tem=()=>EN.find(n=>n.id===id&&!n.dup)||EN.find(n=>n.id===id);
 if(!tem()&&(ESQ==='foco'||ESQ==='corredores')){for(const r of[ego,...esqConj()]){const L=[r,...ancOf(r)];
   const alvo=L.includes(id)?id:L.find(x=>esqIrm(x).includes(id));if(!alvo)continue;
   if(r!==ego&&alvo!==r&&!ABR.has(r))ABR.set(r,1);L.forEach(x=>{if(ancOf(x).includes(alvo))ABR.set(x,Math.max(1,ABR.get(x)||0))});if(alvo!==id)IRM.add(alvo);esqRender();break}}
 if(!tem()&&ESQ==='ramo'){const r=[...esqRamos().map(x=>x[0]),ego,...esqConj()].find(x=>x===id||ancOf(x).includes(id));if(r){ESR=r===id||r===ego?[r]:[r,id];esqRender()}}
 const n=tem();if(!n)return;const rm=matchMedia('(prefers-reduced-motion: reduce)').matches,sv=esqC.querySelector('svg'),a=sv.getBoundingClientRect(),v=esqV.getBoundingClientRect();
 esqV.scrollTo({left:esqV.scrollLeft+a.left-v.left+n.px-esqV.clientWidth/2,top:ESQ==='leque'&&id===ego?esqV.scrollHeight:esqV.scrollTop+a.top-v.top+n.py-esqV.clientHeight/2,behavior:smooth&&!rm?'smooth':'auto'})}
function esqZoom(v){const n=EN.find(x=>x.id===selId)||EN.find(x=>x.id===ego);EZ=Math.min(1.6,Math.max(Math.min(.4,esqAjusta()),v));esqRender();if(n)esqCenter(n.id)}
/** Ao abrir um esquema: se quase coubesse em altura, começa em cima; senão, centra na pessoa. */
function esqInicio(){esqCenter(selId);if(!EN.some(n=>n.id===selId))esqCenter(ego);if(ESQ!=='leque'&&esqC.offsetHeight<esqV.clientHeight*1.25)esqV.scrollTop=0}
/** Muda de esquema. temp: só por agora (para imprimir), sem guardar. */
function setEsq(k,temp){if(!temp){ABR.clear();IRM.clear();ESR=[]}ESQ=ESQS.includes(k)?k:'';esqSl.value=ESQ;document.body.classList.toggle('esq-on',!!ESQ);document.body.dataset.esq=ESQ;esqV.hidden=!ESQ;if(!ESQ){esqLg.hidden=true;esqMsg.hidden=true}
 if(!temp)try{localStorage.setItem('arvore-esquema',ESQ)}catch(err){}
 fitH();if(ESQ){esqRender(true);esqInicio()}else{mmU();if(!temp)center(selId)}}
esqSl.addEventListener('change',()=>{tab(tabs[0]);setView(false);setEsq(esqSl.value)});
function esqAct(e){const g=e.target.closest('[data-abre],[data-fecha],[data-irm],[data-ir],[data-rec],.eq');if(!g)return;const d=g.dataset;
 // Depois de abrir ou fechar, a pessoa em que se carregou fica no mesmo sítio do ecrã.
 const fica=(id,f)=>{const de=EN.find(n=>n.id===id),x=de.px-esqV.scrollLeft,y=de.py-esqV.scrollTop;f();esqRender();const n=EN.find(m=>m.id===id&&m.g===de.g)||de;esqV.scrollTo({left:n.px-x,top:n.py-y,behavior:'auto'});if(e.type==='keydown')esqC.querySelector('.epl[data-abre="'+id+'"],.epl[data-fecha="'+id+'"],.epl[data-irm="'+id+'"]')?.focus({preventScroll:true})};
 if(d.abre)fica(d.abre,()=>ABR.set(d.abre,2));
 else if(d.fecha)fica(d.fecha,()=>ABR.delete(d.fecha));
 else if(d.irm)fica(d.irm,()=>{if(!IRM.delete(d.irm))IRM.add(d.irm)});
 else if(d.ir){show(d.ir);esqCenter(d.ir,true)}
 else if(d.rec){ESR.push(d.rec);esqRender();show(d.rec);esqV.scrollTo({left:0,top:0})}
 // Na vista geral dos corredores as caixas não têm nome: carregar numa aproxima.
 else{show(d.id);if(ESQ!=='leque'&&ESQ!=='ramo'&&EZ<.45)esqZoom(1);if(e.type==='keydown')esqC.querySelector('.eq.sel')?.focus({preventScroll:true})}}
esqC.addEventListener('click',esqAct);
esqC.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();esqAct(e)}});
esqTop.addEventListener('click',e=>{const r=e.target.closest('[data-ram]'),v=e.target.closest('[data-vol]');if(r)ESR=[r.dataset.ram];else if(v)ESR=ESR.slice(0,+v.dataset.vol+1);else return;esqRender();show(ESR.at(-1));esqV.scrollTo({left:0,top:0})});
esqMsg.addEventListener('click',e=>{const m=e.target.closest('[data-esmk]'),c=e.target.closest('[data-escl]');if(m)setEgo(m.dataset.esmk,false,true);if(c)setEsq('')});
/** Setas esquerda e direita: quem está ao lado, na mesma geração do desenho. */
function esqLado(id,d){const a=EN.find(n=>n.id===id);if(!a)return null;const k=ESQ==='ramo'?'py':'px';return EN.filter(n=>n.g===a.g&&(n[k]-a[k])*d>0).sort((x,y)=>Math.abs(x[k]-a[k])-Math.abs(y[k]-a[k]))[0]?.id||null}
{let lw=0,lh=0,t=0;new ResizeObserver(()=>{const w=esqV.clientWidth,h=esqV.clientHeight;if(!ESQ||!w||(w===lw&&h===lh))return;const z=lw&&w!==lw;lw=w;lh=h;clearTimeout(t);t=setTimeout(()=>{const fim=esqV.scrollTop+esqV.clientHeight>=esqV.scrollHeight-4;esqRender(z);if(z)esqInicio();else if(ESQ==='leque'&&fim)esqV.scrollTop=esqV.scrollHeight},80)}).observe(esqV)}

// ===== Árvores ligadas =====
// Outras instalações, ligadas em Configurações → Ligar árvores. Na nossa árvore (LIGAS) e na deles (LIGA, em /ligada/<id>)
// quem parece ser a mesma pessoa nas duas fica realçado; COMUM: id da pessoa nesta página → onde está na outra.
function comumTxt(id){const l=COMUM.get(id);if(!l)return'';
 return l.map(c=>'<p class="comT"><b>'+(c.certeza==='confirmada'?'A mesma pessoa':c.certeza==='provavel'?'Deve ser a mesma pessoa':'Talvez seja a mesma pessoa')+'</b> em '+esc(c.onde)+': '+esc(c.nome||'')+' <small>('+esc(c.razoes.join(', '))+')</small><br><a href="'+esc(c.href)+'">'+(LIGA?'Ver na minha árvore':'Ver na outra árvore')+'</a></p>').join('')}
function comumPoe(ficha){CARDS.forEach(b=>{const l=COMUM.get(b.dataset.id);b.classList.toggle('comum',!!l&&l.some(c=>c.certeza!=='possivel'));b.classList.toggle('comumP',!!l&&l.every(c=>c.certeza==='possivel'))});
 // Ao abrir a página ainda não: show() muda o endereço, que só é lido mais abaixo.
 if(ficha)show(selId)}
const ligN=n=>n?n+(n===1?' pessoa em comum':' pessoas em comum'):'sem pessoas em comum encontradas';
{const bar=document.getElementById('ligB');
 if(LIGA){const cs=LIGA.comuns.filter(c=>byId[c.r]);cs.forEach(c=>COMUM.set(c.r,[{...c,onde:'a tua árvore',href:'/#-/'+c.l}]));
  bar.hidden=false;
  bar.innerHTML='<p><b>'+esc(LIGA.titulo)+'</b> <small>'+esc(LIGA.host)+' · árvore ligada à tua, só de leitura'+(LIGA.velha?' · a outra árvore não respondeu: esta é a cópia de '+fmt(LIGA.lido.slice(0,10)):'')+'</small></p><a class="mk2" href="/">Voltar à minha árvore</a>'+
   (cs.length?'<details><summary>'+ligN(cs.length)+'</summary><ul>'+cs.map(c=>'<li data-l="'+esc(c.l)+'" data-r="'+esc(c.r)+'"><button type="button" class="who" data-lv="'+esc(c.r)+'">'+esc(byId[c.r].n)+'</button> = <a href="/#-/'+esc(c.l)+'">'+esc(c.nome||'')+'</a> <small>'+({confirmada:'Confirmada',provavel:'Provável',possivel:'Possível'})[c.certeza]+': '+esc(c.razoes.join(', '))+'</small>'+
    (LIGA.admin?'<span>'+(c.certeza==='confirmada'?'<button type="button" class="mk2" data-lc="">Desfazer</button>':'<button type="button" class="mk2" data-lc="1">É a mesma</button>')+'<button type="button" class="mk2" data-lc="0">Não é</button></span>':'')+'</li>').join('')+'</ul></details>':'<p><small>Não há pessoas em comum que se reconheçam pelos nomes, datas e parentes.</small></p>');
  bar.addEventListener('click',async e=>{const v=e.target.closest('[data-lv]'),d=e.target.closest('[data-lc]');if(v){reveal(v.dataset.lv);show(v.dataset.lv);center(v.dataset.lv,true)}
   if(d){const li=d.closest('li');d.disabled=true;try{await api('/api/ligacoes/'+LIGA.id+'/comum',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({l:li.dataset.l,r:li.dataset.r,ok:d.dataset.lc===''?null:d.dataset.lc==='1'})});location.reload()}catch(err){alert('Não foi possível guardar: '+err.message);d.disabled=false}}});
  document.querySelector('header .meter')?.remove();document.getElementById('t-cont')?.remove();document.getElementById('p-cont')?.remove();
  {const i=tabs.findIndex(t=>t.id==='t-cont');if(i>=0)tabs.splice(i,1)}
  comumPoe()}
 else if(API&&!SHARE)ligasCarrega();
 function ligasCarrega(){api('/api/ligadas').then(L=>{COMUM.clear();
  for(const g of L)for(const c of g.comuns)if(byId[c.l])COMUM.set(c.l,[...(COMUM.get(c.l)||[]),{...c,onde:g.titulo,href:'/ligada/'+g.id+'#-/'+c.r}]);
  bar.hidden=!L.length;bar.innerHTML=L.length?'<p><b>Árvores ligadas:</b> '+L.map(g=>'<a href="/ligada/'+esc(g.id)+'">'+esc(g.titulo)+'</a> <small>('+ligN(g.comuns.length)+')</small>').join(' · ')+'</p>':'';comumPoe(true)}).catch(()=>{})}
 // Configurações (só o administrador): convites e ligações.
 const lst=document.getElementById('ligl');
 if(lst&&PERM.admin){
  const post=(u,b)=>api(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}),opTxt=o=>(o.parte?'só o '+CONF.lados[o.parte].replace(/^L/,'l'):'a árvore toda')+', '+(o.vivos==='nomes'?'com o nome e o ano dos adultos vivos':'sem os nomes dos vivos');
  const campos=o=>'<label>O que o outro lado vê da tua árvore<select name="parte"><option value="">A árvore toda</option><option value="p">Só o '+esc(CONF.lados.p.replace(/^L/,'l'))+'</option><option value="m">Só o '+esc(CONF.lados.m.replace(/^L/,'l'))+'</option></select></label><label>Pessoas vivas<select name="vivos"><option value="fora">Só falecidos (recomendado)</option><option value="nomes">Também o nome e o ano dos adultos vivos</option></select></label><div class="ligP" id="ligP" role="status"></div>';
  const previa=async f=>{const el=document.getElementById('ligP'),q=new URLSearchParams({parte:f.elements.parte.value,vivos:f.elements.vivos.value});el.textContent='A contar…';try{const p=await api('/api/ligacoes/previa?'+q);if(q.get('parte')!==f.elements.parte.value||q.get('vivos')!==f.elements.vivos.value)return;
    el.innerHTML='<p>Vão <b>'+p.n+' pessoas</b> com nome'+(p.vivos?', '+p.vivos+' delas vivas':'')+(p.sem?', e '+p.sem+' sem nome nem datas, só para não partir os ramos':'')+'.</p><details><summary>Ver os nomes</summary><p>'+p.nomes.map(esc).join(', ')+'</p></details>'}catch(err){el.textContent='Não foi possível contar: '+err.message}};
  const nota='<p class="hint">Vão nomes, datas, terras e ofícios dos falecidos. Nunca vão moradas, emails, profissões, fotografias, notas, biografias nem menores.</p>';
  const liga=(f,faz)=>{previa(f);f.addEventListener('change',e=>{if(e.target.name==='parte'||e.target.name==='vivos')previa(f)});f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('[type=submit]');b.disabled=true;document.getElementById('lge').textContent='';try{await faz(f)}catch(err){document.getElementById('lge').textContent=err.message}b.disabled=false}};
  const fim='<p class="err" id="lge" role="alert"></p>';
  document.getElementById('ligC').onclick=()=>{openDlg('Partilhar a minha árvore','<form id="lgf" class="edf"><p class="hint">Cria um URL e uma password para dares a outra família que use esta plataforma. Quando ela se ligar, tu também passas a ver a árvore dela.</p>'+campos()+nota+'<label>Validade do convite<select name="prazo"><option value="1">1 hora</option><option value="24">24 horas</option><option value="168" selected>7 dias</option><option value="720">30 dias</option><option value="0">Permanente</option></select></label><p class="hint">No fim do prazo acaba o convite; as ligações já feitas continuam até alguém as cortar.</p>'+fim+'<div class="row"><button type="submit" class="mk">Criar convite</button></div></form>');
   liga(document.getElementById('lgf'),async f=>{const r=await post('/api/convites',{parte:f.elements.parte.value,vivos:f.elements.vivos.value,prazo:+f.elements.prazo.value});ligLista();
    dlgB.innerHTML='<div class="edf"><label>URL<input readonly id="lgu" value="'+esc(r.url)+'"></label><label>Password<input readonly id="lgp" value="'+esc(r.password)+'"></label><p class="hint"><b>Guarda a password agora: não volta a aparecer.</b> Envia-a por um caminho diferente do URL. '+(r.exp?expTxt(r.exp):'O convite é permanente')+'.</p><div class="row"><button type="button" class="mk" data-cp="lgu">Copiar URL</button><button type="button" class="mk2" data-cp="lgp">Copiar password</button></div></div>';
    dlgB.querySelectorAll('[data-cp]').forEach(b=>b.onclick=async()=>{const i=document.getElementById(b.dataset.cp);try{await navigator.clipboard.writeText(i.value);b.textContent='Copiado'}catch(err){i.select()}})})};
  document.getElementById('ligL').onclick=()=>{openDlg('Ligar a outra árvore','<form id="lgf" class="edf"><label>URL do convite<input name="url" type="url" required autocomplete="off" placeholder="https://…/p/ligar/…"></label><label>Password do convite<input name="pw" type="text" required autocomplete="off" spellcheck="false" autocapitalize="off"></label><p class="hint">A ligação é dos dois lados: ao ligar, a outra família passa a ver a tua árvore.</p>'+campos()+nota+fim+'<div class="row"><button type="submit" class="mk">Ligar as duas árvores</button></div></form>');
   liga(document.getElementById('lgf'),async f=>{const r=await post('/api/ligacoes',{url:f.elements.url.value,password:f.elements.pw.value,parte:f.elements.parte.value,vivos:f.elements.vivos.value});dlg.close();ligLista();ligasCarrega();location.assign('/ligada/'+r.id)})};
  const ligLista=async()=>{try{const{convites:C,ligacoes:L}=await api('/api/ligacoes');
   lst.innerHTML=(L.length?'<h4>Árvores ligadas</h4><ul>'+L.map(g=>'<li data-id="'+esc(g.id)+'"><b>'+esc(g.titulo)+'</b> <small>'+esc(g.host)+' · desde '+fmt(g.at.slice(0,10))+(g.cortada?' · <b>cortada pelo outro lado em '+fmt(g.cortada.slice(0,10))+'</b>':' · vê '+esc(opTxt(g.op)))+'</small>'+
     (g.cortada?'':'<label class="chk"><input type="checkbox" data-lf'+(g.familia?' checked':'')+'> Mostrar esta árvore a toda a família (senão, só tu a vês)</label>')+
     '<span>'+(g.cortada?'<button type="button" class="mk2" data-lx="1">Tirar da lista</button>':'<a class="mk" href="/ligada/'+esc(g.id)+'">Ver árvore</a><button type="button" class="mk2" data-lo data-op="'+esc(JSON.stringify(g.op))+'">Mudar o que partilho</button><button type="button" class="mk2" data-lx>Cortar ligação</button>')+'</span></li>').join('')+'</ul>':'')+
    (C.length?'<h4>Convites</h4><ul>'+C.map(v=>'<li data-t="'+esc(v.t)+'" data-n="'+v.n+'"><small>Criado em '+fmt(v.at.slice(0,10))+' · '+(v.exp?expTxt(v.exp):'Permanente')+' · mostra '+esc(opTxt(v.op))+' · '+(v.n===1?'1 ligação':v.n+' ligações')+'</small><span><input readonly value="'+esc(v.url)+'" aria-label="URL do convite"><button type="button" class="mk2" data-cx>Revogar</button></span></li>').join('')+'</ul>':'')||'<p>Ainda não há árvores ligadas nem convites.</p>'}catch(err){lst.textContent='Não foi possível carregar: '+err.message}};
  const aviso=r=>{if(!r.avisados)alert('Ficou cortada deste lado. A outra árvore não respondeu; deixa de ver a tua assim que tentar voltar a lê-la.')};
  lst.addEventListener('click',async e=>{const x=e.target.closest('[data-lx],[data-cx],[data-lo]');if(!x)return;const li=x.closest('li');
   if(x.dataset.lo!==undefined){const o=JSON.parse(x.dataset.op);openDlg('O que partilho','<form id="lgf" class="edf">'+campos()+nota+fim+'<div class="row"><button type="submit" class="mk">Guardar</button></div></form>');const f=document.getElementById('lgf');f.elements.parte.value=o.parte;f.elements.vivos.value=o.vivos;
    liga(f,async()=>{await post('/api/ligacoes/'+li.dataset.id,{parte:f.elements.parte.value,vivos:f.elements.vivos.value});dlg.close();ligLista()});return}
   const conv=x.dataset.cx!==undefined,n=+li.dataset.n;
   if(!x.dataset.lx&&!confirm(conv?'Revogar este convite?'+(n?' Também corta '+(n===1?'a ligação feita':'as '+n+' ligações feitas')+' com ele, dos dois lados.':''):'Cortar a ligação? Nenhum dos lados volta a ver a árvore do outro.'))return;
   x.disabled=true;try{aviso(await api(conv?'/api/convites/'+li.dataset.t:'/api/ligacoes/'+li.dataset.id,{method:'DELETE'}));ligLista();ligasCarrega()}catch(err){x.disabled=false;alert('Não foi possível cortar: '+err.message)}});
  lst.addEventListener('change',async e=>{const c=e.target.closest('[data-lf]');if(!c)return;c.disabled=true;try{await post('/api/ligacoes/'+c.closest('li').dataset.id,{familia:c.checked})}catch(err){c.checked=!c.checked;alert('Não foi possível guardar: '+err.message)}c.disabled=false});
  document.getElementById('t-ex').addEventListener('click',ligLista)}}

// Ao entrar, a árvore abre centrada em quem entrou (ME). Só sem pessoa associada ao email vale a última escolha guardada.
let k0=egoId(ME)?ME:E0;if(!egoId(ME))try{k0=localStorage.getItem('arvore-ego:'+WHO)||k0}catch(err){}
// Um endereço centrado noutra pessoa (um link, ou o que ficou no browser) abre a ficha pedida, mas não muda o centro a quem entrou.
// Ao recarregar a página ou ao voltar atrás, mantém-se a pessoa central que se tinha escolhido.
const H0=readHash(),VOLTA=/^(reload|back_forward)$/.test(performance.getEntriesByType('navigation')[0]?.type||'');if(egoId(H0.k)&&(VOLTA||!egoId(ME)))k0=H0.k;
{CFG=(PERM.fechar||[]).join(',');let c=null;try{c=JSON.parse(sessionStorage.getItem('arvore-col:'+WHO)||'null')}catch(err){}const ok=c&&c.cfg===CFG;
 (ok&&Array.isArray(c.col)?c.col:PERM.fechar||[]).forEach(x=>{if(byId[x]&&childrenOf(x).length)COL.add(x)});
 // Sem estado guardado nesta sessão, a árvore abre recolhida nos bisavós (ver foldDef).
 if(ok&&Array.isArray(c.up)){c.up.forEach(x=>{if(byId[x])UP.add(x)});(c.auto||[]).forEach(x=>{if(UP.has(x))AUTO.add(x)})}else foldDef().forEach(x=>{UP.add(x);AUTO.add(x)})}
applyCol();
setEgo(k0);
document.querySelectorAll('#stage .p').forEach(b=>b.classList.add('mv'));
// Vista de partida: o casal central ao meio, um pouco abaixo do meio da caixa, para se verem as gerações de cima.
const focus0=()=>{const P=byId[CEN[0]],M=byId[CEN[1]];if(!SHARE&&!egoId(ME)&&CEN.includes(ego)&&P&&M&&!HID.has(P.id)&&!HID.has(M.id))scrollToPt((cx(P)+cx(M))/2,cy(byId[ego]),'auto',.6);else{reveal(ego);scrollToPt(cx(byId[ego]),cy(byId[ego]),'auto',.6)}};focus0();
{let v=null;try{v=localStorage.getItem('arvore-vista2')}catch(err){}setView(v==='lista')}
try{if(localStorage.getItem('arvore-ver'))setVer(true)}catch(err){}
let sl=null;try{sl=sessionStorage.getItem('arvore-sel');sessionStorage.removeItem('arvore-sel')}catch(err){}if(sl&&byId[sl]){show(sl);center(sl)}else applyHash(true,H0);
fitH();
// fitH muda a altura da caixa: volta a centrar no que ficou escolhido.
if(sl&&byId[sl])center(sl);else if(H0.s&&byId[selId])center(selId);else focus0();
mmU();
{let e='';try{e=localStorage.getItem('arvore-esquema')||''}catch(err){}if(e)setEsq(e)}
// A prenda não tem Configurações (só no fim, porque o resto do código conta com elas).
if(SHARE&&SHARE.fotos){tabs.splice(tabs.findIndex(t=>t.id==='t-ex'),1);document.getElementById('t-ex').remove();document.getElementById('p-ex').remove()}
}

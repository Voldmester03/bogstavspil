'use strict';
// Bogstavspillet. Den fælles skærm styrer spillet og regner point. Telefonerne sender kun svar.
{
const $=i=>document.getElementById(i),esc=x=>String(x).replace(/[&<>"']/g,m=>`&#${m.charCodeAt(0)};`);
const LETTERS=[...'ABDEFGHIJKLMNOPRSTV'];
const CATS=['Land','By','Dyr','Noget, man kan spise','Noget, man kan drikke','Drengenavn','Pigenavn','Film eller serie','Kendt person','Sang','Band eller sanger','Noget i køkkenet','Noget i stuen','Arbejde','Sport eller hobby','Mærke eller firma','Noget i en kuffert','Julegave','Tøj eller sko','Noget i naturen','Person fra en film eller bog','Noget i en taske','Noget til nytårsaften','Noget i en have','Slik eller kage','Noget, der larmer','Noget, der er koldt','Noget på badeværelset','Noget i et supermarked','Noget, børn leger med','Noget, der kan køre, sejle eller flyve','Noget, man kan være bange for'];
const COUNT=3000;
const first=(v,L)=>v.trim().replace(/^[^\p{L}\p{N}]+/u,'').charAt(0).toUpperCase()==L;
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const mix=a=>{a=[...a];for(let i=a.length;i>1;){const j=Math.floor(Math.random()*i--);[a[i],a[j]]=[a[j],a[i]]}return a};

// ---- fælles skærm ----
function host(){
 const KEY='bogstavspil-skaerm';
 const fresh=o=>({room:rnd(9),key:rnd(16),T:90,M:75,pl:{},nk:1,...o,ph:'lobby',rd:1,q:0,L:'',K:[],t0:0,a:{},x:{},ai:{},j:'',hist:{},ls:[],cs:[]});
 let s={M:75,...(load(KEY)||fresh())},up=false,arm='',net;
 $('host').hidden=false;
 const keys=()=>Object.keys(s.pl),of=id=>keys().find(k=>s.pl[k].id==id);
 const good=(k,i)=>{const v=s.a[k]?.v[i]?.trim();return !!v&&(s.x[k+':'+i]??(first(v,s.L)&&s.ai?.[k+':'+i]?.ok!==false))};
 const count=k=>[0,1,2,3].filter(i=>good(k,i)).length;
 // Flest rigtige først, derefter hurtigste. Samme antal og samme tid deler pladsen
 const places=()=>{const r=keys().filter(k=>count(k)).map(k=>({k,c:count(k),ms:s.a[k].ms})).sort((a,b)=>b.c-a.c||a.ms-b.ms);let p=0;r.forEach((x,i)=>{if(!i||x.c!=r[i-1].c||x.ms!=r[i-1].ms)p=i;x.p=p});return r};
 const reckon=()=>{const o=s.hist[s.rd]={};for(const x of places())o[x.k]=x.c};
 const total=k=>Object.values(s.hist).reduce((a,o)=>a+(o[k]||0),0);
 const board=()=>keys().map(k=>({k,n:s.pl[k].n,p:total(k)})).sort((a,b)=>b.p-a.p);
 // Slut, når én er nået målet. Står flere lige i spidsen, spilles der en runde til
 const done=()=>{const b=board();return b[0]?.p>=s.M&&b[0].p>(b[1]?.p??-1)};
 const save=()=>store(KEY,s);
 function cast(x){const R=s.ph=='end'?places():[];net.send({t:'s',ph:s.ph,q:s.q,L:s.L,K:s.K,j:s.j=='venter',T:s.T*1000,e:Date.now()-s.t0,
  pl:keys().map(k=>({id:s.pl[k].id,n:s.pl[k].n,l:!!s.a[k]?.l,pt:total(k),...(s.ph=='end'?{c:count(k),p:s.hist[s.rd]?.[k]||0,nr:(R.find(r=>r.k==k)?.p??-1)+1}:{})})),...x})}
 const sync=()=>{save();cast();draw()};
 const pick=(all,used,n)=>{let o=mix(all.filter(x=>!used.includes(x))).slice(0,n);if(o.length<n){used.length=0;o=mix(all).slice(0,n)}used.push(...o);return o};
 function begin(){s.ph='run';s.q=Date.now();s.t0=Date.now()+COUNT;s.L=pick(LETTERS,s.ls,1)[0];s.K=pick(CATS,s.cs,4);s.a={};s.x={};s.ai={};s.j='';sync()}
 function finish(){s.ph='end';s.j='';reckon();if(Dommer.on())return judge();sync()}
 // Ens svar bedømmes kun én gang, så alle får samme dom. Navne sendes ikke med
 async function judge(){
  const q=s.q,L=s.L,ask=[],at={};
  for(const k of keys())for(let i=0;i<4;i++){const v=s.a[k]?.v[i]?.trim();if(!v||!first(v,L))continue;const id=i+'|'+v.toLowerCase();if(!at[id]){at[id]=[];ask.push({id,kategori:s.K[i],svar:v})}at[id].push(k+':'+i)}
  if(!ask.length){s.j='';return sync()}
  s.j='venter';sync();let ny={},j='klar';
  try{const d=await Dommer.doem(L,ask.map(({kategori,svar})=>({kategori,svar})));ask.forEach((x,n)=>{for(const c of at[x.id])ny[c]=d[n]})}
  catch(e){console.warn(e);j=Dommer.fejl(e)}
  if(s.q!=q||s.ph!='end')return;
  s.ai=ny;s.j=j;reckon();sync()}
 function next(){if(done())s.ph='over';else{s.rd++;return begin()}sync()}
 function got(m){
  const id=String(m.id||'').slice(0,24);if(!id)return;let k=of(id);
  if(m.t=='join'){
   const n=String(m.name||'').trim().slice(0,16);if(!n)return cast();
   const o=keys().find(j=>s.pl[j].n.toLowerCase()==n.toLowerCase());
   if(o&&o!=k&&!m.me)return cast({tk:id});
   if(o&&o!=k){if(k)delete s.pl[k];s.pl[o].id=id}
   else if(k)s.pl[k].n=n;
   else{if(keys().length>=24)return cast({fuld:id});s.pl[s.nk++]={n,id}}
   save();cast();return s.ph=='run'?who():draw();
  }
  if(m.t=='svar'&&k&&s.ph=='run'&&m.q==s.q&&Array.isArray(m.v)&&!s.a[k]?.l){
   s.a[k]={v:[0,1,2,3].map(i=>String(m.v[i]??'').slice(0,40)),l:!!m.l,ms:m.l?Math.min(s.T*1000,Math.max(0,+m.ms||0)):s.T*1000};save();
   if(!m.l)return;
   if(keys().every(j=>s.a[j]?.l))return finish();
   cast();return who();
  }
  cast();
 }
 let qr='';
 {const q=QR.qrcode(0,'L');q.addData(location.href.split('#')[0]+`#med=${s.room}.${s.key}`);q.make();const z=q.getModuleCount();let d='';
  for(let y=0;y<z;y++)for(let x=0;x<z;x++)if(q.isDark(y,x))d+=`M${x} ${y}h1v1h-1z`;
  qr=`<svg viewBox="-2 -2 ${z+4} ${z+4}" role="img" aria-label="QR-kode til at være med" shape-rendering="crispEdges"><path d="${d}" fill="#35061a"/></svg>`}
 function who(){side();if($('who'))$('who').innerHTML=keys().map(k=>`<span class="${s.a[k]?.l?'ok':''}">${esc(s.pl[k].n)}</span>`).join('')}
 function side(){const b=board(),m=b[0]?.p||0;
  $('board').innerHTML=b.map(x=>`<li class="${m&&x.p==m?'top':''}"><i class="f">${b.findIndex(y=>y.p==x.p)+1}</i><span>${esc(x.n)}</span><b>${x.p}</b><button data-k="${x.k}" aria-label="Fjern ${esc(x.n)}">${arm==x.k?'Sikker?':'Fjern'}</button></li>`).join('')||'<li style="display:block">Ingen er med endnu</li>';
  $('new').textContent=arm=='new'?'Slet alle point?':'Nyt spil'}
 let aiOpen=false;
 function aiBox(msg=''){const B=$('ai');if(!B)return;
  if(Dommer.on()){B.innerHTML='<p><b>AI-dommeren er slået til.</b> Den tjekker svarene efter hver runde.</p><button id="aioff">Slå fra</button>';$('aioff').onclick=()=>{Dommer.off();aiBox()};return}
  if(!aiOpen){B.innerHTML='<button id="aion">Slå AI-dommer til</button>';$('aion').onclick=()=>{aiOpen=true;aiBox();$('aikey').focus()};return}
  B.innerHTML=`<form><label for="aikey">API-nøgle fra platform.claude.com</label><div><input id="aikey" type="password" autocomplete="off" placeholder="sk-ant-…"><button class="main" id="aisave">Gem</button></div><p id="aimsg" aria-live="polite">${esc(msg)||'Nøglen gemmes kun i browseren på den her computer.'}</p></form>`;
  B.querySelector('form').onsubmit=async e=>{e.preventDefault();const v=$('aikey').value.trim();if(!v)return;$('aisave').disabled=true;$('aimsg').textContent='Tjekker nøglen…';try{await Dommer.gem(v);aiOpen=false;aiBox()}catch(x){console.warn(x);if($('aikey')){$('aimsg').textContent=Dommer.fejl(x)+'. Prøv igen.';$('aisave').disabled=false}}}}
 let shown='';
 function draw(){
  // Skriver nogen en nøgle, mens andre melder sig til, skal feltet være i fred
  if(s.ph=='lobby'&&$('aikey')?.value){side();$('go').disabled=!keys().length;$('tip').textContent=`${keys().length} er med.`;return}
  side();const P=keys(),go=$('go');$('rd').textContent=s.ph=='lobby'?'':s.ph=='over'?'Slut':`Runde ${s.rd}, først til ${s.M}`;
  const busy=s.ph=='end'&&s.j=='venter',bad=s.ph=='end'&&!!s.j&&!busy&&s.j!='klar';$('skip').hidden=s.ph!='run'&&!bad;$('skip').textContent=bad?'Spørg AI igen':'Nyt bogstav';go.hidden=false;go.disabled=!P.length||busy;
  go.textContent={lobby:'Start spillet',run:'Stop runden',end:done()?'Se vinderen':'Næste bogstav',over:'Spil igen'}[s.ph];
  $('tip').textContent={lobby:P.length?`${P.length} er med.`:'Spillet kan starte, når den første er med.',run:'Runden slutter, når alle har afleveret, eller tiden er gået.',end:busy?'AI-dommeren læser svarene…':bad?s.j+'. Tryk på et svar for selv at bedømme det.':'Er I uenige om et svar? Tryk på det for at godkende eller underkende det. Pointene følger selv med.',over:'Spil igen starter forfra med de samme spillere.'}[s.ph];
  const S=$('stage');
  if(s.ph=='lobby'){
   const opt=(a,v,u)=>a.map(x=>`<option value="${x}"${x==v?' selected':''}>${x} ${u}</option>`).join('');
   S.innerHTML=`<div class="lobby"><div class="qr">${up?qr:'<p>Forbinder…</p>'}</div><div><h2>Scan, og vær med</h2><ol><li>Der kommer et bogstav og fire kategorier.</li><li>Skriv ét ord i hver kategori, der begynder med bogstavet.</li><li>Hvert rigtigt svar giver 1 point. Den hurtigste med flest rigtige vinder runden.</li><li>Først til ${s.M} point vinder spillet.</li></ol><div class="set"><label for="M">Spil til<select id="M">${opt([25,50,75,100],s.M,'point')}</select></label><label for="T">Tid pr. bogstav<select id="T">${opt([60,90,120,180],s.T,'sekunder')}</select></label></div><div id="ai"></div></div></div>`;aiBox();
   for(const i of ['M','T'])$(i).onchange=e=>{s[i]=+e.target.value;save();draw()};
  }else if(s.ph=='run'){
   const wait=s.t0>Date.now();shown=wait?'wait':'run';
   S.innerHTML=`<div class="run"><div class="tile f${wait?' tal':''}" id="tile">${wait?Math.ceil((s.t0-Date.now())/1000):s.L}</div><div>${wait?'<h2 style="font-size:60px">Gør jer klar</h2>':`<ul class="cats f">${s.K.map(k=>`<li>${k}</li>`).join('')}</ul><div id="tid" class="f"></div>`}<div class="who" id="who"></div></div></div>`;who();tick();
  }else if(s.ph=='end'){
   const R=places(),w=R.filter(r=>!r.p),o=[...R.map(r=>r.k),...P.filter(k=>!R.some(r=>r.k==k))];
   S.innerHTML=`<div class="res"><h2>${busy?'Svarene bliver tjekket…':w.length?`${esc(w.map(r=>s.pl[r.k].n).join(' og '))} vinder ${s.L} med ${w[0].c} rigtige`:`Ingen havde rigtige svar med ${s.L}`}</h2><div class="scroll"><table><thead><tr><th>Navn</th>${s.K.map(k=>`<th>${k}</th>`).join('')}<th>Tid</th><th>Point</th></tr></thead><tbody>${o.map(k=>`<tr><td>${esc(s.pl[k].n)}</td>${[0,1,2,3].map(i=>{const v=s.a[k]?.v[i]?.trim();return `<td><button data-c="${k}:${i}" class="${good(k,i)?'':'no'}" aria-pressed="${good(k,i)}"${v?'':' disabled'}>${v?esc(v):'–'}${v&&!good(k,i)&&s.ai?.[k+':'+i]?.grund?`<small>${esc(s.ai[k+':'+i].grund)}</small>`:''}</button></td>`}).join('')}<td>${s.a[k]?.l?(s.a[k].ms/1000).toFixed(1).replace('.',',')+' s':'–'}</td><td>${s.hist[s.rd]?.[k]?'+'+s.hist[s.rd][k]:0}</td></tr>`).join('')}</tbody></table></div></div>`;
  }else{const b=board(),m=b[0]?.p||0,t=b.filter(x=>x.p==m).map(x=>esc(x.n));
   S.innerHTML=`<div class="over"><p>${!m?'':t.length>1?'Delt førsteplads':'Vinderen er'}</p><div class="f">${m?t.join(' og '):'Ingen fik point'}</div><p>${m?m+' point':''}</p></div>`}
 }
 function tick(){if(s.ph!='run')return;const d=s.t0-Date.now();
  if(d>0){if($('tile')&&shown=='wait')$('tile').textContent=Math.ceil(d/1000);return}
  if(shown!='run')return draw();
  const x=s.T*1000+d;if($('tid'))$('tid').textContent=Math.ceil(Math.max(0,x)/1000);if(x<-1500)finish()}
 setInterval(tick,150);
 $('go').onclick=()=>({lobby:begin,run:finish,end:next,over:()=>{s=fresh({room:s.room,key:s.key,T:s.T,M:s.M,pl:s.pl,nk:s.nk});sync()}})[s.ph]();
 $('skip').onclick=()=>s.ph=='end'?judge():begin();
 $('stage').onclick=e=>{const c=e.target.closest('[data-c]')?.dataset.c;if(!c||s.ph!='end'||s.j=='venter')return;s.x[c]=!good(...c.split(':'));reckon();sync();document.querySelector(`[data-c="${c}"]`)?.focus()};
 const sure=(w,f)=>{if(arm==w){arm='';f()}else{arm=w;side();setTimeout(()=>{if(arm==w){arm='';side()}},3000)}};
 $('board').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(k)sure(k,()=>{delete s.pl[k];delete s.a[k];if(s.ph=='end')reckon();if(s.ph=='run'&&keys().length&&keys().every(j=>s.a[j]?.l))return finish();sync()})};
 $('new').onclick=()=>sure('new',()=>{s=fresh({room:s.room,key:s.key,T:s.T,M:s.M});sync()});
 $('full').onclick=()=>{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();p?.catch(()=>{})};
 net=link(s.room,s.key,'v','h',got,u=>{up=u;if(u)cast();if(s.ph=='lobby')draw()});
 setInterval(()=>cast(),4000);
 save();draw();if(s.ph=='end'&&s.j=='venter')Dommer.on()?judge():(s.j='',sync());
}

// ---- telefonen ----
function phone(room,key){
 const KEY='bogstavspil-telefon',M=$('ph');M.hidden=false;
 let me=load(KEY);if(me?.room!=room)me={room,id:rnd(9),name:'',q:0,v:['','','',''],l:false,ms:0};
 let st=null,seen=Date.now(),mode='',err='',was=false,net,later;
 const keep=()=>store(KEY,me),mine=()=>st?.pl.find(p=>p.id==me.id);
 const answer=()=>net.send({t:'svar',id:me.id,q:me.q,v:me.v,l:me.l,ms:me.ms});
 const join=own=>me.name&&net.send({t:'join',id:me.id,name:me.name,me:own});
 function got(m){if(m.t!='s')return;st=m;seen=Date.now();
  if(m.tk==me.id){err='taken';me.ask=me.name;me.name=''}
  if(m.fuld==me.id){err='full';me.name=''}
  if(mine()){was=true;err=''}else if(was){was=false;me.name=''}
  if(me.name&&!mine())join();
  if(m.ph=='run'&&me.q!=m.q){clearTimeout(later);Object.assign(me,{q:m.q,t0:Date.now()-m.e,v:['','','',''],l:false,ms:0,sent:false})}
  else if(m.ph=='run'&&mine()&&me.l&&!mine().l)answer();
  keep();ui()}
 const left=()=>Math.max(0,st.T-(Date.now()-me.t0));
 function ui(){
  const p=mine(),wait=st?.ph=='run'&&me.t0>Date.now();
  const m=!st?'vent':!me.name?'navn'+err:!p?'ind':st.ph=='run'?st.q+(me.l?'l':wait?'w':'r'):st.ph=='end'?['end',st.j,st.q,p.c,p.p,p.nr,p.pt].join():st.ph+p.n+p.pt;
  if(m==mode)return;mode=m;
  const say=(a,b)=>M.innerHTML=`<h1>${a}</h1><p>${b}</p>`;
  if(!st)return say('Forbinder…','Siden på den fælles skærm skal være åben.');
  if(!me.name){
   if(err=='taken'){say(`${esc(me.ask)} er allerede med`,'Er det dig, så fortsæt med dine point. Ellers vælg et andet navn.');M.insertAdjacentHTML('beforeend','<form><button class="main" type="button" id="yes">Ja, det er mig</button><button type="button" id="no">Vælg et andet navn</button></form>');
    $('yes').onclick=()=>{err='';me.name=me.ask;keep();join(true);ui()};$('no').onclick=()=>{err='';ui()};return}
   say('Hvad hedder du?',err=='full'?'Der er desværre ikke plads til flere.':'Dit navn kommer på den fælles skærm.');
   M.insertAdjacentHTML('beforeend','<form><input id="nm" maxlength="16" aria-label="Dit navn" placeholder="Dit navn" autocomplete="given-name"><button class="main">Vær med</button></form>');
   M.querySelector('form').onsubmit=e=>{e.preventDefault();const n=$('nm').value.trim();if(!n)return;err='';me.name=n;keep();join();ui()};return}
  if(!p)return say('Du er på vej ind…','Et øjeblik.');
  if(st.ph=='lobby'){say(`Du er med, ${esc(p.n)}`,'Hold telefonen klar. Bogstavet kommer her, når spillet starter.');M.insertAdjacentHTML('beforeend','<button id="re">Skift navn</button>');$('re').onclick=()=>{me.name='';was=false;ui()};return}
  if(st.ph=='over')return say('Spillet er slut',`Du fik ${p.pt} point i alt. Se vinderen på den fælles skærm.`);
  if(st.ph=='end'&&st.j)return say('Svarene bliver tjekket…','Dine point kommer om et øjeblik.');
  if(st.ph=='end'){M.innerHTML=`<h1>${p.nr?`Du blev nummer ${p.nr}`:'Ingen rigtige denne gang'}</h1><div class="f big">+${p.p}</div><p>${p.c} af 4 rigtige. Du har ${p.pt} point i alt.</p>`;return}
  if(me.l){say('Afleveret!',`Din tid er ${(me.ms/1000).toFixed(1).replace('.',',')} sekunder. Vent på de andre.`);M.insertAdjacentHTML('beforeend',`<ul>${me.v.map((v,i)=>`<li>${st.K[i]}: <b>${esc(v)||'–'}</b></li>`).join('')}</ul>`);return}
  if(wait){M.innerHTML='<div class="f cd" id="cd"></div>';return tick()}
  M.innerHTML=`<div id="top"><div class="f">${st.L}</div><b id="tl"></b></div><form autocomplete="off">${st.K.map((k,i)=>`<label for="v${i}">${k}<input id="v${i}" maxlength="40" value="${esc(me.v[i])}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${i<3?'next':'done'}"></label>`).join('')}<button class="main" id="ok" type="button"></button></form>`;
  const ok=$('ok');let sure=false;
  const n=()=>me.v.filter(v=>first(v,st.L)).length;
  const show=()=>{me.v.forEach((v,i)=>$('v'+i).className=!v.trim()?'':first(v,st.L)?'ok':'no');const c=n();ok.textContent=c==4?'Færdig!':sure?`Tryk igen for at aflevere ${c} af 4`:`Aflever med ${c} af 4`};
  M.querySelector('form').oninput=e=>{me.v[+e.target.id.slice(1)]=e.target.value;sure=false;keep();show();clearTimeout(later);later=setTimeout(answer,400)};
  const hand=()=>{if(me.l||!left())return;if(n()<4&&!sure){sure=true;return show()}clearTimeout(later);me.l=true;me.ms=Date.now()-me.t0;keep();answer();ui()};
  ok.onclick=hand;
  M.querySelector('form').onsubmit=e=>e.preventDefault();
  M.onkeydown=e=>{if(e.key!='Enter'||!/^v\d$/.test(e.target.id))return;e.preventDefault();const i=+e.target.id.slice(1);if(i<3)$('v'+(i+1)).focus();else if(n()==4)hand();else e.target.blur()};
  show();scrollTo(0,0);tick();
 }
 function tick(){if(st?.ph!='run')return;
  if($('cd')){const d=me.t0-Date.now();if(d<=0)return ui();$('cd').textContent=Math.ceil(d/1000)}
  if($('tl')){const x=left();$('tl').textContent=Math.ceil(x/1000);if(!x&&!me.sent){me.sent=true;clearTimeout(later);answer();M.querySelectorAll('input,button').forEach(e=>e.disabled=true)}}}
 net=link(room,key,'h','v',got,u=>{seen=Date.now();if(u)net.send({t:'hi',id:me.id})});
 setInterval(tick,150);
 setInterval(()=>{if(Date.now()-seen>13000){seen=Date.now();net.next()}},2000);
 // Når telefonen har været låst, hentes stillingen igen med det samme
 addEventListener('visibilitychange',()=>{if(!document.hidden)net.send({t:'hi',id:me.id})});
 ui();
}
const med=location.hash.match(/^#med=([\w-]+)\.([\w-]+)$/);
addEventListener('hashchange',()=>location.reload());
if(!window.crypto?.subtle)document.body.innerHTML='<p style="padding:24px">Åbn siden på en adresse, der begynder med https.</p>';
else if(med)phone(med[1],med[2]);else host();
}

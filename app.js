{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const CATS=[['f','Food',3],['c','Coffee',3],['v','Vibe',3],['p','Pastry',1]];
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch{return null}};
const num=(x,d=2)=>String(+(+x).toFixed(d));
const okN=(x,m)=>Number.isFinite(x)?Math.min(m,Math.max(0,x)):0;
const total=r=>CATS.reduce((s,[k,,m])=>s+okN(r[k],m),0);
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);

const START={lat:33.6611,lng:-117.9087,label:'Costa Mesa'};
/* The private map for two is the same app with a shared database behind it. LOCAL.house marks it. */
const HOUSE=LOCAL.house,MEKEY=HOUSE?.meKey||'ym-me';
const S={me:HOUSE?.me||'a',tab:'rank',q:'',sort:'all',with:null,off:false,finds:null,busy:false,mood:'any',more:8,places:{},revs:{},hist:[],quiz:{},nope:{},ready:false,loc:START,radius:10};
let db=null,D=null,Q=null,placing=false;
const readPrefs=()=>{const p=LOCAL.prefs;S.loc=p.loc?{...p.loc,set:true}:START;S.radius=p.radius};
readPrefs();

/* ---------- people: you, and any yolkmates you add ---------- */
const W=()=>LOCAL.people.map(p=>p.id);
const person=w=>LOCAL.people.find(p=>p.id===w);
const solo=()=>LOCAL.people.length<2;
const here=()=>LOCAL.people.filter(p=>!p.link).map(p=>p.id);
const nm=w=>solo()||!person(w)?.name?'You':person(w).name;
const isYou=w=>nm(w)==='You';
const own=w=>isYou(w)?'Your':nm(w)+"'s";
const you=w=>isYou(w)?'you':nm(w);
const vb=(w,v)=>isYou(w)?v:v+'s';
const party=()=>{const a=(S.with||W()).filter(w=>W().includes(w));return a.length?a:['a']};
function people(){const H=here();if(!H.includes(S.me))S.me=HOUSE?.me||'a';
  document.querySelector('.who').innerHTML=(H.length>1?H.map(w=>`<button data-who="${w}" aria-pressed="${w===S.me}">${isYou(w)?'Me':"I'm "+esc(nm(w))}</button>`).join(''):'');
  document.querySelector('.who').hidden=H.length<2;$('mates').textContent=solo()?'Add a yolkmate':'Yolkmates';if($('rename'))$('rename').textContent=person('a').name?'Change my name':'Add my name'}

/* ---------- data ---------- */
const revOf=(id,w)=>S.revs[id+'-'+w];
const score=(id,who='all')=>{const t=(who==='all'?W():[who]).map(w=>revOf(id,w)).filter(Boolean).map(total);return t.length?mean(t):null};
const all=()=>Object.values(S.places);
const rated=()=>all().filter(p=>score(p.id)!==null);
const wants=()=>all().filter(p=>score(p.id)===null);
const fresh=()=>SPOTS.filter(s=>!S.places[s.id]);
const spot=id=>SPOTS.find(s=>s.id===id);
const find=id=>S.places[id]||spot(id)||(S.finds||[]).find(f=>f.id===id);
const averages=who=>{const R=Object.values(S.revs).filter(r=>S.places[r.place]&&r.who===who);return R.length?Object.fromEntries(CATS.map(([k,,m])=>[k,mean(R.map(r=>okN(r[k],m)))])):null};
const link=p=>{const u='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.name+' '+(p.addr||''));return u+(p.pid?'&query_place_id='+encodeURIComponent(p.pid):'')};
let mind;const think=()=>mind=BRAIN.make({spots:SPOTS,tags:TAGS,places:S.places,revs:S.revs,quiz:S.quiz,nopes:Object.values(S.nope),people:W()});
const tagName=t=>{for(const q of QUIZ)if(q.cat||q.k==='avoid'){const o=q.o.find(o=>o[0]===t);if(o)return o[2]}return t};
const away=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)?BRAIN.miles(S.loc,p):null;
/* What the people here would probably give it, or null when there is nothing to go on. */
const guessAll=id=>{const G=W().map(w=>mind.predict(w,id));return G.some(g=>g.known)?mean(G.map(g=>g.score)):null};
const mi=x=>x===null?'':x<.15?'right here':`${x<10?x.toFixed(1):Math.round(x)} mi away`;

/* ---------- saving ---------- */
const TO=$('toast');let tt;function toast(m,undo){const t=TO;($('dlg').open?$('dlg'):document.body).append(t);t.textContent='';const s=document.createElement('span');s.textContent=m;t.append(s);if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{t.hidden=true;undo()};t.append(b)}t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,undo?8000:5000)}
async function save(fn){if(!db){toast("Can't save here yet. Try again in a moment.");return false}
  try{await fn();$('nosave').hidden=LOCAL.ok;return true}catch(e){console.error(e);toast(HOUSE?"That didn't save. You may need edit access, or try again.":"That didn't save. Try again.");return false}}
const clean=p=>{const o={};for(const k of['id','name','addr','lat','lng','pid','rough','why','src'])if(p[k]!==undefined&&p[k]!==null)o[k]=p[k];o.added=p.added||Date.now();return o};
const putPlace=p=>db.doc('places/'+p.id).set(clean(p));
const newId=n=>(n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'place')+'-'+Math.random().toString(36).slice(2,7);
/* Every score that gets replaced or removed is copied to "history" first. */
const same=(x,y)=>['f','c','v','p','note'].every(k=>(x[k]??'')===(y[k]??''))&&String(x.tags||[])===String(y.tags||[]);
async function archive(r,why){const id=r.place+'-'+r.who+'-'+Date.now().toString(36);
  await db.doc('history/'+id).set({place:r.place,name:S.places[r.place]?.name||'',who:r.who,f:r.f,c:r.c,v:r.v,p:r.p,note:r.note||'',at:r.at||0,until:Date.now(),why});return id}
const past=(id,w)=>S.hist.filter(h=>h.place===id&&h.who===w).sort((a,b)=>b.until-a.until);
const day=t=>t?new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';
async function removePlace(id){const p=S.places[id],r=W().map(w=>revOf(id,w)).filter(Boolean),hs=[];
  if(await save(async()=>{for(const x of r)hs.push(await archive(x,'removed'));for(const x of r)await db.doc('reviews/'+id+'-'+x.who).delete();await db.doc('places/'+id).delete()})){closeD();
    toast(p.name+' removed',()=>save(async()=>{await putPlace(p);for(const x of r)await db.doc('reviews/'+id+'-'+x.who).set({...x});for(const h of hs)await db.doc('history/'+h).delete()}))}}
/* The private map's backup: every row, ready to paste into a spreadsheet. */
function backup(){
  if(!S.ready){toast("Your scores haven't loaded yet. Try again in a moment.");return}
  const cell=x=>{x=String(x??'').replace(/[\t\r\n]+/g,' ');return /^[=+@-]/.test(x)&&isNaN(x)?"'"+x:x};
  const rows=[['Place','Address','Reviewer','Food','Coffee','Vibe','Pastry','Total','Note','Stood out','Status','Reviewed','Replaced','Latitude','Longitude','Place ID','Google ID','About','Source']];
  const add=(p,r,st)=>rows.push([p.name,p.addr,r?nm(r.who):'',...(r?[r.f,r.c,r.v,r.p,num(total(r))]:['','','','','']),r?.note,(r?.tags||[]).map(tagName).join(', '),st,day(r?.at),day(r?.until),p.lat,p.lng,p.id,p.pid,p.why,p.src]);
  const extra=(a,b,w,d,st,id='')=>{const r=Array(19).fill('');r[0]=a;r[1]=b;r[2]=nm(w);r[8]=d;r[10]=st;r[15]=id;rows.push(r)};
  all().sort((a,b)=>(score(b.id)??-1)-(score(a.id)??-1)).forEach(p=>{const c=W().map(w=>revOf(p.id,w)).filter(Boolean);c.forEach(r=>add(p,r,'Current'));if(!c.length)add(p,null,'Want to try')});
  [...S.hist].sort((a,b)=>b.until-a.until).forEach(h=>add(S.places[h.place]||{name:h.name,id:h.place},h,S.places[h.place]?'Earlier':'Removed place'));
  for(const w of W())if(answers(w))QUIZ.forEach(q=>extra('Taste quiz',q.q,w,picked(w,q.k).map(t=>label(q.k,t)).join(', '),'Quiz answer'));
  for(const x of Object.values(S.nope))extra(x.name,'',x.who,{style:'Not my kind of place',bad:"Didn't like it",far:'Too far',today:'Not today'}[x.why],'Not for me',x.place);
  copyOut(rows.map(r=>r.map(cell).join('\t')).join('\n'),`Copied ${rows.length-1} rows. Paste them into a spreadsheet or note.`,'Your backup')}
function copyOut(text,done,title){const show=()=>{$('dlg').innerHTML=`<div class="dh"><h2 id="dt">${title}</h2><button id="x">Close</button></div><div class="db"><p>Copying was blocked. Select all of this and copy it.</p><textarea id="bk" rows="8" readonly></textarea></div>`;$('bk').value=text;if(!$('dlg').open)$('dlg').showModal();$('bk').select()};
  try{navigator.clipboard.writeText(text).then(()=>toast(done),show)}catch{show()}}
const sheet=(title,body,close='Close')=>{$('dlg').innerHTML=`<div class="dh"><h2 id="dt">${title}</h2><button id="x">${close}</button></div><div class="db">${body}</div>`;if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0};
function askRestore(){sheet('Bring back scores',`<label>Paste the text you copied before<textarea id="rtext" rows="6" autocomplete="off" spellcheck="false"></textarea></label><p class="meta" id="rmsg">${LOCAL.empty?'It starts with YOLK1.':'This replaces everything that is here now.'}</p><div class="act"><button class="go" id="rgo">Bring them back</button></div>`)}
function doRestore(){const n=LOCAL.unpack($('rtext').value);if(!n){$('rmsg').textContent="That isn't a full copy of Yolkmates scores. Copy the whole text, starting with YOLK1, and try again.";return}
  LOCAL.replace(n);reset();closeD();S.tab='rank';render();toast('Your scores are back.')}
const reset=()=>{S.with=null;S.sort='all';readPrefs();people();drawArea()};
let armed=0;function erase(){const b=$('wipe');if(Date.now()-armed>4000){armed=Date.now();b.textContent='Tap again to erase';setTimeout(()=>b.textContent='Erase everything',4000);return}
  armed=0;b.textContent='Erase everything';LOCAL.clear();try{localStorage.removeItem(MEKEY)}catch{}S.me='a';S.tab='rank';S.mood='any';reset();if(map)map.fitBounds(HOME,{padding:[10,10]});render();hello();toast('Everything on this phone was erased.')}

/* ---------- hello, names and yolkmates ---------- */
/* Pages inside another site's frame can't read GPS, so the button only shows where it can work. */
const canLocate='geolocation' in navigator&&(document.featurePolicy?document.featurePolicy.allowsFeature('geolocation'):window.top===window.self);
const locBox=()=>`<fieldset class="seg"><legend>Where are you?</legend>${canLocate?'<button class="go wide" id="gps">Use my location</button><p class="or">or</p>':''}<form id="lf" class="find"><input id="lcity" placeholder="City, like Irvine or Austin, TX" aria-label="Your city" autocomplete="off" value="${S.loc.set?esc(S.loc.label):''}"><button>Set</button></form><p class="meta" id="lmsg" role="status">${S.loc.set?`Looking near ${esc(S.loc.label)}.`:'Your location stays in this browser.'}</p></fieldset>`;
function hello(){sheet("Let's find breakfast",`<label>Your name, if you like<input id="myname" maxlength="12" autocomplete="off" value="${esc(person('a').name)}"></label>${locBox()}${$('tip')&&!$('tip').hidden?'<p class="qz"><span><b>On an iPhone, do this first:</b> tap Share, then Add to Home Screen, and start there. Safari can clear scores after a week away.</span></p>':''}<p class="meta">Rating with someone? You can add yolkmates anytime. Names, scores and location stay in this browser.</p><div class="act"><button class="go" id="hgo">Start</button></div>`,'Skip')}
function askName(){sheet('Your name',`<label>What should we call you?<input id="myname" maxlength="12" autocomplete="off" value="${esc(person('a').name)}"></label><p class="meta">Leave it blank and we'll just say “you”.</p><div class="act"><button class="go" id="namego">Save</button></div>`)}
function askLoc(){sheet('Your area',locBox()+`<div class="act"><button id="ltap">Tap the map instead</button></div><fieldset class="seg"><legend>How far will you go?</legend><div class="wrap">${radii()}</div></fieldset>`)}
const radii=()=>LOCAL.RADII.map(r=>`<button data-rad="${r}" aria-pressed="${S.radius===r}">${r?r+' mi':'Any distance'}</button>`).join('');
function setLoc(lat,lng,label){LOCAL.setPrefs({loc:{lat:+lat.toFixed(3),lng:+lng.toFixed(3),label}});readPrefs();drawArea();fitArea();render()}
function setRad(r){LOCAL.setPrefs({radius:r});readPrefs();drawArea();if(S.loc.set)fitArea();S.more=8;render()}
function gps(){const m=$('lmsg');m.textContent='Finding you…';navigator.geolocation.getCurrentPosition(async p=>{await cities;const {latitude:a,longitude:b}=p.coords;setLoc(a,b,nearestCity(a,b).replace('the spot you tapped','you'));if($('lmsg'))$('lmsg').textContent=`Got it. You're near ${S.loc.label}.`},
  e=>{if($('lmsg'))$('lmsg').textContent=e.code===1?'Location is turned off for this page. Type your city instead, or allow location in your browser settings.':"Couldn't find you. Type your city instead."},{timeout:10000,maximumAge:300000})}
async function typeLoc(){const v=$('lcity').value.trim(),m=$('lmsg');if(!v){m.textContent='Type a city first.';return false}m.textContent='Looking…';await cities;const c=cityOf(v);if(!c){if($('lmsg'))$('lmsg').textContent="Couldn't find that city. Try a bigger one nearby.";return false}
  setLoc(c[2],c[3],c[0]);if($('lmsg'))$('lmsg').textContent=`Got it. Looking near ${c[0]}${/^[A-Z]{2}$/.test(c[1])?', '+c[1]:''}.`;return true}
function askMates(msg=''){const P=LOCAL.people.slice(1),full=LOCAL.people.length>=6,here=HOUSE?'on this map':'on this phone';if(HOUSE)P.unshift(LOCAL.people[0]);
  sheet('Your yolkmates',(P.length?`<div class="old">${P.map(p=>`<div><span><b class="${p.id.toUpperCase()} dot">${esc(p.name)}</b><br><small>${p.link?'On their own phone. Paste a new code to update.':`Rates ${here}`}</small></span>${p.fixed?'':`<button data-drop="${p.id}">Remove</button>`}</div>`).join('')}</div>`:"<p>Yolkmates are the people you eat with. Add one and you can compare scores and get picks that suit everyone. It's optional.</p>")
   +(full?`<p class="meta">${HOUSE?'Six people':'Five yolkmates'} is the most you can have.</p>`:`<form id="mf"><label>Someone ${here}<span class="find"><input id="mname" maxlength="12" autocomplete="off" placeholder="Their name"><button class="go">Add</button></span></label></form>`)
   +`<form id="cf"><label>Someone on their own phone<textarea id="mcode" rows="3" autocomplete="off" spellcheck="false" placeholder="Paste the code they sent you"></textarea></label><div class="act"><button class="go">Add their scores</button></div></form>`
   +`<p class="meta" id="mmsg" role="status">${esc(msg)}</p><div class="act"><button id="mycode">Copy ${isYou(S.me)||!HOUSE?'my':esc(nm(S.me))+"'s"} code to send</button></div><p class="meta">${HOUSE?`It holds ${esc(nm(S.me))}'s name, scores, notes and quiz answers, and works in the public app too.`:'Your code holds your name, scores, notes and quiz answers.'} Only send it to people you want to see them.</p>`)}

/* ---------- eggs ---------- */
const FRIED='<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M33 3c10-2 17 5 20 12s9 12 7 22-9 11-14 17-14 9-22 5S9 52 5 43s2-14 4-22S22 5 33 3Z" fill="#fff" stroke="#1d2350" stroke-width="2.5"/><circle cx="32" cy="32" r="18.500" fill="#ffc629"/><path d="M20 27c2-5 6-8 11-8.500" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
const WHOLE=(c='#e9b48a')=>`<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5c13 0 22 18 22 32S45 60 32 60 10 51 10 37 19 5 32 5Z" fill="${c}" stroke="#1d2350" stroke-width="3.500"/><path d="M20 30c1-6 4-11 8-14" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/></svg>`;

/* ---------- map ---------- */
let map=null,layer,near0,streets,towns,CITY=[],marks={};
const HOME=[[33.623,-117.937],[33.698,-117.865]];
if(window.L)initMap();else $('map').textContent="The map couldn't load. The list still works.";
function initMap(){
  const css=n=>`var(--${n})`;
  map=L.map('map',{zoomSnap:.25,minZoom:2,maxZoom:18,maxBounds:[[-75,-400],[84,400]],zoomControl:false,wheelPxPerZoomLevel:90});
  L.control.zoom({position:'topright'}).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('<a href="https://www.naturalearthdata.com">Natural Earth</a>'+(HOUSE?', ratings Google':''));
  const no={interactive:false};
  const near=L.polygon([...GEO.sea,[33.0,-116],[35,-116],[35,-119.5]],{...no,stroke:false,fillColor:css('land'),fillOpacity:1}).addTo(map);
  L.polygon(GEO.cm,{...no,stroke:false,fillColor:css('town'),fillOpacity:1}).addTo(map);
  L.polyline(GEO.r,{...no,color:css('redge'),weight:6}).addTo(map);
  L.polyline(GEO.h,{...no,color:css('redge'),weight:9}).addTo(map);
  L.polyline(GEO.r,{...no,color:css('road'),weight:3.5}).addTo(map);
  L.polyline(GEO.h,{...no,color:css('fwy'),weight:5}).addTo(map);
  streets=L.layerGroup().addTo(map);towns=L.layerGroup().addTo(map);
  [['Harbor Blvd',33.6635,-117.9185,'v'],['Fairview Rd',33.6715,-117.907,'v'],['Bristol St',33.6985,-117.8848,'v'],['Adams Ave',33.6723,-117.937],['I-405',33.6885,-117.901],['CA-55',33.6815,-117.8795],['CA-73',33.6605,-117.8715],['Newport Blvd',33.6375,-117.9225],['Coast Hwy',33.6165,-117.906],['South Coast Plaza',33.6912,-117.8925],['Pacific Ocean',33.607,-117.952,'sea']]
    .forEach(([t,a,b,c=''])=>L.marker([a,b],{...no,keyboard:false,icon:L.divIcon({className:'lab',iconSize:[0,0],html:`<span class="${c}">${t}</span>`})}).addTo(streets));
  layer=L.layerGroup().addTo(map);
  near0=L.layerGroup().addTo(map);S.loc.set?fitArea():map.fitBounds(HOME,{padding:[10,10]});loadWide(near,no,css);
  map.on('zoomend',drawPins);map.on('moveend',drawTowns);
  map.on('click',e=>{if(placing==='me'){const l=e.latlng.wrap();endPlacing();setLoc(l.lat,l.lng,nearestCity(l.lat,l.lng));return}if(placing){e.latlng=e.latlng.wrap();D.p.lat=+e.latlng.lat.toFixed(5);D.p.lng=+e.latlng.lng.toFixed(5);D.p.rough=false;endPlacing()}});
  new ResizeObserver(()=>map.invalidateSize()).observe($('map'));
}
/* The rest of the world: land, borders, highways and city names. */
async function loadWide(near,no,css){
  try{const w=await(await fetch('wide.json')).json(),pane=n=>map.createPane(n);pane('wide').style.zIndex=250;
    const o={...no,pane:'wide'};
    for(const g of[w.land,w.near])L.polygon(g,{...o,stroke:false,fillColor:css('land'),fillOpacity:1}).addTo(map);near.remove();
    L.polyline(w.line,{...o,color:css('soft'),weight:1,dashArray:'3 4',opacity:.6}).addTo(map);
    const minor=L.polyline(w.road,{...o,color:css('redge'),weight:3});
    L.polyline(w.hwy,{...o,color:css('fwy'),weight:3}).addTo(map);
    const lod=()=>map.getZoom()>=9.5?minor.addTo(map):minor.remove();map.on('zoomend',lod);lod()
  }catch(e){console.error(e)}
  try{CITY=await(await fetch('cities.json')).json();drawTowns()}catch(e){console.error(e)}cityReady()}
let cityReady;const cities=new Promise(r=>cityReady=r);
/* You, and how far you'll go. */
function drawArea(){if(!map)return;near0.clearLayers();if(!S.loc.set)return;const at=[S.loc.lat,S.loc.lng],o={interactive:false};
  if(S.radius)L.circle(at,{...o,radius:S.radius*1609.34,color:'var(--b)',weight:2,dashArray:'6 6',fillColor:'var(--b)',fillOpacity:.06}).addTo(near0);
  L.circleMarker(at,{...o,radius:8,color:'#fff',weight:3,fillColor:'var(--b)',fillOpacity:1}).addTo(near0)}
function fitArea(){if(!map)return;if(S.radius)map.fitBounds(L.latLng(S.loc.lat,S.loc.lng).toBounds(S.radius*3218.7),{padding:[8,8]});else map.setView([S.loc.lat,S.loc.lng],12)}
const nearestCity=(a,b)=>{let best=null,d=1e9;for(const c of CITY){const x=Math.hypot(c[2]-a,(c[3]-b)*Math.cos(a*Math.PI/180));if(x<d){d=x;best=c}}return best&&d<.35?best[0]:'the spot you tapped'};
function drawTowns(){if(!map||!towns)return;towns.clearLayers();const z=map.getZoom(),c=map.getCenter(),home=z>=11&&c.lat>33.58&&c.lat<33.74&&c.lng>-118.02&&c.lng<-117.8;
  if(z>=11)streets.addTo(map);else streets.remove();if(home)return;
  const b=map.getBounds(),used=[];for(const [n,,la,lo] of CITY){if(!b.contains([la,lo]))continue;const p=map.latLngToContainerPoint([la,lo]),w=n.length*7/2+8;
    if(used.some(u=>Math.abs(u.x-p.x)<u.w+w&&Math.abs(u.y-p.y)<26))continue;used.push({x:p.x,y:p.y,w});
    L.marker([la,lo],{interactive:false,keyboard:false,icon:L.divIcon({className:'lab',iconSize:[0,0],html:`<span class="town">${esc(n)}</span>`})}).addTo(towns);if(used.length>=16)break}}
/* "Laguna Beach" or "12 Main St, Austin, TX 78701" to a map position. Prefers a stated state, then California, then the biggest. */
function cityOf(t){const seg=String(t||'').split(',').map(x=>x.trim().toLowerCase().replace(/\s+\d{5}(-\d+)?$/,'')).filter(Boolean),st=(String(t).match(/\b[A-Z]{2}\b/g)||[]);
  const m=CITY.filter(c=>{const n=c[0].toLowerCase();return seg.some(x=>x===n||(x.startsWith(n+' ')&&/^[a-z]{2}$/.test(x.slice(n.length+1))))});
  const low=seg.map(x=>x.split(' ').at(-1).toUpperCase());return m.find(c=>st.includes(c[1])||(low.includes(c[1])&&c[1].length===2))||m.find(c=>c[1]==='CA')||m[0]}
function goTo(p){if(!map||!Number.isFinite(p.lat)||!Number.isFinite(p.lng))return;const far=map.distance(map.getCenter(),[p.lat,p.lng])>30000;if(far||map.getZoom()<10)map.setView([p.lat,p.lng],13,{animate:!far});else map.panTo([p.lat,p.lng])}
function fitAll(){const P=all().filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)).map(p=>[p.lat,p.lng]);P.length>1?map.fitBounds(P,{padding:[40,40],maxZoom:14}):map.fitBounds(HOME)}
function drawPins(){
  if(!map)return;layer.clearLayers();marks={};
  const q=S.q.toLowerCase(),hit=p=>!q||(p.name+' '+(p.addr||'')).toLowerCase().includes(q);
  const wideView=map.getZoom()<9.5;
  const L1=[...rated().map(p=>({p,k:'r',s:wideView?34:48})),...wants().map(p=>({p,k:'w',s:wideView?20:32})),...(wideView?[]:fresh()).map(p=>({p,k:'s',s:24})),...(S.finds||[]).filter(p=>!S.places[p.id]).map(p=>({p,k:'n',s:28}))]
    .filter(m=>Number.isFinite(m.p.lat)&&Number.isFinite(m.p.lng)&&(m.k==='n'||hit(m.p)));
  L1.forEach(m=>{m.o=map.project([m.p.lat,m.p.lng]);m.x=m.o.x;m.y=m.o.y});
  // Nudge overlapping eggs apart; a line shows each one's true spot.
  for(let n=0;n<80;n++)for(let i=0;i<L1.length;i++)for(let j=i+1;j<L1.length;j++){const a=L1[i],b=L1[j],g=(a.s+b.s)/2*.92;let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=g)continue;if(d<.5){dx=Math.cos(j);dy=Math.sin(j);d=1}const u=(g-d)/2/d,wa=2*b.s/(a.s+b.s),wb=2*a.s/(a.s+b.s);a.x-=dx*u*wa;a.y-=dy*u*wa;b.x+=dx*u*wb;b.y+=dy*u*wb}
  for(const m of L1.reverse()){const at=map.unproject([m.x,m.y]);
    if(Math.hypot(m.x-m.o.x,m.y-m.o.y)>7)L.polyline([[m.p.lat,m.p.lng],at],{color:'var(--ink)',weight:1.5,interactive:false}).addTo(layer);
    const sc=m.k==='r'?num(score(m.p.id),1):'';
    const k=L.marker(at,{icon:L.divIcon({className:'pin',iconSize:[m.s,m.s],html:m.k==='r'?FRIED+`<b>${sc}</b>`:WHOLE(m.k==='w'?'#ffc629':m.k==='n'?'#9fe0c4':undefined)}),zIndexOffset:m.k==='r'?1000:m.k==='w'?500:0,riseOnHover:true}).addTo(layer);
    const tip=document.createElement('span');tip.textContent=m.p.name;k.bindTooltip(tip,{direction:'top',offset:[0,-m.s/2]});
    k.on('click',()=>{if(!placing)openD(m.p.id)});const el=k.getElement();el.setAttribute('aria-label',m.p.name+(sc?', '+sc+' of 10':', not tried'));marks[m.p.id]=k}
}
const hot=(id,on)=>marks[id]?.getElement()?.classList.toggle('hot',on);

/* ---------- lists ---------- */
const bar=(c,l,v,m)=>`<div class="bar ${c}"><span>${esc(l)}</span><i style="--w:${(v/m*100).toFixed(1)}%"></i><b>${num(v)}</b></div>`;
const parts=r=>CATS.map(([k,l])=>`${l.toLowerCase()} ${num(r[k])}`).join(', ');
function rowRated(p){const has=W().filter(w=>revOf(p.id,w)),not=W().filter(w=>!revOf(p.id,w));
  return `<button class="row" data-open="${esc(p.id)}"><span class="egg">${FRIED}<span class="num">${num(score(p.id,S.sort)??score(p.id))}</span></span><h3>${esc(p.name)}</h3><span class="duo">${solo()?`<small>${parts(revOf(p.id,'a'))}</small>`:has.map(w=>bar(w.toUpperCase(),nm(w),total(revOf(p.id,w)),10)).join('')+(not.length?`<small>Still to score: ${esc(list(not.map(you)))}</small>`:'')}</span></button>`}
/* The reasons under a pick, in plain words. */
function because(x,who){const out=[];
  for(const w of who){if(x.each&&x.each[w]?.real)continue;const y=mind.why(w,x.id),c=w.toUpperCase(),n=who.length>1?you(w):'you';
    if(y.said.length)out.push(`<small class="hit ${c}">Matches ${esc(who.length>1?you(w):isYou(w)?'your quiz':you(w))}: ${esc(list(y.said.map(tagName)))}</small>`);
    if(y.learned.length)out.push(`<small class="hit ${c}">${esc(isYou(w)?'You score':nm(w)+' scores')} places with ${esc(list(y.learned.map(tagName)))} higher</small>`);
    if(y.watch.length)out.push(`<small>${who.length>1?esc(nm(w))+' may not love':'Watch for'}: ${esc(list(y.watch.map(tagName)))}</small>`)}
  for(const m of mind.why(who[0],x.id).mates)out.push(`<small class="hit ${m.who.toUpperCase()}">${esc(nm(m.who))} gave it ${num(m.score)}</small>`);
  return [...new Set(out)].join('<br>')}
const spotRow=(x,who)=>{const p=x.p,g=x.score;return `<button class="row" data-open="${esc(x.id)}"><span class="egg">${WHOLE(x.found?'#9fe0c4':x.saved?'#ffc629':undefined)}<span class="num">${g===null?'?':num(g,1)}</span></span><h3>${esc(p.name)}</h3><span><small>${[mi(x.miles),x.saved&&'on your list',p.r&&`Google ${p.r} (${p.n.toLocaleString()})`,p.rough&&'approximate pin',!Number.isFinite(p.lat)&&'no pin yet'].filter(Boolean).map(esc).join(' · ')}</small><br>${esc(p.why||'')}${who?'<br>'+because(x,who):''}</span></button>`};
const wantRow=p=>{const q={...spot(p.id),...p};return spotRow({id:p.id,p:q,score:guessAll(p.id),miles:away(q),saved:true})};
const chips=(set,cur,L)=>`<div class="chips">${L.map(([v,l])=>`<button data-set="${set}" data-v="${v}" aria-pressed="${cur===v}">${esc(l)}</button>`).join('')}</div>`;
function vRank(){
  if(!S.ready)return S.off?'<p class="empty">Your scores can\'t load in this view. Open the map while signed in to Claude, then reload.</p>':'<p class="empty">Getting your scores…</p>';
  if(S.sort!=='all'&&!W().includes(S.sort))S.sort='all';
  const R=rated().filter(p=>score(p.id,S.sort)!==null).sort((x,y)=>score(y.id,S.sort)-score(x.id,S.sort)||x.name.localeCompare(y.name)),V=wants();
  if(!rated().length&&!V.length)return `<div class="hello">${FRIED}<h2>Crack your first egg</h2><p>Score a place you already know, and your picks start learning what you like.</p><div class="chips"><button class="go" id="gonext">Find a place</button><button id="gotop">Take the taste quiz</button></div></div>`;
  return (solo()?'':chips('sort',S.sort,[['all','Everyone'],...W().map(w=>[w,nm(w)])]))+(R.length?R.map(rowRated).join(''):'<p class="empty">No eggs cracked yet. Tap a place on the map and score it.</p>')+(V.length?'<h2>Want to try</h2>'+V.map(wantRow).join(''):'')}

/* ---------- next up ---------- */
const MOOD=[['any','Anything'],['big','Big breakfast'],['quick','Quick coffee'],['sit','Sit and stay'],['treat','Something sweet'],['out','Outside']];
const trust=w=>{const P=mind.profile(w);return P.n>=8?`${own(w)} picks come from ${P.n} scores${P.quiz?' and the quiz':''}.`:P.n?`${own(w)} picks come from ${P.n} score${P.n>1?'s':''}${P.quiz?' and the quiz':''}. They sharpen with each one.`:P.quiz?`${own(w)} picks come from the quiz. Score a few places to sharpen them.`:`We don't know ${isYou(w)?'your':nm(w)+"'s"} taste yet, so these are first guesses.`};
function pickCard(x,tag,who){return `<article class="pick"><p class="tag">${tag}</p>${spotRow(x,who)}<div class="chips"><button data-nope="${esc(x.id)}">Not for ${who.length>1?'us':'me'}</button><a class="btn" href="${esc(link(x.p))}" target="_blank" rel="noopener">Open in Google Maps</a></div></article>`}
function vNext(){if(!S.ready)return vRank();const who=party(),L=mind.rank({who,mood:S.mood,loc:S.loc,radius:S.radius}),{best,wild,rest}=mind.choose(L,who);
  let h=`<div class="where"><p>Near <b>${esc(S.loc.label)}</b>${S.radius?`, within <b>${S.radius} mi</b>`:', any distance'}</p><button id="area">Change</button></div>`
   +`<h3 class="ask">What are you after?</h3>`+chips('mood',S.mood,MOOD)
   +(solo()?'':`<h3 class="ask">Who's coming?</h3><div class="chips">${W().map(w=>`<button class="${w.toUpperCase()} pp" data-with="${w}" aria-pressed="${who.includes(w)}">${esc(nm(w)==='You'?'Me':nm(w))}</button>`).join('')}</div>`);
  if(!best.length){const far=mind.rank({who,mood:S.mood,loc:S.loc}).filter(x=>x.miles!==null).sort((a,b)=>a.miles-b.miles)[0],r=far&&LOCAL.RADII.find(r=>r&&r>=far.miles);
    return h+`<div class="empty"><p>No suggestions here yet. ${far?`The closest is ${esc(far.p.name)}, ${Math.round(far.miles)} miles away.`:''} Our starter list covers the Costa Mesa area, and any place you add is picked from too.</p><div class="chips">${far?`<button class="go" data-rad="${r||0}">${r?`Look within ${r} mi`:'Look any distance'}</button>`:''}<button id="addq">Add a place near me</button></div></div>`}
  h+=pickCard(best[0],who.length>1?'Best for the table':'Best for you',who)+best.slice(1).map(x=>pickCard(x,'Also good',who)).join('')+(wild?pickCard(wild,'Something different',who):'');
  h+=`<p class="lead">${who.map(w=>esc(trust(w))).join(' ')}${who.length>1?' For a group, we skip places one of you would dislike.':''}</p><div class="chips"><button class="go" id="spin">Surprise me</button>${who.some(w=>!S.quiz[w]&&!person(w).link)?`<button data-quiz="${who.find(w=>!S.quiz[w]&&!person(w).link)}">Take the taste quiz</button>`:''}</div>`;
  if(rest.length)h+=`<h2>More nearby</h2>`+rest.slice(0,S.more).map(x=>spotRow(x)).join('')+(rest.length>S.more?`<div class="chips"><button id="more">Show ${rest.length-S.more} more</button></div>`:'');
  return h}

/* ---------- top 3 ---------- */
function vTop(){if(!S.ready)return vRank();const used=new Set(),P={},pool=Object.fromEntries(W().map(w=>[w,mind.rank({who:[w],loc:S.loc,radius:S.radius})]));W().forEach(w=>P[w]=[]);
  for(let i=0;i<3;i++)for(const w of W()){const x=mind.choose(pool[w].filter(x=>!used.has(x.id)),[w],1).best[0];if(x){used.add(x.id);P[w].push(x)}}
  return W().map(w=>{const R=rated().filter(p=>revOf(p.id,w)).sort((x,y)=>score(y.id,w)-score(x.id,w)||x.name.localeCompare(y.name)),top=R.slice(0,3),tie=R.slice(3).filter(p=>score(p.id,w)===score(top[2].id,w));
    return `<section class="best ${w.toUpperCase()}"><h2>${esc(own(w))} top 3</h2>`+(top.length?`<div class="pod">${top.map((p,i)=>`<button data-open="${esc(p.id)}"><span class="egg">${FRIED}<span class="num">${num(score(p.id,w))}</span></span><b>${i+1}. ${esc(p.name)}</b></button>`).join('')}</div>`+(tie.length?`<p class="lead">Also at ${num(score(top[2].id,w))}: ${tie.map(p=>esc(p.name)).join(', ')}</p>`:''):`<p class="empty">Nothing scored yet.</p>`)
      +`<div class="picks ${w.toUpperCase()}"><h3>Picked for ${esc(you(w))}</h3></div>${quizBox(w)}<p class="lead">${esc(trust(w))}</p>`+(P[w].length?P[w].map(x=>spotRow(x,[w])).join(''):`<p class="empty">No suggestions within ${S.radius} mi of ${esc(S.loc.label)}. Widen your area in Next up.</p>`)+'</section>'}).join('')}

/* ---------- taste ---------- */
function learned(w){const P=mind.profile(w),T=Object.keys(P.like).filter(t=>P.said[t]||P.shown[t]),row=(L,sign)=>L.sort((a,b)=>sign*(P.like[b]-P.like[a])).slice(0,6).map(t=>`<span class="tg">${esc(tagName(t))}<small>${P.said[t]&&P.shown[t]?'quiz and scores':P.said[t]?'quiz':'scores'}</small></span>`).join('');
  const up=T.filter(t=>P.like[t]>=.25),dn=T.filter(t=>P.like[t]<=-.25),miss=P.tested>=3?`Our guesses have been off by ${num(P.miss,1)} points on average, over ${P.tested} places.`:P.tested?`We've tested ${P.tested} guess${P.tested>1?'es':''} so far. After three you'll see how close we get.`:'Score a suggested place and we\'ll show how close our guess was.';
  return `<section class="${w.toUpperCase()}"><h3>What we've learned about ${esc(you(w))}</h3>${up.length?`<p class="lead">Goes up for</p><div class="tgs">${row(up,1)}</div>`:''}${dn.length?`<p class="lead">Goes down for</p><div class="tgs">${row(dn,-1)}</div>`:''}${up.length||dn.length?'':`<p class="lead">Nothing yet. Take the quiz or score a few places.</p>`}<p class="lead">${miss}</p></section>`}
function vTaste(){if(!S.ready)return vRank();const A=W().map(w=>[w,averages(w)]).filter(x=>x[1]),F=[],T=rated().map(p=>{const s=W().filter(w=>revOf(p.id,w)).map(w=>({w,s:total(revOf(p.id,w))})).sort((a,b)=>b.s-a.s);return{p,s,d:s.length>1?s[0].s-s.at(-1).s:0}}).filter(x=>x.s.length>1).sort((a,b)=>b.d-a.d);
  if(T.length>1){const x=T[0],y=T.at(-1);if(x.d)F.push(`<b>Biggest split:</b> ${esc(x.p.name)}. ${esc(nm(x.s[0].w))} gave it ${num(x.s[0].s)}, ${esc(you(x.s.at(-1).w))} gave it ${num(x.s.at(-1).s)}.`);
    F.push(`<b>Closest call:</b> ${esc(y.p.name)}, ${y.d?num(y.d)+' apart':'the same score'}.`);
    const G=W().map(w=>[w,Object.values(S.revs).filter(r=>r.who===w).map(total)]).filter(x=>x[1].length).map(([w,t])=>[w,mean(t)]).sort((a,b)=>b[1]-a[1]);
    F.push(G[0][1]===G.at(-1)[1]?`<b>Equally generous:</b> ${num(G[0][1])} on average.`:`<b>Easiest to please:</b> ${esc(nm(G[0][0]))}, averaging ${num(G[0][1])}.`)}
  const hid=Object.entries(S.nope).filter(([,x])=>x.why==='style'||x.why==='bad');
  return (A.length?`<div class="taste">${CATS.map(([k,l,m])=>`<div><h3>${l}, out of ${m}</h3>${A.map(([w,a])=>bar(w.toUpperCase(),nm(w),a[k],m)).join('')}</div>`).join('')}</div>`:'')+(F.length?`<div class="facts">${F.map(f=>`<p>${f}</p>`).join('')}</div>`:'')
   +`<div class="taste">${W().map(learned).join('')}</div>`+(hid.length?`<h2>Hidden places</h2><div class="old">${hid.map(([id,x])=>`<div><span>${esc(find(x.place)?.name||x.name)}<br><small>${x.why==='bad'?"Didn't like it":'Not the right kind of place'}</small></span><button data-back="${esc(id)}">Show again</button></div>`).join('')}</div>`:'')}

/* ---------- taste quiz ---------- */
const answers=w=>S.quiz[w]?.ans||null;
const label=(k,t)=>QUIZ.find(q=>q.k===k).o.find(o=>o[0]===t)?.[2]||'';
const picked=(w,k)=>(answers(w)?.[k]||[]).filter(t=>label(k,t));
function openQuiz(w){Q={w,i:0,ans:Object.fromEntries(QUIZ.map(q=>[q.k,[...picked(w,q.k)]]))};drawQuiz();if(!$('dlg').open)$('dlg').showModal()}
function drawQuiz(){const q=QUIZ[Q.i],a=Q.ans[q.k],last=Q.i===QUIZ.length-1;
  $('dlg').innerHTML=`<div class="dh"><div><p>${esc(own(Q.w))} taste quiz, ${Q.i+1} of ${QUIZ.length}</p><h2 id="dt" tabindex="-1">${esc(q.q)}</h2></div><button id="x">Close</button></div><div class="db ${Q.w.toUpperCase()}"><p class="meta">${q.max>1?'Pick one or two.':'Pick one.'}</p><div class="quiz">${q.o.map(([t,l])=>`<button data-ans="${t}" aria-pressed="${a.includes(t)}">${esc(l)}</button>`).join('')}</div><div class="act">${Q.i?'<button id="qback">Back</button>':''}<button class="go" id="qnext" ${a.length?'':'disabled'}>${last?'Save my taste':'Next'}</button></div></div>`}
async function quizClick(b){const q=QUIZ[Q.i];
  if(b.id==='x')return closeD();
  if(b.dataset.ans){const t=b.dataset.ans,one=['none','easy'];let a=Q.ans[q.k];
    if(a.includes(t))a=a.filter(x=>x!==t);else if(one.includes(t)||q.max===1)a=[t];else a=[...a.filter(x=>!one.includes(x)),t].slice(-q.max);
    Q.ans[q.k]=a;drawQuiz();$('dlg').querySelector(`[data-ans="${t}"]`).focus();return}
  if(b.id==='qback')Q.i--;
  else if(b.id==='qnext'){if(Q.i<QUIZ.length-1)Q.i++;else{b.disabled=true;const {w,ans}=Q;if(await save(()=>db.doc('quiz/'+w).set({who:w,ans,at:Date.now()}))){closeD();S.tab='next';S.with=solo()?null:[w];S.q=$('q').value='';render();$('out').scrollIntoView({block:'start'});toast(`Saved. ${own(w)} picks are updated.`)}else b.disabled=false;return}}
  drawQuiz();$('dlg').scrollTop=0;$('dt').focus()}
function quizBox(w){const far=person(w).link;if(!answers(w))return far?'':`<div class="qz"><p>Six quick questions about food, coffee, vibe and pastry make ${isYou(w)?'your':esc(nm(w))+"'s"} picks a lot better.</p><button class="go" data-quiz="${w}">Take the taste quiz</button></div>`;
  const L=['food','coffee','vibe','pastry'].flatMap(k=>picked(w,k).map(t=>label(k,t))),v=picked(w,'avoid').filter(t=>t!=='easy').map(t=>label('avoid',t)),m=picked(w,'most')[0];
  return `<div class="qz"><p><b>Likes:</b> ${esc(L.join(', '))}.${v.length?` <b>Avoids:</b> ${esc(v.join(', '))}.`:''}${m?` <b>Makes or breaks it:</b> ${esc(label('most',m))}.`:''}</p>${far?'':`<div class="chips"><button data-quiz="${w}">Retake quiz</button>${LOCAL.web?`<button data-more="${w}">Look online for ${esc(you(w))}</button>`:''}</div>`}</div>`}

function vSearch(){const q=S.q.toLowerCase(),h=p=>(p.name+' '+(p.addr||'')+' '+(p.why||'')).toLowerCase().includes(q);
  const r=rated().filter(h),w=wants().filter(h),s=fresh().filter(h),n=(S.finds||[]).filter(p=>!S.places[p.id]);
  return (r.length?'<h2>Scored</h2>'+r.map(rowRated).join(''):'')+(w.length?'<h2>Want to try</h2>'+w.map(wantRow).join(''):'')+(s.length?'<h2>Suggestions</h2>'+s.map(p=>spotRow({id:p.id,p,score:guessAll(p.id),miles:away(p)})).join(''):'')
   +(n.length?'<h2>Found online</h2>'+n.map(p=>spotRow({id:p.id,p,score:null,miles:away(p),found:true})).join(''):'')
   +(!r.length&&!w.length&&!s.length&&!n.length?`<p class="empty">Nothing on the map matches “${esc(S.q)}” yet.</p>`:'')
   +`<div class="chips" style="margin-top:16px"><button class="go" id="addq">Add “${esc(S.q)}”</button>${LOCAL.web?`<button id="online" ${S.busy?'disabled':''}>${S.busy?'Looking online…':'Look online'}</button>`:''}</div>`}
/* Only the private map can do this: Claude searches the web for places. */
async function online(){const q=S.q;S.busy=true;render();
  try{const r=await LOCAL.ask(`Search the web for real, currently open breakfast, brunch or coffee places that match this search: ${JSON.stringify(q)}. If the search names a city or area anywhere in the world, look there. Otherwise look in or near ${S.loc.set?S.loc.label:'Costa Mesa, California'}. Return only a JSON array of up to 4 objects with keys name, addr (street and city), lat, lng (your best estimate, numbers), why (one plain sentence under 25 words, in your own words, on what reviewers like or dislike), src (https URL of the page you used). Base lat and lng on coordinates the pages give, or on the street address. For places around Costa Mesa these known points help: ${SPOTS.map(s=>s.addr+' = '+s.lat+','+s.lng).join('; ')}. Skip these, which they already have: ${[...all(),...SPOTS].map(p=>p.name).join('; ')}, unless the search names one. Return [] if nothing real matches. Never invent a place.`);
    if(S.q===q){S.finds=(Array.isArray(r)?r:[]).filter(x=>x&&typeof x.name==='string').slice(0,4).map(x=>{const la=Number(x.lat),lo=Number(x.lng),ok=x.lat!=null&&x.lng!=null&&Math.abs(la)<=85&&Math.abs(lo)<=180&&(la||lo);let src;try{const u=new URL(x.src);if(u.protocol==='https:')src=u.href}catch{}
      return{id:newId(x.name),name:x.name.slice(0,80),addr:String(x.addr||'').slice(0,140),why:String(x.why||'').slice(0,240),src,...(ok?{lat:la,lng:lo,rough:true}:{})}});const f=S.finds.find(x=>x.rough);if(f)goTo(f);if(!S.finds.length)toast('Nothing found online. You can still add it yourself.')}
  }catch(e){console.error(e);toast(e?.code==='rate_limited'?'Too many searches just now. Try again in a bit.':"Couldn't search online. You can still add it yourself.")}
  S.busy=false;render()}
function render(){think();document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',!S.q&&b.dataset.tab===S.tab));people();
  $('out').innerHTML=S.q?vSearch():{rank:vRank,top:vTop,next:vNext,taste:vTaste}[S.tab]();drawPins()}

/* ---------- place sheet ---------- */
const STOOD=['burrito','eggs','sweet','latte','flavor','black','tea','patio','cozy','lively','calm','quirky','croissant','bakes','wait','noise','seats','price'];
const draft=(id,w)=>{const r=revOf(id,w);return r?{f:r.f,c:r.c,v:r.v,p:r.p,note:r.note||'',tags:[...(r.tags||[])]}:{f:null,c:null,v:null,p:null,note:'',tags:[]}};
function openD(id,edit){const p=id?{...(spot(id)||{}),...find(id)}:{name:edit||'',addr:''};D={id,p,w:S.me,d:draft(id,S.me),form:!id};drawD();if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0;if(id)goTo(p)}
function closeD(){$('dlg').close();D=null;Q=null}
function drawD(){const {p,d,w}=D,known=!!S.places[D.id],H=here();
  const url=link(p),far=D.id?away(p):null,head=`<div class="dh"><div><h2 id="dt">${D.form?(D.id?'Edit place':'Add a place'):esc(p.name)}</h2>${D.form?'':`<p>${esc(p.addr||'No address yet')}${far===null?'':' · '+mi(far)}<br><a href="${esc(url)}" target="_blank" rel="noopener">Open in Google Maps</a></p>`}</div><button id="x" aria-label="Close">Close</button></div>`;
  if(D.form){$('dlg').innerHTML=head+`<div class="db"><label>Name<input id="pn" value="${esc(p.name)}" maxlength="80"></label><label>Address<input id="pa" value="${esc(p.addr||'')}" maxlength="140"></label><label>Google Maps link, to set the pin<input id="pl" inputmode="url" placeholder="Paste the full link from your browser"></label><div class="act"><button id="ptap">${Number.isFinite(p.lat)?'Move the pin on the map':'Tap the map instead'}</button></div><p class="meta" id="pm">${Number.isFinite(p.lat)?'Pin is set.':'No pin yet. Without one it won\'t show up in nearby picks.'}</p><div class="act"><button class="go" id="psave">${D.id?'Save changes':'Save and score it'}</button>${known?'<button id="pdel">Remove place</button>':''}</div></div>`;return}
  const others=W().filter(x=>x!==w&&revOf(D.id,x)),done=[d.f,d.c,d.v,d.p].every(x=>x!==null),had=revOf(D.id,w);
  const opt=(k,m)=>m===3?[[1,'1 Meh'],[2,'2 Solid'],[3,'3 Great']]:[[0,'0 None'],[.5,'0.5 Okay'],[1,'1 Great']];
  const x=had?null:mind.predict(w,D.id),own1=[...mind.traits(D.id)],T=own1.length?own1:STOOD;
  $('dlg').innerHTML=head+`<div class="db ${w.toUpperCase()}">`
   +(p.why?`<p>${esc(p.why)}</p>`:'')+(p.r||p.hrs?`<p class="meta">${[p.r&&`Google ${p.r} from ${p.n.toLocaleString()} ratings`,p.hrs&&'usual hours '+p.hrs].filter(Boolean).map(esc).join(' · ')}</p>`:'')
   +(/^https:\/\/[^\s\/]+/.test(p.src||'')?`<p class="meta">Source: <a href="${esc(p.src)}" target="_blank" rel="noopener">${esc(new URL(p.src).hostname)}</a></p>`:'')
   +(x&&x.known?`<div class="guess"><span class="egg">${WHOLE()}<span class="num">${num(x.score,1)}</span></span><p><b>Our guess for ${esc(you(w))}</b><br>${because({id:D.id},[w])||'<small>No strong reasons yet. Score more places and this gets sharper.</small>'}</p></div>`:'')
   +(known&&had?'':`<div class="act">${known?'':'<button id="want">Save to want to try</button>'}${known||spot(D.id)?`<button data-nope="${esc(D.id)}">Not for ${isYou(w)?'me':esc(nm(w))}</button>`:''}</div>`)
   +(H.length>1?`<div class="pt">${H.map(x=>`<button class="${x.toUpperCase()}" data-rev="${x}" aria-pressed="${x===w}">${esc(nm(x)==='You'?'Me':nm(x))}${revOf(D.id,x)?' '+num(total(revOf(D.id,x))):''}</button>`).join('')}</div>`:'')
   +CATS.map(([k,l,m])=>`<fieldset class="seg"><legend>${l}</legend><div>${opt(k,m).map(([v,t])=>`<button data-k="${k}" data-v="${v}" aria-pressed="${d[k]===v}">${t}</button>`).join('')}</div></fieldset>`).join('')
   +`<fieldset class="seg"><legend>What stood out? <small>Optional, and it teaches your picks</small></legend><div class="wrap">${T.map(t=>`<button data-tag="${t}" aria-pressed="${d.tags.includes(t)}">${esc(tagName(t))}</button>`).join('')}</div></fieldset>`
   +`<label>Note<textarea id="note" rows="2" maxlength="600" placeholder="What did you order?">${esc(d.note)}</textarea></label>`
   +`<div class="tot"><span class="num">${done?num(total(d)):'–'}</span><span>out of 10${isYou(w)?'':' from '+esc(nm(w))}</span></div>`
   +`<div class="act"><button class="go" id="rsave" ${done?'':'disabled'}>${!done?'Score all four to save':had?'Update review':'Crack this egg'}</button></div>`
   +others.map(o=>{const r=revOf(D.id,o);return `<p class="quote"><b>${esc(nm(o))}: ${num(total(r))}</b>. ${parts(r)}.${r.note?' “'+esc(r.note)+'”':''}</p>`}).join('')
   +(past(D.id,w).length?`<div class="old"><h3>${esc(own(w))} earlier scores</h3>${past(D.id,w).map(h=>`<div><span><b>${num(total(h))}</b> ${h.at?esc(day(h.at)):'First review'}<br><small>${parts(h)}${h.note?'. “'+esc(h.note)+'”':''}</small></span><button data-old="${esc(h.id)}">Use again</button></div>`).join('')}</div>`:'')
   +(known?`<div class="act"><button id="pedit">Edit place</button>${had?`<button id="rdel">Delete ${isYou(w)?'my':esc(nm(w))+"'s"} review</button>`:''}</div>`:'')+'</div>'}
const keep=()=>{if(!D)return;if(D.form){if($('pn')){D.p.name=$('pn').value;D.p.addr=$('pa').value}}else if($('note'))D.d.note=$('note').value};
function redraw(sel){keep();const y=$('dlg').scrollTop;drawD();$('dlg').scrollTop=y;if(sel)$('dlg').querySelector(sel)?.focus({preventScroll:true})}
function endPlacing(){const me=placing==='me';placing=false;$('tap').hidden=true;if(me){D=null;return}drawD();$('dlg').showModal()}
const nopeFor=()=>D?.w||(party().includes(S.me)?S.me:party()[0]);
function askNope(id){const w=nopeFor();sheet(isYou(w)?'Not for you?':`Not for ${esc(nm(w))}?`,`<p>${esc(find(id).name)}</p><div class="quiz"><button data-why="style" data-id="${esc(id)}" data-w="${w}">Not my kind of place</button><button data-why="bad" data-id="${esc(id)}" data-w="${w}">Been there, didn't like it</button><button data-why="far" data-id="${esc(id)}" data-w="${w}">Too far</button><button data-why="today" data-id="${esc(id)}" data-w="${w}">Not today</button></div><p class="meta">The first two hide it and steer ${isYou(w)?'your':esc(nm(w))+"'s"} picks away from places like it. The others bring it back tomorrow.</p>`)}
async function doNope(id,why,w){const k='nope/'+id+'-'+w,t=new Date();t.setHours(24,0,0,0);closeD();
  if(await save(()=>db.doc(k).set({place:id,name:find(id).name,who:w,why,at:Date.now(),until:why==='far'||why==='today'?t.getTime():0})))toast({style:'Got it. Fewer places like that.',bad:'Got it. Fewer places like that.',far:"Got it. We'll stay closer.",today:"Okay, we'll ask again tomorrow."}[why],()=>save(()=>db.doc(k).delete()))}
$('tapx').onclick=endPlacing;
$('tapf').onsubmit=e=>{e.preventDefault();const c=cityOf($('city').value);if(c)map.setView([c[2],c[3]],13,{animate:false});else toast("Couldn't find that city. Try a bigger one nearby, or drag the map.");$('city').blur()};
$('fit').onclick=()=>map&&fitAll();
$('dlg').addEventListener('cancel',e=>{e.preventDefault();closeD()});
$('dlg').addEventListener('submit',async e=>{e.preventDefault();
  if(e.target.id==='lf')typeLoc();
  if(e.target.id==='mf'){const n=LOCAL.name($('mname').value);if(!n){$('mmsg').textContent='Type their name first.';return}if(!await save(()=>LOCAL.addPerson(n)))return;S.with=null;render();askMates(`${n} is in. ${HOUSE?'Tap':'Pass the phone and tap'} their name at the top to rate.`)}
  if(e.target.id==='cf'){let r;if(!await save(async()=>r=await LOCAL.addMate($('mcode').value)))return;if(r.error){$('mmsg').textContent=r.error;return}S.with=null;render();askMates(`${person(r.id).name} is ${r.isNew?'in':'up to date'}, with ${r.count} score${r.count===1?'':'s'}.`)}});
$('dlg').addEventListener('input',e=>{if(e.target.id!=='pl')return;const u=e.target.value;let t=u;try{t=decodeURIComponent(u)}catch{}
  const m=t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)||t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)||t.match(/(?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/)||t.match(/^\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)\s*$/);
  if(m){D.p.lat=+m[1];D.p.lng=+m[2];D.p.rough=false;$('pm').textContent='Pin is set from the link.'}
  else if(u)$('pm').textContent=/goo\.gl/.test(u)?"Short links don't show the location. Open it in a browser and copy the long link, or tap the map.":'No location in that link. Try the long link, or tap the map.'});
const tapMap=mode=>{placing=mode;$('dlg').close();$('tap').querySelector('span').textContent=mode==='me'?'Tap the map where you are':'Tap the map where the place is';$('tap').hidden=false;$('city').value='';$('mapbox').scrollIntoView({block:'start'})};
$('dlg').addEventListener('click',async e=>{
  if(e.target===$('dlg'))return closeD();
  const b=e.target.closest('button');if(!b||b.disabled||b.closest('form'))return;const i=b.id,s=b.dataset;
  if(i==='rgo')return doRestore();if(i==='gps')return gps();if(i==='ltap')return tapMap('me');
  if(s.rad!==undefined){setRad(+s.rad);$('dlg').querySelectorAll('[data-rad]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.rad===S.radius));return}
  if(i==='namego'){LOCAL.rename('a',$('myname').value);closeD();render();return}
  if(i==='hgo'){LOCAL.rename('a',$('myname').value);const c=$('lcity').value.trim();if(c&&c!==S.loc.label&&!await typeLoc())return;closeD();if(!rated().length)S.tab='next';render();return}
  if(i==='mycode'){const w=HOUSE?S.me:'a',n=Object.values(S.revs).filter(r=>r.who===w).length;if(!n&&!S.quiz[w]){$('mmsg').textContent='Score a place or take the quiz first, so there is something to send.';return}copyOut(LOCAL.myCode(w),'Copied. Paste it into a text to your yolkmate.','Copy your code');return}
  if(s.drop){const n=person(s.drop).name;let undo;b.disabled=true;if(!await save(async()=>undo=await LOCAL.removePerson(s.drop))){b.disabled=false;return}S.with=null;render();askMates();toast(n+' and their scores were removed',async()=>{await save(undo);render();if($('mname')||$('mcode'))askMates()});return}
  if(s.why)return doNope(s.id,s.why,s.w);if(s.nope)return askNope(s.nope);
  if(Q)return quizClick(b);keep();
  if(i==='x')return closeD();
  if(!D)return;
  if(s.rev){D.w=s.rev;D.d=draft(D.id,D.w);drawD();return}
  if(s.k){D.d[s.k]=+s.v;redraw(`[data-k="${s.k}"][data-v="${s.v}"]`);return}
  if(s.tag){const t=D.d.tags;D.d.tags=t.includes(s.tag)?t.filter(x=>x!==s.tag):[...t,s.tag].slice(-6);redraw(`[data-tag="${s.tag}"]`);return}
  if(s.old){const h=S.hist.find(x=>x.id===s.old);if(h){D.d={f:h.f,c:h.c,v:h.v,p:h.p,note:h.note||'',tags:D.d.tags};drawD();$('dlg').scrollTop=0;toast('Loaded. Save to bring it back.')}return}
  if(i==='pedit'){D.form=true;drawD();return}
  if(i==='ptap'){tapMap('place');if(Number.isFinite(D.p.lat))goTo(D.p);else{const c=cityOf(D.p.addr);if(c)map.setView([c[2],c[3]],13,{animate:false});else if(S.loc.set)map.setView([S.loc.lat,S.loc.lng],13,{animate:false})}return}
  if(i==='pdel')return removePlace(D.id);
  if(i==='want'){b.disabled=true;const n=D.p.name;if(await save(()=>putPlace(D.p))){closeD();toast(n+' is on your list')}else b.disabled=false;return}
  if(i==='psave'){D.p.name=D.p.name.trim();if(!D.p.name){$('pm').textContent='Give it a name first.';$('pn').focus();return}
    b.disabled=true;const isNew=!D.id,id=D.id||newId(D.p.name),p={...D.p,id};
    if(await save(()=>putPlace(p))){S.places[id]=clean(p);S.q=$('q').value='';render();openD(id);toast(isNew?'Added. Now score it.':'Saved')}else b.disabled=false;return}
  if(i==='rsave'){b.disabled=true;const {id,w,d,p}=D,had=revOf(id,w);let h=null;if(had&&same(had,{...d,note:d.note.trim()})){closeD();toast('Nothing changed');return}
    const x=had?null:mind.predict(w,id),guess=had?had.guess:x.known&&spot(id)?+x.score.toFixed(1):undefined,t=total(d);
    if(await save(async()=>{if(!S.places[id])await putPlace(p);if(had)h=await archive(had,'edited');await db.doc('reviews/'+id+'-'+w).set({place:id,who:w,f:d.f,c:d.c,v:d.v,p:d.p,note:d.note.trim(),tags:d.tags,guess,at:Date.now()})})){closeD();
      toast(had?'Review updated':`${nm(w)} gave ${p.name} ${num(t)}.${guess?` We guessed ${num(guess,1)}.`:''}`,had&&(()=>save(async()=>{await db.doc('reviews/'+id+'-'+w).set({...had});await db.doc('history/'+h).delete()})))}else b.disabled=false;return}
  if(i==='rdel'){const {id,w}=D,had=revOf(id,w);let h;if(await save(async()=>{h=await archive(had,'deleted');await db.doc('reviews/'+id+'-'+w).delete()})){closeD();toast('Review deleted. It stays under earlier scores.',()=>save(async()=>{await db.doc('reviews/'+id+'-'+w).set({...had});await db.doc('history/'+h).delete()}))}}
});
$('dlg').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='myname'){e.preventDefault();($('hgo')||$('namego')).click()}});

/* ---------- page events ---------- */
document.querySelector('.who').onclick=e=>{const b=e.target.closest('[data-who]');if(b){S.me=b.dataset.who;store(MEKEY,S.me);render()}};
document.querySelector('.tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){S.tab=b.dataset.tab;S.q=$('q').value='';S.finds=null;S.more=8;render()}};
$('q').oninput=e=>{S.q=e.target.value.trim();S.finds=null;render()};
$('add').onclick=()=>openD(null,S.q);
$('mates').onclick=()=>askMates();
if(HOUSE)$('bkup').onclick=backup;else{$('rename').onclick=askName;$('bkup').onclick=()=>copyOut(LOCAL.pack(),'Copied. Paste it into a note to keep it safe.','Copy my scores');$('rest').onclick=askRestore;$('wipe').onclick=erase}
$('out').onclick=e=>{const b=e.target.closest('button');if(!b)return;const s=b.dataset;
  if(s.open)openD(s.open);
  else if(b.id==='gonext'){S.tab='next';render()}else if(b.id==='gotop')openQuiz(S.me);
  else if(s.quiz)openQuiz(s.quiz);
  else if(s.more){const w=s.more,L=['food','coffee','vibe'].map(k=>picked(w,k)[0]&&label(k,picked(w,k)[0])).filter(Boolean);S.q=$('q').value=L.join(', ')+' in '+S.loc.label;S.finds=null;online();$('q').scrollIntoView({block:'start'})}
  else if(b.id==='online')online();
  else if(b.id==='area')askLoc();else if(s.rad!==undefined)setRad(+s.rad);
  else if(s.nope)askNope(s.nope);
  else if(s.back)save(()=>db.doc('nope/'+s.back).delete());
  else if(s.with){let a=party();a=a.includes(s.with)?a.filter(x=>x!==s.with):[...a,s.with];S.with=a.length?a:[s.with];S.more=8;render();$('out').querySelector(`[data-with="${s.with}"]`)?.focus({preventScroll:true})}
  else if(s.set){S[s.set]=s.v;S.more=8;render();$('out').querySelector(`[data-set="${s.set}"][data-v="${s.v}"]`)?.focus({preventScroll:true})}
  else if(b.id==='more'){S.more+=20;render()}
  else if(b.id==='addq')openD(null,S.q);else if(b.id==='spin')spin(b)};
for(const [t,on] of[['mouseover',true],['mouseout',false]])$('out').addEventListener(t,e=>{const r=e.target.closest('[data-open]');if(r)hot(r.dataset.open,on)});
async function spin(b){b.disabled=true;const pool=mind.rank({who:party(),mood:S.mood,loc:S.loc,radius:S.radius}).slice(0,8).map(x=>x.p),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;let last;if(!pool.length)return;
  $('mapbox').scrollIntoView({block:'nearest'});
  for(let i=0;i<(calm?1:14);i++){if(last)hot(last.id,false);let n;do n=pool[Math.floor(Math.random()*pool.length)];while(n===last&&pool.length>1);last=n;hot(n.id,true);b.textContent=n.name;await new Promise(r=>setTimeout(r,80+i*i*2))}
  await new Promise(r=>setTimeout(r,450));hot(last.id,false);b.textContent='Surprise me';b.disabled=false;if(!D)openD(last.id)}

/* ---------- start ---------- */
if(store(MEKEY)&&here().includes(store(MEKEY)))S.me=store(MEKEY);
const hotApi=window.claude?.hot;
hotApi?.snapshot?.(()=>{keep();return{tab:S.tab,q:S.q,D,Q,open:$('dlg').open||placing}});
drawArea();render();
const boot=d=>{if(d?.tab){S.tab=d.tab;S.q=$('q').value=d.q||'';render();if(d.open&&d.Q){Q=d.Q;drawQuiz();$('dlg').showModal()}else if(d.open&&d.D){D=d.D;drawD();$('dlg').showModal()}}};
hotApi?.ready?hotApi.ready(boot):boot(hotApi?.data);
db=LOCAL;LOCAL.onchange=()=>{reset();render()};$('nosave').hidden=LOCAL.ok;
{const got={};let wait=false;const soon=()=>{if(wait)return;wait=true;queueMicrotask(()=>{wait=false;if(got.places&&got.reviews){S.ready=true;S.off=false}render()})};
 const sub=(c,f)=>db.collection(c).onSnapshot(s=>{f(s.docs);got[c]=1;soon()});
 sub('places',D=>S.places=Object.fromEntries(D.map(d=>[d.id,{...d.data(),id:d.id}])));
 sub('reviews',D=>S.revs=Object.fromEntries(D.map(d=>[d.data().place+'-'+d.data().who,d.data()])));
 sub('quiz',D=>S.quiz=Object.fromEntries(D.map(d=>[d.id,d.data()])));
 sub('history',D=>S.hist=D.map(d=>({...d.data(),id:d.id})));
 sub('nope',D=>S.nope=Object.fromEntries(D.map(d=>[d.id,d.data()])))}
if(HOUSE){LOCAL.onpeople=()=>{people();render()};LOCAL.onweb=()=>{if(S.q||S.tab==='top')render()};LOCAL.onoff=()=>{if(!S.ready){S.off=true;render()}};LOCAL.start()}
else if(LOCAL.empty&&!$('dlg').open)hello();
}

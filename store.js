/* The rules every saved thing has to pass, shared by all versions of Yolkmates.
   STORE.make(back) adds the calls the app uses. "back" says where things are kept. */
const STORE=(()=>{
  const COLS=['places','reviews','quiz','history','nope'],IDS='abcdef',RADII=[1,3,5,10,25,0];
  const TAGSET=new Set(Object.values(TAGS).join(' ').split(' '));
  const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>'abcdefghijkmnpqrstuvwxyz23456789'[x%32]).join('');
  const blank=()=>({people:[{id:'a',uid:uid(),name:''}],prefs:{loc:null,radius:10},places:{},reviews:{},quiz:{},history:{},nope:{}});
  const isId=x=>typeof x==='string'&&/^[a-z0-9-]{1,140}$/.test(x);
  const str=(x,n)=>typeof x==='string'?x.slice(0,n):'';
  const n=x=>Number.isFinite(x)?x:0;
  const name=x=>str(x,40).replace(/'/g,'’').replace(/[<>&"`\\]/g,'').replace(/\s+/g,' ').trim().slice(0,12);
  const pts=(x,ok)=>ok.includes(x);
  const scores=r=>pts(r.f,[1,2,3])&&pts(r.c,[1,2,3])&&pts(r.v,[1,2,3])&&pts(r.p,[0,.5,1]);
  const at=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=85&&Math.abs(b)<=180;
  const tagList=t=>(Array.isArray(t)?t:[]).filter(x=>TAGSET.has(x)).slice(0,6);
  const page=u=>{try{const x=new URL(u);return x.protocol==='https:'?x.href.slice(0,400):''}catch{return ''}};
  const answersOf=a=>{const o={};for(const k of QUIZ){const ok=k.o.map(x=>x[0]);o[k.k]=(Array.isArray(a[k.k])?a[k.k]:[]).filter(t=>ok.includes(t)).slice(0,k.max)}return o};
  /* Rebuilds saved or pasted data field by field, so nothing unexpected gets in. */
  const rules={
    places:(p,id)=>{const o={id,name:str(p.name,80),addr:str(p.addr,140),added:n(p.added)};if(!o.name)return null;
      if(at(p.lat,p.lng)){o.lat=p.lat;o.lng=p.lng}
      if(typeof p.pid==='string'&&/^[\w-]{10,120}$/.test(p.pid))o.pid=p.pid;if(p.why)o.why=str(p.why,240);if(p.rough===true)o.rough=true;if(p.src&&page(p.src))o.src=page(p.src);return o},
    reviews:(r,id,who)=>{if(!who(r.who)||!isId(r.place)||!scores(r))return null;const o={place:r.place,who:r.who,f:r.f,c:r.c,v:r.v,p:r.p,note:str(r.note,600),at:n(r.at),tags:tagList(r.tags)};if(r.guess>=3&&r.guess<=10)o.guess=r.guess;return o},
    history:(r,id,who)=>who(r.who)&&isId(r.place)&&scores(r)?{place:r.place,name:str(r.name,80),who:r.who,f:r.f,c:r.c,v:r.v,p:r.p,note:str(r.note,600),at:n(r.at),until:n(r.until),why:str(r.why,20)}:null,
    quiz:(q,id,who)=>who(id)&&q.ans&&typeof q.ans==='object'?{who:id,ans:answersOf(q.ans),at:n(q.at)}:null,
    nope:(r,id,who)=>who(r.who)&&isId(r.place)&&['style','bad','far','today'].includes(r.why)?{place:r.place,name:str(r.name,80),who:r.who,why:r.why,at:n(r.at),until:n(r.until)}:null
  };
  const cleanPrefs=(raw,p={loc:null,radius:10})=>{const L=raw?.loc;if(L&&at(L.lat,L.lng))p.loc={lat:L.lat,lng:L.lng,label:str(L.label,40)};if(RADII.includes(raw?.radius))p.radius=raw.radius;return p};
  const cleanPerson=p=>{const o={id:p.id,uid:/^[a-z0-9]{10}$/.test(p.uid)?p.uid:uid(),name:name(p.name)};if(p.id!=='a'&&!o.name)o.name='Yolkmate';if(p.link===true&&p.id!=='a')o.link=true;return o};
  const isPersonId=x=>typeof x==='string'&&x.length===1&&IDS.includes(x);
  function tidy(raw){const d=blank();if(!raw||typeof raw!=='object')return d;
    let P=Array.isArray(raw.people)?raw.people:null;
    if(!P){/* first trial version: two fixed names */const N=raw.names&&typeof raw.names==='object'?raw.names:null,b=N||[raw.reviews,raw.quiz].some(c=>c&&typeof c==='object'&&Object.values(c).some(r=>r?.who==='b'));
      P=[{id:'a',name:N?.a||''}];if(b)P.push({id:'b',name:N?.b||'Toast'})}
    const seen=new Set(),out=[];for(const p of P){if(!p||!isPersonId(p.id)||seen.has(p.id))continue;seen.add(p.id);out.push(cleanPerson(p))}
    if(seen.has('a'))d.people=out.sort((x,y)=>x.id<y.id?-1:1);
    cleanPrefs(raw.prefs,d.prefs);
    const who=x=>d.people.some(p=>p.id===x);
    for(const c of COLS)for(const [id,v] of Object.entries(raw[c]&&typeof raw[c]==='object'?raw[c]:{}).slice(0,3000)){if(!isId(id)||!v||typeof v!=='object')continue;const o=rules[c](v,id,who);if(o)d[c][id]=o}
    return d}
  const enc=(tag,x)=>{let s='';for(const b of new TextEncoder().encode(JSON.stringify(x)))s+=String.fromCharCode(b);return tag+btoa(s)};
  /* Finds a code anywhere in the pasted text, even with words around it or line breaks inside it. */
  const dec=(tag,t)=>{t=String(t);if(t.length>4e6)return null;const i=t.indexOf(tag);if(i<0)return null;t=t.slice(i+tag.length).trimStart();
    for(const x of [t,t.replace(/\s+/g,'')])try{return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.match(/^[A-Za-z0-9+/]*={0,2}/)[0]),c=>c.charCodeAt(0))))}catch{}return null};
  const plain=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\b(the|cafe|coffee|shop|coffeeshop|bakery)\b/g,' ').replace(/\s+/g,' ').trim();

  /* back: d (the data), save(changes), and optional has(collection), person(p), dropPerson(id), prefs(). */
  function make(back){
    const d=()=>back.d,subs=[],ready=c=>!back.has||back.has(c);
    const isPerson=x=>d().people.some(p=>p.id===x);
    const docs=c=>({docs:Object.entries(d()[c]).map(([id,v])=>({id,data:()=>v}))});
    const fire=(...L)=>{for(const [k,f] of subs)if((!L.length||L.includes(k))&&ready(k))f(docs(k))};
    /* Shows a change at once, then saves it. If saving fails, the change is taken back. */
    async function commit(ops){const now=d(),was=ops.map(o=>now[o.c][o.id]),cols=[...new Set(ops.map(o=>o.c))];
      for(const o of ops)if(o.v)now[o.c][o.id]=o.v;else delete now[o.c][o.id];fire(...cols);
      try{await back.save(ops)}catch(e){ops.forEach((o,i)=>{if(was[i])d()[o.c][o.id]=was[i];else delete d()[o.c][o.id]});fire(...cols);throw e}}
    const api={RADII,name,rules,
      collection:c=>({onSnapshot:f=>{subs.push([c,f]);if(ready(c))queueMicrotask(()=>f(docs(c)))}}),
      doc:p=>{const [c,id]=p.split('/');return{
        set:async v=>{const o=isId(id)&&rules[c](v,id,isPerson);if(!o)throw Error('Refused '+p);await commit([{c,id,v:o}])},
        delete:()=>commit([{c,id}])}},
      fire,
      get people(){return d().people},get prefs(){return d().prefs},get ok(){return back.ok!==false},
      get empty(){return !COLS.some(c=>Object.keys(d()[c]).length)&&!d().people[0].name&&d().people.length===1&&!d().prefs.loc},
      setPrefs(p){Object.assign(d().prefs,p);back.prefs()},
      async rename(id,x){const p=d().people.find(p=>p.id===id);if(p){p.name=name(x)||(id==='a'?'':p.name);await back.person(p)}},
      async addPerson(x,extra){const id=[...IDS].find(i=>!isPerson(i)),nm=name(x);if(!id||!nm)return null;const p={id,uid:uid(),name:nm,...extra};d().people=[...d().people,p].sort((x,y)=>x.id<y.id?-1:1);
        try{await back.person(p)}catch(e){d().people=d().people.filter(q=>q!==p);throw e}return id},
      /* Takes someone off, and hands back a way to undo it. */
      async removePerson(id){const p=d().people.find(p=>p.id===id);if(!p||id==='a'||p.fixed)return null;
        const gone=[];for(const c of ['reviews','history','nope'])for(const [k,v] of Object.entries(d()[c]))if(v.who===id)gone.push({c,id:k,v});if(d().quiz[id])gone.push({c:'quiz',id,v:d().quiz[id]});
        await commit(gone.map(({c,id})=>({c,id})));d().people=d().people.filter(q=>q.id!==id);await back.dropPerson(id);
        return async()=>{if(isPerson(id))return;d().people=[...d().people,p].sort((x,y)=>x.id<y.id?-1:1);await back.person(p);await commit(gone)}},
      /* A code one person sends another: their own name, scores, notes and quiz, and nothing about anyone else. */
      myCode(w='a'){const D=d(),me=D.people.find(p=>p.id===w),R=Object.values(D.reviews).filter(r=>r.who===w),s={};for(const r of R){const p=D.places[r.place];if(p&&!SPOTS.some(x=>x.id===p.id))s[p.id]=p}
        return enc('YOLKMATE1:',{u:me.uid,n:me.name,q:D.quiz[w]?.ans,r:R.map(r=>[r.place,r.f,r.c,r.v,r.p,r.note,r.at,r.tags]),s})},
      async addMate(t){const m=dec('YOLKMATE1:',t);if(!m||typeof m!=='object'||!/^[a-z0-9]{10}$/.test(m.u)||!Array.isArray(m.r))return{error:"That isn't a full yolkmate code. Ask them to tap Copy my code and send it again."};
        const D=d();let p=D.people.find(p=>p.uid===m.u),isNew=!p;
        if(p&&!p.link)return{error:p.id==='a'?"That's your own code. Send it to them, then paste theirs here.":`That code belongs to ${p.name}, who already rates here.`};
        if(!p){const id=await api.addPerson(name(m.n)||'Yolkmate',{link:true,uid:m.u});if(!id)return{error:`You already have ${IDS.length-1} yolkmates. Remove one to add another.`};p=d().people.find(x=>x.id===id)}
        else if(name(m.n)&&name(m.n)!==p.name){p.name=name(m.n);await back.person(p)}
        const ops={},put=(c,id,v)=>ops[c+'/'+id]={c,id,v},has=id=>D.places[id]||ops['places/'+id]?.v;
        for(const [k,v] of Object.entries(D.reviews))if(v.who===p.id)put('reviews',k);
        const swap={};let count=0;
        for(const [id,x] of Object.entries(m.s&&typeof m.s==='object'?m.s:{}).slice(0,1000)){if(!isId(id)||!x||typeof x!=='object')continue;const o=rules.places(x,id);if(!o)continue;
          const twin=[...Object.values(D.places),...SPOTS].find(y=>y.id!==id&&plain(y.name)&&plain(y.name)===plain(o.name)&&(!at(y.lat,y.lng)||!at(o.lat,o.lng)||Math.hypot(y.lat-o.lat,(y.lng-o.lng)*.83)<.004));
          if(twin)swap[id]=twin.id;else if(!has(id))put('places',id,o)}
        for(const r of m.r.slice(0,1000)){if(!Array.isArray(r))continue;const id=swap[r[0]]||r[0];if(!isId(id))continue;
          const o=rules.reviews({place:id,who:p.id,f:r[1],c:r[2],v:r[3],p:r[4],note:r[5],at:r[6],tags:r[7]},'',isPerson);if(!o)continue;
          if(!has(id)){const s=SPOTS.find(x=>x.id===id),q=s&&rules.places({...s,added:Date.now()},id);if(!q)continue;put('places',id,q)}
          put('reviews',id+'-'+p.id,o);count++}
        if(m.q&&typeof m.q==='object')put('quiz',p.id,{who:p.id,ans:answersOf(m.q),at:Date.now()});
        await commit(Object.values(ops));return{id:p.id,isNew,count}},
      pack:()=>enc('YOLK1:',d()),
      unpack(t){const r=dec('YOLK1:',t);if(!r||typeof r!=='object'||!(r.people||r.names||r.places))return null;return tidy(r)},
      snap:()=>JSON.stringify(d())
    };
    return api}
  return{make,tidy,blank,rules,isId,isPersonId,cleanPrefs,cleanPerson,COLS};
})();

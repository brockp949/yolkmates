/* How Yolkmates picks a place. It all runs on the phone, from four things:
   1. Taste   what you said in the quiz, then what your scores show
   2. Right now   what you're after, where you are, how far you'll go
   3. Company   who's coming, so nobody ends up somewhere they'd dislike
   4. Feedback   every score and every "Not for me" changes the next pick */
const BRAIN=(()=>{
  const C=['f','c','v','p'],MAX={f:3,c:3,v:3,p:1},clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>sum(a)/a.length;
  /* The starter guesses run about a point high against real scores, so begin lower and let each person's scores correct it. */
  const HIGH={f:-.3,c:-.3,v:-.25,p:-.1},K={ridge:2.5};
  const total=r=>C.reduce((s,k)=>s+r[k],0);
  const miles=(a,b)=>{const r=Math.PI/180,h=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2;return 7917.5*Math.asin(Math.sqrt(h))};
  const MOODS={
    any:()=>0,
    big:(g,t)=>(g[0]/3-.6)*2+.35*['eggs','burrito','mexican','sweet'].filter(x=>t.has(x)).length,
    quick:(g,t)=>(g[1]/3-.6)*2.5-(t.has('wait')?1:0)+(t.has('seats')?.2:0),
    sit:(g,t)=>(g[2]/3-.6)*1.5+(t.has('calm')?.7:0)+(t.has('cozy')?.5:0)-(t.has('wait')?.6:0)-(t.has('noise')?.8:0)-(t.has('seats')?.9:0),
    treat:(g,t)=>g[3]*.9-.3+.35*['croissant','roll','bakes','tart','sweet'].filter(x=>t.has(x)).length,
    out:(g,t)=>t.has('patio')?1.5:-1.2};
  /* For places with no traits on file, read them out of the description. */
  const WORDS={burrito:/burrito/,eggs:/\beggs?\b|benedict|omelet/,sweet:/pancake|french toast|waffle/,mexican:/chilaquil|\btacos?\b/,sandwich:/sandwich|bagel/,light:/(?:^|(?:[^h]|[^c]h) )toasts?\b|quiche|granola|a[cç]a[ií]/,
    latte:/\blattes?\b|cappuccino|flat white/,flavor:/syrup|signature|seasonal|creative/,black:/espresso|pour.?over|roaster/,cold:/cold brew/,tea:/matcha|chai\b/,patio:/patio|garden|backyard|outdoor/,cozy:/cozy|intimate/,lively:/lively|busy|buzz/,calm:/calm|quiet|relaxed|plenty of seating|roomy/,quirky:/quirky|surf|plant|swing chair|hidden|playful/,
    croissant:/croissant/,roll:/cinnamon roll/,bakes:/muffin|cookie|loaves|biscuit/,tart:/\btarts?\b/,bread:/sourdough|fresh bread/,wait:/\blong (wait|line)|slow service|gets busy|\blines\b/,noise:/\bloud|noisy/,seats:/seating is limited|limited seating|space limited|few (seats|tables)/,price:/pricey|expensive/};
  const read=t=>{t=String(t||'').toLowerCase();return Object.keys(WORDS).filter(k=>WORDS[k].test(t))};
  function make({spots,tags,places,revs,quiz,nopes,people,now=Date.now()}){
    const spot=Object.fromEntries(spots.map(s=>[s.id,s])),R=Object.values(revs),byWho=w=>R.filter(r=>r.who===w),cache={};
    /* A place's traits: the ones on file, plus what people said stood out. */
    const traits=id=>new Set([...(tags[id]?tags[id].split(' '):read(places[id]?.why)),...R.filter(r=>r.place===id).flatMap(r=>r.tags||[])]);
    function profile(w){if(cache[w])return cache[w];const mine=byWho(w),n=mine.length,avg=(sum(mine.map(total))+14)/(n+2);
      const G=mine.filter(r=>spot[r.place]?.g),bias={};C.forEach((k,i)=>bias[k]=(sum(G.map(r=>r[k]-spot[r.place].g[i]))+HIGH[k]*3)/(G.length+3));
      const said={};
      const q=quiz[w]?.ans||{};for(const k of['food','coffee','vibe','pastry'])for(const t of q[k]||[])if(t!=='none')said[t]=1;for(const t of q.avoid||[])if(t!=='easy')said[t]=-1.2;
      /* What the scores say about each trait, beyond how good the place looked on paper.
         A small ridge regression: it starts from the quiz and only moves as far as the evidence goes. */
      const seen={},obs=[],see=(T,y,wt)=>{const z=1/Math.max(2,Math.sqrt(T.length));obs.push({T,z,y:y-sum(T.map(t=>(said[t]||0)*z)),wt});for(const t of T)seen[t]=(seen[t]||0)+1};
      for(const r of mine){const g=spot[r.place]?.g,T=[...traits(r.place)];if(!T.length)continue;see(T,total(r)-(g?sum(C.map((k,i)=>clamp(g[i]+bias[k],k==='p'?0:1,MAX[k]))):avg),1);
        for(const t of r.tags||[])obs.push({T:[t],z:1,y:(total(r)>=avg?.9:-.9)-(said[t]||0),wt:.6})}
      for(const x of nopes)if(x.who===w&&(x.why==='style'||x.why==='bad')){const T=[...traits(x.place)];if(T.length)see(T,x.why==='bad'?-2.5:-2,.7)}
      const names=[...new Set(obs.flatMap(o=>o.T))],at=Object.fromEntries(names.map((t,i)=>[t,i])),N=names.length,M=names.map((_,i)=>names.map((_,j)=>i===j?K.ridge:0)),Y=names.map(()=>0);
      for(const o of obs)for(const t of o.T){const i=at[t];Y[i]+=o.wt*o.z*o.y;for(const u of o.T)M[i][at[u]]+=o.wt*o.z*o.z}
      for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){const f=M[j][i]/M[i][i];if(f){for(let k=i;k<N;k++)M[j][k]-=f*M[i][k];Y[j]-=f*Y[i]}}
      const move=names.map(()=>0);for(let i=N-1;i>=0;i--)move[i]=(Y[i]-sum(names.map((_,k)=>k>i?M[i][k]*move[k]:0)))/M[i][i];
      const like={},shown={};for(const t of new Set([...Object.keys(said),...names])){const m=t in at?move[at[t]]:0,stood=mine.some(r=>(r.tags||[]).includes(t));shown[t]=(seen[t]||0)>=2||stood?m:0;like[t]=(said[t]||0)+m}
      const far=clamp(.7+.4*nopes.filter(x=>x.who===w&&x.why==='far').length,.7,2);
      const G2=mine.filter(r=>r.guess),miss=G2.length?mean(G2.map(r=>Math.abs(r.guess-total(r)))):null;
      return cache[w]={n,avg,bias,like,said,shown,far,most:q.most?.[0],quiz:!!quiz[w],miss,tested:G2.length}}
    /* Quiz answers a place has nothing for, such as no matcha for a matcha drinker. */
    const lacks=(w,T)=>['food','coffee','vibe','pastry'].filter(k=>{const a=(quiz[w]?.ans?.[k]||[]).filter(t=>t!=='none');return a.length&&!a.some(t=>T.has(t))}).length;
    /* How alike two people score: 1 is the same, 0 is far apart. */
    function alike(a,b){const A=Object.fromEntries(byWho(a).map(r=>[r.place,total(r)])),d=byWho(b).filter(r=>r.place in A).map(r=>Math.abs(total(r)-A[r.place]));return d.length>1?clamp(1-mean(d)/4,0,1):.4}
    /* The score this person would probably give. */
    function predict(w,id){const P=profile(w),g=spot[id]?.g,T=traits(id);let s,trust;
      const taste=T.size?clamp(sum([...T].map(t=>P.like[t]||0))/Math.max(2,Math.sqrt(T.size))-.3*lacks(w,T),-2.5,2.5):0;
      if(g){s=sum(C.map((k,i)=>clamp(g[i]+P.bias[k],k==='p'?0:1,MAX[k])))+taste;if(P.most){const i=C.indexOf(P.most);s+=(g[i]/MAX[P.most]-.75)*2}trust=2}else{s=P.avg+taste;trust=T.size?1:.5}
      const others=R.filter(r=>r.place===id&&r.who!==w);let top=s*trust,den=trust;for(const r of others){const a=alike(w,r.who);top+=a*(total(r)-profile(r.who).avg+P.avg);den+=a}
      return{score:clamp(top/den,3,10),known:!!g||!!others.length||T.size>0}}
    const blocked=(id,who)=>nopes.some(x=>x.place===id&&who.includes(x.who)&&(x.why==='style'||x.why==='bad'||x.until>now));
    function rank({who,mood='any',loc,radius=0}){
      const ids=new Set([...spots.map(s=>s.id),...Object.keys(places)]),out=[];
      for(const id of ids){const p={...(spot[id]||{}),...(places[id]||{})};if(blocked(id,who))continue;
        const each={};let open=0,known=false;for(const w of who){const r=revs[id+'-'+w];if(r)each[w]={score:total(r),real:true};else{const x=predict(w,id);each[w]=x;open++;known||=x.known}}
        if(!open||!known)continue;
        const mi=loc&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)?miles(loc,p):null;if(radius&&(mi===null||mi>radius))continue;
        const S=who.map(w=>each[w].score),score=mean(S),T=traits(id),g=p.g||[2,2,2,.5];
        const far=mean(who.map(w=>profile(w).far));
        out.push({id,p,miles:mi,each,score,tags:T,saved:!!places[id]&&!R.some(r=>r.place===id),
          rank:.65*score+.35*Math.min(...S)+clamp(MOODS[mood](g,T),-1.5,1.5)-(mi===null?0:far*Math.min(1.5,mi/(radius||10)))})}
      return out.sort((a,b)=>b.rank-a.rank||a.p.name.localeCompare(b.p.name))}
    const overlap=(a,b)=>{const i=[...a].filter(x=>b.has(x)).length,u=new Set([...a,...b]).size;return u?i/u:0};
    /* Best three that aren't all the same kind of place, then one that's a bit of a stretch. */
    function choose(list,who,n=3){const L=[...list],best=[];while(best.length<n&&L.length){L.sort((a,b)=>(b.rank-Math.max(0,...best.map(x=>overlap(x.tags,b.tags)))*1.2)-(a.rank-Math.max(0,...best.map(x=>overlap(x.tags,a.tags)))*1.2));best.push(L.shift())}
      const usual=t=>mean(who.map(w=>Math.max(0,profile(w).like[t]||0))),fam=x=>sum([...x.tags].map(usual))/Math.max(1,x.tags.size);
      const wild=L.filter(x=>x.score>=6.5&&x.tags.size>2).sort((a,b)=>(fam(a)+Math.max(0,...best.map(y=>overlap(y.tags,a.tags)))-a.score*.05)-(fam(b)+Math.max(0,...best.map(y=>overlap(y.tags,b.tags)))-b.score*.05))[0];
      return{best,wild,rest:L.filter(x=>x!==wild).sort((a,b)=>b.rank-a.rank)}}
    /* Why this place, for one person. */
    function why(w,id){const P=profile(w),T=[...traits(id)],by=f=>T.filter(f).sort((a,b)=>Math.abs(P.like[b])-Math.abs(P.like[a]));
      return{said:by(t=>P.said[t]>0).slice(0,3),learned:by(t=>!P.said[t]&&P.shown[t]>=.12).slice(0,2),watch:by(t=>P.like[t]<=-.35).slice(0,2),
        mates:R.filter(r=>r.place===id&&r.who!==w).map(r=>({who:r.who,score:total(r)}))}}
    return{profile,predict,rank,choose,why,traits,alike}}
  return{make,miles,total,MOODS:Object.keys(MOODS)}
})();
if(typeof module!=='undefined')module.exports=BRAIN;

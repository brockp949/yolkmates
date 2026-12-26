/* Where the public version keeps things: this browser, and nowhere else. */
const LOCAL=(()=>{
  const KEY='yolkmates-trial';
  const back={d:STORE.blank(),ok:true};
  const load=()=>{try{const s=localStorage.getItem(KEY);back.d=STORE.tidy(s?JSON.parse(s):null)}catch{back.d=STORE.blank()}};
  const keep=()=>{try{const s=JSON.stringify(back.d);localStorage.setItem(KEY,s);back.ok=localStorage.getItem(KEY)===s}catch{back.ok=false}};
  Object.assign(back,{save:async()=>keep(),person:async()=>keep(),dropPerson:async()=>keep(),prefs:keep});
  load();keep();
  const api=STORE.make(back);
  addEventListener('storage',e=>{if(e.key===KEY){load();api.fire();api.onchange?.()}});
  api.replace=x=>{back.d=x;keep();api.fire()};
  api.clear=()=>api.replace(STORE.blank());
  return api;
})();

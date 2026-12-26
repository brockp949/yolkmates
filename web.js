/* Website only: suggests the Home Screen on iPhones and iPads, where Safari may clear a site's data after a week without a visit. */
{const t=document.getElementById('tip'),K='ym-tip',ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 let seen=false;try{seen=!!localStorage.getItem(K)}catch{}
 if(t&&ios&&!navigator.standalone&&!seen)t.hidden=false;
 if(t)document.getElementById('tipx').onclick=()=>{t.hidden=true;try{localStorage.setItem(K,'1')}catch{}};
 if(!/Firefox/.test(navigator.userAgent))try{navigator.storage?.persist?.().catch(()=>{})}catch{}}

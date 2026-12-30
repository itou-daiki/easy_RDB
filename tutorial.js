'use strict';
if(new URLSearchParams(location.search).has('practice')){
 for(const link of document.querySelectorAll('#newPractice, .tutorial-footer a'))link.hidden=true;
 document.getElementById('returnNote').hidden=false;
 for(const back of document.querySelectorAll('#returnPractice, .tutorial-footer button')){
  back.hidden=false;
  back.onclick=()=>{window.close();back.textContent='元のタブに切り替えてください'};
 }
}
const links=[...document.querySelectorAll('.tutorial-nav a')];
let seen=new Set();
try {
 const saved=JSON.parse(localStorage.getItem('tutorial_progress'));
 if(Array.isArray(saved)) seen=new Set(saved.filter(x=>links.some(a=>a.dataset.section===x)));
} catch {}
function select(){
 const active=links.find(a=>a.hash===location.hash)||links[0];
 seen.add(active.dataset.section);
 for(const link of links){
  const current=active===link;
  link.classList.toggle('active',current);
  link.setAttribute('aria-current',current?'page':'false');
  document.getElementById(link.dataset.section).classList.toggle('active',current);
 }
 const percent=Math.round(100*seen.size/links.length)+'%';
 document.getElementById('progress-fill').style.width=percent;
 document.getElementById('progress-percentage').textContent=percent;
 try {localStorage.setItem('tutorial_progress',JSON.stringify([...seen]))}catch{}
 if(location.hash)document.getElementById(active.dataset.section).scrollIntoView();
}
for(const pre of document.querySelectorAll('pre')){
 const copy=document.createElement('button');
 copy.textContent='コピー';
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(pre.textContent);copy.textContent='コピーしました'}catch{copy.textContent='コードを選んでコピーしてください'}
 };
 const bar=document.createElement('div');bar.className='tools';bar.append(copy);
 const lines=pre.textContent.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(s=>s&&!/table_name|\.\.\.|column1/.test(s)&&/^\s*(?:SELECT|INSERT|UPDATE|DELETE)\b/im.test(s));
 lines.forEach((s,i)=>{
  const a=document.createElement('a');a.href='index.html?sql='+encodeURIComponent(s+';')+'&lesson';a.textContent=lines.length>1?`${i+1}文目を試す ↗`:'実習で試す ↗';
  a.target='_blank';a.rel='noopener';
  bar.append(a);
 });
 pre.after(bar);
}
window.addEventListener('hashchange',select);
select();

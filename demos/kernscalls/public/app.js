const episodes = [
[7,"The Final Episode","8otv_bySucw",[]],
[6,"MLB Awards, Luka MVP Season, and NFL Trade Deadline","_hjty9FjsNo",["MLB","NBA","NFL"]],
[5,"MLB Awards, CFB Underdogs, and NBA Standouts","e6JTmcxO4cI",["MLB","CFB","NBA"]],
[4,"Sports Advertisements, Gamblings Deals, and World Series Champion","ajeWIAri81M",["MLB"]],
[3,"Start of the NBA Season, College Sports Rant, and World Series Preview","QpUsGQVUuAA",["NBA","MLB"]],
[2,"Dodgers Still the Favorite?, Malaysian Grand Prix, and Top Teams in the NFL","ZGy_HX4EAM8",["MLB","F1","NFL","CFB"]],
[1,"MLB Playoff Prediction, CFB AP Poll, and NFL Sunday Recap","e9Cd3l_IiCg",["MLB","CFB","NFL"]]
];
const cards = episodes.map(([n,title,id,sports])=>{
 const a=document.createElement('article');a.className='card';
 const p=document.createElement('p');p.textContent='EP. '+String(n).padStart(2)+(sports.length?' / '+sports.join(' · '):' / SERIES FINALE');
 const h=document.createElement('h3');h.textContent=title;
 const l=document.createElement('a');l.href='https://www.youtube.com/watch?v='+id;l.textContent='Watch episode';l.setAttribute('aria-label','Watch episode '+n+': '+title);
 a.append(p,h,l);document.querySelector('#grid').append(a);return [a,sports];
});
const filters=[...document.querySelectorAll('[data-sport]')];
filters.forEach(b=>b.addEventListener('click',()=>{
 filters.forEach(x=>x.setAttribute('aria-pressed',x===b));
 let count=0;cards.forEach(([a,s])=>{a.hidden=b.dataset.sport!=='All'&&!s.includes(b.dataset.sport);if(!a.hidden)count++;});
 document.querySelector('#results').textContent=count+' episode'+(count===1?'':'s')+' shown.';
}));
const choices=[...document.querySelectorAll('.choices button')];
function pick(b){choices.forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelector('#pick').textContent='Your call: '+b.textContent+'. Saved only on this device.';}
choices.forEach(b=>b.addEventListener('click',()=>{pick(b);try{localStorage.setItem('kc-first-segment',b.textContent);}catch{document.querySelector('#pick').textContent='Your call: '+b.textContent+'.';}}));
try{const b=choices.find(x=>x.textContent===localStorage.getItem('kc-first-segment'));if(b)pick(b);}catch{}

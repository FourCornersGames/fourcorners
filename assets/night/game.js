/* Game pages, night design. Everything is readable without this file. */
{
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)],root=document.documentElement,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const dev=$('.dev'),shots=[...dev.children],steps=$$('.step'),pin=$('.pin');
// arriving from the home page: the scripts in the page put the screen where the flight ended, and it settles into place from there
const flew=root.classList.contains('arrive'),show=i=>shots.forEach((m,k)=>m.classList.toggle('on',k==i));
const heroN=+dev.dataset.hero;let slide=flew?(+root.dataset.shot||0)%heroN:0,at=-1;show(slide);
if(flew){const from=dev.style.transform;dev.style.transform='';const to=getComputedStyle(dev).transform;dev.style.transform=from;
 const go=()=>{dev.style.transform='';dev.animate([{transform:from},{transform:to}],{duration:1050,easing:'cubic-bezier(.5,0,.1,1)'}).finished.then(()=>root.classList.remove('arrive'));
  for(const e of[$('.hero'),$('header')])e.animate([{opacity:0},{opacity:1}],{duration:600,delay:560,fill:'both'}).finished.then(a=>{root.classList.contains('arrive')?setTimeout(()=>a.cancel(),700):a.cancel()})};
 // two frames, so the page is on screen before anything moves
 requestAnimationFrame(()=>requestAnimationFrame(go))}
// the logo goes back the way you came when it can: the home page is still there, at the same corner
const depth=history.length;if(flew)$('.logo').addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button||history.length!=depth||location.hash)return;e.preventDefault();history.back()});
// the pinned screen follows the words (same test as in game.css)
const tall=matchMedia('(max-width:860px) and (min-height:480px)');
function scroll(){const wide=!tall.matches;root.style.setProperty('--s',Math.min(1,scrollY/innerHeight/.95));$('header').classList.toggle('flat',scrollY>innerHeight*(wide?3.6:.5));
 let n=-1;steps.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<innerHeight*.55)n=k});
 if(n!=at){at=n;if(wide)show(n<0?slide:heroN+n);steps.forEach((s,k)=>s.classList.toggle('on',k==n))}}
if(still)root.style.setProperty('--s',0);
addEventListener('scroll',scroll,{passive:true});addEventListener('resize',()=>{at=-2;scroll()});scroll();
if(!still)setInterval(()=>{if(at<0||tall.matches){slide=(slide+1)%heroN;show(slide)}},4500);
// sections rise as they arrive
root.classList.add('js');const io=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});$$('.up').forEach(e=>io.observe(e));
// screenshots: buttons and arrow keys
const reel=$('.reel'),go=d=>reel.scrollBy({left:d*(reel.children[0].offsetWidth+28),behavior:still?'auto':'smooth'});
$$('.reelnav button').forEach((b,i)=>b.addEventListener('click',()=>go(i?1:-1)));
reel.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();go(d)}});
}

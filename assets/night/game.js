/* Game pages, night design. Everything is readable without this file. */
{
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)],root=document.documentElement,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const dev=$('.dev'),shots=[...dev.children],steps=$$('.step'),pin=$('.pin');
// arriving: the gameplay you flew into fills the view, then pulls back into its screen
let first=0;try{first=+sessionStorage.getItem('fc-shot')||0;sessionStorage.removeItem('fc-shot')}catch(e){}
const show=i=>shots.forEach((m,k)=>m.classList.toggle('on',k==i));
const heroN=+dev.dataset.hero;let slide=first%heroN,at=-1;show(slide);
function land(){if(still||scrollY>20)return;const r=dev.getBoundingClientRect(),s=Math.max(innerWidth/r.width,innerHeight/r.height)*1.12;
 dev.animate([{transform:`translate(${innerWidth/2-r.left-r.width/2}px,${innerHeight/2-r.top-r.height/2}px) scale(${s})`,filter:'brightness(.12)'},{filter:'brightness(1)',offset:.35},{transform:getComputedStyle(dev).transform,filter:'brightness(1)'}],{duration:1250,easing:'cubic-bezier(.45,0,.12,1)'});
 pin.style.zIndex=4;setTimeout(()=>pin.style.zIndex='',1250);
 for(const e of[$('.hero'),$('header')])e.animate([{opacity:0},{opacity:0,offset:.62},{opacity:1}],{duration:1650})}
const ready=shots[slide].decode?shots[slide].decode().catch(()=>{}):Promise.resolve();ready.then(land);
// the pinned screen follows the words
function scroll(){const wide=innerWidth>860;root.style.setProperty('--s',Math.min(1,scrollY/innerHeight/.95));$('header').classList.toggle('flat',scrollY>innerHeight*(wide?3.6:.5));
 let n=-1;steps.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<innerHeight*.55)n=k});
 if(n!=at){at=n;if(wide)show(n<0?slide:heroN+n);steps.forEach((s,k)=>s.classList.toggle('on',k==n))}}
if(still)root.style.setProperty('--s',0);
addEventListener('scroll',scroll,{passive:true});addEventListener('resize',()=>{at=-2;scroll()});scroll();
if(!still)setInterval(()=>{if(at<0||innerWidth<=860){slide=(slide+1)%heroN;show(slide)}},4500);
// sections rise as they arrive
root.classList.add('js');const io=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});$$('.up').forEach(e=>io.observe(e));
// screenshots: buttons and arrow keys
const reel=$('.reel'),go=d=>reel.scrollBy({left:d*(reel.children[0].offsetWidth+28),behavior:still?'auto':'smooth'});
$$('.reelnav button').forEach((b,i)=>b.addEventListener('click',()=>go(i?1:-1)));
reel.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();go(d)}});
}

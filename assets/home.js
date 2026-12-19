/* Home page: header shade on scroll, hero drift paused off screen, and a
   fade-in fallback. The scroll motion itself is CSS (assets/home.css).
   The page is fully visible without this file. */
(function () {
	var de = document.documentElement;
	de.classList.add("js");
	var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
	var sda = window.CSS && CSS.supports("animation-timeline: view()") && !reduce;
	if (sda) de.classList.add("sda");
	var top = document.querySelector(".top"), on = null;
	function hdr() { var s = scrollY > 40; if (s !== on) { on = s; if (top) top.classList.toggle("scrolled", s); } }
	addEventListener("scroll", hdr, { passive: true });
	hdr();
	var hero = document.querySelector(".hero-bold");
	if (!("IntersectionObserver" in window)) {
		[].forEach.call(document.querySelectorAll(".reveal"), function (e) { e.classList.add("in"); });
		if (top) top.classList.add("named");
		return;
	}
	if (hero) new IntersectionObserver(function (es) { hero.classList.toggle("paused", !es[0].isIntersecting); }).observe(hero);
	// The hero heading and the footer both show the studio name: show the name
	// in the bar only between them, so it is never on screen twice.
	var h1 = document.querySelector(".hero-bold h1"), foot = document.querySelector("footer.site .brand");
	var past = false, low = false;
	function named() { top.classList.toggle("named", past && !low); }
	var below = { rootMargin: "-" + (top ? top.offsetHeight : 0) + "px 0px 0px 0px" };
	if (h1 && top) new IntersectionObserver(function (es) {
		past = !es[0].isIntersecting && es[0].boundingClientRect.top < 0;
		named();
	}, below).observe(h1);
	if (foot && top) new IntersectionObserver(function (es) {
		low = es[0].isIntersecting || es[0].boundingClientRect.top < 0;
		named();
	}, below).observe(foot);
	// The hero drift is very slow, so pausing it while the page scrolls is not
	// visible, and it frees the browser to draw the scroll.
	var mv = false, t = 0;
	if (hero) addEventListener("scroll", function () {
		if (!mv) { mv = true; hero.classList.add("moving"); }
		clearTimeout(t);
		t = setTimeout(function () { mv = false; hero.classList.remove("moving"); }, 180);
	}, { passive: true });
	if (sda) return;
	var io = new IntersectionObserver(function (es) {
		es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
	}, { threshold: 0.15 });
	[].forEach.call(document.querySelectorAll(".reveal"), function (e) { io.observe(e); });
})();

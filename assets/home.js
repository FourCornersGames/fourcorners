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
	// The hero heading is the studio name: show the name in the bar only once the heading is out of sight.
	var h1 = document.querySelector(".hero-bold h1");
	if (h1 && top) new IntersectionObserver(function (es) {
		top.classList.toggle("named", !es[0].isIntersecting && es[0].boundingClientRect.top < 0);
	}, { rootMargin: "-" + top.offsetHeight + "px 0px 0px 0px" }).observe(h1);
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

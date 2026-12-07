/* Home page effects: scroll reveal, light parallax, header fade-in.
   The page is fully visible without this file. */
(function () {
	var de = document.documentElement;
	de.classList.add("js");
	var rm = matchMedia("(prefers-reduced-motion: reduce)").matches && !/[?&]motion=1/.test(location.search);
	if (rm) de.classList.add("rm");
	var top = document.querySelector(".top");
	function hdr() { if (top) top.classList.toggle("scrolled", scrollY > 40); }
	addEventListener("scroll", hdr, { passive: true });
	hdr();
	var rev = [].slice.call(document.querySelectorAll(".reveal"));
	if (!("IntersectionObserver" in window)) {
		rev.forEach(function (e) { e.classList.add("in"); });
	} else {
		var io = new IntersectionObserver(function (es) {
			es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
		}, { threshold: 0.15 });
		rev.forEach(function (e) { io.observe(e); });
	}
	var hero = document.querySelector(".hero-bold");
	if (hero && "IntersectionObserver" in window) {
		new IntersectionObserver(function (es) { hero.classList.toggle("paused", !es[0].isIntersecting); }).observe(hero);
	}
	if (rm) return;
	var pars = [].slice.call(document.querySelectorAll("[data-par]"));
	var tilts = [].slice.call(document.querySelectorAll(".tilt"));
	var tick = false;
	function frame() {
		tick = false;
		var vh = innerHeight;
		pars.forEach(function (e) {
			var r = e.parentElement.getBoundingClientRect();
			if (r.bottom < -200 || r.top > vh + 200) return;
			e.style.setProperty("--ty", ((r.top + r.height / 2 - vh / 2) * parseFloat(e.dataset.par)).toFixed(1) + "px");
		});
		tilts.forEach(function (e) {
			var r = e.getBoundingClientRect(), c = (r.top + r.height / 2 - vh / 2) / vh, f = e.closest(".flip") ? -1 : 1;
			e.style.setProperty("--rx", (c * -6).toFixed(2) + "deg");
			e.style.setProperty("--ry", (f * (-8 + c * 5)).toFixed(2) + "deg");
		});
	}
	function req() { if (!tick) { tick = true; requestAnimationFrame(frame); } }
	addEventListener("scroll", req, { passive: true });
	addEventListener("resize", req);
	frame();
})();

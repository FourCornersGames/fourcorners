/* Rail arrows. The page works without this file. */
document.documentElement.classList.add("js");
document.querySelectorAll(".rail-wrap").forEach(function (w) {
	var r = w.querySelector(".rail"), b = w.querySelectorAll(".rail-btn");
	if (!r) return;
	var m = matchMedia("(prefers-reduced-motion: reduce)");
	function upd() {
		b.forEach(function (x) {
			var d = +x.dataset.dir;
			x.disabled = d < 0 ? r.scrollLeft < 4 : r.scrollLeft + r.clientWidth > r.scrollWidth - 4;
		});
	}
	b.forEach(function (x) {
		x.addEventListener("click", function () {
			r.scrollBy({ left: +x.dataset.dir * r.clientWidth * 0.8, behavior: m.matches ? "auto" : "smooth" });
		});
	});
	r.addEventListener("scroll", upd, { passive: true });
	addEventListener("resize", upd);
	upd();
});

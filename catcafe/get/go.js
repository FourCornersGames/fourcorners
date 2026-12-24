/* Whiskers Cafe smart link: /catcafe/get/ and /fr/catcafe/get/.
   Sends Android to Google Play, iPhone and iPad to the App Store, and
   everything else to the Whiskers Cafe page. Campaign name: ?c=<name>
   ([a-z0-9-], default "link"). It goes only into the store links, so each
   store's own report shows it. No cookies, no storage, no requests.
   The page works without this file: it shows both store badges. */
(function () {
	// App Store Connect provider token (pt=), one for the whole studio
	// account. From Analytics > Acquisition > Campaigns > "Generate a
	// campaign link". Not secret: it is in every public campaign link.
	var PROVIDER_TOKEN = "129794356";

	var fr = document.documentElement.lang === "fr";
	var m = /[?&]c=([a-z0-9-]{1,40})(?:&|$)/.exec(location.search);
	var c = m ? m[1] : "link";

	var play = "https://play.google.com/store/apps/details?id=ca.fourcornersgames.catcafe" +
		(fr ? "&hl=fr_CA" : "") +
		"&referrer=" + encodeURIComponent("utm_source=studio-link&utm_medium=link&utm_campaign=" + c);
	var q = [];
	if (fr) q.push("l=fr-CA");
	if (PROVIDER_TOKEN) q.push("pt=" + PROVIDER_TOKEN, "ct=" + c, "mt=8");
	var apple = "https://apps.apple.com/ca/app/whiskers-cafe/id6834547266" + (q.length ? "?" + q.join("&") : "");

	var ua = navigator.userAgent;
	var ios = /iPhone|iPad|iPod/.test(ua) ||
		(/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPadOS 13+ says "Macintosh"
	var dest = /Android/i.test(ua) ? play : ios ? apple : (fr ? "/fr/catcafe/" : "/catcafe/");

	// Tag the fallback badges too, in case the redirect is slow or blocked.
	document.addEventListener("DOMContentLoaded", function () {
		var p = document.getElementById("get-play"), a = document.getElementById("get-apple");
		if (p) p.href = play;
		if (a) a.href = apple;
	});
	location.replace(dest);
})();

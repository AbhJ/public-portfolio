/* ==========================================================================
   MEDIA VIEWER — Interests tiles (Strength Training, Travel, Motorcycling).
   Each tile opens an accessible gallery of photos (and, for Motorcycling, a
   video that starts playing muted, with visible Pause/Play and Unmute/Mute
   buttons). The tile's Expand button opens its own photo full size.

   Accessibility:
     • A real <dialog>-pattern: role=dialog, aria-modal, labelled by the
       title, described by the current caption. The rest of the page is made
       `inert` while it is open, so neither Tab nor a screen reader's virtual
       cursor can wander behind it.
     • Focus moves to Close on open, Tab / Shift+Tab are trapped, and focus
       returns to the tile that opened it when it closes.
     • Escape closes; ← / → (and Home / End) change photos; the "Photo N of M"
       counter is a polite live region so the change is announced.
     • Every control has a name, and the play/mute buttons say what they will
       do next ("Unmute video" → "Mute video").
   Formats: JPEG photos and H.264/AAC MP4 video, which every current browser
   plays (Chrome, Safari incl. iOS, Firefox, Edge, Samsung Internet).
   ========================================================================== */
(function () {
	"use strict";

	// Each gallery starts with the full-size version of its tile photo; both
	// the tile and its Expand button open at that first item. An item is a photo { src, alt } or a video
	// { video: { src, type, poster, label, caption } }.
	var GALLERIES = {
		strength: {
			title: "Strength Training",
			items: [
				{ src: "assets/life/strength-cover.jpg", alt: "Me from behind in black and white, arms flexed in front of a dumbbell rack and gym mirror" },
				{ src: "assets/life/strength-1.jpg", alt: "My gym mirror selfie in a green sleeveless hoodie, leaning on a dumbbell rack" },
				{ src: "assets/life/strength-3.jpg", alt: "Me at the gym in black and white, standing with both hands behind my head" },
				{ src: "assets/life/strength-4.jpg", alt: "My mirror selfie at a preacher-curl bench in the gym" },
				{ src: "assets/life/strength-5.jpg", alt: "Me standing with my arms spread wide in a black sleeveless hoodie and olive cargo joggers, in front of a gym window with kettlebells on the ledge" }
			]
		},
		travel: {
			title: "Travel",
			items: [
				{ src: "assets/life/travel-cover.jpg", alt: "Me at sunset on a beach, silhouetted against a football goal with a friend sitting on top of it" },
				{ src: "assets/travel.jpg", alt: "Me kneeling on the railway tracks of a narrow street lined with lantern-lit cafés" },
				{ src: "assets/life/travel-2.jpg", alt: "Me walking out of the sea on a beach in a blue-and-white floral shirt" },
				{ src: "assets/life/travel-3.jpg", alt: "Me standing on a beach at dusk, looking out to sea under a heavy cloudy sky" },
				{ src: "assets/life/travel-4.jpg", alt: "Me in a checked shirt and sunglasses pointing over my shoulder at a golden footbridge held up by two giant stone hands, high in green hills" },
				{ video: {
					src: "assets/life/travel-waterfall.mp4",
					type: "video/mp4",
					poster: "assets/life/travel-waterfall-poster.jpg",
					label: "Waterfall video",
					caption: "Me in front of a huge misty waterfall in green hills, throwing my arms out, then smiling and folding my arms."
				} },
				{ src: "assets/life/travel-5.jpg", alt: "Me in a checked shirt and sunglasses at a seaside dinner table at night, with dessert and a drink, waves behind me" }
			]
		},
		riding: {
			title: "Motorcycling",
			items: [
				{ src: "assets/life/riding-cover.jpg", alt: "Me standing behind my black BMW sports motorcycle at a hilltop viewpoint" },
				{ video: {
					src: "assets/life/ride.mp4",
					type: "video/mp4",
					poster: "assets/life/ride-poster.jpg",
					label: "Ride video",
					caption: "Me riding my motorcycle around a bend on a winding road through green forest. No speech, just engine sound."
				} },
				{ src: "assets/life/riding-2.jpg", alt: "Me waving from a grassy bank above my BMW motorcycle, parked on a forest road with my backpack and helmet on it" },
				{ src: "assets/life/riding-hilltop.jpg", alt: "Me sitting sideways on my BMW motorcycle in a white T-shirt and sunglasses, on a hilltop under a bright blue sky" },
				{ src: "assets/life/riding-3.jpg", alt: "Me astride my black BMW motorcycle on a wet road on a misty hilltop, helmet resting on the tank, looking off to the side" }
			]
		}
	};

	var root = document.getElementById("mediaViewer");
	if (!root) return;
	// Must be a direct child of <body> so everything else can be made inert.
	if (root.parentNode !== document.body) document.body.appendChild(root);
	var $ = function (sel) { return root.querySelector(sel); };
	var titleEl = $("#mvTitle"), counter = $("#mvCounter"), caption = $("#mvCaption");
	var img = $("#mvImg"), video = $("#mvVideo");
	var prevBtn = $(".mv-prev"), nextBtn = $(".mv-next"), closeBtn = $(".mv-close");
	var controls = $(".mv-controls"), playBtn = $(".mv-play"), muteBtn = $(".mv-mute");
	var help = $("#mvHelp");

	var current = null, index = 0, opener = null, inerted = [];
	var FOCUSABLE = 'a[href], button:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])';

	function setBtn(btn, icon, text, label) {
		// Font Awesome swaps <i> for <svg>, so rewrite the icon slot wholesale.
		var slot = btn.querySelector(".mv-ico");
		if (slot.getAttribute("data-icon") !== icon) {
			slot.setAttribute("data-icon", icon);
			slot.innerHTML = '<i class="fas ' + icon + '" aria-hidden="true"></i>';
		}
		btn.querySelector(".mv-label").textContent = text;
		btn.setAttribute("aria-label", label);
	}

	function syncVideoButtons() {
		var playing = !video.paused && !video.ended;
		setBtn(playBtn, playing ? "fa-pause" : "fa-play", playing ? "Pause" : "Play",
			playing ? "Pause video" : "Play video");
		setBtn(muteBtn, video.muted ? "fa-volume-mute" : "fa-volume-up", video.muted ? "Unmute" : "Mute",
			video.muted ? "Unmute video" : "Mute video");
	}
	["play", "pause", "ended", "volumechange"].forEach(function (ev) { video.addEventListener(ev, syncVideoButtons); });

	// The caption is the text alternative: always read by screen readers (via
	// aria-describedby), but only shown on screen if the photo/video fails.
	function setFailed(on) { root.classList.toggle("mv--failed", !!on); }
	img.addEventListener("error", function () { if (img.getAttribute("src")) setFailed(true); });
	img.addEventListener("load", function () { setFailed(false); });
	video.addEventListener("error", function () { setFailed(true); }, true); // <source> errors don't bubble
	video.addEventListener("loadeddata", function () { setFailed(false); });

	function stopVideo() {
		if (!video.paused) video.pause();
		video.muted = true;
	}

	function showVideo(v) {
		caption.textContent = v.caption;
		video.setAttribute("aria-label", v.label);
		video.setAttribute("aria-describedby", "mvCaption");
		video.poster = v.poster;
		var src = video.querySelector("source");
		if (!src || src.getAttribute("src") !== v.src) {
			video.innerHTML = '<source src="' + v.src + '" type="' + v.type + '">';
			video.load();
		}
		video.muted = true;            // required for autoplay everywhere
		try { video.currentTime = 0; } catch (e) {}
		var p = video.play();
		if (p && p.catch) p.catch(function () { syncVideoButtons(); });
		syncVideoButtons();
	}

	function showItem(i) {
		var items = current.items, n = items.length;
		index = (i + n) % n;
		var it = items[index], isVideo = !!it.video;
		setFailed(false);
		root.classList.toggle("mv--video", isVideo);
		img.hidden = isVideo;
		video.hidden = !isVideo;
		controls.hidden = !isVideo;
		prevBtn.hidden = nextBtn.hidden = n < 2;
		counter.textContent = (isVideo ? "Video " : "Photo ") + (index + 1) + " of " + n;
		var kind = function (k) { return items[(k + n) % n].video ? "video" : "photo"; };
		prevBtn.setAttribute("aria-label", "Previous " + kind(index - 1));
		nextBtn.setAttribute("aria-label", "Next " + kind(index + 1));
		help.textContent = (n > 1 ? "Use the left and right arrow keys to move between items. " : "") +
			(isVideo ? "The video plays muted; use the Unmute and Pause buttons to control it. " : "") +
			"Press Escape to close.";
		if (isVideo) {
			img.removeAttribute("src");
			showVideo(it.video);
		} else {
			stopVideo();
			img.src = it.src;
			img.alt = it.alt;
			caption.textContent = it.alt;
		}
		// Preload neighbouring photos so arrowing through feels instant.
		[index + 1, index - 1].forEach(function (k) {
			var nb = items[(k + n) % n];
			if (nb.src && nb !== it) (new Image()).src = nb.src;
		});
	}

	function setInert(on) {
		if (on) {
			inerted = Array.prototype.filter.call(document.body.children, function (el) {
				return el !== root && !el.inert && el.tagName !== "SCRIPT";
			});
			inerted.forEach(function (el) { el.inert = true; el.setAttribute("data-mv-inert", ""); });
		} else {
			inerted.forEach(function (el) { el.inert = false; el.removeAttribute("data-mv-inert"); });
			inerted = [];
		}
	}

	function open(key, trigger, start) {
		var g = GALLERIES[key];
		if (!g) return;
		current = g;
		opener = trigger || document.activeElement;
		titleEl.textContent = g.title;
		showItem(start || 0);

		root.hidden = false;
		root.setAttribute("aria-describedby", "mvCaption mvHelp");
		setInert(true);
		document.body.classList.add("lightbox-open");
		requestAnimationFrame(function () { root.classList.add("open"); });
		closeBtn.focus();
	}

	function close() {
		if (root.hidden) return;
		stopVideo();
		root.classList.remove("open");
		setInert(false);
		root.hidden = true;
		document.body.classList.remove("lightbox-open");
		img.removeAttribute("src");
		current = null;
		if (opener && opener.isConnected) opener.focus();
		opener = null;
	}

	// Tiles → open. Buttons already handle Enter/Space natively.
	document.addEventListener("click", function (e) {
		var t = e.target.closest && e.target.closest("[data-media]");
		if (!t || root.contains(t)) return;
		e.preventDefault();
		open(t.getAttribute("data-media"), t, parseInt(t.getAttribute("data-start") || "0", 10));
	});

	closeBtn.addEventListener("click", close);
	prevBtn.addEventListener("click", function () { showItem(index - 1); });
	nextBtn.addEventListener("click", function () { showItem(index + 1); });
	playBtn.addEventListener("click", function () {
		if (video.paused || video.ended) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
		else video.pause();
	});
	muteBtn.addEventListener("click", function () {
		video.muted = !video.muted;
		if (!video.muted && video.volume === 0) video.volume = 1;
		if (video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
	});
	// Clicking anywhere on the dark backdrop — i.e. not on the photo/video,
	// a button, or the title text — closes, like the lightbox.
	root.addEventListener("click", function (e) {
		if (!e.target.closest(".mv-img, .mv-video, .mv-btn, .mv-controls, .mv-title, .mv-counter, .mv-caption")) close();
	});

	// Touch swipe between photos.
	var x0 = null;
	img.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
	img.addEventListener("touchend", function (e) {
		if (x0 === null || !current) return;
		var dx = e.changedTouches[0].clientX - x0; x0 = null;
		if (Math.abs(dx) > 40) showItem(index + (dx < 0 ? 1 : -1));
	});

	document.addEventListener("keydown", function (e) {
		if (root.hidden) return;
		var k = e.key;
		if (k === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
		if (current && current.items.length > 1) {
			if (k === "ArrowRight") { e.preventDefault(); showItem(index + 1); return; }
			if (k === "ArrowLeft") { e.preventDefault(); showItem(index - 1); return; }
			if (k === "Home") { e.preventDefault(); showItem(0); return; }
			if (k === "End") { e.preventDefault(); showItem(current.items.length - 1); return; }
		}
		if (k === "Tab") {
			var items = Array.prototype.filter.call(root.querySelectorAll(FOCUSABLE), function (el) {
				return !el.hidden && !el.closest("[hidden]") && el.getClientRects().length;
			});
			if (!items.length) return;
			var first = items[0], last = items[items.length - 1], a = document.activeElement;
			if (e.shiftKey && (a === first || !root.contains(a))) { e.preventDefault(); last.focus(); }
			else if (!e.shiftKey && (a === last || !root.contains(a))) { e.preventDefault(); first.focus(); }
		}
	}, true);

	// Expose for tests / other scripts.
	window.ABJ_MEDIA = { open: open, close: close, galleries: GALLERIES };
})();

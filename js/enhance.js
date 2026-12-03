/* ==========================================================================
   UI + ACCESSIBILITY ENHANCEMENTS — loaded after main.js.
   Progressive enhancement only: every block checks for its DOM and bails
   quietly if it's missing, so nothing here can break the base page.

     1. A11y labels for icon-only links
     2. Skip link + focusable <main>
     3. Keyboard access for zoomable images (lightbox triggers)
     4. Modal focus management (move in, trap Tab, restore on close)
     5. GitHub heatmap: arrow-key navigation between day cells
     6. Shelves: arrows, edge fades, arrow-key/Home/End nav,
        cover fade-in
     7. Pointer spotlight on cards
     8. Search palette (⌘K / Ctrl+K / "/") — sections, links, actions AND
        full-text search over everything on the page
     9. Every content card (education, skills, stat tiles…) is a Tab stop
    10. In-page links move keyboard focus; nav aria-current; Esc closes menu
   ========================================================================== */
(function () {
	"use strict";

	var reduceMotion = window.matchMedia &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	var SMOOTH = reduceMotion ? "auto" : "smooth";
	var EMAIL = "a@abjkgp.com";
	var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
		'textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

	function $(sel, root) { return (root || document).querySelector(sel); }
	function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
	function esc(s) {
		return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
			return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
		});
	}
	function isVisible(el) {
		if (!el || !el.getClientRects().length) return false;
		var cs = getComputedStyle(el);
		return cs.visibility !== "hidden" && cs.display !== "none";
	}
	function focusEl(el) {
		if (!el) return;
		if (!el.matches(FOCUSABLE) && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
		try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
	}

	// ---- 0. Links and buttons are always Tab stops ------------------------
	// Chrome ("Pressing Tab highlights links"), Safari and Firefox on macOS can
	// be set to skip plain <a href> links (Safari: buttons too) when tabbing — which skips every
	// card on this page (highlights, repos, books, films, anime…). An explicit
	// tabindex keeps them in the Tab order regardless. Covers rendered later
	// by main.js (shelves, repos, music) are picked up by the observer.
	function tabbableLinks(root) {
		if (!root.querySelectorAll) return;
		var SEL = "a[href]:not([tabindex]), button:not([tabindex])";
		if (root.matches && root.matches(SEL)) root.setAttribute("tabindex", "0");
		Array.prototype.forEach.call(root.querySelectorAll(SEL), function (a) {
			a.setAttribute("tabindex", "0");
		});
	}
	tabbableLinks(document);
	if (window.MutationObserver) {
		new MutationObserver(function (muts) {
			for (var i = 0; i < muts.length; i++) {
				for (var j = 0; j < muts[i].addedNodes.length; j++) tabbableLinks(muts[i].addedNodes[j]);
			}
		}).observe(document.body, { childList: true, subtree: true });
	}

	// ---- Toast ----------------------------------------------------------
	var toastEl = document.createElement("div");
	toastEl.className = "pv-toast";
	toastEl.setAttribute("role", "status");
	toastEl.setAttribute("aria-live", "polite");
	document.body.appendChild(toastEl);
	var toastTimer;
	function toast(msg) {
		toastEl.textContent = msg;
		toastEl.classList.add("pv-show");
		clearTimeout(toastTimer);
		toastTimer = setTimeout(function () { toastEl.classList.remove("pv-show"); }, 1800);
	}

	// ---- 1. Labels for icon-only social links -----------------------------
	var SOCIAL_NAMES = { "github.com": "GitHub", "linkedin.com": "LinkedIn", "x.com": "X (Twitter)",
		"youtube.com": "YouTube", "instagram.com": "Instagram" };
	$$(".masthead .btn-social, .footer-socials a").forEach(function (a) {
		if (a.getAttribute("aria-label") || a.textContent.trim().length > 2) return;
		try {
			var host = new URL(a.href).hostname.replace(/^www\./, "");
			if (SOCIAL_NAMES[host]) a.setAttribute("aria-label", SOCIAL_NAMES[host]);
		} catch (e) { /* ignore */ }
	});

	// ---- 2. Skip link ----------------------------------------------------
	var main = $("main");
	if (main) {
		if (!main.id) main.id = "main";
		main.setAttribute("tabindex", "-1");
		// First Tab on the page reveals this bar: a skip link, the shortcuts
		// button, and a line saying the whole site works from the keyboard.
		var bar = document.createElement("div");
		bar.className = "pv-skipbar";
		var skip = document.createElement("a");
		skip.className = "pv-skip";
		skip.href = "#" + main.id;
		skip.textContent = "Skip to content";
		skip.addEventListener("click", function (e) {
			e.preventDefault();
			var first = $("#experience") || main;
			first.scrollIntoView({ behavior: SMOOTH });
			focusEl(first);
		});
		var kb = document.createElement("button");
		kb.type = "button";
		kb.className = "pv-skip pv-skip--alt";
		kb.setAttribute("data-kbd-help", "");
		kb.setAttribute("aria-keyshortcuts", "?");
		kb.innerHTML = 'Keyboard shortcuts <kbd aria-hidden="true">?</kbd>';
		var note = document.createElement("p");
		note.className = "pv-skipbar-note";
		note.id = "pvKbdNote";
		note.textContent = "This site is fully keyboard accessible — press Tab to move, Enter to open.";
		skip.setAttribute("aria-describedby", "pvKbdNote");
		bar.appendChild(skip);
		bar.appendChild(kb);
		bar.appendChild(note);
		document.body.insertBefore(bar, document.body.firstChild);
	}

	// ---- 3. Zoomable images → keyboard-operable buttons -------------------
	$$("[data-lightbox-src]").forEach(function (el) {
		if (el.matches(FOCUSABLE)) return;
		el.setAttribute("tabindex", "0");
		el.setAttribute("role", "button");
		if (!el.getAttribute("aria-label")) {
			el.setAttribute("aria-label", "View larger: " + (el.getAttribute("alt") || el.getAttribute("data-lightbox-alt") || "image"));
		}
		el.addEventListener("keydown", function (e) {
			if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); }
		});
	});

	// Modals become visible over a CSS transition (visibility flips a frame
	// later), so focus() can silently fail on the first try — retry briefly.
	function focusSoon(el, tries) {
		if (!el) return;
		focusEl(el);
		if (document.activeElement !== el && (tries = tries === undefined ? 30 : tries) > 0) {
			requestAnimationFrame(function () { focusSoon(el, tries - 1); });
		}
	}

	// ---- 4. Modal focus management ----------------------------------------
	var openModal = null;
	$$("#lightbox, #resumeModal, #certsModal").forEach(function (modal) {
		var opener = null;
		modal.setAttribute("aria-modal", "true");
		new MutationObserver(function () {
			var isOpen = modal.classList.contains("open");
			if (isOpen && openModal !== modal) {
				opener = document.activeElement;
				openModal = modal;
				focusSoon($('[class*="close"]', modal) || $(FOCUSABLE, modal));
			} else if (!isOpen && openModal === modal) {
				openModal = null;
				if (opener && opener.isConnected && opener !== document.body) focusEl(opener);
				opener = null;
			}
		}).observe(modal, { attributes: true, attributeFilter: ["class"] });
	});
	// Résumé: an embedded PDF viewer swallows Tab/Escape once focused, so keep
	// it out of the Tab order and offer the browser's own (accessible) viewer.
	(function () {
		var frame = $("#resumeFrame"), dl = $("#resumeModal .resume-modal-download");
		if (!frame || !dl) return;
		frame.setAttribute("tabindex", "-1");
		var openTab = document.createElement("a");
		openTab.className = "resume-modal-download";
		openTab.href = dl.getAttribute("href");
		openTab.target = "_blank";
		openTab.rel = "noopener";
		openTab.innerHTML = '<i class="fas fa-external-link-alt mr-2" aria-hidden="true"></i> Open';
		openTab.setAttribute("aria-label", "Open resume in a new tab");
		dl.parentNode.insertBefore(openTab, dl);
	})();

	document.addEventListener("keydown", function (e) {
		if (e.key !== "Tab" || !openModal) return;
		var items = $$(FOCUSABLE, openModal).filter(function (el) { return isVisible(el) && el.tabIndex !== -1; });
		if (!items.length) { e.preventDefault(); return; }
		var first = items[0], last = items[items.length - 1];
		var inside = openModal.contains(document.activeElement);
		if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
		else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
	});

	// ---- 5. GitHub heatmap: roving tabindex + arrow keys -----------------
	$$(".hm-grid").forEach(function (grid) {
		function cells() { return $$(".hm-cell", grid); }
		function ensureStop() {
			var cs = cells();
			if (!cs.length || cs.some(function (c) { return c.tabIndex === 0; })) return;
			cs[cs.length - 1].tabIndex = 0;               // most recent day
		}
		new MutationObserver(ensureStop).observe(grid, { childList: true });
		ensureStop();
		grid.addEventListener("keydown", function (e) {
			var cs = cells();
			var i = cs.indexOf(document.activeElement);
			if (i < 0) return;
			// Column-major grid: 7 rows (days) per column (week).
			var n = { ArrowUp: i - 1, ArrowDown: i + 1, ArrowLeft: i - 7, ArrowRight: i + 7,
				Home: 0, End: cs.length - 1 }[e.key];
			if (n === undefined) return;
			e.preventDefault();
			n = Math.max(0, Math.min(cs.length - 1, n));
			cs[i].tabIndex = -1;
			cs[n].tabIndex = 0;
			cs[n].focus();
		});
		// Reuse main.js's hover tooltip for keyboard focus.
		grid.addEventListener("focusin", function (e) {
			if (e.target.classList.contains("hm-cell")) {
				e.target.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
			}
		});
		grid.addEventListener("focusout", function (e) {
			if (!grid.contains(e.relatedTarget)) grid.dispatchEvent(new MouseEvent("mouseleave"));
		});
	});

	// ---- 6. Shelves -------------------------------------------------------
	var SHELF_NAMES = { "bookshelf-grid": "books", "filmshelf-grid": "films",
		"mangashelf-grid": "manga", "animeshelf-grid": "anime" };
	function topCards(scroller) {
		return $$("a[href], button", scroller).filter(function (el) {
			return !el.parentElement.closest("a[href], button");
		});
	}
	function railify(scroller) {
		if (!scroller || scroller.parentNode.classList.contains("pv-rail")) return;
		var name = SHELF_NAMES[scroller.id] || "shelf";
		var rail = document.createElement("div");
		rail.className = "pv-rail pv-at-start";
		rail.setAttribute("role", "region");
		rail.setAttribute("aria-label", name.charAt(0).toUpperCase() + name.slice(1) + " shelf");
		scroller.parentNode.insertBefore(rail, scroller);
		// Visible cue for sighted keyboard users (screen readers get #pvShelfHelp).
		var cue = document.createElement("div");
		cue.className = "pv-rail-hint";
		cue.setAttribute("aria-hidden", "true");
		cue.innerHTML = '<kbd>←</kbd><kbd>→</kbd> browse ' + name + ' <span class="pv-rail-hint-sep">·</span> <kbd>Tab</kbd> next section';
		rail.appendChild(cue);


		var btns = {};
		["prev", "next"].forEach(function (dir) {
			var b = document.createElement("button");
			b.type = "button";
			// Mouse helpers only: keyboard users browse with the arrow keys, so
			// these would just be two extra Tab stops per shelf.
			b.tabIndex = -1;
			b.className = "pv-rail-btn pv-rail-btn--" + dir;
			b.setAttribute("aria-label", (dir === "prev" ? "Scroll " + name + " left" : "Scroll " + name + " right"));
			b.innerHTML = '<i class="fas fa-chevron-' + (dir === "prev" ? "left" : "right") + '" aria-hidden="true"></i>';
			b.addEventListener("click", function () {
				var step = Math.max(240, scroller.clientWidth * 0.8);
				scroller.scrollBy({ left: dir === "prev" ? -step : step, behavior: SMOOTH });
			});
			btns[dir] = b;
			rail.appendChild(b);
		});
		rail.appendChild(scroller);

		function update() {
			var max = scroller.scrollWidth - scroller.clientWidth;
			var atStart = scroller.scrollLeft <= 4, atEnd = scroller.scrollLeft >= max - 4;
			rail.classList.toggle("pv-at-start", atStart);
			rail.classList.toggle("pv-at-end", atEnd);
			[["prev", atStart, "next"], ["next", atEnd, "prev"]].forEach(function (t) {
				var b = btns[t[0]];
				if (b.disabled === t[1]) return;
				var hadFocus = document.activeElement === b;
				b.disabled = t[1];
				if (hadFocus && t[1]) btns[t[2]].focus();   // don't drop focus to <body>
			});
		}
		scroller.addEventListener("scroll", update, { passive: true });
		window.addEventListener("resize", update, { passive: true });

		// Roving tabindex: the whole shelf is ONE Tab stop (the last title you
		// were on), arrow keys / Home / End move between titles, and the next
		// Tab leaves the shelf for the next section — the WAI-ARIA composite
		// widget pattern, so nobody has to Tab through 60 covers.
		var current = 0;
		function rove() {
			var cards = topCards(scroller);
			if (!cards.length) return;
			if (current >= cards.length) current = 0;
			cards.forEach(function (c, i) { c.tabIndex = i === current ? 0 : -1; });
		}
		scroller.addEventListener("keydown", function (e) {
			var n = { ArrowLeft: -1, ArrowRight: 1, Home: "first", End: "last" }[e.key];
			if (n === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
			var cards = topCards(scroller);
			var i = cards.indexOf(document.activeElement);
			if (i < 0) return;
			e.preventDefault();
			var j = n === "first" ? 0 : n === "last" ? cards.length - 1 : Math.max(0, Math.min(cards.length - 1, i + n));
			if (j === i) return;
			cards[i].removeAttribute("aria-describedby");   // instructions: once per visit
			current = j;
			rove();
			cards[j].focus();
		});
		scroller.addEventListener("focusin", function (e) {
			var cards = topCards(scroller), i = cards.indexOf(e.target);
			if (i < 0) return;
			current = i;
			rove();
			// Entering the shelf from outside: tell screen readers how it works.
			if (!scroller.contains(e.relatedTarget)) e.target.setAttribute("aria-describedby", "pvShelfHelp");
			// Keep the focused cover fully in view (not under the edge fade).
			e.target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: SMOOTH });
		});
		scroller.addEventListener("focusout", function (e) {
			if (scroller.contains(e.relatedTarget)) return;
			$$("[aria-describedby='pvShelfHelp']", scroller).forEach(function (c) { c.removeAttribute("aria-describedby"); });
		});

		function fadeImgs() {
			$$("img:not(.pv-fade)", scroller).forEach(function (img) {
				if (img.complete && img.naturalWidth) return; // already painted — leave it
				img.classList.add("pv-fade");
				var done = function () { img.classList.add("pv-loaded"); };
				img.addEventListener("load", done, { once: true });
				img.addEventListener("error", done, { once: true });
			});
		}
		// Shelves are (re)rendered by main.js when live data lands.
		new MutationObserver(function () { fadeImgs(); update(); rove(); })
			.observe(scroller, { childList: true });
		fadeImgs();
		update();
		rove();
	}
	(function () {
		var help = document.createElement("p");
		help.id = "pvShelfHelp";
		help.className = "sr-only";
		help.textContent = "Use the left and right arrow keys to browse titles, Home and End to jump to the first or last. Press Tab to go to the next section.";
		document.body.appendChild(help);
	})();
	$$(".bookshelf-scroll, .filmshelf-scroll").forEach(railify);

	// ---- 7. Pointer spotlight on cards -----------------------------------
	var SPOT_SEL = ".timeline-panel, .gh-stat-card, .gh-repo-card, .exam-card, .edu-card, " +
		".portfolio-card, .lifestyle-card, .cert-tile-card, .wakatime-card";
	if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
		document.addEventListener("pointermove", function (e) {
			var card = e.target.closest && e.target.closest(SPOT_SEL);
			if (!card) return;
			card.classList.add("pv-spot");
			var r = card.getBoundingClientRect();
			card.style.setProperty("--pv-x", (e.clientX - r.left) + "px");
			card.style.setProperty("--pv-y", (e.clientY - r.top) + "px");
		}, { passive: true });
	}

	// ---- 8. Search palette -----------------------------------------------
	(function palette() {
		var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

		// --- 8a. Commands (sections, profiles, actions) ---
		var commands = [];
		$$("#mainNav .navbar-nav a.nav-link").forEach(function (a) {
			var href = a.getAttribute("href") || "";
			var label = a.textContent.replace(/[↗]/g, "").trim();
			if (href.charAt(0) === "#") {
				commands.push({ label: label, kind: "Section", icon: "fa-hashtag",
					run: function () { var t = $(href); if (t) { t.scrollIntoView({ behavior: SMOOTH }); focusEl(t); } } });
			} else {
				commands.push({ label: label, kind: "Link", icon: "fa-external-link-alt", run: function () { window.open(href, "_blank", "noopener"); } });
			}
		});
		$$(".masthead .btn-social").forEach(function (a) {
			var name = a.getAttribute("aria-label");
			if (name) commands.push({ label: name, kind: "Profile", icon: "fa-user", run: function () { window.open(a.href, "_blank", "noopener"); } });
		});
		if ($("#openResume")) commands.push({ label: "Open résumé", kind: "Action", icon: "fa-file-alt", run: function () { $("#openResume").click(); } });
		if ($("#openCerts")) commands.push({ label: "Certifications", kind: "Action", icon: "fa-certificate", run: function () { $("#openCerts").click(); } });
		commands.push({ label: "Copy email (" + EMAIL + ")", kind: "Action", icon: "fa-envelope", run: function () {
			if (navigator.clipboard) navigator.clipboard.writeText(EMAIL).then(function () { toast("Email copied"); }, function () { location.href = "mailto:" + EMAIL; });
			else location.href = "mailto:" + EMAIL;
		} });
		commands.push({ label: "Back to top", kind: "Action", icon: "fa-arrow-up", run: function () {
			window.scrollTo({ top: 0, behavior: SMOOTH }); focusEl($(".navbar-brand"));
		} });

		// --- 8b. Full-text index over the rendered page ---
		var ALIAS = {
			iitkgp: ["iit kharagpur"], kgp: ["kharagpur"], iit: ["indian institute of technology"],
			sfdc: ["salesforce"], crm: ["salesforce"], swe: ["software engineer"], mts: ["member of technical staff"],
			cp: ["competitive programming", "competitive programmer"], dsa: ["data structures", "algorithms"],
			lc: ["leetcode"], cf: ["codeforces"], gh: ["github"], mal: ["myanimelist"], gr: ["goodreads"],
			ml: ["machine learning"], ai: ["artificial intelligence"], cv: ["resume"], resume: ["résumé"],
			js: ["javascript"], ts: ["typescript"], k8s: ["kubernetes"], db: ["database"]
		};
		var EXCLUDE = "script, style, noscript, svg, template, #preloader, .pv-palette, .pv-toast, .pv-skip, " +
			"#lightbox, #resumeModal, .hm-grid, .hm-days, .hm-months, .hm-legend, .sr-only, [hidden], .navbar-toggler";
		var BLOCK = ".gh-stat-card, .exam-card, h1, h2, h3, h4, h5, h6, p, li, dt, dd, td, th, figcaption, blockquote, a, button, label, summary";
		var TEXTBLOCK = "p, li, dd, dt, td, th, h1, h2, h3, h4, h5, h6, blockquote, figcaption";
		var CARD = ".timeline-panel, .edu-card, .exam-card, .portfolio-card, .gh-repo-card, .gh-stat-card, " +
			".lifestyle-card, .cert-tile-card, .wakatime-card";

		function norm(s) { return String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, ""); }
		function compact(s) { return norm(s).replace(/[^a-z0-9]+/g, ""); }
		function clean(s) { return String(s).replace(/\s+/g, " ").trim(); }

		var sectionCache = new Map();
		function sectionLabel(el) {
			var sec = el.closest("section[id], footer, #certsModal");
			if (!sec) return "Page";
			if (sectionCache.has(sec)) return sectionCache.get(sec);
			var h = sec.id === "certsModal" ? { textContent: "Certifications" } : $("h2, h1", sec);
			var label = h ? clean(h.textContent) : (sec.id || "Page");
			label = label.charAt(0) + label.slice(1).toLowerCase();
			sectionCache.set(sec, label);
			return label;
		}
		function contextTitle(el) {
			var card = el.closest(CARD);
			var h = card && $("h1, h2, h3, h4, h5, h6", card);
			if (h && h !== el && !el.contains(h)) return clean(h.textContent);
			// Nearest preceding sub-heading (e.g. "Music", "Books" under Beyond Code)
			var sec = el.closest("section[id]");
			if (sec) {
				var hs = $$("h3, h4, h5", sec).filter(function (x) {
					return x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && !x.contains(el);
				});
				if (hs.length) return clean(hs[hs.length - 1].textContent);
			}
			return sectionLabel(el);
		}

		function buildIndex() {
			var blocks = new Set();
			var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
			var node;
			while ((node = walker.nextNode())) {
				var p = node.parentElement;
				if (!p || node.nodeValue.trim().length < 2 || p.closest(EXCLUDE)) continue;
				var b = p.closest(BLOCK) || p;
				// An inline link inside a paragraph belongs to the paragraph.
				if (b.matches("a, button")) {
					var tb = b.parentElement && b.parentElement.closest(TEXTBLOCK);
					if (tb && !tb.closest(EXCLUDE)) b = tb;
				}
				if (b === document.body || b.closest("#mainNav")) continue;
				blocks.add(b);
			}
			// Image-only cards (covers) carry their title in aria-label.
			$$("main [aria-label]").forEach(function (el) {
				if (!el.closest(EXCLUDE) && el.matches("a, button, [role='img']")) blocks.add(el);
			});
			var list = Array.from(blocks);
			// Drop wrappers whose children are already indexed (keep the leaf).
			var set = new Set(list);
			list = list.filter(function (el) {
				for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
					if (set.has(c)) return false;
					var inner = $$("*", c);
					for (var k = 0; k < inner.length; k++) if (set.has(inner[k])) return false;
				}
				return true;
			});
			var seen = new Set();
			return list.map(function (el) {
				var label = el.getAttribute("aria-label") || "";
				var txt = clean(el.textContent);
				var text = label && txt.toLowerCase().indexOf(label.toLowerCase()) === -1 ? clean(label + " — " + txt) : (txt || label);
				var heading = /^H[1-6]$/.test(el.tagName);
				var ctx = heading ? "" : contextTitle(el);
				if (ctx === sectionLabel(el)) ctx = "";
				return { el: el, text: text, n: norm(text), c: compact(text), heading: heading,
					ctx: ctx, cn: norm(ctx + " " + sectionLabel(el)) };
			}).filter(function (it) {
				if (it.text.length < 2) return false;
				var key = it.n + "|" + sectionLabel(it.el);
				if (seen.has(key)) return false;           // identical text twice in one section
				seen.add(key);
				return true;
			});
		}

		function boundedFuzzy(q, c) {
			var limit = q.length * 2 + 2;
			for (var s = c.indexOf(q[0]); s > -1; s = c.indexOf(q[0], s + 1)) {
				var j = 1;
				for (var k = s + 1; k < c.length && j < q.length && k - s <= limit; k++) if (c[k] === q[j]) j++;
				if (j === q.length) return true;
			}
			return false;
		}
		// Returns { score, at, len } or null. All query words must match.
		function matchItem(tokens, it) {
			var total = 0, at = -1, len = 0, inText = 0;
			for (var t = 0; t < tokens.length; t++) {
				var tok = tokens[t], best = 0;
				var alts = [tok].concat(ALIAS[tok] || []);
				for (var a = 0; a < alts.length; a++) {
					var alt = norm(alts[a]);
					var i = it.n.indexOf(alt);
					if (i > -1) {
						var sc = (i === 0 || /[^a-z0-9]/.test(it.n[i - 1])) ? 4 : 3;
						if (sc > best) {
							best = sc;
							if (at < 0 || t === 0) { at = it.text.toLowerCase().indexOf(alts[a].toLowerCase()); len = alts[a].length; }
						}
					} else if (best < 2) {
						var ca = compact(alt);
						if (ca.length >= 3 && it.c.indexOf(ca) > -1) best = 2;
					}
				}
				if (!best && tok.length >= 4 && boundedFuzzy(compact(tok), it.c)) best = 1;
				if (best) inText++;
				// Fall back to the card/section heading as context ("leetcode rating").
				if (!best && tokens.length > 1) {
					for (var b = 0; b < alts.length && !best; b++) if (it.cn.indexOf(norm(alts[b])) > -1) best = 1;
				}
				if (!best) return null;
				total += best;
			}
			if (!inText) return null;
			if (it.heading) total += 2;
			if (it.text.length < 60) total += 1;           // short, specific hits first
			return { score: total, at: at, len: len };
		}
		function snippet(text, at, len) {
			if (at < 0) return esc(text.length > 140 ? text.slice(0, 140) + "…" : text);
			var s = Math.max(0, at - 50), e = Math.min(text.length, at + len + 90);
			return (s > 0 ? "…" : "") + esc(text.slice(s, at)) + "<mark>" + esc(text.slice(at, at + len)) + "</mark>" +
				esc(text.slice(at + len, e)) + (e < text.length ? "…" : "");
		}
		function reveal(el) {
			var delay = 0;
			if (el.closest("#certsModal") && !$("#certsModal").classList.contains("open") && $("#openCerts")) {
				$("#openCerts").click(); delay = 60;
			}
			var item = el.closest(".timeline-item--collapsible");
			if (item && !item.classList.contains("is-expanded")) {
				var h = $(".timeline-heading--toggle", item);
				if (h) { h.click(); delay = 480; }
			}
			setTimeout(function () {
				el.scrollIntoView({ block: "center", inline: "center", behavior: SMOOTH });
				focusSoon(el, 10);
				el.classList.remove("pv-hit");
				void el.offsetWidth;
				el.classList.add("pv-hit");
				setTimeout(function () { el.classList.remove("pv-hit"); }, 2300);
			}, delay);
		}

		// --- 8c. UI ---
		var root = document.createElement("div");
		root.className = "pv-palette";
		root.setAttribute("role", "dialog");
		root.setAttribute("aria-modal", "true");
		root.setAttribute("aria-label", "Search this site");
		root.innerHTML =
			'<div class="pv-palette-box">' +
				'<input class="pv-palette-input" type="text" placeholder="Search anything — IIT Kharagpur, Salesforce, a film, a book…" ' +
					'role="combobox" aria-expanded="true" aria-controls="pv-palette-list" aria-autocomplete="list" aria-label="Search this site" autocomplete="off" spellcheck="false">' +
				'<ul class="pv-palette-list" id="pv-palette-list" role="listbox" aria-label="Results"></ul>' +
				'<div class="sr-only" aria-live="polite" id="pv-palette-count"></div>' +
				'<div class="pv-palette-foot"><span>↑↓ navigate</span><span>↵ open</span><span>esc close</span></div>' +
			'</div>';
		document.body.appendChild(root);
		var input = $(".pv-palette-input", root);
		var list = $(".pv-palette-list", root);
		var countEl = $("#pv-palette-count", root);
		var shown = [], sel = 0, lastFocus = null, index = null, countTimer;

		function cmdScore(label, q) {
			label = label.toLowerCase();
			if (!q) return 1;
			if (label.indexOf(q) === 0) return 3;
			if (label.indexOf(q) > -1) return 2;
			var i = 0;
			for (var j = 0; j < label.length && i < q.length; j++) if (label[j] === q[i]) i++;
			return i === q.length && q.length <= 4 ? 1 : 0;
		}
		function compute() {
			var q = input.value.trim().toLowerCase();
			var cmds = commands.map(function (it, idx) { return { it: it, s: cmdScore(it.label, q), idx: idx }; })
				.filter(function (x) { return x.s > 0; })
				.sort(function (a, b) { return b.s - a.s || a.idx - b.idx; })
				.map(function (x) { return x.it; });
			if (!q) return { cmds: cmds, hits: [] };
			if (!index) index = buildIndex();
			var tokens = norm(q).split(/\s+/).filter(Boolean);
			var hits = [];
			for (var i = 0; i < index.length; i++) {
				var m = matchItem(tokens, index[i]);
				if (m) hits.push({ it: index[i], m: m, i: i });
			}
			hits.sort(function (a, b) { return b.m.score - a.m.score || a.i - b.i; });
			hits = hits.slice(0, 60).map(function (h) {
				var it = h.it;
				var title = it.heading || it.text.length <= 70 ? it.text : (it.ctx || sectionLabel(it.el));
				var short = it.heading || it.text.length <= 70;
				return { label: title, snip: short ? (it.ctx && it.ctx !== it.text ? esc(it.ctx) : "") : snippet(it.text, h.m.at, h.m.len),
					titleHtml: it.heading || it.text.length <= 70 ? snippet(it.text, h.m.at, h.m.len) : esc(title),
					kind: sectionLabel(it.el), icon: "fa-align-left", run: function () { reveal(it.el); } };
			});
			return { cmds: cmds.slice(0, 6), hits: hits };
		}
		function render() {
			var r = compute();
			shown = r.cmds.concat(r.hits);
			sel = Math.min(sel, Math.max(0, shown.length - 1));
			if (!shown.length) {
				list.innerHTML = '<li class="pv-palette-empty" role="presentation">No matches</li>';
				input.removeAttribute("aria-activedescendant");
				announce("No results");
				return;
			}
			var html = "", i = 0;
			function opt(it) {
				var body = it.snip !== undefined
					? '<span class="pv-txt"><span class="pv-ttl">' + it.titleHtml + '</span>' + (it.snip ? '<span class="pv-snip">' + it.snip + '</span>' : '') + '</span>'
					: '<span class="pv-txt"><span class="pv-ttl">' + esc(it.label) + '</span></span>';
				var s = '<li class="pv-palette-item" role="option" id="pv-opt-' + i + '" aria-selected="' + (i === sel) + '" data-i="' + i + '">' +
					'<i class="fas ' + it.icon + '" aria-hidden="true"></i>' + body +
					'<span class="pv-kind">' + esc(it.kind) + '</span></li>';
				i++;
				return s;
			}
			if (r.hits.length && r.cmds.length) html += '<li class="pv-palette-head" role="presentation">Jump to</li>';
			r.cmds.forEach(function (c) { html += opt(c); });
			if (r.hits.length) html += '<li class="pv-palette-head" role="presentation">On this page</li>';
			r.hits.forEach(function (h) { html += opt(h); });
			list.innerHTML = html;
			input.setAttribute("aria-activedescendant", "pv-opt-" + sel);
			var cur = $("#pv-opt-" + sel, list);
			if (cur) cur.scrollIntoView({ block: "nearest" });
			announce(shown.length + (shown.length === 1 ? " result" : " results"));
		}
		function announce(msg) {
			clearTimeout(countTimer);
			countTimer = setTimeout(function () { countEl.textContent = msg; }, 400);
		}
		function select(n) {
			var prev = $("#pv-opt-" + sel, list);
			if (prev) prev.setAttribute("aria-selected", "false");
			sel = n;
			var cur = $("#pv-opt-" + sel, list);
			if (cur) { cur.setAttribute("aria-selected", "true"); cur.scrollIntoView({ block: "nearest" }); }
			input.setAttribute("aria-activedescendant", "pv-opt-" + sel);
		}
		function open() {
			lastFocus = document.activeElement;
			index = null;                 // rebuild: shelves/repos may have rendered since last time
			sectionCache = new Map();
			root.classList.add("pv-open");
			input.value = "";
			sel = 0;
			render();
			input.focus();
		}
		function close(restore) {
			root.classList.remove("pv-open");
			if (restore !== false && lastFocus && lastFocus.focus) lastFocus.focus();
		}
		function choose(i) {
			var it = shown[i];
			if (!it) return;
			close(false);
			it.run();
		}

		var debounce;
		input.addEventListener("input", function () {
			clearTimeout(debounce);
			debounce = setTimeout(function () { sel = 0; render(); }, 60);
		});
		input.addEventListener("keydown", function (e) {
			var n = Math.max(1, shown.length);
			if (e.key === "ArrowDown") { e.preventDefault(); select((sel + 1) % n); }
			else if (e.key === "ArrowUp") { e.preventDefault(); select((sel - 1 + n) % n); }
			else if (e.key === "Enter") { e.preventDefault(); clearTimeout(debounce); if (debounce) { render(); debounce = null; } choose(sel); }
			else if (e.key === "Escape") { e.preventDefault(); close(); }
			else if (e.key === "Tab") { e.preventDefault(); }   // single-field dialog: keep focus here
		});
		list.addEventListener("click", function (e) {
			var li = e.target.closest(".pv-palette-item");
			if (li) choose(+li.getAttribute("data-i"));
		});
		list.addEventListener("mousemove", function (e) {
			var li = e.target.closest(".pv-palette-item");
			if (li && +li.getAttribute("data-i") !== sel) select(+li.getAttribute("data-i"));
		});
		root.addEventListener("mousedown", function (e) { if (e.target === root) close(); });

		document.addEventListener("keydown", function (e) {
			var k = (e.key || "").toLowerCase();
			var ae = document.activeElement || {};
			var typing = /^(input|textarea|select)$/i.test(ae.tagName || "") || ae.isContentEditable;
			if (k === "k" && (e.metaKey || e.ctrlKey)) {
				if (document.querySelector("dialog[open]")) return;
				e.preventDefault();
				if (root.classList.contains("pv-open")) close(); else open();
			} else if (k === "/" && !typing && !root.classList.contains("pv-open") && !openModal && !document.querySelector("dialog[open]")) {
				e.preventDefault();
				open();
			}
		});

		// Search button in the navbar (text + shortcut on desktop, icon-only on mobile).
		var brand = $("#mainNav .navbar-brand");
		if (brand) {
			var hint = document.createElement("button");
			hint.type = "button";
			hint.className = "pv-k-hint";
			hint.setAttribute("aria-label", "Search this site (" + (isMac ? "Command" : "Control") + " K)");
			hint.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i><span class="pv-k-text">Search</span><kbd aria-hidden="true">' +
				(isMac ? "⌘" : "Ctrl") + '</kbd><kbd aria-hidden="true">K</kbd>';
			hint.addEventListener("click", open);
			brand.parentNode.insertBefore(hint, brand.nextSibling);
		}
	})();

	// ---- 9. Every content card is a Tab stop ------------------------------
	// Education, exam scores, skills, experience chips and the stat tiles in
	// Code Stats / LeetCode / Beyond Code are plain <div>s, so Tab used to jump
	// straight from Experience to Highlights. Make each one focusable (in DOM =
	// reading order) and give it an accessible name built from its own text,
	// recomputed on focus because several stat numbers are filled in later.
	var CARD_SEL = ".edu-card, .exam-card, .skill-badge, .gh-stat-card, " +
		".timeline-highlight .highlight-chip";
	function cardText(el) {
		var out = "", lastBlock = null;
		var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
		for (var n = w.nextNode(); n; n = w.nextNode()) {
			var t = n.nodeValue.replace(/\s+/g, " ").trim();
			if (!t || n.parentElement.closest("[aria-hidden='true']")) continue;
			var block = n.parentElement;
			while (block !== el && /^inline/.test(getComputedStyle(block).display)) block = block.parentElement;
			out += out ? (block === lastBlock ? " " : ", ") + t : t;
			lastBlock = block;
		}
		return out;
	}
	function makeCard(el) {
		if (el.matches(FOCUSABLE) || el.closest("a[href], button") || $(FOCUSABLE, el)) return;
		el.setAttribute("tabindex", "0");
		if (!el.hasAttribute("role")) el.setAttribute("role", "group");
		el.classList.add("pv-card-stop");
		el.setAttribute("aria-label", cardText(el));
	}
	$$(CARD_SEL).forEach(makeCard);
	document.addEventListener("focusin", function (e) {
		var el = e.target;
		if (el.classList && el.classList.contains("pv-card-stop")) el.setAttribute("aria-label", cardText(el));
	});
	// Embedded players need a title or screen readers announce "frame".
	function titleFrames() {
		$$("main iframe:not([title])").forEach(function (f) {
			var lab = f.parentNode && $(".song-label", f.parentNode);
			if (f.classList.contains("apple-music-song")) f.title = "Apple Music player" + (lab ? ": " + lab.textContent.trim() : "");
			else if (/youtube/.test(f.src)) f.title = "YouTube video";
		});
	}
	titleFrames();
	if (window.MutationObserver) {
		["#music-grid", "#latest-yt-row"].forEach(function (s) {
			var el = $(s);
			if (el) new MutationObserver(titleFrames).observe(el, { childList: true, subtree: true });
		});
	}

	// Lifestyle cards: the "See more" button is the main Tab stop, so let it
	// announce the card's heading and blurb too.
	$$(".lifestyle-card").forEach(function (card, i) {
		var btn = $(".lifestyle-more", card), body = $(".lifestyle-body", card);
		if (!btn || !body) return;
		body.id = body.id || "pv-life-" + i;
		btn.setAttribute("aria-describedby", body.id);
	});

	// Cursor-reactive gold edge: the card border lights up nearest the pointer.
	// Delegated + rAF-throttled, so it costs nothing until a card is hovered.
	(function () {
		var EDGE = ".gh-stat-card, .gh-repo-card, .edu-card, .timeline-panel, .lifestyle-card, " +
			"a.portfolio-card:not(.portfolio-card--split), .skill-badge, .book-card";
		if (!window.matchMedia || !matchMedia("(hover: hover)").matches) return;
		var card = null, x = 0, y = 0, queued = false;
		function paint() {
			queued = false;
			if (!card) return;
			var r = card.getBoundingClientRect();
			card.style.setProperty("--edge-x", (x - r.left).toFixed(1) + "px");
			card.style.setProperty("--edge-y", (y - r.top).toFixed(1) + "px");
			card.style.setProperty("--edge-r", Math.round(Math.max(160, Math.min(320, Math.max(r.width, r.height) * 0.75))) + "px");
			card.classList.add("edge-track"); // only once the position vars exist
		}
		document.addEventListener("pointermove", function (e) {
			if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
			var c = e.target.closest && e.target.closest(EDGE);
			if (c !== card) {
				if (card) card.classList.remove("edge-track");
				card = c;
			}
			x = e.clientX; y = e.clientY;
			if (card && !queued) { queued = true; requestAnimationFrame(paint); }
		}, { passive: true });
		document.addEventListener("pointerleave", function () {
			if (card) card.classList.remove("edge-track");
			card = null;
		});
	})();

	// Scrollable heatmap wrappers are Tab stops too; name them.
	$$(".hm-scroll[tabindex]").forEach(function (sc) {
		if (sc.getAttribute("aria-label")) return;
		var grid = $("[role=grid][aria-label]", sc);
		sc.setAttribute("role", "region");
		sc.setAttribute("aria-label", (grid ? grid.getAttribute("aria-label") : "Activity heatmap") + " (scrollable)");
	});

	// ---- 10. In-page links move keyboard focus, not just the viewport -------
	// main.js smooth-scrolls nav/scroll-trigger links but leaves focus on the
	// link, so the next Tab went back to the navbar. Land focus on the target
	// (its heading for sections) so Tab continues from where the user jumped.
	document.addEventListener("click", function (e) {
		var a = e.target.closest && e.target.closest('a[href^="#"]');
		if (!a || a.classList.contains("pv-skip")) return;
		var hash = a.getAttribute("href");
		if (hash.length < 2) return;
		var t; try { t = document.querySelector(hash); } catch (err) { return; }
		if (!t || t === document.body) return;
		var dest = t.matches("section") ? ($("h2, h3", t) || t) : t;
		if (t.id === "page-top" || t.classList.contains("masthead")) dest = $(".masthead-avatar") || dest;
		// After main.js's own handler (and the collapse on mobile) has run.
		setTimeout(function () { focusEl(dest); }, 0);
	});

	// Scrollspy marks the current section's nav link `.active`; expose it.
	var navLinks = $$("#mainNav .nav-link[href^='#']");
	function syncCurrent() {
		navLinks.forEach(function (l) {
			if (l.classList.contains("active")) l.setAttribute("aria-current", "location");
			else l.removeAttribute("aria-current");
		});
	}
	if (navLinks.length && window.MutationObserver) {
		var mo = new MutationObserver(syncCurrent);
		navLinks.forEach(function (l) { mo.observe(l, { attributes: true, attributeFilter: ["class"] }); });
		syncCurrent();
	}

	// ---- 11. Keyboard shortcuts dialog (press ?) ----------------------------
	// Native <dialog>.showModal(): focus is trapped, the page behind is inert,
	// Escape closes, and focus returns to whatever opened it.
	(function () {
		if (typeof HTMLDialogElement !== "function") return;
		var mod = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl";
		var rows = [
			["<kbd>Tab</kbd> / <kbd>Shift</kbd> <kbd>Tab</kbd>", "Move to the next / previous item"],
			["<kbd>Enter</kbd>", "Open the focused link or button (<kbd>Space</kbd> also works on buttons)"],
			["<kbd>←</kbd> <kbd>→</kbd>", "Browse titles inside a shelf (books, films, manga, anime)"],
			["<kbd>Home</kbd> / <kbd>End</kbd>", "First / last title in a shelf"],
			["<kbd>Tab</kbd> in a shelf", "Leave the shelf and go to the next section"],
			["<kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd>", "Move between days on the GitHub contribution chart"],
			["<kbd>←</kbd> <kbd>→</kbd> in a gallery", "Previous / next photo or video"],
			["<kbd>" + mod + "</kbd> <kbd>K</kbd> or <kbd>/</kbd>", "Search the site"],
			["<kbd>Esc</kbd>", "Close a dialog, gallery, search or menu"],
			["<kbd>?</kbd>", "Show this list"]
		];
		var dlg = document.createElement("dialog");
		dlg.className = "pv-kbd";
		dlg.setAttribute("aria-labelledby", "pvKbdTitle");
		dlg.setAttribute("aria-describedby", "pvKbdIntro");
		dlg.innerHTML =
			'<div class="pv-kbd-head"><h2 id="pvKbdTitle">Keyboard shortcuts</h2>' +
			'<button type="button" class="pv-kbd-close" aria-label="Close keyboard shortcuts"><i class="fas fa-times" aria-hidden="true"></i></button></div>' +
			'<p id="pvKbdIntro" class="pv-kbd-intro">Everything on this site works without a mouse.</p>' +
			'<table class="pv-kbd-table"><caption class="sr-only">Keys and what they do</caption>' +
			'<thead class="sr-only"><tr><th scope="col">Keys</th><th scope="col">Action</th></tr></thead><tbody>' +
			rows.map(function (r) { return '<tr><th scope="row">' + r[0] + "</th><td>" + r[1] + "</td></tr>"; }).join("") +
			"</tbody></table>";
		document.body.appendChild(dlg);
		var opener = null;
		function show() {
			if (dlg.open) return;
			opener = document.activeElement;
			dlg.showModal();
			$(".pv-kbd-close", dlg).focus();
		}
		dlg.addEventListener("close", function () {
			if (opener && opener.isConnected && opener !== document.body) focusEl(opener);
			opener = null;
		});
		$(".pv-kbd-close", dlg).addEventListener("click", function () { dlg.close(); });
		// Click on the dark backdrop (outside the box) closes.
		dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
		document.addEventListener("click", function (e) {
			if (e.target.closest && e.target.closest("[data-kbd-help]")) { e.preventDefault(); show(); }
		});
		document.addEventListener("keydown", function (e) {
			if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || dlg.open || openModal) return;
			var ae = document.activeElement || {};
			if (/^(input|textarea|select)$/i.test(ae.tagName || "") || ae.isContentEditable) return;
			var mv = document.getElementById("mediaViewer");
			if ((mv && !mv.hidden) || document.querySelector(".pv-palette.pv-open")) return;
			e.preventDefault();
			show();
		});
	})();

	// ---- 12. Light / dark theme ------------------------------------------
	// The inline script in <head> has already set <html data-theme> before
	// first paint. This adds the navbar toggle, remembers the choice, follows
	// the OS setting until the visitor picks one, and keeps every toggle on the
	// page (navbar + footer note) in sync. Light = Pantone 2027 Aqua Splash.
	(function () {
		var KEY = "abj-theme", html = document.documentElement;
		var PANTONE = "Aqua Splash, Pantone\u2019s Color of the Year 2027";
		var NIGHT = "a night under the stars";
		function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
		function current() { return html.getAttribute("data-theme") === "light" ? "light" : "dark"; }
		function sync() {
			var light = current() === "light";
			$$(".pv-theme-toggle").forEach(function (b) {
				b.setAttribute("aria-pressed", light ? "true" : "false");
				b.title = light ? "Switch to dark theme (" + NIGHT + ")" : "Switch to light theme (" + PANTONE + ")";
				b.innerHTML = '<i class="fas ' + (light ? "fa-moon" : "fa-sun") + '" aria-hidden="true"></i>';
			});
			$$("[data-theme-toggle]").forEach(function (b) {
				b.textContent = light ? "Switch to dark theme" : "Switch to light theme";
			});
			var m = $('meta[name="theme-color"]');
			if (m) m.setAttribute("content", light ? "#f3faf9" : "#08090d");
			// Each theme has its own hero photo; the other one loads only on switch.
			var hero = $("#heroImg"), hs = hero && hero.getAttribute(light ? "data-src-light" : "data-src-dark");
			if (hs && hero.getAttribute("src") !== hs) { hero.src = hs; hero.setAttribute("data-lightbox-src", hs); }
		}
		function apply(t, announce) {
			if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
				html.classList.add("pv-theme-anim");
				clearTimeout(apply.t);
				apply.t = setTimeout(function () { html.classList.remove("pv-theme-anim"); }, 450);
			}
			html.setAttribute("data-theme", t);
			sync();
			if (announce) toast(t === "light" ? "Light theme on: " + PANTONE + "." : "Dark theme on: " + NIGHT + ".");
		}
		function toggle() {
			var t = current() === "light" ? "dark" : "light";
			try { localStorage.setItem(KEY, t); } catch (e) {}
			apply(t, true);
		}
		var hint = $("#mainNav .pv-k-hint"), brand = $("#mainNav .navbar-brand");
		var anchor = hint || brand;
		if (anchor) {
			var btn = document.createElement("button");
			btn.type = "button";
			btn.className = "pv-theme-toggle";
			// Fixed name + aria-pressed (a toggle button), so the label doesn't
			// change under a screen-reader user's cursor.
			btn.setAttribute("aria-label", "Light theme");
			btn.setAttribute("aria-describedby", "themeNote");
			anchor.parentNode.insertBefore(btn, anchor.nextSibling);
			btn.addEventListener("click", toggle);
		}
		document.addEventListener("click", function (e) {
			if (e.target.closest && e.target.closest("[data-theme-toggle]")) toggle();
		});
		// Follow the OS until the visitor has chosen.
		if (window.matchMedia) {
			var mq = matchMedia("(prefers-color-scheme: light)");
			var onChange = function () { if (!saved()) apply(mq.matches ? "light" : "dark", false); };
			if (mq.addEventListener) mq.addEventListener("change", onChange); else if (mq.addListener) mq.addListener(onChange);
		}
		sync();
		window.ABJ_THEME = { toggle: toggle, set: function (t) { apply(t === "light" ? "light" : "dark", false); }, get: current };
	})();

	// Mobile menu: Escape closes it and returns focus to the toggle button.
	var navCollapse = $("#navbarResponsive"), navToggle = $("#mainNav .navbar-toggler");
	if (navCollapse && navToggle) {
		document.addEventListener("keydown", function (e) {
			if (e.key !== "Escape" || !navCollapse.classList.contains("show")) return;
			if (window.jQuery) window.jQuery(navCollapse).collapse("hide");
			navToggle.focus();
		});
	}
})();

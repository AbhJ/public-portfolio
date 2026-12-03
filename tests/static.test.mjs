// Static checks — no browser needed:  node tests/static.test.mjs
// Covers the light theme (palette contrast, no-flash init script, wiring),
// the keyboard features (shelves, skip bar, shortcuts dialog) at source level,
// and the skills order. Behaviour in a real browser is covered by
// tests/browser.html (open http://127.0.0.1:8080/tests/browser.html).
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const html = read("index.html");
const light = read("css/theme-light.css");
const enhanceJs = read("js/enhance.js");
const enhanceCss = read("css/enhance.css");

let pass = 0, fail = 0;
const check = (name, ok, extra = "") => {
	if (ok) { pass++; console.log("PASS  " + name); }
	else { fail++; console.log("FAIL  " + name + (extra ? "  — " + extra : "")); }
};
const section = (t) => console.log("\n# " + t);

// ---- colour maths (WCAG 2.2) ------------------------------------------------
const hex = (h) => { h = h.replace("#", ""); if (h.length === 3) h = [...h].map((c) => c + c).join(""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const tokens = {};
for (const m of light.matchAll(/--(ls-[\w-]+):\s*(#[0-9a-f]{3,6})\b/gi)) tokens[m[1]] = m[2];

section("Light theme: palette");
check("Aqua Splash token (--ls-aqua) is defined", !!tokens["ls-aqua"]);
check("file names Pantone's Color of the Year 2027, Aqua Splash", /Aqua Splash/.test(light) && /Pantone/.test(light) && /2027/.test(light));
for (const bg of ["ls-bg", "ls-bg-2", "ls-surface"]) {
	check(`body text --ls-ink on --${bg} is ≥ 7:1 (AAA)`, ratio(tokens["ls-ink"], tokens[bg]) >= 7, ratio(tokens["ls-ink"], tokens[bg]).toFixed(2));
	for (const fg of ["ls-ink-2", "ls-ink-3", "ls-aqua-deep", "ls-aqua-ink", "ls-coral-deep"]) {
		const r = ratio(tokens[fg], tokens[bg]);
		check(`--${fg} on --${bg} is ≥ 4.5:1 (AA text)`, r >= 4.5, r.toFixed(2));
	}
	const ring = ratio(tokens["ls-aqua-deep"], tokens[bg]);
	check(`focus ring (--ls-aqua-deep) on --${bg} is ≥ 3:1`, ring >= 3, ring.toFixed(2));
}
check("white on --ls-aqua-deep buttons is ≥ 4.5:1", ratio("#ffffff", tokens["ls-aqua-deep"]) >= 4.5);
check("white on --ls-ink (footer, toast) is ≥ 7:1", ratio("#ffffff", tokens["ls-ink"]) >= 7);
check("LeetCode Easy/Medium/Hard label colours pass 4.5:1 on white",
	["#00766a", "#8a5a00", "#b3261e"].every((c) => ratio(c, "#ffffff") >= 4.5));
check("Aqua Splash itself is never used as small text colour",
	!/[^-]color:\s*var\(--ls-aqua\)/.test(light.replace(/\.footer[^{]*\{[^}]*\}/g, "")));
check("every rule in theme-light.css is scoped to the light theme (or is the toggle/note/animation)",
	light.replace(/\/\*[\s\S]*?\*\//g, "").split("}").map((r) => r.split("{")[0].trim()).filter((s) => s && !s.startsWith("@") && !/^(from|to|\d)/.test(s))
		.every((s) => s.split(",").every((p) => /html\[data-theme="light"\]|pv-theme-toggle|footer-theme-note|pv-theme-anim/.test(p))));
check("WakaTime charts drop the dark-theme invert filter in light (cards + lightbox)",
	/html\[data-theme="light"\] \.wakatime-card img,\s*html\[data-theme="light"\] \.lightbox-img\.lightbox-img--wakatime \{ filter: none !important/.test(light));
check("LeetCode heatmap card (#lc-heatmap-wrap, an id rule in styles.css) is overridden",
	/html\[data-theme="light"\] #lc-heatmap-wrap/.test(light));
check("only empty heatmap cells are re-coloured (activity levels keep their colour)",
	!/html\[data-theme="light"\] \.hm-cell\s*\{[^}]*background/.test(light) && /\.hm-lc-0 \{ background/.test(light));
check("expanded photos (lightbox + viewer) get a light backdrop and light buttons", /html\[data-theme="light"\] \.lightbox,\s*html\[data-theme="light"\] \.media-viewer \{ background: rgba\(243, 250, 249/.test(light) && /html\[data-theme="light"\] \.mv-btn \{ background: var\(--ls-surface\)/.test(light));
check("reduced motion disables the theme cross-fade", /prefers-reduced-motion: reduce\)\s*\{\s*html\.pv-theme-anim/.test(light));

section("iOS notch / status-bar strip");
{
	const styles = read("css/styles.css");
	check("root has the dark theme colour (Safari's bar-tint fallback)", /\nhtml \{[^}]*background-color: #08090d;/.test(styles));
	check("light theme: root takes the light colour", /html\[data-theme="light"\] \{ background-color: var\(--ls-bg\) !important; \}/.test(light));
	check("light theme: navbar is fully opaque (no text showing through)", /html\[data-theme="light"\] #mainNav,\s*html\[data-theme="light"\] #mainNav::before \{[^}]*background: var\(--ls-bg\) !important/.test(light) && !/#mainNav[^{]*\{[^}]*background: rgba\(243, 250, 249, 0\.9/.test(light));
	check("light theme: every notch cap layer is light (cap div + html::after + nav::before)", /html\[data-theme="light"\] \.ios-safe-area-cap,\s*html\[data-theme="light"\]::after \{ background: var\(--ls-bg\)/.test(light));
	check("touch screens drop the full-screen fixed overlays stacked above the navbar", /@media \(hover: none\) and \(pointer: coarse\) \{\s*body::before,\s*body::after \{ content: none/.test(styles));
	check("viewport still opts into edge-to-edge (viewport-fit=cover)", /viewport-fit=cover/.test(html));
}

section("Light theme: wiring in index.html");
const iEnh = html.indexOf("css/enhance.css"), iLight = html.indexOf("css/theme-light.css");
check("theme-light.css is linked", iLight > 0);
check("theme-light.css loads after styles.css and enhance.css", iLight > iEnh && iEnh > html.indexOf("css/styles.css"));
const head = html.slice(0, html.indexOf("</head>"));
const initMatch = head.match(/<script>\s*([\s\S]*?abj-theme[\s\S]*?)<\/script>/);
check("an inline theme script runs in <head> (no flash of the wrong theme)", !!initMatch);
check("theme-color meta exists before the init script", head.indexOf('name="theme-color"') < head.indexOf("abj-theme"));
check("footer note names Aqua Splash, Pantone and 2027", /footer-theme-note[\s\S]{0,400}Aqua Splash[\s\S]{0,80}Pantone[\s\S]{0,40}Color of the Year 2027/.test(html));
check("footer note describes the dark theme as a night under the stars", /footer-theme-note[\s\S]{0,300}class="ftn-dark"[\s\S]{0,160}The dark theme is <strong>a night under the stars<\/strong>/.test(html));
check("only the active theme's note shows (CSS off data-theme, no JS needed)", /\.footer-theme-note \.ftn-light \{ display: none; \}/.test(light) && /html\[data-theme="light"\] \.footer-theme-note \.ftn-light \{ display: inline; \}/.test(light) && /html\[data-theme="light"\] \.footer-theme-note \.ftn-dark \{ display: none; \}/.test(light));
check("footer note has a button to switch theme", /footer-theme-note[\s\S]{0,500}data-theme-toggle/.test(html));

section("Light theme: init script logic");
function runInit({ saved, osLight, throws }) {
	const attrs = {}, meta = { c: "#08090d", setAttribute(_, v) { this.c = v; } };
	const ctx = {
		localStorage: { getItem() { if (throws) throw new Error("blocked"); return saved; } },
		window: {}, document: { documentElement: { setAttribute: (k, v) => (attrs[k] = v) }, querySelector: () => meta },
		matchMedia: (q) => ({ matches: q.includes("light") && osLight })
	};
	ctx.window.matchMedia = ctx.matchMedia;
	vm.runInNewContext(initMatch[1], ctx);
	return { theme: attrs["data-theme"], meta: meta.c };
}
if (initMatch) {
	check("no saved choice + OS dark → dark", runInit({ saved: null, osLight: false }).theme === "dark");
	check("no saved choice + OS light → light", runInit({ saved: null, osLight: true }).theme === "light");
	check("saved 'dark' wins over OS light", runInit({ saved: "dark", osLight: true }).theme === "dark");
	check("saved 'light' wins over OS dark", runInit({ saved: "light", osLight: false }).theme === "light");
	check("junk saved value falls back to the OS", runInit({ saved: "purple", osLight: true }).theme === "light");
	check("blocked localStorage (private mode) doesn't break it", runInit({ saved: null, osLight: false, throws: true }).theme === "dark");
	check("light sets the browser theme-color to sea mist", runInit({ saved: "light" }).meta === "#f3faf9");
	check("dark keeps the dark theme-color", runInit({ saved: "dark" }).meta === "#08090d");
}

section("Light theme: toggle (js/enhance.js)");
check("toggle is a <button> with a fixed name and aria-pressed", /pv-theme-toggle[\s\S]{0,600}aria-label", "Light theme"/.test(enhanceJs) && /aria-pressed/.test(enhanceJs));
check("choice is saved under 'abj-theme'", /KEY = "abj-theme"/.test(enhanceJs) && /localStorage\.setItem\(KEY/.test(enhanceJs));
check("switching announces Aqua Splash / Pantone 2027 in the toast", /PANTONE = "Aqua Splash, Pantone\\u2019s Color of the Year 2027"/.test(enhanceJs) && /toast\(t === "light"/.test(enhanceJs));
check("switching to dark announces 'a night under the stars'", /NIGHT = "a night under the stars"/.test(enhanceJs) && /"Dark theme on: " \+ NIGHT/.test(enhanceJs));
check("follows OS changes only while no choice is saved", /if \(!saved\(\)\) apply\(mq\.matches/.test(enhanceJs));

section("Keyboard: shelves, skip bar, shortcuts");
check("shelves use a roving tabindex", /function rove\(\)/.test(enhanceJs) && /c\.tabIndex = i === current \? 0 : -1/.test(enhanceJs));
check("Alt/Ctrl/Cmd + arrows are left to the browser", /e\.altKey \|\| e\.ctrlKey \|\| e\.metaKey\) return;/.test(enhanceJs));
check("rail arrow buttons are not Tab stops", /b\.tabIndex = -1;/.test(enhanceJs));
check("shared screen-reader help #pvShelfHelp mentions arrows and Tab", /pvShelfHelp[\s\S]{0,300}arrow keys[\s\S]{0,120}Press Tab to go to the next section/.test(enhanceJs));
check("no per-shelf 'Skip … shelf' links", !/Skip (the )?(books|films|manga|anime|\w+ shelf)/i.test(enhanceJs + html));
check("skip bar says the site is fully keyboard accessible", /fully keyboard accessible — press Tab to move, Enter to open/.test(enhanceJs));
check("'?' opens the shortcuts dialog (not while typing / other modal open)", /e\.key !== "\?"[\s\S]{0,200}openModal/.test(enhanceJs) && /input\|textarea\|select/.test(enhanceJs));
check("shortcuts dialog is a native <dialog> opened with showModal()", /createElement\("dialog"\)/.test(enhanceJs) && /dlg\.showModal\(\)/.test(enhanceJs));
check("search shortcuts are blocked while a dialog is open", (enhanceJs.match(/document\.querySelector\("dialog\[open\]"\)/g) || []).length >= 2);
check("hint chip shows only for keyboard focus", /\.pv-rail:has\(:focus-visible\) \.pv-rail-hint/.test(enhanceCss));
check("footer keyboard button has a full accessible name", /footer-kbd" data-kbd-help aria-label="This site is fully keyboard accessible\. Show keyboard shortcuts"/.test(html));

section("Skills");
const badges = [...html.matchAll(/class="skill-badge">[\s\S]*?<br>([^<]+)</g)].map((m) => m[1].replace("&amp;", "&").trim());
check("first skill is 'Agentic Engineering & AI Tools'", badges[0] === "Agentic Engineering & AI Tools", badges.join(" | "));
check("no leftover plain 'AI Tools' badge", badges.filter((b) => /AI Tools/.test(b)).length === 1);

section("Interests galleries (js/media.js)");
{
	const mediaJs = read("js/media.js");
	// Evaluate just the GALLERIES literal.
	const lit = mediaJs.slice(mediaJs.indexOf("var GALLERIES = ") + 16, mediaJs.indexOf("};", mediaJs.indexOf("var GALLERIES = ")) + 1);
	const G = vm.runInNewContext("(" + lit + ")");
	const want = { strength: [5, 0], travel: [6, 1], riding: [4, 1] };
	const jpegHead = (b) => { let i = 2, out = Buffer.alloc(0); while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) { const n = b.readUInt16BE(i + 2); out = Buffer.concat([out, b.subarray(i, i + 2 + n)]); i += 2 + n; } return out; };
	for (const [k, [photos, videos]] of Object.entries(want)) {
		const items = G[k].items, p = items.filter((x) => x.src), vids = items.filter((x) => x.video);
		check(`${k}: ${photos} photos and ${videos} video(s)`, p.length === photos && vids.length === videos, `${p.length} photos, ${vids.length} videos`);
		const btn = html.match(new RegExp(`class="lifestyle-more" data-media="${k}"[^>]*aria-label="([^"]+)"><span class="lifestyle-more-pill"><i[^>]*></i> ([^<]+)<`));
		const nums = btn ? [btn[1], btn[2]].map((t) => +t.match(/\d+/)[0]) : [];
		check(`${k}: tile label and pill state the right count`, btn && nums.every((n) => n === photos) && /video/.test(btn[1]) === videos > 0 && /video/.test(btn[2]) === videos > 0, btn && btn.slice(1));
		for (const it of p) {
			const b = readFileSync(root + it.src);
			check(`${it.src}: JPEG, no GPS, under 1.5 MB, alt text`, b[0] === 0xff && b[1] === 0xd8 && !jpegHead(b).includes("GPS") && b.length < 1.5e6 && it.alt.length > 20);
		}
		for (const { video: vd } of vids) {
			const b = readFileSync(root + vd.src);
			check(`${vd.src}: H.264/AAC MP4, fast-start, no location, under 10 MB`, b.subarray(4, 8).toString() === "ftyp" && b.includes("avc1") && b.includes("mp4a") && b.indexOf("moov") < b.indexOf("mdat") && !b.includes("ISO6709") && !b.includes("quicktime.location") && b.length < 10e6);
			const pb = readFileSync(root + vd.poster);
			check(`${vd.poster}: poster is a JPEG without GPS`, pb[0] === 0xff && pb[1] === 0xd8 && !jpegHead(pb).includes("GPS"));
			check(`${vd.src}: has a name and a caption`, vd.label && vd.caption.length > 20);
		}
	}
	check("no HEIC/MOV referenced by the page", !/\.(heic|mov)\b/i.test(html + mediaJs));
}

section("Loading performance");
{
	const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((t) => /\ssrc=/.test(t));
	const eager = imgs.filter((t) => !/loading="lazy"/.test(t));
	check("every image except the hero photo is lazy-loaded", eager.length === 1 && /abj-hero/.test(eager[0]), eager);
	check("lazy images decode off the main thread", imgs.filter((t) => /loading="lazy"/.test(t)).every((t) => /decoding="async"/.test(t)));
	check("hero: one photo per theme, chosen before it downloads (no double load)", /<img id="heroImg"(?![^>]*\ssrc=)[^>]*data-src-dark="assets\/abj-hero-2026\.jpg[^"]*"[^>]*data-src-light="assets\/abj-hero-2026-light\.jpg/.test(html) && /<script>\(function \(i\) \{ var s = i\.getAttribute\(document\.documentElement\.getAttribute\("data-theme"\) === "light"/.test(html));
check("hero: theme switch swaps the photo and its zoom", /hero\.src = hs; hero\.setAttribute\("data-lightbox-src", hs\)/.test(enhanceJs));
{
	const b = readFileSync(root + "assets/abj-hero-2026-light.jpg");
	const sof = b.indexOf(Buffer.from([0xff, 0xc0])) > 0 ? b.indexOf(Buffer.from([0xff, 0xc0])) : b.indexOf(Buffer.from([0xff, 0xc2]));
	check("light hero is a 1100×1375 JPEG (same frame as dark), no EXIF/GPS, under 500 KB", b[0] === 0xff && b[1] === 0xd8 && b.readUInt16BE(sof + 5) === 1375 && b.readUInt16BE(sof + 7) === 1100 && !b.subarray(0, 4096).includes("Exif") && b.length < 5e5);
}
check("the viewer's <video> downloads nothing until opened (preload=none)", /<video class="mv-video"[^>]*preload="none"/.test(html));
	const mediaJs = read("js/media.js"), mainJs = read("js/main.js");
	check("gallery photos load only when shown (+ next/previous preload)", /img\.src = it\.src/.test(mediaJs) && /\[index \+ 1, index - 1\]/.test(mediaJs));
	check("Apple Music players are built only when the section nears the viewport", /new IntersectionObserver[\s\S]{0,400}renderNow\(p\[0\], p\[1\]\)[\s\S]{0,80}rootMargin/.test(mainJs) && /if \(near\) renderNow\(pool, count\);\s*else pending = \[pool, count\];/.test(mainJs));
	check("shelf covers/posters created by main.js are lazy", (mainJs.match(/<img src="' \+ escape\w+\([^)]*\) \+ '" alt="[^]*?loading="lazy"/g) || []).length >= 5);
}

check("viewer keeps the video-controls row's space on photos (arrows don't jump)",
	/\.mv-controls\[hidden\] \{ display: flex !important; visibility: hidden; \}/.test(enhanceCss) && !/\.mv-controls\[hidden\][^{]*\{[^}]*display: none/.test(enhanceCss));

section("Syntax");
for (const f of ["js/enhance.js", "js/media.js", "js/main.js"]) {
	let ok = true; try { execFileSync(process.execPath, ["--check", root + f], { stdio: "pipe" }); } catch { ok = false; }
	check(f + " parses", ok);
}
const braces = (s) => (s.match(/\{/g) || []).length === (s.match(/\}/g) || []).length;
check("theme-light.css braces balance", braces(light.replace(/\/\*[\s\S]*?\*\//g, "")));
check("enhance.css braces balance", braces(enhanceCss.replace(/\/\*[\s\S]*?\*\//g, "")));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

// Interests media (Strength Training / Travel / Motorcycling) — format,
// keyboard and screen-reader tests.
//
//   npm run test:media           (or: node tests/media-a11y.test.mjs)
//
// Zero dependencies: Node 22+ (global WebSocket) and Google Chrome. Starts its
// own static server and a throwaway headless Chrome, drives the page only
// through real key presses (CDP Input.dispatchKeyEvent), and reads accessible
// names from Chrome's accessibility tree — what a screen reader gets.
// Run twice: once with Chrome defaults, once with "Tab highlights links" OFF
// (macOS default in Safari, and an opt-out in Chrome), which skips <a> links.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME ||
	["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"]
		.find((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0, fail = 0;
const results = [];
function check(name, ok, detail) {
	(ok ? pass++ : fail++);
	results.push(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail !== undefined ? "  → " + JSON.stringify(detail) : ""}`);
	console.log(results[results.length - 1]);
}

// ---------------------------------------------------------------- 1. files
const PHOTOS = ["strength-tile", "strength-cover", "strength-1", "strength-3", "strength-4", "strength-5", "travel-tile", "travel-cover", "travel-2", "travel-3",
	"travel-4", "travel-5", "travel-waterfall-poster", "riding-tile", "riding-cover", "riding-2", "riding-hilltop", "riding-3", "ride-poster"]
	.map((n) => `assets/life/${n}.jpg`).concat(["assets/travel.jpg"]);
const VIDEO = "assets/life/ride.mp4";
const VIDEOS = [VIDEO, "assets/life/travel-waterfall.mp4"];

// Metadata lives in the marker segments before Start-of-Scan; scanning the
// compressed pixels would give false positives.
function jpegHeaders(b) {
	let i = 2, out = Buffer.alloc(0);
	while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
		const len = b.readUInt16BE(i + 2);
		out = Buffer.concat([out, b.subarray(i, i + 2 + len)]);
		i += 2 + len;
	}
	return out;
}

console.log("\n# Files: universal formats, no location metadata");
for (const f of PHOTOS) {
	const b = fs.readFileSync(path.join(ROOT, f));
	check(`${f} is baseline JPEG (FF D8 FF)`, b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff);
	if (f.startsWith("assets/life/")) check(`${f} has no GPS/EXIF location metadata`, !jpegHeaders(b).includes("GPS"));
	check(`${f} is under 1.5 MB`, b.length < 1.5e6, b.length);
}
for (const VIDEO of VIDEOS) {
	const b = fs.readFileSync(path.join(ROOT, VIDEO));
	check(`${VIDEO} is an MP4 container (ftyp)`, b.subarray(4, 8).toString() === "ftyp");
	check(`${VIDEO} video is H.264 (avc1)`, b.includes("avc1"));
	check(`${VIDEO} audio is AAC (mp4a)`, b.includes("mp4a"));
	check(`${VIDEO} is fast-start (moov before mdat)`, b.indexOf("moov") > -1 && b.indexOf("moov") < b.indexOf("mdat"));
	check(`${VIDEO} carries no location metadata`, !b.includes("ISO6709") && !b.includes("quicktime.location"));
	check(`${VIDEO} is under 10 MB`, b.length < 10e6, b.length);
}
{
	const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
	const js = fs.readFileSync(path.join(ROOT, "js/media.js"), "utf8");
	check("no HEIC/MOV referenced by the page", !/\.(heic|mov)\b/i.test(html + js));
}

// --------------------------------------------------------------- 2. server
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".svg": "image/svg+xml", ".pdf": "application/pdf", ".json": "application/json", ".webp": "image/webp", ".png": "image/png" };
const server = http.createServer((req, res) => {
	const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
	if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
	const size = fs.statSync(p).size, type = TYPES[path.extname(p)] || "application/octet-stream";
	const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
	if (m) { // range requests — browsers stream <video> this way
		const start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : size - 1;
		res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
		return fs.createReadStream(p, { start, end }).pipe(res);
	}
	res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
	fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// --------------------------------------------------------------- 3. chrome
async function withChrome(label, prefs, fn) {
	const prof = fs.mkdtempSync(path.join(os.tmpdir(), "media-a11y-"));
	if (prefs) { fs.mkdirSync(path.join(prof, "Default")); fs.writeFileSync(path.join(prof, "Default/Preferences"), JSON.stringify(prefs)); }
	const port = 9500 + Math.floor(Math.random() * 400);
	const ch = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`,
		"--window-size=1400,900", "--autoplay-policy=user-gesture-required", "--no-first-run", "about:blank"], { stdio: "ignore" });
	try {
		let tabs;
		for (let i = 0; i < 60 && !tabs?.length; i++) { try { tabs = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === "page"); } catch { } await sleep(250); }
		const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
		await new Promise((r) => (ws.onopen = r));
		let id = 0; const pend = new Map(); const errors = [];
		ws.onmessage = (e) => {
			const m = JSON.parse(e.data);
			if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
			if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
		};
		// A stalled call becomes a logged failure instead of hanging the whole run.
		const cdp = (method, params = {}) => new Promise((r) => {
			const i = ++id;
			const t = setTimeout(() => { if (pend.delete(i)) { console.log(`TIMEOUT ${method}`); errors.push(`CDP timeout: ${method}`); r({}); } }, 15000);
			pend.set(i, (m) => { clearTimeout(t); r(m); });
			ws.send(JSON.stringify({ id: i, method, params }));
		});
		const ev = async (x) => { const r = await cdp("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); return r.result?.result?.value; };
		const CODES = { Tab: 9, Enter: 13, Escape: 27, " ": 32, ArrowLeft: 37, ArrowRight: 39, Home: 36, End: 35 };
		const key = async (k, shift = false) => {
			const code = k === " " ? "Space" : k;
			await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: CODES[k], modifiers: shift ? 8 : 0, text: k === "Enter" ? "\r" : k === " " ? " " : undefined });
			await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: CODES[k], modifiers: shift ? 8 : 0 });
			await sleep(80);
		};
		// Accessible name/role straight from Chrome's accessibility tree.
		const ax = async (sel) => {
			const { result: { root } } = await cdp("DOM.getDocument", { depth: 0 });
			const { result } = await cdp("DOM.querySelector", { nodeId: root.nodeId, selector: sel });
			if (!result?.nodeId) return null;
			const r = await cdp("Accessibility.getPartialAXTree", { nodeId: result.nodeId, fetchRelatives: false });
			const n = r.result?.nodes?.[0];
			return n && { role: n.role?.value, name: n.name?.value || "", ignored: n.ignored, description: n.description?.value || "" };
		};
		const axFocused = async () => {
			await ev("document.activeElement.setAttribute('data-ax-probe','1')");
			const r = await ax("[data-ax-probe]");
			await ev("document.activeElement.removeAttribute('data-ax-probe')");
			return r;
		};
		await cdp("Runtime.enable"); await cdp("Page.enable"); await cdp("DOM.enable"); await cdp("Accessibility.enable");
		await cdp("Page.navigate", { url: BASE + "index.html?t=" + Date.now() });
		await sleep(4000);
		console.log(`\n# ${label}`);
		await fn({ cdp, ev, key, ax, axFocused });
		check(`[${label}] no uncaught page errors`, errors.length === 0, errors.slice(0, 3));
		ws.close();
	} finally {
		const gone = new Promise((r) => ch.once("exit", r));
		ch.kill(); await Promise.race([gone, sleep(5000)]);
	}
}

// Every gallery = [full-size tile photo, ...more]. The tile's "See more"
// button and its Expand button both open at the tile photo (item 1).
const TILES = [
	{ key: "strength", title: "Strength Training", name: /^Strength training: see all 5 photos$/, pill: "See all 5 photos",
		items: ["strength-cover", "strength-1", "strength-3", "strength-4", "strength-5"] },
	{ key: "travel", title: "Travel", name: /^Travel: see 6 photos and my waterfall video$/, pill: "6 photos + video",
		items: ["travel-cover", "travel.jpg", "travel-2", "travel-3", "travel-4", "travel-waterfall.mp4", "travel-5"] },
	{ key: "riding", title: "Motorcycling", name: /^Motorcycling: see 4 photos and my ride video$/, pill: "4 photos + video",
		items: ["riding-cover", "ride.mp4", "riding-2", "riding-hilltop", "riding-3"] },
];
const MORE = (k) => `.lifestyle-more[data-media="${k}"]`, EXP = (k) => `.lifestyle-expand[data-media="${k}"]`;
const active = `(()=>{const a=document.activeElement;if(!a)return '';const m=a.getAttribute('data-media');return m?m+':'+(a.classList.contains('lifestyle-expand')?'expand':'more'):(a.className||a.tagName)})()`;
const captionHidden = "document.getElementById('mvCaption').getBoundingClientRect().width <= 1";
const inDialog = "document.getElementById('mediaViewer').contains(document.activeElement)";
const isOpen = "!document.getElementById('mediaViewer').hidden";
const state = `(()=>({c:document.getElementById('mvCounter').textContent,src:document.getElementById('mvImg').getAttribute('src')||'',img:!document.getElementById('mvImg').hidden,vid:!document.getElementById('mvVideo').hidden,ctl:!document.querySelector('.mv-controls').hidden}))()`;
const v = `(()=>{const v=document.getElementById('mvVideo');return {t:v.currentTime,paused:v.paused,muted:v.muted,err:v.error&&v.error.code,src:v.currentSrc,hidden:v.hidden,h:v.videoHeight}})()`;
const decodes = `(async()=>{const i=document.getElementById('mvImg');if(!i.complete)await new Promise(r=>{i.onload=i.onerror=r});return i.naturalWidth>0})()`;
const visible = (sel) => `(()=>{const e=document.querySelector('${sel}'),r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&+cs.opacity>0.9})()`;

async function suite(label, { cdp, ev, key, ax, axFocused }) {
	const L = (s) => `[${label}] ${s}`;
	const counter = (t, n) => `${t.items[n - 1].endsWith(".mp4") ? "Video" : "Photo"} ${n} of ${t.items.length}`;

	// Tiles: a visible "See more" button over the photo plus a visible Expand button.
	for (const t of TILES) {
		const m = await ax(MORE(t.key)), x = await ax(EXP(t.key));
		check(L(`${t.key}: "see more" is a button`), m?.role === "button", m);
		check(L(`${t.key}: "see more" has a screen-reader name`), t.name.test(m?.name || ""), m?.name);
		check(L(`${t.key}: "see more" is described by the card text`), (m?.description || "").length > 20, m?.description);
		check(L(`${t.key}: "see more" pill is visible and reads "${t.pill}"`),
			(await ev(visible(MORE(t.key) + " .lifestyle-more-pill"))) && (await ev(`document.querySelector('${MORE(t.key)} .lifestyle-more-pill').textContent.trim()`)) === t.pill);
		check(L(`${t.key}: "see more" count matches the gallery`),
			(await ev(`ABJ_MEDIA.galleries.${t.key}.items.length`)) === t.items.length && /\d/.test(t.pill) && t.items.length === +t.pill.match(/\d+/)[0] + (/video/.test(t.pill) ? 1 : 0) && t.items.filter((x) => x.endsWith(".mp4")).length === (/video/.test(t.pill) ? 1 : 0));
		check(L(`${t.key}: Expand is a button`), x?.role === "button", x);
		check(L(`${t.key}: Expand has a screen-reader name`), /^Expand my .+ tile photo$/.test(x?.name || ""), x?.name);
		check(L(`${t.key}: Expand is visible without hovering`), await ev(visible(EXP(t.key))));
		check(L(`${t.key}: Expand is at least 44×44px`), await ev(`(()=>{const r=document.querySelector('${EXP(t.key)}').getBoundingClientRect();return r.width>=44&&r.height>=44})()`));
		for (const sel of [MORE(t.key), EXP(t.key)])
			check(L(`${t.key}: ${sel.includes("expand") ? "Expand" : "see more"} announces it opens a dialog`), (await ev(`document.querySelector('${sel}').getAttribute('aria-haspopup')`)) === "dialog");
		const alt = await ev(`document.querySelector('.lifestyle-card:has(${MORE(t.key)}) img').alt`);
		check(L(`${t.key}: tile photo has alt text`), alt && alt.length > 15, alt);
		check(L(`${t.key}: tile photo loaded`), await ev(`(async()=>{const i=document.querySelector('.lifestyle-card:has(${MORE(t.key)}) img');i.loading='eager';if(!i.complete)await new Promise(r=>{i.onload=i.onerror=r});return i.naturalWidth>0})()`));
	}
	// Tab order: each tile's Expand, then its See more.
	await ev(`(()=>{const h=[...document.querySelectorAll('h5.beyond-sub')].find(h=>/Interests/.test(h.textContent));h.setAttribute('tabindex','-1');h.focus();})()`);
	const seen = [];
	for (let i = 0; i < 6; i++) { await key("Tab"); seen.push(await ev(active)); }
	check(L("Tab visits Expand → See more for Strength, Travel, Motorcycling in order"),
		seen.join() === "strength:expand,strength:more,travel:expand,travel:more,riding:expand,riding:more", seen);
	await ev(`document.querySelector('${MORE("riding")}').focus()`);
	await key("Tab", true);
	check(L("Shift+Tab goes back from Motorcycling's See more to its Expand"), (await ev(active)) === "riding:expand");

	// Expand opens the tile photo itself, full size.
	for (const t of TILES) {
		await ev(`document.querySelector('${EXP(t.key)}').focus()`);
		await key("Enter");
		await sleep(300);
		const s = await ev(state);
		check(L(`${t.key}: Expand opens the viewer on the tile photo`), (await ev(isOpen)) && s.src.includes(t.items[0]) && s.c === counter(t, 1), s);
		check(L(`${t.key}: expanded photo is the full-size version`), await ev(`(async()=>{const i=document.getElementById('mvImg');if(!i.complete)await new Promise(r=>{i.onload=i.onerror=r});return i.naturalWidth>=1500})()`));
		check(L(`${t.key}: expanded photo has the tile's description`), (await ax("#mvImg"))?.name === (await ev(`document.querySelector('.lifestyle-card:has(${MORE(t.key)}) img').alt`)));
		await key("Escape");
		await sleep(150);
		check(L(`${t.key}: Escape returns focus to Expand`), (await ev(active)) === t.key + ":expand");
	}

	// Photo galleries via See more.
	for (const t of TILES.filter((t) => t.key !== "riding")) {
		const N = t.items.length;
		await ev(`document.querySelector('${MORE(t.key)}').focus()`);
		await key(t.key === "strength" ? "Enter" : " "); // both activation keys
		await sleep(300);
		check(L(`${t.key}: ${t.key === "strength" ? "Enter" : "Space"} on See more opens the viewer`), await ev(isOpen));
		const dlg = await ax("#mediaViewer");
		check(L(`${t.key}: viewer is a dialog named "${t.title}"`), dlg?.role === "dialog" && dlg?.name === t.title, dlg);
		check(L(`${t.key}: dialog is aria-modal`), (await ev("document.getElementById('mediaViewer').getAttribute('aria-modal')")) === "true");
		check(L(`${t.key}: dialog description includes keyboard help`), /arrow keys/.test(dlg?.description || ""), dlg?.description);
		const f = await axFocused();
		check(L(`${t.key}: focus moves to "Close viewer"`), f?.name === "Close viewer" && f?.role === "button", f);
		check(L(`${t.key}: page behind is inert`), await ev("document.querySelector('main').inert === true && document.querySelector('nav').inert === true"));
		check(L(`${t.key}: background hidden from screen readers`), (await ax("main"))?.ignored !== false || (await ax("#experience h2, main h2"))?.ignored === true);
		check(L(`${t.key}: caption is hidden on screen while the photo shows`), await ev(captionHidden));
		let s = await ev(state);
		check(L(`${t.key}: opens on "${counter(t, 1)}", the first photo (${t.items[0]})`), s.c === counter(t, 1) && s.src.includes(t.items[0]), s);
		check(L(`${t.key}: counter is a polite live region`), (await ev("document.getElementById('mvCounter').getAttribute('aria-live')")) === "polite");
		await key("Home");
		const got = [], arrows = [];
		const navPos = `[...document.querySelectorAll('.mv-nav')].map(b=>{const r=b.getBoundingClientRect();return Math.round(r.left)+','+Math.round(r.top)}).join(' ')`;
		for (let i = 0; i < N; i++) {
			s = await ev(state);
			if (t.items[i].endsWith(".mp4")) {
				await sleep(600);
				const st = await ev(v);
				got.push(st.src); arrows.push(await ev(navPos));
				const vAx = await ax("#mvVideo");
				check(L(`${t.key}: item ${i + 1} shows the video, not a photo`), s.vid && !s.img && s.ctl, s);
				check(L(`${t.key}: video ${i + 1} loads without a media error`), !st.err && st.h > 0, st);
				check(L(`${t.key}: video ${i + 1} plays muted by itself`), st.muted && !st.paused, st);
				check(L(`${t.key}: video ${i + 1} has a screen-reader name and description`), !!vAx?.name && (vAx.description || "").length > 20, vAx);
			} else {
				got.push(s.src);
				await ev(decodes); arrows.push(await ev(navPos));
				const imgAx = await ax("#mvImg");
				check(L(`${t.key}: photo ${i + 1} has a screen-reader name`), imgAx?.role === "image" && imgAx.name.length > 15, imgAx);
				check(L(`${t.key}: photo ${i + 1} decodes`), await ev(decodes));
			}
			await key("ArrowRight");
		}
		check(L(`${t.key}: arrows stay in the same place on every photo`), new Set(arrows).size === 1, arrows);
		check(L(`${t.key}: leaving the video stops it and mutes it again`), !t.items.some((x) => x.endsWith(".mp4")) || (await ev(v)).paused);
		check(L(`${t.key}: → visits all ${N} items in order`), new Set(got).size === N && t.items.every((p, i) => got[i].includes(p)), got);
		check(L(`${t.key}: → wraps back to photo 1`), (await ev(state)).c === counter(t, 1));
		await key("ArrowLeft");
		check(L(`${t.key}: ← wraps to the last photo`), (await ev(state)).c === counter(t, N));
		await key("Home");
		check(L(`${t.key}: Home → photo 1`), (await ev(state)).c === counter(t, 1));
		await key("End");
		check(L(`${t.key}: End → last photo`), (await ev(state)).c === counter(t, N));

		const stops = [];
		for (let i = 0; i < 7; i++) {
			await key("Tab");
			const a = await axFocused();
			stops.push({ inside: await ev(inDialog), name: a?.name });
		}
		check(L(`${t.key}: Tab stays inside the dialog`), stops.every((x) => x.inside), stops);
		const kindAt = (k) => (t.items[(k + N) % N].endsWith(".mp4") ? "video" : "photo");
		check(L(`${t.key}: Tab cycles Previous → Next → Close`), stops.slice(0, 3).map((x) => x.name).join("|") === `Previous ${kindAt(N - 2)}|Next ${kindAt(0)}|Close viewer`, stops.map((x) => x.name));
		check(L(`${t.key}: every Tab stop has a name`), stops.every((x) => x.name), stops);
		await key("Tab", true); await key("Tab", true);
		check(L(`${t.key}: Shift+Tab is trapped too`), await ev(inDialog));

		await ev("document.querySelector('.mv-next').focus()");
		await key("Enter");
		check(L(`${t.key}: Enter on "Next photo" advances`), (await ev(state)).c === counter(t, 1));
		await ev("document.querySelector('.mv-prev').focus()");
		await key(" ");
		check(L(`${t.key}: Space on "Previous photo" goes back`), (await ev(state)).c === counter(t, N));

		await key("Escape");
		await sleep(200);
		check(L(`${t.key}: Escape closes`), await ev("document.getElementById('mediaViewer').hidden"));
		check(L(`${t.key}: focus returns to ${t.key}'s See more`), (await ev(active)) === t.key + ":more");
		check(L(`${t.key}: page is interactive again (inert removed)`), await ev("!document.querySelector('main').inert && !document.querySelector('[data-mv-inert]')"));
	}

	// Motorcycling: opens on the tile photo; → plays the video (muted).
	const R = TILES.find((t) => t.key === "riding");
	await ev(`document.querySelector('${MORE("riding")}').focus()`);
	await key("Enter");
	await sleep(300);
	let s = await ev(state);
	check(L("riding: Enter opens the viewer on the tile photo"), (await ev(isOpen)) && s.img && !s.vid && s.c === counter(R, 1) && s.src.includes("riding-cover"), s);
	await key("ArrowRight");
	await sleep(2500);
	let st = await ev(v); s = await ev(state);
	check(L("riding: → moves to the video"), s.vid && !s.img && s.c === counter(R, 2), s);
	check(L("riding: dialog named Motorcycling"), (await ax("#mediaViewer"))?.name === "Motorcycling");
	check(L("riding: MP4 loads without a media error"), !st.err && st.src.endsWith("ride.mp4") && st.h > 0, st);
	check(L("riding: video starts playing by itself"), !st.paused && st.t > 0.3, st);
	check(L("riding: video starts muted"), st.muted === true, st);
	const vAx = await ax("#mvVideo");
	check(L("riding: video has a screen-reader name and description"), vAx?.name === "Ride video" && /winding road/.test(vAx.description), vAx);
	check(L("riding: dialog help mentions arrows and Unmute"), /arrow keys/.test((await ax("#mediaViewer"))?.description || "") && /Unmute/.test((await ax("#mediaViewer"))?.description || ""));
	check(L("riding: description is hidden on screen while the video shows"), await ev(captionHidden));
	check(L("riding: video controls are shown"), s.ctl);
	check(L("riding: focus starts on Close viewer"), (await axFocused())?.name === "Close viewer");
	const names = [];
	for (let i = 0; i < 4; i++) { await key("Tab"); names.push((await axFocused())?.name); }
	check(L("riding: Tab → Previous photo → Next photo → Pause video → Unmute video"), names.join("|") === "Previous photo|Next photo|Pause video|Unmute video", names);
	check(L("riding: Unmute button shows visible text"), (await ev("document.querySelector('.mv-mute .mv-label').textContent")) === "Unmute");
	await key("Enter");
	st = await ev(v);
	check(L("riding: Unmute turns sound on"), st.muted === false, st);
	let f = await axFocused();
	check(L("riding: button now reads \"Mute video\""), f?.name === "Mute video", f);
	await key(" ");
	check(L("riding: Space on Mute mutes again"), (await ev(v)).muted === true);
	await key("Tab", true);
	await key("Enter");
	await sleep(200);
	st = await ev(v);
	check(L("riding: Pause stops the video"), st.paused === true, st);
	check(L("riding: button now reads \"Play video\""), (await axFocused())?.name === "Play video");
	await key("Enter");
	await sleep(600);
	check(L("riding: Play resumes"), (await ev(v)).paused === false);
	// Unmute, then move on: leaving the video must stop it and re-mute it.
	await ev("document.querySelector('.mv-mute').click()");
	await key("ArrowRight");
	await sleep(300);
	st = await ev(v); s = await ev(state);
	check(L("riding: → moves from the video to photo 3 (riding-2)"), s.c === counter(R, 3) && s.img && !s.vid && s.src.includes("riding-2"), s);
	check(L("riding: leaving the video pauses and re-mutes it"), st.paused && st.muted, st);
	check(L("riding: video controls hidden on photos"), !s.ctl);
	check(L("riding: photo 3 decodes and has a name"), (await ev(decodes)) && (await ax("#mvImg"))?.name.length > 15);
	await key("ArrowRight");
	s = await ev(state);
	check(L("riding: → photo 4 (riding-hilltop, IMG_1917)"), s.c === counter(R, 4) && s.src.includes("riding-hilltop") && (await ev(decodes)), s);
	await key("ArrowRight");
	s = await ev(state);
	check(L("riding: → wraps to the tile photo"), s.c === counter(R, 1) && s.src.includes("riding-cover"), s);
	check(L("riding: Next button names the video when it is next"), (await ax(".mv-next"))?.name === "Next video");
	await key("ArrowRight");
	await sleep(1200);
	st = await ev(v); s = await ev(state);
	check(L("riding: → back to the video, playing muted again"), s.vid && s.c === counter(R, 2) && !st.paused && st.muted, { s, st });
	await key("Escape");
	await sleep(200);
	st = await ev(v);
	check(L("riding: Escape closes and pauses the video"), (await ev("document.getElementById('mediaViewer').hidden")) && st.paused, st);
	check(L("riding: focus returns to Motorcycling's See more"), (await ev(active)) === "riding:more");

	// Pointer users: clicking the tile, the X and the backdrop.
	await ev(`document.querySelector('${MORE("travel")}').click()`);
	await sleep(200);
	check(L("mouse: clicking a tile opens its gallery"), await ev(isOpen));
	await ev("document.querySelector('.mv-close').click()");
	check(L("mouse: X closes the viewer"), await ev("document.getElementById('mediaViewer').hidden"));
	await ev(`document.querySelector('${EXP("travel")}').click()`);
	await sleep(200);
	check(L("mouse: clicking Expand opens the tile photo"), (await ev(state)).src.includes("travel-cover"));
	// Real clicks at screen positions: on the photo (stays open), then on the
	// dark area beside it inside the stage (closes).
	const clickAt = async (x, y) => { for (const type of ["mousePressed", "mouseReleased"]) await cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); await sleep(250); };
	const geo = await ev(`(()=>{const i=document.getElementById('mvImg').getBoundingClientRect(),s=document.querySelector('.mv-stage').getBoundingClientRect(),n=document.querySelector('.mv-next').getBoundingClientRect();return {ix:i.left+i.width/2,iy:i.top+i.height/2,gapX:(i.right+n.left)/2,y:i.top+i.height/2,below:s.bottom+4,sideOk:n.left-i.right>20}})()`);
	await clickAt(geo.ix, geo.iy);
	check(L("mouse: clicking the photo itself keeps the viewer open"), await ev(isOpen), geo);
	await clickAt(geo.sideOk ? geo.gapX : 10, geo.y);
	check(L("mouse: clicking the dark area beside the photo closes the viewer"), await ev("document.getElementById('mediaViewer').hidden"), geo);
	await ev(`document.querySelector('${EXP("travel")}').click()`);
	await sleep(200);
	await clickAt(10, 10);
	check(L("mouse: clicking the outer backdrop closes the viewer"), await ev("document.getElementById('mediaViewer').hidden"));

	// If a photo can't load, the text alternative becomes visible.
	await ev(`document.querySelector('${MORE("strength")}').click()`);
	await sleep(300);
	await ev("document.getElementById('mvImg').src='assets/life/missing.jpg'");
	await sleep(500);
	check(L("broken photo: caption becomes visible"), !(await ev(captionHidden)));
	await key("ArrowRight");
	await sleep(500);
	check(L("next photo loads: caption hidden again"), await ev(captionHidden));
	await key("Escape");

	// No photo is reused: tile thumbnails + every gallery photo are distinct files.
	const srcs = await ev(`[...document.querySelectorAll('.lifestyle-img img')].map(i=>i.getAttribute('src')).concat(Object.values(ABJ_MEDIA.galleries).flatMap(g=>g.items.filter(x=>x.src).map(x=>x.src)))`);
	check(L("every photo file appears exactly once across tiles and galleries"), new Set(srcs).size === srcs.length, srcs);
	check(L("galleries contain exactly the expected items"), await ev(`JSON.stringify(Object.fromEntries(Object.entries(ABJ_MEDIA.galleries).map(([k,g])=>[k,g.items.map(x=>(x.src||x.video.src).split('/').pop().replace('.jpg',''))])))`) ===
		JSON.stringify(Object.fromEntries(TILES.map((t) => [t.key, t.items.map((x) => x.replace(".jpg", ""))]))));

	const alts = await ev(`[...document.querySelectorAll('.lifestyle-img img')].map(i=>i.alt).concat(Object.values(ABJ_MEDIA.galleries).flatMap(g=>g.items.map(x=>x.alt||x.video.caption)))`);
	check(L("all photo/video descriptions are first person"), alts.every((a) => /^(Me|My)\b/.test(a)), alts);

	check(L("closed viewer is hidden from screen readers"), (await ax("#mediaViewer"))?.ignored !== false);

	// Books shelf: the two latest reads are on it, with covers and names.
	for (const [id, re] of [["18872437", /^The Millionaire Fastlane.* — rated 5 of 5 on Goodreads$/], ["54898389", /^The Almanack of Naval Ravikant.* — rated 5 of 5 on Goodreads$/]]) {
		const sel = `#bookshelf-grid a.book-card[href$="/book/show/${id}"]`;
		const a = await ax(sel);
		check(L(`books: ${id} is on the shelf with a name`), a?.role === "link" && re.test(a.name), a);
		check(L(`books: ${id} cover loads`), await ev(`(async()=>{const i=document.querySelector('${sel} img');if(!i)return false;i.loading='eager';if(!i.complete)await new Promise(r=>{i.onload=i.onerror=r});return i.naturalWidth>0})()`));
	}
	check(L("books: Fastlane and Naval are the two newest cards"), await ev(`[...document.querySelectorAll('#bookshelf-grid a.book-card')].slice(0,2).map(a=>a.getAttribute('href').split('/').pop()).join()`) === "18872437,54898389");

	// Gold card edges follow the cursor: brightest at the nearest border.
	// Fresh page: these checks don't depend on the viewer state above, and
	// headless Chrome can stall on layout after minutes of media playback.
	await cdp("Page.navigate", { url: BASE + "index.html?edge=" + Date.now() });
	await sleep(4000);
	for (const sel of ["a.portfolio-card:not(.portfolio-card--split)", ".lifestyle-card"]) {
		const box = await ev(`(()=>{const e=document.querySelector('${sel}');e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height}})()`);
		await sleep(900);
		const b = await ev(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height}})()`);
		const glow = `(()=>{const e=document.querySelector('${sel}');return {on:e.classList.contains('edge-track'),x:parseFloat(e.style.getPropertyValue('--edge-x')),y:parseFloat(e.style.getPropertyValue('--edge-y')),bg:getComputedStyle(e,'::after').backgroundImage}})()`;
		const move = async (fx, fy) => { await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: b.x + b.w * fx, y: b.y + b.h * fy }); await sleep(120); return ev(glow); };
		let g = await move(0.08, 0.08);
		check(L(`${sel}: hovering near the top-left lights the edge there`), g.on && g.x < b.w * 0.2 && g.y < b.h * 0.2 && /radial-gradient/.test(g.bg), g);
		g = await move(0.92, 0.92);
		check(L(`${sel}: moving to the bottom-right moves the light with it`), g.on && g.x > b.w * 0.8 && g.y > b.h * 0.8, g);
		await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 5, y: 5 }); await sleep(120);
		g = await ev(glow);
		check(L(`${sel}: leaving the card turns the tracking off`), !g.on && !g.bg.includes("255, 226, 150"), g);
	}
}

try {
	await withChrome("Chrome defaults", null, (h) => suite("default", h));
	await withChrome("Tab skips links (macOS/Safari-style)", { webkit: { webprefs: { tabs_to_links: false } } }, (h) => suite("no-links", h));
} finally {
	server.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

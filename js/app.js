/* Study brew.
   Data lives in data/cafes.json. Land geometry lives in data/land.json.
   This file is the page: intro globe, swipe deck, saved list, postcard, city map.
   Order a walk with planRoute() in js/route.js — the map only draws what it returns. */

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[ch]));

const SAVE_KEY = "studybrew.saved.v1";
const LANG_KEY = "studybrew.lang";
const PAPERS = ["#E4DCCE", "#D5DEE3", "#E6D5CC", "#DDD8CE"];

const T = {
  zh: {
    tag1: "值得坐一下午",
    tag2: "的咖啡馆",
    hint: "拖动地球 · 点一个城市",
    enter: n => `进入 · ${n} 家咖啡店 →`,
    pass: "跳过",
    keep: "留下",
    keepWord: "留下",
    saved: "已在清单",
    inList: "已在清单",
    list: "清单",
    emptyList: "还没有留下的店",
    route: "生成路线 →",
    toMap: "整座城市的地图 →",
    undo: "上一张",
    again: "再看一遍",
    endKicker: "看完了",
    endLine: place => `${place}，这些是我会再去的。`,
    endSaved: n => n ? `清单里有 ${n} 家` : "一张都还没留下",
    soonBody: "咖啡馆名单还空着。",
    progress: (i, n) => `${i} / ${n}`,
    close: "关闭",
    remove: "移出",
    back: "← 返回",
    cafes: "咖啡店",
    count: n => `${n} 家店`,
    map: "在地图中打开 ↗",
    expand: "展开地图",
    collapse: "收起地图",
    noPin: "有几家店的位置还在确认，列表里的地图链接可以直接用",
    noTiles: "预览里加载不了街道底图，放到正式网址上就会显示",
    routeNote: "线按清单里的顺序连，还不会自己找最短的路。",
    footer: "study brew · 由 El 整理 · 2026",
    loadErr1: "名单没有载入",
    loadErr2: "刷新一下试试"
  },
  en: {
    tag1: "cafés worth",
    tag2: "a whole afternoon",
    hint: "drag the globe · tap a city",
    enter: n => `enter · ${n} café${n === 1 ? "" : "s"} →`,
    pass: "skip",
    keep: "save",
    keepWord: "save",
    saved: "saved",
    inList: "saved",
    list: "my list",
    emptyList: "Nothing saved in this city yet",
    route: "Plan route →",
    toMap: "the whole city map →",
    undo: "previous",
    again: "look again",
    endKicker: "that's the list",
    endLine: place => `The ones I'd go back to in ${place}.`,
    endSaved: n => n ? `${n} saved` : "none saved yet",
    soonBody: "The list is still empty.",
    progress: (i, n) => `${i} / ${n}`,
    close: "close",
    remove: "remove",
    back: "← back",
    cafes: "cafés",
    count: n => `${n} café${n === 1 ? "" : "s"}`,
    map: "open in maps ↗",
    expand: "expand map",
    collapse: "hide map",
    noPin: "A few pins are still being placed; the map links in the list work already",
    noTiles: "Street tiles can't load in this preview; they appear on the live site",
    routeNote: "The line follows the order you saved them. It isn't optimized yet.",
    footer: "study brew · curated by El · 2026",
    loadErr1: "the list didn't load",
    loadErr2: "refresh and try again"
  }
};

const state = {
  lang: "zh",
  view: "intro",
  city: "Hangzhou",
  deckAt: {},
  active: null,
  routeMode: false,
  routeIds: [],
  expanded: false,
  userScrolled: false,
  pc: null,
  picked: null
};

let DATA = null;
let LAND = null;
let TAGS = {};
let lock = false;
let wantEnter = false;
let lensOn = false;
let pinsReady = false;
let busyUntil = 0;
let introGen = 0;
let introTimer = 0;
let anim = 0;
let rot = [0, 0, 0];
let G = { W: 0, H: 0, R: 1, cx: 0, cy: 0, dpr: 1 };

const homeEl = $("intro");
const cv = $("globe");
const ctx = cv.getContext("2d");
const proj = d3.geoOrthographic().clipAngle(90).precision(0.4);
const gpath = d3.geoPath(proj, ctx);
const graticule = d3.geoGraticule10();

const listEl = $("list");
const appEl = $("app");
const mapEl = $("map");
let map = null;
let layer = null;
let markers = {};
let tilesFailed = false;
const LABEL_ZOOM = 15;

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function cityById(id) { return DATA.cities.find(c => c.id === id); }
function cafesIn(id) { return DATA.cafes.filter(c => c.city === id); }
function cafeById(id) { return DATA.cafes.find(c => c.id === id); }
function noteOf(c) {
  return state.lang === "en" ? (c.note_en || "") : (c.note_zh || "");
}
function introOf(c) {
  return state.lang === "en" ? (c.intro_en || "") : (c.intro_zh || "");
}
function cafeName(c) {
  return state.lang === "en" ? (c.name_en || c.name) : c.name;
}
function cafeArea(c) {
  return state.lang === "en" ? (c.area_en || "") : (c.area || "");
}
function cafeAddress(c) {
  return state.lang === "en" ? (c.address_en || "") : (c.address || "");
}
function tagText(c) {
  return (c.tags || []).map(k => (TAGS[k] ? TAGS[k][state.lang] : "")).filter(Boolean);
}
function photoSrc(c) { return c && c.photo ? "images/" + c.photo + ".jpg" : ""; }
function paperFor(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PAPERS[h % PAPERS.length];
}
function phHtml(c) {
  const name = cafeName(c);
  const short = name.length <= 8 ? " short" : "";
  return `<div class="ph" style="background:${paperFor(c.id)}"><span class="ph-mark">study brew</span><p class="ph-name${short}">${esc(name)}</p></div>`;
}
function readSaved() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; }
  catch (e) { return {}; }
}
function writeSaved(all) { localStorage.setItem(SAVE_KEY, JSON.stringify(all)); }
function savedIds(cityId) {
  const known = new Set(cafesIn(cityId).map(c => c.id));
  return (readSaved()[cityId] || []).filter(id => known.has(id));
}
function savedCafes(cityId) {
  const byId = new Map(cafesIn(cityId).map(c => [c.id, c]));
  return savedIds(cityId).map(id => byId.get(id)).filter(Boolean);
}
function isSaved(c) { return savedIds(c.city).includes(c.id); }
function remember(city, id) {
  const all = readSaved();
  const list = all[city] || [];
  if (!list.includes(id)) list.push(id);
  all[city] = list;
  writeSaved(all);
}
function forget(city, id) {
  const all = readSaved();
  all[city] = (all[city] || []).filter(x => x !== id);
  writeSaved(all);
}
function currentCafe() {
  const list = cafesIn(state.city);
  return list[state.deckAt[state.city] || 0] || null;
}
function mapUrl(c) {
  const city = cityById(c.city);
  const name = cafeName(c);
  const address = cafeAddress(c);
  if (state.lang === "zh" && city && city.maps === "amap") {
    return "https://uri.amap.com/search?keyword=" + encodeURIComponent(address || name) + "&city=" + encodeURIComponent(city.name_zh);
  }
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent((name + " " + address).trim());
}
function cityName(city) {
  return state.lang === "zh" ? city.name_zh : city.name_en;
}
function cityCaption(city) {
  const n = cafesIn(city.id).length;
  const sub = state.lang === "zh" ? (city.sub_zh || "") : (city.sub_en || "");
  const count = state.lang === "zh" ? `${n} 家咖啡店` : `${n} café${n === 1 ? "" : "s"}`;
  return sub ? `${sub} · ${count}` : count;
}
function cityPhotos(id) {
  const city = cityById(id);
  const ids = [...(city.photos || [])];
  cafesIn(id).forEach(c => { if (c.photo && !ids.includes(c.photo)) ids.push(c.photo); });
  return ids;
}

/* ---------- chrome ---------- */
function renderIntroCopy() {
  const hint = $("hint");
  if (hint) hint.textContent = T[state.lang].hint;
}
function renderNav() {
  const t = T[state.lang];
  const active = state.view === "intro" ? state.picked : state.city;
  $("cities").innerHTML = DATA.cities.map(c => {
    const label = globeName(c);
    const on = c.id === active ? " on" : "";
    return `<button type="button" class="${on}" data-city="${esc(c.id)}">${esc(label)}</button>`;
  }).join("");
  $("langBtn").innerHTML = state.lang === "zh" ? "<b>中</b> / EN" : "中 / <b>EN</b>";
  document.documentElement.lang = state.lang === "zh" ? "zh" : "en";
  $("lbClose").textContent = t.close;
}
function setLang(lang) {
  state.lang = lang;
  try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* private mode */ }
  renderIntroCopy();
  if (DATA) renderNav();
  renderLegend();
  if (state.view === "intro" && lensOn) showLens();
  if (state.view === "deck" && !lock) { renderDeck(); renderTray(); }
  if (state.view === "city") renderCity(false);
  if (state.pc && !lock) renderPostcard();
}

/* ---------- intro globe ---------- */
function lifeRoute() {
  const ids = (DATA.route || []).filter(id => cityById(id));
  const coordinates = [];
  ids.forEach((id, i) => {
    const here = cityById(id).geo;
    if (!i) { coordinates.push(here); return; }
    const prev = cityById(ids[i - 1]).geo;
    const hop = d3.geoInterpolate(prev, here);
    for (let s = 1; s <= 32; s++) coordinates.push(hop(s / 32));
  });
  return { type: "LineString", coordinates };
}
function globeName(city) { return city.name_en; }
function sizes() {
  const W = homeEl.clientWidth, H = homeEl.clientHeight;
  if (W < 20 || H < 20) return false;
  const m = W < 760;
  const R = m ? W * 0.98 : Math.min(W * 0.4, H * 0.76);
  const cx = W / 2;
  const cy = m ? H * 0.5 + R * 0.8 : H * 0.5 + R * 0.62;
  const py = m ? H * 0.42 : H * 0.47;
  const tilt = Math.asin(Math.min(0.95, Math.max(0, (cy - py) / R))) * 180 / Math.PI;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  G = { W, H, R, cx, cy, tilt, mobile: m, dpr };
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  cv.style.width = W + "px";
  cv.style.height = H + "px";
  proj.scale(R).translate([cx, cy]);
  return true;
}
function disk() { ctx.beginPath(); ctx.arc(G.cx, G.cy, G.R, 0, Math.PI * 2); }
function draw() {
  if (!G.W) return;
  const { W, H, R, cx, cy, dpr } = G;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  proj.rotate(rot);
  ctx.save();
  disk();
  ctx.shadowColor = "rgba(40,35,20,.22)";
  ctx.shadowBlur = 70;
  ctx.shadowOffsetY = 28;
  ctx.fillStyle = "#A9BCC5";
  ctx.fill();
  ctx.restore();
  const sea = ctx.createRadialGradient(cx - R * .3, cy - R * .35, R * .05, cx, cy, R);
  sea.addColorStop(0, "#C7D5DA");
  sea.addColorStop(1, "#97ADB8");
  disk();
  ctx.fillStyle = sea;
  ctx.fill();
  ctx.beginPath();
  gpath(graticule);
  ctx.strokeStyle = "rgba(30,45,60,.10)";
  ctx.lineWidth = .7;
  ctx.stroke();
  if (LAND) {
    ctx.beginPath();
    gpath(LAND);
    ctx.fillStyle = "#CFC8A4";
    ctx.fill();
    ctx.strokeStyle = "rgba(70,62,44,.8)";
    ctx.lineWidth = .8;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  const shade = ctx.createRadialGradient(cx - R * .3, cy - R * .35, R * .2, cx, cy, R * 1.02);
  shade.addColorStop(0, "rgba(255,255,255,.12)");
  shade.addColorStop(.72, "rgba(255,255,255,0)");
  shade.addColorStop(1, "rgba(40,32,18,.26)");
  disk();
  ctx.fillStyle = shade;
  ctx.fill();
  if (DATA) {
    ctx.beginPath();
    gpath(lifeRoute());
    ctx.setLineDash([1, 7]);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#C2452D";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  disk();
  ctx.strokeStyle = "rgba(50,44,32,.75)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  placePins();
}
const PIN_SVG = '<svg viewBox="0 0 18 26" aria-hidden="true"><path d="M9 0C4 0 0 4 0 9c0 6.5 9 17 9 17s9-10.5 9-17c0-5-4-9-9-9z" fill="#141414"/><circle cx="9" cy="9" r="3.3" fill="#FBFAF7"/></svg>';
const pinEls = {};
function buildPins() {
  const host = $("gpins");
  host.innerHTML = "";
  DATA.cities.forEach((c, i) => {
    const b = document.createElement("button");
    b.type = "button";
    const nearEarlier = DATA.cities.slice(0, i).some(other => d3.geoDistance(other.geo, c.geo) < 0.08);
    const faceLeft = (c.geo[0] < 0) !== nearEarlier;
    b.className = "gpin" + (faceLeft ? " left" : "");
    b.innerHTML = `${PIN_SVG}<span class="gl"><span class="nt">${i + 1}</span><span class="gname">${esc(globeName(c))}</span></span>`;
    b.addEventListener("click", e => { e.stopPropagation(); selectGlobe(c.id); });
    host.appendChild(b);
    pinEls[c.id] = b;
  });
  pinsReady = true;
}
function placePins() {
  if (!pinsReady || !DATA) return;
  const center = [-rot[0], -rot[1]];
  const lens = $("lens");
  const lr = lensOn && lens ? lens.offsetWidth / 2 : 0;
  const lx = lensOn && lens ? parseFloat(lens.style.left) || 0 : 0;
  const ly = lensOn && lens ? parseFloat(lens.style.top) || 0 : 0;
  const pts = DATA.cities.map(c => {
    const raw = proj(c.geo);
    return { c, el: pinEls[c.id], raw, p: raw ? raw.slice() : null };
  });
  for (let i = 0; i < pts.length; i++) {
    if (!pts[i].p) continue;
    for (let j = 0; j < i; j++) {
      if (!pts[j].p) continue;
      const dx = pts[i].p[0] - pts[j].p[0];
      const dy = pts[i].p[1] - pts[j].p[1];
      const d = Math.hypot(dx, dy);
      if (d >= 36) continue;
      const ux = d < 1 ? 1 : dx / d;
      const uy = d < 1 ? 0 : dy / d;
      const push = (36 - d) / 2;
      pts[i].p[0] += ux * push;
      pts[i].p[1] += uy * push;
      pts[j].p[0] -= ux * push;
      pts[j].p[1] -= uy * push;
    }
  }
  pts.forEach(({ c, el, p, raw }) => {
    if (!el || !p) return;
    const visible = d3.geoDistance(c.geo, center) < Math.PI / 2 - 0.06;
    const underLens = lensOn && raw && Math.hypot(raw[0] - lx, raw[1] - ly) < lr * 0.92;
    el.style.left = p[0] + "px";
    el.style.top = p[1] + "px";
    el.classList.toggle("hidden", !visible || (lensOn && c.id === state.city) || underLens);
  });
}
function targetRot(id) {
  const [lon, lat] = cityById(id).geo;
  return [-lon, -(lat - (G.tilt || 0)), 0];
}
const wrapA = a => ((a + 540) % 360 + 360) % 360 - 180;
function rotateTo(r1, ms, done) {
  cancelAnimationFrame(anim);
  if (!ms) {
    rot = r1.slice();
    draw();
    if (done) done();
    return;
  }
  const r0 = rot.slice();
  const dl = wrapA(r1[0] - r0[0]);
  const t0 = performance.now();
  const step = now => {
    const t = Math.min(1, (now - t0) / ms);
    const e = d3.easeCubicInOut(t);
    rot = [r0[0] + dl * e, r0[1] + (r1[1] - r0[1]) * e, 0];
    draw();
    if (t < 1) anim = requestAnimationFrame(step);
    else { rot[0] = wrapA(rot[0]); if (done) done(); }
  };
  anim = requestAnimationFrame(step);
}
function hideLens() {
  const el = $("lens");
  if (!el) return;
  el.classList.remove("on");
  lensOn = false;
  placePins();
}
function dismissLens() {
  if (state.view !== "intro") return;
  if (!lensOn && !state.picked) return;
  introGen += 1;
  cancelAnimationFrame(anim);
  clearTimeout(introTimer);
  hideLens();
  state.picked = null;
  renderNav();
  renderLegend();
}
function showLens() {
  if (!DATA || state.view !== "intro") return;
  const city = cityById(state.city);
  const t = T[state.lang];
  const lr = G.mobile ? Math.min(G.W * 0.44, 172) : Math.min(G.H * 0.31, 248);
  const ts = G.mobile ? 34 : 48;
  const rr = lr - ts * 0.6 - 12;
  const ids = cityPhotos(state.city);
  const n = ids.length ? Math.max(ids.length, G.mobile ? 12 : 16) : 0;
  const p = proj(city.geo);
  const lens = $("lens");
  lens.style.left = p[0] + "px";
  lens.style.top = p[1] + "px";
  lens.style.setProperty("--lr", lr + "px");
  lens.style.setProperty("--ts", ts + "px");
  lens.style.setProperty("--rr", rr + "px");
  let thumbs = "";
  for (let i = 0; i < n; i++) {
    const id = ids[i % ids.length];
    thumbs += `<span class="thumb" style="--a:${(360 * i / n).toFixed(2)}deg;--d:${i * 32}ms"><img src="images/${esc(id)}.jpg" alt=""></span>`;
  }
  lens.innerHTML = `
    <div class="disc"></div>
    <div class="ring">${thumbs}</div>
    <div class="lcenter">
      <span class="nt">${DATA.cities.findIndex(c => c.id === city.id) + 1}</span>
      <h1 class="lname">${esc(globeName(city))}</h1>
      <div class="lsub">${esc(city.sub_en || "")}</div>
      <button class="enter" id="enterBtn" type="button">${t.enter(cafesIn(city.id).length)}</button>
    </div>`;
  $("enterBtn").addEventListener("click", e => { e.stopPropagation(); finishIntro(); });
  lensOn = true;
  placePins();
  requestAnimationFrame(() => requestAnimationFrame(() => lens.classList.add("on")));
}
function renderLegend() {
  const el = $("legend");
  if (!el || !DATA) return;
  el.innerHTML = DATA.cities.map((c, i) =>
    `${i ? '<span class="dash"></span>' : ""}<button type="button" class="${c.id === state.picked ? "on" : ""}" data-leg="${esc(c.id)}"><span class="nt">${i + 1}</span>${esc(globeName(c))}</button>`
  ).join("");
}
function selectGlobe(id, ms) {
  if (!DATA || state.view !== "intro") return;
  if (state.picked === id && lensOn) return;
  introGen += 1;
  const gen = introGen;
  const swapping = lensOn;
  state.city = id;
  state.picked = id;
  busyUntil = performance.now() + 800;
  hideLens();
  renderNav();
  renderLegend();
  const reveal = () => {
    if (gen !== introGen || state.view !== "intro" || state.picked !== id) return;
    showLens();
    renderNav();
    renderLegend();
  };
  const go = () => rotateTo(targetRot(id), ms == null ? 1000 : ms, reveal);
  clearTimeout(introTimer);
  if (swapping) introTimer = setTimeout(go, 180);
  else go();
}
function startIntro() {
  if (!sizes()) {
    requestAnimationFrame(startIntro);
    return;
  }
  if (!pinsReady) buildPins();
  state.picked = null;
  hideLens();
  renderNav();
  renderLegend();
  const reduce = reduceMotion();
  const dest = targetRot(state.city);
  rot = reduce ? dest.slice() : [dest[0] + 70, -8, 0];
  draw();
  if (!reduce) rotateTo(dest, 1100);
}
function finishIntro() {
  if (!DATA || state.view !== "intro") return;
  state.view = "deck";
  introGen += 1;
  cancelAnimationFrame(anim);
  clearTimeout(introTimer);
  const intro = $("intro");
  const deck = $("deck");
  hideLens();
  intro.classList.add("is-leaving");
  deck.hidden = false;
  renderNav();
  renderDeck();
  renderTray();
  requestAnimationFrame(() => deck.classList.add("is-in"));
  setTimeout(() => {
    intro.hidden = true;
    intro.classList.remove("is-leaving");
  }, 480);
}
function selectCity(id) {
  if (!DATA) return;
  state.city = id;
  renderNav();
  if (state.view === "deck") { renderDeck(); renderTray(); }
  else if (state.view === "city") enterCity(id);
}
function cycleCity(dir) {
  const ids = DATA.cities.map(c => c.id);
  const i = Math.max(0, ids.indexOf(state.city));
  const next = ids[(i + dir + ids.length) % ids.length];
  if (state.view !== "intro") { selectCity(next); return; }
  if (lensOn || state.picked) selectGlobe(next);
  else {
    state.city = next;
    rotateTo(targetRot(next), reduceMotion() ? 0 : 900);
  }
}

/* ---------- deck ---------- */
function renderDeck() {
  const city = cityById(state.city);
  const t = T[state.lang];
  const cafes = cafesIn(state.city);
  $("deckTitle").textContent = cityName(city);
  $("deckSub").textContent = cityCaption(city);
  $("toMap").textContent = t.toMap;
  const stack = $("stack");
  const meta = $("deckMeta");
  if (!cafes.length) {
    $("deckCount").textContent = "";
    stack.innerHTML = soonHtml(city);
    meta.hidden = true;
    meta.innerHTML = "";
    $("actions").innerHTML = "";
    return;
  }
  const i = state.deckAt[state.city] || 0;
  if (i >= cafes.length) {
    $("deckCount").textContent = t.progress(cafes.length, cafes.length);
    stack.innerHTML = endHtml(city, cafes.length);
    meta.hidden = true;
    meta.innerHTML = "";
    $("actions").innerHTML = actionHtml(true);
    return;
  }
  $("deckCount").textContent = t.progress(i + 1, cafes.length);
  const show = cafes.slice(i, i + 3);
  stack.innerHTML = show.map((c, n) => photoCard(c, n)).reverse().join("");
  meta.hidden = false;
  meta.innerHTML = metaHtml(cafes[i]);
  $("actions").innerHTML = actionHtml(false);
  const top = stack.querySelector(".swipe.is-top");
  if (top) bindSwipe(top);
  const img = top && top.querySelector("img");
  if (img) {
    img.addEventListener("error", () => {
      img.replaceWith(nodeFrom(phHtml(cafes[i])));
      top.classList.add("is-plain");
    });
  }
}
function nodeFrom(html) {
  const h = document.createElement("div");
  h.innerHTML = html;
  return h.firstElementChild;
}
function photoCard(c, depth) {
  const src = photoSrc(c);
  const top = depth === 0;
  const stamps = top
    ? `<span class="stamp stamp-pass">${esc(T[state.lang].pass)}</span><span class="stamp stamp-keep">${esc(T[state.lang].keep)}</span>`
    : "";
  return `<article class="swipe${top ? " is-top" : ""}${src ? "" : " is-plain"}" style="--i:${depth}" data-id="${esc(c.id)}">${
    src ? `<img src="${src}" alt="${esc(cafeName(c))}" draggable="false">` : phHtml(c)
  }${stamps}</article>`;
}
function metaHtml(c) {
  const t = T[state.lang];
  const note = noteOf(c);
  const tags = tagText(c);
  const bits = tags.slice();
  if (isSaved(c)) bits.push(t.inList);
  const name = cafeName(c);
  const area = cafeArea(c);
  return `<p class="swipe-area">${esc(area)}</p>
    <h2 class="swipe-name">${esc(name)}</h2>
    <p class="swipe-note">${note ? esc(note) : "&nbsp;"}</p>
    <p class="swipe-tags">${bits.length ? esc(bits.join(" / ")) : "&nbsp;"}</p>`;
}
function soonHtml(city) {
  const n = String(DATA.cities.findIndex(c => c.id === city.id) + 1).padStart(2, "0");
  return `<article class="soon-card"><p class="soon-no">${n}</p><h2>${esc(cityName(city))}</h2><p class="soon-body">${esc(T[state.lang].soonBody)}</p></article>`;
}
function endHtml(city, n) {
  const t = T[state.lang];
  const place = state.lang === "zh" ? city.name_zh : city.name_en;
  const saved = savedIds(city.id).length;
  return `<article class="end-card"><p class="end-kicker">${esc(t.endKicker)}</p><p class="end-num">${n}</p><p class="end-line">${esc(t.endLine(place))}</p><p class="end-saved">${esc(t.endSaved(saved))}</p></article>`;
}
function actionHtml(end) {
  const t = T[state.lang];
  const undo = (state.deckAt[state.city] || 0) > 0;
  if (end) {
    const saved = savedIds(state.city).length;
    return `${undo ? `<button type="button" data-act="undo">${esc(t.undo)}</button>` : "<span></span>"}
      <button type="button" data-act="reset">${esc(t.again)}</button>
      ${saved ? `<button type="button" data-act="route">${esc(t.route)}</button>` : "<span></span>"}`;
  }
  return `<button type="button" data-act="pass" aria-keyshortcuts="ArrowLeft">← ${esc(t.pass)}</button>
    ${undo ? `<button type="button" data-act="undo">${esc(t.undo)}</button>` : "<span></span>"}
    <button type="button" data-act="keep" aria-keyshortcuts="ArrowRight">${esc(t.keep)} →</button>`;
}
function bindSwipe(card) {
  let drag = null;
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const { dx, dy, t0 } = drag;
    drag = null;
    card.classList.remove("is-dragging");
    const dt = Math.max(1, performance.now() - t0);
    const vx = dx / dt;
    const mostlyVert = Math.abs(dy) > Math.abs(dx) * 1.35;
    const go = !mostlyVert && (Math.abs(dx) > 78 || (Math.abs(dx) > 36 && Math.abs(vx) > 0.55));
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      card.style.transform = "";
      const c = currentCafe();
      if (c) openPostcard(cafesIn(state.city).map(x => x.id), c.id);
      return;
    }
    if (!go) {
      card.style.transform = "";
      card.querySelectorAll(".stamp").forEach(s => { s.style.opacity = "0"; });
      return;
    }
    commit(dx > 0 ? 1 : -1);
  };
  card.addEventListener("pointerdown", e => {
    if (lock || e.button > 0) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, t0: performance.now(), pid: e.pointerId };
    card.style.animation = "none";
    card.setPointerCapture(e.pointerId);
    card.classList.add("is-dragging");
  });
  card.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.pid) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    card.style.transform = `translate(${drag.dx}px, ${drag.dy * 0.1}px) rotate(${drag.dx / 22}deg)`;
    const p = Math.max(-1, Math.min(1, drag.dx / 120));
    const pass = card.querySelector(".stamp-pass");
    const keep = card.querySelector(".stamp-keep");
    if (pass) pass.style.opacity = String(Math.max(0, -p));
    if (keep) keep.style.opacity = String(Math.max(0, p));
  });
  card.addEventListener("pointerup", endDrag);
  card.addEventListener("pointercancel", endDrag);
}
function commit(dir) {
  const cafe = currentCafe();
  if (!cafe || lock) return;
  if (dir > 0) {
    remember(cafe.city, cafe.id);
    renderTray();
  }
  const card = document.querySelector("#stack .swipe.is-top");
  const advance = () => {
    state.deckAt[state.city] = (state.deckAt[state.city] || 0) + 1;
    lock = false;
    if (state.view === "deck") {
      renderDeck();
      renderTray();
    }
  };
  if (!card || reduceMotion()) { lock = true; advance(); return; }
  lock = true;
  card.classList.add("is-dragging");
  card.style.transition = "transform .28s ease-in, opacity .28s ease-in";
  card.getBoundingClientRect();
  card.style.transform = `translate(${dir * 130}%, 20px) rotate(${dir * 14}deg)`;
  card.style.opacity = "0";
  setTimeout(advance, 300);
}
function undo() {
  const i = state.deckAt[state.city] || 0;
  if (i <= 0 || lock) return;
  state.deckAt[state.city] = i - 1;
  renderDeck();
}
function planAndEnter() {
  const saved = savedCafes(state.city);
  if (!saved.length) return;
  const planned = (typeof planRoute === "function" ? planRoute(saved) : saved).filter(Boolean);
  enterCity(state.city, { route: true, planned });
}

/* ---------- tray ---------- */
function renderTray() {
  const t = T[state.lang];
  const items = savedCafes(state.city);
  $("tray").innerHTML = `
    <div class="tray-bar">
      <button type="button" class="tray-toggle" data-tray="toggle"><span>${esc(t.list)}</span><span class="tray-count">${items.length}</span></button>
      <button type="button" class="route-btn" data-tray="route"${items.length ? "" : " disabled"}>${esc(t.route)}</button>
    </div>
    <div class="tray-body">
      ${items.length ? `<ul class="tray-list">${items.map(c => `<li>
        <button type="button" data-tray="open" data-id="${esc(c.id)}"><span class="tray-name">${esc(cafeName(c))}</span><span class="tray-area">${esc(cafeArea(c))}</span></button>
        <button type="button" class="tray-x" data-tray="remove" data-id="${esc(c.id)}" aria-label="${esc(t.remove)}">×</button>
      </li>`).join("")}</ul>` : `<p class="tray-empty">${esc(t.emptyList)}</p>`}
    </div>`;
}

/* ---------- postcard ---------- */
function openPostcard(ids, id) {
  const list = ids.filter(x => cafeById(x));
  const i = Math.max(0, list.indexOf(id));
  state.pc = { ids: list, i };
  if (state.view === "deck") {
    const at = cafesIn(state.city).findIndex(c => c.id === list[i]);
    if (at >= 0) state.deckAt[state.city] = at;
  }
  $("tray").classList.remove("is-open");
  const el = $("postcard");
  el.hidden = false;
  renderPostcard();
  requestAnimationFrame(() => el.classList.add("on"));
  if (state.view === "city") setActive(list[i], true);
}
function closePostcard() {
  const el = $("postcard");
  el.classList.remove("on");
  el.hidden = true;
  el.innerHTML = "";
  state.pc = null;
  if (state.view === "deck") renderDeck();
}
function stepPostcard(dir) {
  const pc = state.pc;
  if (!pc || pc.ids.length < 2) return;
  pc.i = (pc.i + dir + pc.ids.length) % pc.ids.length;
  const id = pc.ids[pc.i];
  if (state.view === "deck") {
    const at = cafesIn(state.city).findIndex(c => c.id === id);
    if (at >= 0) state.deckAt[state.city] = at;
  }
  renderPostcard();
  if (state.view === "city") setActive(id, true);
}
function renderPostcard() {
  const pc = state.pc;
  if (!pc) return;
  const cafe = cafeById(pc.ids[pc.i]);
  if (!cafe) { closePostcard(); return; }
  const t = T[state.lang];
  const note = noteOf(cafe);
  const intro = introOf(cafe);
  const src = photoSrc(cafe);
  const root = $("postcard");
  root.classList.toggle("is-plain", !src);
  const name = cafeName(cafe);
  const area = cafeArea(cafe);
  const long = name.length > 16 ? " long" : "";
  root.innerHTML = `
    <button type="button" class="pc-close" data-pc="close">${esc(t.close)}</button>
    <div class="pc-media">${src ? `<img src="${src}" alt="${esc(name)}">` : phHtml(cafe)}</div>
    ${src ? `<div class="pc-shade"></div>` : ""}
    <div class="pc-copy">
      ${area ? `<p class="pc-area">${esc(area)}</p>` : ""}
      <h2 class="pc-name${long}">${esc(name)}</h2>
      ${note ? `<p class="pc-note">${esc(note)}</p>` : ""}
      ${intro ? `<p class="pc-intro">${esc(intro)}</p>` : ""}
      <div class="pc-row">
        <button type="button" data-pc="save">${esc(isSaved(cafe) ? t.saved : t.keepWord)}</button>
        <a href="${mapUrl(cafe)}" target="_blank" rel="noopener">${esc(t.map)}</a>
      </div>
    </div>`;
  const img = root.querySelector(".pc-media img");
  if (img) {
    img.addEventListener("error", () => {
      root.classList.add("is-plain");
      img.replaceWith(nodeFrom(phHtml(cafe)));
      root.querySelector(".pc-shade")?.remove();
    });
  }
}

/* ---------- lightbox (city gallery) ---------- */
const LB = { ids: [], i: 0 };
function openLB(ids, i) {
  LB.ids = ids;
  LB.i = i;
  $("lightbox").hidden = false;
  showLB(true);
}
function closeLB() { $("lightbox").hidden = true; }
function showLB(now) {
  const img = $("lbImg");
  const swap = () => { img.src = "images/" + LB.ids[LB.i] + ".jpg"; img.classList.remove("fade"); };
  if (now) swap();
  else { img.classList.add("fade"); setTimeout(swap, 160); }
  $("lbCount").textContent = (LB.i + 1) + " / " + LB.ids.length;
}
function stepLB(d) {
  LB.i = (LB.i + d + LB.ids.length) % LB.ids.length;
  showLB(false);
}

/* ---------- city map ---------- */
function ensureMap() {
  if (map) return;
  map = L.map("map", { zoomControl: false });
  L.control.zoom({ position: "bottomright" }).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).on("tileerror", () => {
    if (!tilesFailed) { tilesFailed = true; updateNote(); }
  }).addTo(map);
  layer = L.layerGroup().addTo(map);
  map.on("zoomend", updateLabels);
}
function pinIcon(n, active, routed) {
  return L.divIcon({
    className: "npin" + (active ? " is-active" : "") + (routed ? " is-route" : ""),
    html: `<span class="nt">${n}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15]
  });
}
function updateLabels() {
  if (map) mapEl.classList.toggle("labels-off", map.getZoom() < LABEL_ZOOM);
}
function updateNote() {
  const t = T[state.lang];
  const lines = [];
  if (cafesIn(state.city).some(c => c.lat == null || c.lng == null)) lines.push(t.noPin);
  if (tilesFailed) lines.push(t.noTiles);
  $("mapnote").hidden = !lines.length;
  $("mapnote").innerHTML = lines.map(esc).join("<br>");
}
function lineCafes(cafes) {
  if (!state.routeMode) return cafes.filter(c => c.lat != null && c.lng != null);
  const byId = new Map(cafes.map(c => [c.id, c]));
  return state.routeIds
    .map(id => byId.get(id))
    .filter(c => c && c.lat != null && c.lng != null);
}
function renderMarkers(resetView) {
  layer.clearLayers();
  markers = {};
  const cfg = cityById(state.city);
  if (resetView) map.setView(cfg.center, cfg.zoom, { animate: false });
  const cafes = cafesIn(state.city);
  const line = lineCafes(cafes);
  if (line.length > 1) {
    const pts = line.map(c => [c.lat, c.lng]);
    L.polyline(pts, { color: "#FFFFFF", weight: 9, opacity: .9, lineJoin: "round", lineCap: "round", interactive: false }).addTo(layer);
    L.polyline(pts, { color: "#24345A", weight: 5, opacity: .92, lineJoin: "round", lineCap: "round", interactive: false }).addTo(layer);
  }
  const routed = new Set(state.routeMode ? state.routeIds : []);
  cafes.forEach((c, i) => {
    if (c.lat == null || c.lng == null) return;
    const n = i + 1;
    const onRoute = routed.has(c.id);
    const tags = tagText(c);
    const m = L.marker([c.lat, c.lng], { icon: pinIcon(n, false, onRoute) });
    m.bindTooltip(`<b>${esc(cafeName(c))}</b>${tags.length ? `<small>${esc(tags.join(" / "))}</small>` : ""}`, {
      permanent: true, direction: "right", offset: [18, 0], className: "lbl", interactive: false
    });
    m.on("click", () => {
      state.userScrolled = true;
      setActive(c.id, false);
      scrollToCard(c.id);
      openPostcard(cafes.map(x => x.id), c.id);
    });
    m.addTo(layer);
    markers[c.id] = { m, n, routed: onRoute };
  });
  updateNote();
  updateLabels();
}
function renderList() {
  const t = T[state.lang];
  const k = state.city;
  const city = cityById(k);
  const cafes = cafesIn(k);
  const photos = cityPhotos(k);
  const routed = new Set(state.routeMode ? state.routeIds : []);
  const folio = DATA.cities.findIndex(c => c.id === k) + 1;
  listEl.innerHTML = `
    <div class="intro-block">
      <button class="back" id="backBtn" type="button">${esc(t.back)}</button>
      <div class="top"><span class="nt">${folio}</span></div>
      <h1 class="ctitle">${esc(cityName(city))}</h1>
      <div class="sub">${esc(cityCaption(city))}</div>
      ${state.routeMode ? `<p class="route-note">${esc(t.routeNote)}</p>` : ""}
      ${photos.length ? `<div class="gallery">${photos.map(id =>
        `<button type="button" data-photo="${esc(id)}" data-set="${esc(k)}" aria-label="photo"><img src="images/${esc(id)}.jpg" alt="" loading="lazy"></button>`
      ).join("")}</div>` : ""}
      ${cafes.length ? `<div class="row"><span>${esc(t.cafes)}</span><span>${esc(t.count(cafes.length))}</span></div>` : `<p class="soon-copy">${esc(t.soonBody)}</p>`}
    </div>
    ${cafes.map((x, i) => {
      const tags = tagText(x);
      const note = noteOf(x);
      const ph = photoSrc(x);
      return `<article class="card${routed.has(x.id) ? " route" : ""}" data-id="${esc(x.id)}">
        ${ph ? `<div class="card-photo"><img src="${ph}" alt="${esc(cafeName(x))}" loading="lazy"></div>` : ""}
        <div class="top"><span class="nt">${i + 1}</span><h2 class="name">${esc(cafeName(x))}</h2></div>
        ${cafeArea(x) ? `<div class="area">${esc(cafeArea(x))}</div>` : ""}
        ${note ? `<p class="note">${esc(note)}</p>` : ""}
        ${tags.length ? `<div class="tags">${esc(tags.join(" / "))}</div>` : ""}
        <div class="addr">${esc(cafeAddress(x))}</div>
        <a class="maplink" href="${mapUrl(x)}" target="_blank" rel="noopener">${esc(t.map)}</a>
      </article>`;
    }).join("")}
    <footer>${esc(t.footer)}</footer>`;
  $("backBtn").addEventListener("click", () => showDeck(state.city));
  listEl.querySelectorAll(".card").forEach(card => {
    card.addEventListener("click", e => {
      if (e.target.closest("a")) return;
      const id = card.dataset.id;
      state.userScrolled = true;
      setActive(id, true);
      openPostcard(cafes.map(c => c.id), id);
    });
  });
  observeCards();
  $("expandBtn").textContent = state.expanded ? t.collapse : t.expand;
}
function scrollToCard(id) {
  const card = listEl.querySelector(`.card[data-id="${CSS.escape(id)}"]`);
  if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
}
function setActive(id, fly) {
  const prev = markers[state.active];
  if (prev && state.active !== id) {
    prev.m.setIcon(pinIcon(prev.n, false, prev.routed));
    prev.m.setZIndexOffset(0);
    const el = prev.m.getTooltip() && prev.m.getTooltip().getElement();
    if (el) el.classList.remove("is-active");
  }
  state.active = id;
  listEl.querySelectorAll(".card").forEach(c => c.classList.toggle("active", c.dataset.id === id));
  const mk = markers[id];
  if (!mk) return;
  mk.m.setIcon(pinIcon(mk.n, true, mk.routed));
  mk.m.setZIndexOffset(1000);
  const el = mk.m.getTooltip() && mk.m.getTooltip().getElement();
  if (el) el.classList.add("is-active");
  if (fly && map) map.flyTo(mk.m.getLatLng(), Math.max(map.getZoom(), 16), { duration: 0.9 });
}
let io;
function observeCards() {
  if (io) io.disconnect();
  io = new IntersectionObserver(entries => {
    if (!state.userScrolled) return;
    const hit = entries.find(e => e.isIntersecting);
    if (hit && hit.target.dataset.id !== state.active) setActive(hit.target.dataset.id, true);
  }, { root: listEl, rootMargin: "-35% 0px -60% 0px", threshold: 0 });
  listEl.querySelectorAll(".card").forEach(c => io.observe(c));
}
function renderCity(resetView) {
  if (resetView) {
    state.active = null;
    state.userScrolled = false;
    listEl.scrollTop = 0;
  }
  const top = listEl.scrollTop;
  const active = state.active;
  ensureMap();
  map.invalidateSize();
  renderMarkers(!!resetView);
  renderList();
  if (!resetView) {
    listEl.scrollTop = top;
    if (active) setActive(active, false);
  }
}
function enterCity(id, opts) {
  opts = opts || {};
  closeLB();
  if (state.pc) {
    $("postcard").hidden = true;
    $("postcard").innerHTML = "";
    state.pc = null;
  }
  state.view = "city";
  state.city = id;
  state.routeMode = !!opts.route;
  state.routeIds = opts.route ? (opts.planned || savedCafes(id)).map(c => c.id) : [];
  $("intro").hidden = true;
  $("deck").hidden = true;
  appEl.hidden = false;
  appEl.classList.toggle("expanded", state.expanded);
  renderNav();
  requestAnimationFrame(() => {
    renderCity(true);
    setTimeout(() => { if (map) map.invalidateSize(); }, 60);
  });
}
function showDeck(id) {
  if (id) state.city = id;
  state.view = "deck";
  state.routeMode = false;
  if (state.pc) closePostcard();
  closeLB();
  $("intro").hidden = true;
  appEl.hidden = true;
  const deck = $("deck");
  deck.hidden = false;
  deck.classList.add("is-in");
  renderNav();
  renderDeck();
  renderTray();
}

/* ---------- events ---------- */
function showGlobe() {
  if (state.pc) closePostcard();
  closeLB();
  cancelAnimationFrame(anim);
  state.view = "intro";
  appEl.hidden = true;
  $("deck").hidden = true;
  const intro = $("intro");
  intro.hidden = false;
  intro.classList.remove("is-leaving");
  renderNav();
  renderIntroCopy();
  state.picked = null;
  hideLens();
  sizes();
  rot = targetRot(state.city);
  draw();
  renderLegend();
}
function bind() {
  $("homeBtn").addEventListener("click", () => {
    if (state.pc) { closePostcard(); return; }
    if (!$("lightbox").hidden) { closeLB(); return; }
    if (state.view !== "intro") showGlobe();
  });
  $("langBtn").addEventListener("click", () => setLang(state.lang === "zh" ? "en" : "zh"));
  $("cities").addEventListener("click", e => {
    const b = e.target.closest("[data-city]");
    if (!b) return;
    if (state.view === "intro") selectGlobe(b.dataset.city);
    else selectCity(b.dataset.city);
  });
  $("actions").addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b || lock) return;
    const act = b.dataset.act;
    if (act === "pass") commit(-1);
    else if (act === "keep") commit(1);
    else if (act === "undo") undo();
    else if (act === "reset") { state.deckAt[state.city] = 0; renderDeck(); }
    else if (act === "route") planAndEnter();
  });
  $("toMap").addEventListener("click", () => enterCity(state.city));
  $("deckMeta").addEventListener("click", () => {
    const c = currentCafe();
    if (c) openPostcard(cafesIn(state.city).map(x => x.id), c.id);
  });
  document.querySelector(".deck-main").addEventListener("click", () => {
    $("tray").classList.remove("is-open");
  });
  $("tray").addEventListener("click", e => {
    const b = e.target.closest("[data-tray]");
    if (!b) return;
    const kind = b.dataset.tray;
    if (kind === "toggle") $("tray").classList.toggle("is-open");
    else if (kind === "route") planAndEnter();
    else if (kind === "remove") {
      forget(state.city, b.dataset.id);
      renderTray();
      if (state.view === "deck" && !lock) renderDeck();
    } else if (kind === "open") {
      openPostcard(cafesIn(state.city).map(c => c.id), b.dataset.id);
    }
  });
  $("postcard").addEventListener("click", e => {
    const b = e.target.closest("[data-pc]");
    if (!b || !state.pc) return;
    const cafe = cafeById(state.pc.ids[state.pc.i]);
    if (b.dataset.pc === "close") closePostcard();
    else if (b.dataset.pc === "save" && cafe) {
      if (isSaved(cafe)) forget(cafe.city, cafe.id);
      else remember(cafe.city, cafe.id);
      renderPostcard();
      if (state.view === "deck") renderTray();
    }
  });
  let pcDrag = null;
  $("postcard").addEventListener("pointerdown", e => {
    if (e.target.closest("a, button")) return;
    pcDrag = { x: e.clientX, y: e.clientY, pid: e.pointerId };
  });
  $("postcard").addEventListener("pointerup", e => {
    if (!pcDrag || e.pointerId !== pcDrag.pid) return;
    const dx = e.clientX - pcDrag.x;
    const dy = e.clientY - pcDrag.y;
    pcDrag = null;
    if (dy > 70 && dy > Math.abs(dx)) closePostcard();
    else if (dx <= -48 && Math.abs(dx) > Math.abs(dy)) stepPostcard(1);
    else if (dx >= 48 && Math.abs(dx) > Math.abs(dy)) stepPostcard(-1);
  });
  $("expandBtn").addEventListener("click", () => {
    state.expanded = !state.expanded;
    appEl.classList.toggle("expanded", state.expanded);
    $("expandBtn").textContent = state.expanded ? T[state.lang].collapse : T[state.lang].expand;
    setTimeout(() => { if (map) map.invalidateSize(); }, 320);
  });
  $("lbPrev").addEventListener("click", e => { e.stopPropagation(); stepLB(-1); });
  $("lbNext").addEventListener("click", e => { e.stopPropagation(); stepLB(1); });
  $("lbClose").addEventListener("click", closeLB);
  $("lightbox").addEventListener("click", e => { if (e.target === $("lightbox")) closeLB(); });
  let lbX = null;
  $("lightbox").addEventListener("touchstart", e => { lbX = e.touches[0].clientX; }, { passive: true });
  $("lightbox").addEventListener("touchend", e => {
    if (lbX == null) return;
    const dx = e.changedTouches[0].clientX - lbX;
    if (Math.abs(dx) > 40) stepLB(dx < 0 ? 1 : -1);
    lbX = null;
  }, { passive: true });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-photo]");
    if (!b) return;
    const ids = cityPhotos(b.dataset.set);
    openLB(ids, Math.max(0, ids.indexOf(b.dataset.photo)));
  });
  ["wheel", "touchmove", "keydown"].forEach(ev => {
    listEl.addEventListener(ev, () => { state.userScrolled = true; }, { passive: true });
  });
  document.addEventListener("keydown", e => {
    const lbOpen = !$("lightbox").hidden;
    if (e.key === "Escape") {
      if (lbOpen) { closeLB(); return; }
      if (state.pc) { closePostcard(); return; }
      if (state.view === "intro" && (lensOn || state.picked)) dismissLens();
      return;
    }
    if (lbOpen) {
      if (e.key === "ArrowRight") stepLB(1);
      if (e.key === "ArrowLeft") stepLB(-1);
      return;
    }
    if (state.pc) {
      if (e.key === "ArrowRight") stepPostcard(1);
      if (e.key === "ArrowLeft") stepPostcard(-1);
      return;
    }
    if (state.view === "intro") {
      if (e.key === "Enter" && lensOn) { e.preventDefault(); finishIntro(); }
      if (e.key === "ArrowRight" || e.key === "ArrowDown") cycleCity(1);
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") cycleCity(-1);
      return;
    }
    if (state.view !== "deck") return;
    if (e.key === "ArrowLeft") { e.preventDefault(); commit(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); commit(1); }
    else if (e.key === "ArrowUp" || e.key === "Enter") {
      const c = currentCafe();
      if (c) openPostcard(cafesIn(state.city).map(x => x.id), c.id);
    }
  });
  $("legend").addEventListener("click", e => {
    const b = e.target.closest("[data-leg]");
    if (b && state.view === "intro") selectGlobe(b.dataset.leg);
  });
  let wheelAcc = 0;
  homeEl.addEventListener("wheel", e => {
    if (state.view !== "intro") return;
    e.preventDefault();
    wheelAcc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(wheelAcc) > 60) {
      if (performance.now() >= busyUntil) cycleCity(wheelAcc > 0 ? 1 : -1);
      wheelAcc = 0;
    }
  }, { passive: false });
  window.addEventListener("resize", () => {
    if (state.view === "intro") {
      sizes();
      if (lensOn) { rot = targetRot(state.city); draw(); showLens(); }
      else draw();
    } else if (state.view === "city" && map) map.invalidateSize();
  });
  let globeDrag = null;
  cv.addEventListener("pointerdown", e => {
    if (state.view !== "intro" || e.button > 0) return;
    cancelAnimationFrame(anim);
    introGen += 1;
    globeDrag = { x: e.clientX, y: e.clientY, r: rot.slice(), moved: false, pid: e.pointerId };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener("pointermove", e => {
    if (!globeDrag || e.pointerId !== globeDrag.pid) return;
    const dx = e.clientX - globeDrag.x;
    const dy = e.clientY - globeDrag.y;
    if (!globeDrag.moved && Math.hypot(dx, dy) > 4) {
      globeDrag.moved = true;
      dismissLens();
      cv.classList.add("dragging");
    }
    if (!globeDrag.moved || !G.R) return;
    const k = 57.3 / G.R;
    rot = [globeDrag.r[0] + dx * k, Math.max(-80, Math.min(80, globeDrag.r[1] - dy * k)), 0];
    draw();
  });
  const endGlobe = e => {
    if (!globeDrag || e.pointerId !== globeDrag.pid) return;
    const moved = globeDrag.moved;
    globeDrag = null;
    cv.classList.remove("dragging");
    if (!moved && state.view === "intro" && (lensOn || state.picked)) dismissLens();
  };
  cv.addEventListener("pointerup", endGlobe);
  cv.addEventListener("pointercancel", endGlobe);
}

function prepareLand(land) {
  if (!land || !land.geometry) return null;
  try {
    land.geometry.coordinates = land.geometry.coordinates.map(poly =>
      d3.geoArea({ type: "Polygon", coordinates: poly }) > 2 * Math.PI ? poly.map(r => r.slice().reverse()) : poly);
  } catch (e) { /* draw whatever arrived */ }
  return land;
}

async function boot() {
  bind();
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === "en" || stored === "zh") state.lang = stored;
  } catch (e) { /* keep zh */ }
  renderIntroCopy();
  try {
    const [cafesRes, landRes] = await Promise.all([
      fetch("data/cafes.json"),
      fetch("data/land.json")
    ]);
    if (!cafesRes.ok) throw new Error("cafes");
    DATA = await cafesRes.json();
    TAGS = DATA.tags || {};
    LAND = landRes.ok ? prepareLand(await landRes.json()) : null;
  } catch (err) {
    const t = T[state.lang];
    const hint = $("hint");
    if (hint) hint.textContent = t.loadErr1 + " · " + t.loadErr2;
    return;
  }
  if (!cityById(state.city) && DATA.cities[0]) state.city = DATA.cities[0].id;
  renderNav();
  renderIntroCopy();
  if (wantEnter) finishIntro();
  else startIntro();
}

boot();

/* Study brew.
   Data lives in data/cafes.json. Land geometry lives in data/land.json.
   This file is the page: intro globe, vertical deck, saved list, postcard, city map.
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
    saved: "已留下",
    inList: "已在清单",
    prevCafe: "上一家",
    nextCafe: "下一家",
    prevPhoto: "上一张照片",
    nextPhoto: "下一张照片",
    list: "清单",
    emptyList: "还没有留下的店",
    route: "规划路线 →",
    needTwo: "至少收藏 2 家店才能规划路线",
    exitRoute: "退出路线",
    setStart: "设为起点",
    startStop: "起点",
    walkLeg: (min, km) => `步行约 ${min} 分钟 · ${km} km`,
    rideLeg: (min, km) => `打车/地铁约 ${min} 分钟 · ${km} km`,
    routeSummary: (n, km, min) => `${n} 站 · ${km} km · 约 ${min} 分钟`,
    openGoogle: "在 Google Maps 打开路线 →",
    openAmap: "在高德地图打开路线 →",
    dropStop: "移出路线",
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
    routeNote: "",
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
    prevCafe: "previous café",
    nextCafe: "next café",
    prevPhoto: "previous photo",
    nextPhoto: "next photo",
    list: "my list",
    emptyList: "Nothing saved in this city yet",
    route: "Plan route →",
    needTwo: "Save at least 2 cafés to plan a route",
    exitRoute: "Exit route",
    setStart: "Set as start",
    startStop: "Start",
    walkLeg: (min, km) => `Walk ~${min} min · ${km} km`,
    rideLeg: (min, km) => `Transit or ride ~${min} min · ${km} km`,
    routeSummary: (n, km, min) => `${n} stop${n === 1 ? "" : "s"} · ${km} km · ~${min} min`,
    openGoogle: "Open in Google Maps →",
    openAmap: "Open in Amap →",
    dropStop: "Remove from route",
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
    routeNote: "",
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
  routeStartId: null,
  needTwo: false,
  expanded: false,
  userScrolled: false,
  pc: null,
  picked: null,
  hood: {},
  deckPhoto: {}
};

/* Neighborhood groups, matched on area_en. A city with no cafés gets no bar. */
const HOODS = {
  Hangzhou: [
    { id: "shangcheng", zh: "上城", en: "Shangcheng", areas: ["Shangcheng District"] },
    { id: "gongshu", zh: "拱墅", en: "Gongshu", areas: ["Gongshu District"] },
    { id: "xihu", zh: "西湖", en: "West Lake", areas: ["Xihu District"] },
    { id: "fuyang", zh: "富阳", en: "Fuyang", areas: ["Fuyang District"] }
  ],
  Shanghai: [
    { id: "xuhui", zh: "徐汇", en: "Xuhui", areas: ["Xuhui District"] },
    { id: "huangpu", zh: "黄浦", en: "Huangpu", areas: ["Huangpu District"] },
    { id: "jingan", zh: "静安", en: "Jing'an", areas: ["Jing'an District"] },
    { id: "changning", zh: "长宁", en: "Changning", areas: ["Changning District"] }
  ],
  Michigan: [
    { id: "downtown", zh: "市中心", en: "Downtown", areas: ["Ann Arbor · Downtown", "Ann Arbor · Main Street"] },
    { id: "campus", zh: "校园", en: "Campus", areas: ["Ann Arbor · Near Central Campus", "Ann Arbor · South University"] },
    { id: "canton", zh: "坎顿", en: "Canton", areas: ["Canton"] }
  ],
  "New York": [
    { id: "east", zh: "东村", en: "East Village", areas: ["East Village", "Alphabet City"] },
    { id: "village", zh: "诺丽塔 · 西村", en: "Nolita / West Village", areas: ["Nolita", "West Village", "SoHo", "NoHo", "NoHo · Multiple NYC locations"] },
    { id: "fidi", zh: "金融区", en: "FiDi", areas: ["Financial District"] },
    { id: "midtown", zh: "中城", en: "Midtown", areas: ["Midtown", "Midtown East", "NoMad"] },
    { id: "brooklyn", zh: "布鲁克林", en: "Brooklyn", areas: ["Williamsburg, Brooklyn", "Bushwick, Brooklyn", "Greenpoint, Brooklyn"] }
  ],
  sf: [
    { id: "mission", zh: "米慎", en: "Mission", areas: ["Mission"] },
    { id: "soma", zh: "南市场 · 金融区", en: "SoMa / FiDi", areas: ["SoMa", "Ferry Building", "Financial District"] },
    { id: "north", zh: "北滩 · 滨海", en: "North Beach / Marina", areas: ["North Beach", "Russian Hill", "Cow Hollow", "Marina"] },
    { id: "castro", zh: "卡斯特罗 · 海特", en: "Castro / Haight", areas: ["Castro", "Haight", "Lower Haight"] },
    { id: "sunset", zh: "里士满 · 日落", en: "Richmond / Sunset", areas: ["Inner Richmond", "Inner Sunset", "Outer Sunset", "Ocean Beach"] },
    { id: "bernal", zh: "伯纳尔高地", en: "Bernal Heights", areas: ["Bernal Heights"] }
  ]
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
let globeDrag = null;
let hoverPanX = null;
let inertiaVel = null;
let globeSpinning = false;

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
function hoodGroups(cityId) {
  return (HOODS[cityId] || []).filter(g => cafesIn(cityId).some(c => g.areas.includes(c.area_en)));
}
function activeHood(cityId) {
  const id = state.hood[cityId] || "";
  return hoodGroups(cityId).find(g => g.id === id) || null;
}
function visibleCafes(id) {
  const all = cafesIn(id);
  const hood = activeHood(id);
  if (!hood) return all;
  const areas = new Set(hood.areas);
  return all.filter(c => areas.has(c.area_en));
}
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
function cafePhotos(c) {
  if (!c) return [];
  const list = Array.isArray(c.photos) ? c.photos.filter(Boolean) : [];
  if (list.length) return list;
  return c.photo ? [c.photo] : [];
}
function photoSrc(c) {
  const photos = cafePhotos(c);
  return photos.length ? "images/" + photos[0] + ".jpg" : "";
}
function cafePhotoIndex(c) {
  const photos = cafePhotos(c);
  if (!photos.length) return 0;
  const i = state.deckPhoto[c.id] || 0;
  return ((i % photos.length) + photos.length) % photos.length;
}
function deckPhotoSrc(c) {
  const photos = cafePhotos(c);
  if (!photos.length) return "";
  return "images/" + photos[cafePhotoIndex(c)] + ".jpg";
}
function syncDeckPhotoUi(cafe) {
  const photos = cafePhotos(cafe);
  const card = document.querySelector("#stack .swipe.is-top");
  if (!card || !cafe) return;
  const img = card.querySelector("img");
  const src = deckPhotoSrc(cafe);
  if (img && src) img.src = src;
  const count = card.querySelector(".deck-photo-count");
  if (count && photos.length > 1) count.textContent = (cafePhotoIndex(cafe) + 1) + " / " + photos.length;
}
function stepDeckPhoto(cafe) {
  const photos = cafePhotos(cafe);
  if (!cafe || photos.length < 2) return;
  state.deckPhoto[cafe.id] = (cafePhotoIndex(cafe) + 1) % photos.length;
  syncDeckPhotoUi(cafe);
}
function preloadStems(stems) {
  stems.forEach(stem => {
    if (!stem) return;
    const img = new Image();
    img.src = "images/" + stem + ".jpg";
  });
}
function paperFor(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PAPERS[h % PAPERS.length];
}
function phHtml(c) {
  const name = cafeName(c);
  const tier = name.length > 20 ? " long" : name.length <= 8 ? " short" : "";
  return `<div class="ph" style="background:${paperFor(c.id)}"><span class="ph-mark">study brew</span><p class="ph-name${tier}">${esc(name)}</p></div>`;
}
function igHandle(c) {
  return String(c && c.ig || "").replace(/^@/, "").trim();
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
  const list = visibleCafes(state.city);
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
  const n = visibleCafes(city.id).length;
  const sub = state.lang === "zh" ? (city.sub_zh || "") : (city.sub_en || "");
  const count = state.lang === "zh" ? `${n} 家咖啡店` : `${n} café${n === 1 ? "" : "s"}`;
  return sub ? `${sub} · ${count}` : count;
}
function collectPhotos(id, cafes) {
  const city = cityById(id);
  const ids = [...(city.photos || [])];
  cafes.forEach(c => {
    cafePhotos(c).forEach(p => { if (p && !ids.includes(p)) ids.push(p); });
  });
  return ids;
}
function cityPhotos(id) { return collectPhotos(id, cafesIn(id)); }
function galleryPhotos(id) { return collectPhotos(id, visibleCafes(id)); }
function lensCityName(city) {
  return state.lang === "zh" ? (city.name_zh || "") : (city.name_en || "");
}
function lensCitySub(city) {
  return state.lang === "zh" ? (city.sub_zh || "") : (city.sub_en || "");
}

let hoodReveal = false;
let hoodSig = "";
const hoodScroll = {};
function hoodLabel(zh, en) {
  return state.lang === "zh" ? zh : en;
}
function hoodButton(id, zh, en, on) {
  return `<button type="button" class="hood${on ? " on" : ""}" data-hood="${esc(id)}" aria-pressed="${on ? "true" : "false"}">${esc(hoodLabel(zh, en))}</button>`;
}
function revealActiveHood(row) {
  if (!row || !row.getClientRects().length) return;
  const on = row.querySelector(".hood.on");
  if (!on) return;
  const pad = 14;
  const start = on.offsetLeft;
  const end = start + on.offsetWidth;
  const viewL = row.scrollLeft;
  const viewR = viewL + row.clientWidth;
  if (start >= viewL + pad && end <= viewR - pad) {
    hoodScroll[state.city] = row.scrollLeft;
    return;
  }
  let left = viewL;
  if (end > viewR - pad) left = end - row.clientWidth + pad;
  if (start < left + pad) left = Math.max(0, start - pad);
  row.scrollLeft = left;
  hoodScroll[state.city] = left;
}
function renderHoods() {
  const el = $("hoods");
  if (!el || !DATA) return;
  const onView = state.view === "deck" || state.view === "city";
  const groups = hoodGroups(state.city);
  const show = onView && !state.routeMode && groups.length > 0 && cafesIn(state.city).length > 0;
  const active = state.hood[state.city] || "";
  const sig = (show ? "1" : "0") + "|" + state.view + "|" + state.city + "|" + active + "|" + state.lang + "|" + groups.map(g => g.id).join(",");
  if (sig !== hoodSig) {
    hoodSig = sig;
    if (!show) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.hidden = false;
    el.innerHTML = `<div class="hood-row">${hoodButton("", "全部", "All", !active)}${groups.map(g => hoodButton(g.id, g.zh, g.en, g.id === active)).join("")}</div>`;
    const row = el.querySelector(".hood-row");
    if (row && !hoodReveal) row.scrollLeft = hoodScroll[state.city] || 0;
  }
  revealActiveHood(el.querySelector(".hood-row"));
}
function setHood(id) {
  const next = id || "";
  const changed = (state.hood[state.city] || "") !== next;
  state.hood[state.city] = next;
  if (changed) {
    state.deckAt[state.city] = 0;
    resetWheel();
    deckToken += 1;
    deckQueued = 0;
    lock = false;
    state.active = null;
    state.userScrolled = false;
  }
  hoodReveal = true;
  if (state.view === "deck") {
    if (changed) renderDeck();
    else renderHoods();
  } else if (state.view === "city") {
    if (changed) renderCity(true, true);
    else {
      renderHoods();
      if (map) framePins(true);
    }
  } else renderHoods();
  hoodReveal = false;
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
  renderHoods();
  if (state.view === "intro" && lensOn) refreshLensCopy();
  if (state.view === "deck") {
    renderTray();
    if (lock) deckDirty = true;
    else renderDeck();
  }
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
  if (window.GlobePaint && GlobePaint.active) GlobePaint.resize(G);
  return true;
}
function disk() { ctx.beginPath(); ctx.arc(G.cx, G.cy, G.R, 0, Math.PI * 2); }
function drawClassic() {
  const { W, H, R, cx, cy } = G;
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
}
function drawPaintOverlay() {
  if (!DATA) return;
  ctx.beginPath();
  gpath(lifeRoute());
  ctx.setLineDash([1, 7]);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#C2452D";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.setLineDash([]);
}
function draw() {
  if (!G.W) return;
  const { W, H, dpr } = G;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  proj.rotate(rot);
  if (window.GlobePaint && GlobePaint.active) {
    GlobePaint.draw(G, rot);
    drawPaintOverlay();
  } else {
    drawClassic();
  }
  placePins();
}
function syncGlobePaint() {
  if (!window.GlobePaint || !GlobePaint.active) return;
  const hide = document.hidden || state.view !== "intro";
  GlobePaint.setFrozen(reduceMotion());
  GlobePaint.setPaused(hide);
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
    b.innerHTML = `${PIN_SVG}<span class="gl"><span class="gname">${esc(globeName(c))}</span></span>`;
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
    // Hide a neighbour whose label would sit under the lens, not only a pin whose point does.
    const underLens = lensOn && raw && Math.hypot(raw[0] - lx, raw[1] - ly) < lr + (G.mobile ? 20 : 64);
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
function stopGlobeMotion() {
  cancelAnimationFrame(anim);
  anim = 0;
  inertiaVel = null;
  globeSpinning = false;
}
function rotateTo(r1, ms, done) {
  stopGlobeMotion();
  if (!ms) {
    rot = r1.slice();
    draw();
    if (done) done();
    return;
  }
  globeSpinning = true;
  const r0 = rot.slice();
  const dl = wrapA(r1[0] - r0[0]);
  const t0 = performance.now();
  const step = now => {
    const t = Math.min(1, (now - t0) / ms);
    const e = d3.easeCubicInOut(t);
    rot = [r0[0] + dl * e, r0[1] + (r1[1] - r0[1]) * e, 0];
    draw();
    if (t < 1) anim = requestAnimationFrame(step);
    else {
      rot[0] = wrapA(rot[0]);
      globeSpinning = false;
      if (done) done();
    }
  };
  anim = requestAnimationFrame(step);
}
function clampGlobeLat(v) {
  return Math.max(-80, Math.min(80, v));
}
function runGlobeInertia() {
  if (!inertiaVel || state.view !== "intro" || globeDrag) {
    inertiaVel = null;
    globeSpinning = false;
    return;
  }
  inertiaVel.x *= 0.935;
  inertiaVel.y *= 0.935;
  if (Math.abs(inertiaVel.x) < 0.02 && Math.abs(inertiaVel.y) < 0.02) {
    inertiaVel = null;
    globeSpinning = false;
    rot[0] = wrapA(rot[0]);
    draw();
    return;
  }
  rot = [rot[0] + inertiaVel.x, clampGlobeLat(rot[1] + inertiaVel.y), 0];
  draw();
  anim = requestAnimationFrame(runGlobeInertia);
}
function pinNearPointer(clientX, clientY) {
  const box = homeEl.getBoundingClientRect();
  const x = clientX - box.left;
  const y = clientY - box.top;
  return Object.keys(pinEls).some(id => {
    const el = pinEls[id];
    if (!el || el.classList.contains("hidden")) return false;
    const px = parseFloat(el.style.left) || 0;
    const py = parseFloat(el.style.top) || 0;
    const cx = el.classList.contains("left") ? px - 36 : px + 36;
    const cy = py - 16;
    return Math.hypot(x - px, y - py) < 42 || Math.hypot(x - cx, y - cy) < 58;
  });
}
function pointerOnGlobe(clientX, clientY) {
  if (!G.R) return false;
  const box = homeEl.getBoundingClientRect();
  const x = clientX - box.left;
  const y = clientY - box.top;
  return Math.hypot(x - G.cx, y - G.cy) <= G.R + 10;
}
function lookAtCity(id) {
  if (!DATA || state.view !== "intro" || !cityById(id) || globeDrag) return;
  const dest = targetRot(id);
  const facing = Math.abs(wrapA(dest[0] - rot[0])) < 1.4 && Math.abs(dest[1] - rot[1]) < 1.4;
  if (facing) return;
  if (lensOn || state.picked) {
    hideLens();
    state.picked = null;
    renderNav();
  }
  introGen += 1;
  clearTimeout(introTimer);
  hoverPanX = null;
  rotateTo(dest, reduceMotion() ? 0 : 820);
}
const RING_IDLE = 360 / 160000;
const RING_DRAG_PX = 8;
const RING_VEL_MAX = 0.22;
const ring = {
  angle: 0,
  vel: RING_IDLE,
  raf: 0,
  lastT: 0,
  paused: false,
  dragging: false,
  hoverAng: null,
  hoverX: 0,
  hoverY: 0,
  hoverT: 0,
  focus: null,
  focusBusy: false,
  flyers: []
};
let lensPtr = null;

function wrapDeg(d) {
  return ((d + 540) % 360 + 360) % 360 - 180;
}
function clampRingVel(v) {
  return Math.max(-RING_VEL_MAX, Math.min(RING_VEL_MAX, v));
}
function idleRingVel() {
  return reduceMotion() ? 0 : RING_IDLE;
}
function ringNode() {
  const lens = $("lens");
  return lens ? lens.querySelector(".ring") : null;
}
function applyRingTransform() {
  const el = ringNode();
  if (el) el.style.transform = "rotate(" + ring.angle + "deg)";
}
function stopRingMotion() {
  if (ring.raf) cancelAnimationFrame(ring.raf);
  ring.raf = 0;
  ring.lastT = 0;
  ring.dragging = false;
  ring.hoverAng = null;
  lensPtr = null;
  const lens = $("lens");
  if (lens) lens.classList.remove("is-dragging");
}
function tickRing(now) {
  ring.raf = 0;
  if (!lensOn || state.view !== "intro") return;
  const dt = ring.lastT ? Math.min(34, now - ring.lastT) : 16.67;
  ring.lastT = now;
  if (!ring.paused && !ring.dragging) {
    const idle = idleRingVel();
    if (reduceMotion()) ring.vel = 0;
    else {
      const k = 1 - Math.pow(0.935, dt / 16.67);
      ring.vel += (idle - ring.vel) * k;
      if (Math.abs(ring.vel - idle) < 0.000015) ring.vel = idle;
    }
    ring.angle = (ring.angle + ring.vel * dt) % 360;
    if (ring.angle < 0) ring.angle += 360;
    applyRingTransform();
  }
  ring.raf = requestAnimationFrame(tickRing);
}
function startRingMotion() {
  stopRingMotion();
  ring.paused = !!ring.focus;
  ring.vel = idleRingVel();
  applyRingTransform();
  ring.lastT = 0;
  if (ringNode()) ring.raf = requestAnimationFrame(tickRing);
}
function lensBox() {
  const lens = $("lens");
  return lens ? lens.getBoundingClientRect() : null;
}
function pointerRingAngle(clientX, clientY) {
  const box = lensBox();
  if (!box) return 0;
  return Math.atan2(clientY - (box.top + box.height / 2), clientX - (box.left + box.width / 2)) * 180 / Math.PI;
}
function pointerRingDelta(clientX, clientY, prevX, prevY, prevAng) {
  const box = lensBox();
  if (!box) return { delta: 0, ang: prevAng };
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const dist = Math.hypot(clientX - cx, clientY - cy);
  const ang = Math.atan2(clientY - cy, clientX - cx) * 180 / Math.PI;
  if (dist > box.width * 0.22 && prevAng != null) return { delta: wrapDeg(ang - prevAng), ang };
  return { delta: (clientX - prevX) * 0.42, ang };
}
function setRingHover(thumb) {
  const ringEl = ringNode();
  if (!ringEl) return;
  ringEl.classList.toggle("is-hovering", !!thumb);
  ringEl.querySelectorAll(".thumb.is-hot").forEach(el => {
    if (el !== thumb) el.classList.remove("is-hot");
  });
  if (thumb) thumb.classList.add("is-hot");
}
function pointerOnRingBand(clientX, clientY) {
  const box = lensBox();
  if (!box) return false;
  const dist = Math.hypot(clientX - (box.left + box.width / 2), clientY - (box.top + box.height / 2));
  const lr = box.width / 2;
  const rr = parseFloat(($("lens").style.getPropertyValue("--rr") || "0")) || lr * 0.62;
  return dist >= rr * 0.78 && dist <= lr + 6;
}
function clearRingFlyers() {
  ring.flyers.forEach(el => el.remove());
  ring.flyers = [];
}
function thumbAngle(thumb) {
  return ring.angle + (parseFloat(thumb.style.getPropertyValue("--a")) || 0);
}
function clampNum(v, a, b) {
  return Math.max(a, Math.min(b, v));
}
function rectsOverlap(a, b, gap) {
  return !(a.right + gap < b.left || a.left - gap > b.right || a.bottom + gap < b.top || a.top - gap > b.bottom);
}
function cardRect(x, y, w, h) {
  return { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 };
}
function coversCenterCopy(x, y, w, h) {
  const card = cardRect(x, y, w, h);
  return [".lname", ".lsub", ".enter"].some(sel => {
    const el = document.querySelector("#lens " + sel);
    if (!el) return false;
    return rectsOverlap(card, el.getBoundingClientRect(), 8);
  });
}
function enlargePose(thumb) {
  const start = thumbPose(thumb);
  const lens = lensBox();
  if (!lens) return null;
  const cx = lens.left + lens.width / 2;
  const cy = lens.top + lens.height / 2;
  const nav = document.querySelector(".nav");
  const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
  const pad = 10;
  const minTop = Math.max(pad, navBottom + 6);
  let scale = G.mobile ? 3.2 : 3.6;
  let pose = null;
  for (let step = 0; step < 8; step++) {
    let w = start.w * scale;
    let h = start.h * scale;
    const maxW = window.innerWidth - pad * 2;
    const maxH = window.innerHeight - minTop - pad;
    if (w > maxW) { h *= maxW / w; w = maxW; }
    if (h > maxH) { w *= maxH / h; h = maxH; }
    const dx = start.x - cx;
    const dy = start.y - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const lift = Math.max(12, start.w * 0.7);
    let x = start.x + ux * lift;
    let y = start.y + uy * lift;
    const fit = () => {
      x = clampNum(x, pad + w / 2, window.innerWidth - pad - w / 2);
      y = clampNum(y, minTop + h / 2, window.innerHeight - pad - h / 2);
    };
    fit();
    let guard = 0;
    while (coversCenterCopy(x, y, w, h) && guard++ < 24) {
      x += ux * 4;
      y += uy * 4;
      fit();
      if (coversCenterCopy(x, y, w, h) && guard > 8) break;
    }
    if (!coversCenterCopy(x, y, w, h)) {
      pose = { x, y, w, h, angle: 0 };
      break;
    }
    scale *= 0.9;
  }
  return pose || { x: start.x, y: start.y, w: start.w * 2.6, h: start.h * 2.6, angle: 0 };
}
function placeFocusCard(pose) {
  const lens = $("lens");
  const box = lens && lens.querySelector(".ring-focus");
  if (!lens || !box || !pose) return;
  const lr = lens.getBoundingClientRect();
  box.style.width = pose.w + "px";
  box.style.height = pose.h + "px";
  box.style.left = (pose.x - lr.left - pose.w / 2) + "px";
  box.style.top = (pose.y - lr.top - pose.h / 2) + "px";
}
function thumbPose(thumb) {
  const face = thumb.querySelector(".thumb-face") || thumb;
  const r = face.getBoundingClientRect();
  return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    w: face.offsetWidth,
    h: face.offsetHeight,
    angle: thumbAngle(thumb)
  };
}
function makeFlyer(src, pose, base) {
  const el = document.createElement("div");
  el.className = "ring-flyer";
  const bw = (base && base.w) || pose.w;
  const bh = (base && base.h) || pose.h;
  el.dataset.w = String(bw);
  el.dataset.h = String(bh);
  el.style.width = bw + "px";
  el.style.height = bh + "px";
  el.innerHTML = `<img src="${esc(src)}" alt="">`;
  $("lens").appendChild(el);
  ring.flyers.push(el);
  setFlyerPose(el, pose);
  return el;
}
function setFlyerPose(el, pose) {
  const lens = $("lens").getBoundingClientRect();
  const bw = parseFloat(el.dataset.w) || pose.w;
  const bh = parseFloat(el.dataset.h) || pose.h;
  const x = pose.x - lens.left;
  const y = pose.y - lens.top;
  const sx = pose.w / bw;
  const sy = pose.h / bh;
  el.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-50%) rotate(" + pose.angle + "deg) scale(" + sx + "," + sy + ")";
}
function flyPose(el, from, to, ms, done) {
  if (reduceMotion() || !ms) {
    setFlyerPose(el, to);
    if (done) done();
    return;
  }
  const t0 = performance.now();
  const step = now => {
    const t = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - t, 3);
    setFlyerPose(el, {
      x: from.x + (to.x - from.x) * e,
      y: from.y + (to.y - from.y) * e,
      w: from.w + (to.w - from.w) * e,
      h: from.h + (to.h - from.h) * e,
      angle: from.angle + wrapDeg(to.angle - from.angle) * e
    });
    if (t < 1) requestAnimationFrame(step);
    else if (done) done();
  };
  requestAnimationFrame(step);
}
function showFocusNow(focus) {
  const lens = $("lens");
  const box = lens.querySelector(".ring-focus");
  const img = box.querySelector("img");
  img.src = "images/" + focus.photo + ".jpg";
  placeFocusCard(focus.pose);
  box.classList.add("is-on");
  lens.classList.add("is-focus");
  ring.paused = true;
  ring.vel = 0;
}
function hideFocusNow() {
  const lens = $("lens");
  if (!lens) return;
  const box = lens.querySelector(".ring-focus");
  if (box) {
    box.classList.remove("is-on");
    const img = box.querySelector("img");
    if (img) img.removeAttribute("src");
  }
  lens.classList.remove("is-focus");
  lens.querySelectorAll(".thumb.is-lifted").forEach(el => el.classList.remove("is-lifted"));
  ring.focus = null;
  ring.paused = false;
  ring.vel = idleRingVel();
}
function openRingFocus(thumb) {
  if (!thumb || ring.focusBusy) return;
  const photo = thumb.dataset.ringPhoto;
  if (!photo) return;
  const lens = $("lens");
  if (!lens) return;
  const prev = ring.focus;
  const start = thumbPose(thumb);
  const dest = enlargePose(thumb);
  if (!dest) return;
  const next = { photo, thumb, pose: dest };
  ring.focusBusy = true;
  ring.paused = true;
  ring.vel = 0;
  const jobs = [];
  if (prev && prev.thumb && prev.thumb.isConnected && prev.pose) {
    const from = prev.pose;
    const back = thumbPose(prev.thumb);
    const flyer = makeFlyer("images/" + prev.photo + ".jpg", from, from);
    const focusEl = lens.querySelector(".ring-focus");
    if (focusEl) focusEl.classList.remove("is-on");
    jobs.push(new Promise(resolve => flyPose(flyer, from, back, 380, () => {
      prev.thumb.classList.remove("is-lifted");
      flyer.remove();
      resolve();
    })));
  }
  thumb.classList.add("is-lifted");
  const flyerIn = makeFlyer("images/" + photo + ".jpg", start, dest);
  jobs.push(new Promise(resolve => flyPose(flyerIn, start, dest, 420, resolve)));
  Promise.all(jobs).then(() => {
    clearRingFlyers();
    ring.focus = next;
    showFocusNow(next);
    ring.focusBusy = false;
  });
}
function closeRingFocus(immediate) {
  if (!ring.focus && !ring.focusBusy) return;
  if (ring.focusBusy && !immediate) return;
  const focus = ring.focus;
  const lens = $("lens");
  if (!lens) {
    ring.focus = null;
    ring.focusBusy = false;
    return;
  }
  if (immediate || reduceMotion() || !focus || !focus.thumb || !focus.thumb.isConnected) {
    clearRingFlyers();
    hideFocusNow();
    ring.focusBusy = false;
    return;
  }
  ring.focusBusy = true;
  const from = focus.pose || enlargePose(focus.thumb);
  const back = thumbPose(focus.thumb);
  const flyer = makeFlyer("images/" + focus.photo + ".jpg", from, from);
  const box = lens.querySelector(".ring-focus");
  if (box) box.classList.remove("is-on");
  flyPose(flyer, from, back, 380, () => {
    clearRingFlyers();
    hideFocusNow();
    ring.focusBusy = false;
  });
}
function refreshLensCopy() {
  if (!lensOn || !DATA) return;
  const city = cityById(state.city);
  if (!city) return;
  const name = lensCityName(city);
  const nameEl = document.querySelector("#lens .lname");
  const subEl = document.querySelector("#lens .lsub");
  const enter = $("enterBtn");
  if (nameEl) {
    nameEl.textContent = name;
    nameEl.classList.toggle("long", name.length > 12);
  }
  if (subEl) subEl.textContent = lensCitySub(city);
  if (enter) enter.textContent = T[state.lang].enter(cafesIn(city.id).length);
}
function hideLens() {
  const el = $("lens");
  stopRingMotion();
  clearRingFlyers();
  ring.focus = null;
  ring.focusBusy = false;
  ring.paused = false;
  ring.angle = 0;
  if (!el) return;
  el.classList.remove("on", "is-focus", "is-dragging");
  lensOn = false;
  placePins();
}
function dismissLens() {
  if (state.view !== "intro") return;
  if (ring.focus || ring.focusBusy) {
    closeRingFocus();
    return;
  }
  if (!lensOn && !state.picked) return;
  introGen += 1;
  stopGlobeMotion();
  clearTimeout(introTimer);
  hideLens();
  state.picked = null;
  renderNav();
}
function showLens() {
  if (!DATA || state.view !== "intro") return;
  const city = cityById(state.city);
  const t = T[state.lang];
  const lr = G.mobile ? Math.min(G.W * 0.44, 172) : Math.min(G.H * 0.31, 248);
  const ts = G.mobile ? 34 : 48;
  const ids = cityPhotos(state.city);
  const n = ids.length ? Math.max(ids.length, G.mobile ? 12 : 16) : 0;
  // No photos yet: keep the paper disc, and give the name the room the ring would have used.
  const rr = n ? lr - ts * 0.6 - 12 : lr * 0.72;
  const p = proj(city.geo);
  const lens = $("lens");
  const gname = lensCityName(city);
  stopRingMotion();
  clearRingFlyers();
  ring.focus = null;
  ring.focusBusy = false;
  ring.paused = false;
  lens.classList.remove("is-focus", "is-dragging");
  lens.classList.toggle("is-bare", n === 0 && cafesIn(city.id).length > 0);
  lens.style.left = p[0] + "px";
  lens.style.top = p[1] + "px";
  lens.style.setProperty("--lr", lr + "px");
  lens.style.setProperty("--ts", ts + "px");
  lens.style.setProperty("--rr", rr + "px");
  let thumbs = "";
  for (let i = 0; i < n; i++) {
    const id = ids[i % ids.length];
    thumbs += `<span class="thumb" data-ring-photo="${esc(id)}" style="--a:${(360 * i / n).toFixed(2)}deg;--d:${i * 32}ms"><span class="thumb-face"><img src="images/${esc(id)}.jpg" alt=""></span></span>`;
  }
  lens.innerHTML = `
    <div class="disc"></div>
    <div class="ring">${thumbs}</div>
    <div class="lcenter">
      <h1 class="lname${gname.length > 12 ? " long" : ""}">${esc(gname)}</h1>
      <div class="lsub">${esc(lensCitySub(city))}</div>
      <button class="enter" id="enterBtn" type="button">${t.enter(cafesIn(city.id).length)}</button>
    </div>
    <div class="ring-focus">
      <img alt="">
    </div>`;
  $("enterBtn").addEventListener("click", e => { e.stopPropagation(); finishIntro(); });
  lensOn = true;
  applyRingTransform();
  placePins();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    lens.classList.add("on");
    if (n) startRingMotion();
  }));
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
  const reveal = () => {
    if (gen !== introGen || state.view !== "intro" || state.picked !== id) return;
    showLens();
    renderNav();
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
  stopGlobeMotion();
  syncGlobePaint();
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
    if (state.view !== "deck") return;
    intro.hidden = true;
    intro.classList.remove("is-leaving");
  }, 480);
}
function selectCity(id) {
  if (!DATA) return;
  state.city = id;
  state.needTwo = false;
  renderNav();
  if (state.view === "deck") {
    resetWheel();
    deckToken += 1;
    deckQueued = 0;
    lock = false;
    renderDeck();
    renderTray();
  }
  else if (state.view === "city") {
    state.routeMode = false;
    state.routeIds = [];
    state.routeStartId = null;
    enterCity(id);
  }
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
let deckToken = 0;
let deckDirty = false;
let deckDrag = null;
let swallowClick = false;
let deckQueued = 0;
const wheel = { acc: 0, dir: 0, timer: 0, gesture: false };

function resetWheel() {
  wheel.acc = 0;
  wheel.dir = 0;
  wheel.gesture = false;
  clearTimeout(wheel.timer);
}
function releaseWheel() {
  if (lock) {
    wheel.timer = setTimeout(releaseWheel, 40);
    return;
  }
  wheel.gesture = false;
  wheel.acc = 0;
  wheel.dir = 0;
}
function deckIndex() {
  const n = visibleCafes(state.city).length;
  let i = state.deckAt[state.city] || 0;
  if (i < 0) i = 0;
  if (n && i >= n) i = n - 1;
  state.deckAt[state.city] = i;
  return i;
}
function renderDeck(opts) {
  opts = opts || {};
  renderHoods();
  const city = cityById(state.city);
  const t = T[state.lang];
  const cafes = visibleCafes(state.city);
  $("deckTitle").textContent = cityName(city);
  $("deckSub").textContent = cityCaption(city);
  $("toMap").textContent = t.toMap;
  const stack = $("stack");
  const meta = $("deckMeta");
  if (!cafes.length) {
    deckToken += 1;
    lock = false;
    $("deckCount").textContent = "";
    stack.classList.remove("is-moving");
    stack.innerHTML = soonHtml(city);
    meta.hidden = true;
    meta.innerHTML = "";
    $("actions").innerHTML = "";
    return;
  }
  const i = deckIndex();
  const cafe = cafes[i];
  $("deckCount").textContent = t.progress(i + 1, cafes.length);
  meta.hidden = false;
  meta.innerHTML = metaHtml(cafe);
  $("actions").innerHTML = actionHtml(i, cafes.length);
  preloadAround(i);
  const top = stack.querySelector(".swipe.is-top");
  if (top && top.dataset.id === cafe.id && !opts.dir) {
    refreshCardText(top, cafe);
    deckDirty = false;
    return;
  }
  if (opts.dir && top && !reduceMotion()) {
    slideTo(stack, top, cafe, opts.dir);
    return;
  }
  deckToken += 1;
  lock = false;
  deckDirty = false;
  stack.classList.remove("is-moving");
  stack.innerHTML = photoCard(cafe);
  wirePhoto(stack.querySelector(".swipe"), cafe);
}
function refreshCardText(card, cafe) {
  const img = card.querySelector("img");
  const name = cafeName(cafe);
  if (img) {
    img.alt = name;
    const src = deckPhotoSrc(cafe);
    if (src && img.getAttribute("src") !== src) img.src = src;
  }
  const photos = cafePhotos(cafe);
  const count = card.querySelector(".deck-photo-count");
  if (count && photos.length > 1) count.textContent = (cafePhotoIndex(cafe) + 1) + " / " + photos.length;
  const el = card.querySelector(".ph-name");
  if (el) {
    el.textContent = name;
    el.classList.toggle("short", name.length <= 8);
    el.classList.toggle("long", name.length > 20);
  }
}
function preloadAround(i) {
  const cafes = visibleCafes(state.city);
  [i - 1, i, i + 1].forEach(k => {
    if (k < 0 || k >= cafes.length) return;
    preloadStems(cafePhotos(cafes[k]));
  });
}
function wirePhoto(card, cafe) {
  if (!card) return;
  const img = card.querySelector("img");
  if (!img || img.dataset.wired) return;
  img.dataset.wired = "1";
  img.addEventListener("error", () => {
    img.replaceWith(nodeFrom(phHtml(cafe)));
    card.classList.add("is-plain");
  });
}
function slideTo(stack, outgoing, cafe, dir) {
  const token = ++deckToken;
  const incoming = nodeFrom(photoCard(cafe));
  incoming.classList.remove("is-top");
  incoming.classList.add("is-incoming");
  incoming.style.transition = "none";
  incoming.style.transform = `translateY(${dir > 0 ? "100%" : "-100%"})`;
  stack.classList.add("is-moving");
  stack.appendChild(incoming);
  wirePhoto(incoming, cafe);
  lock = true;
  let settled = false;
  const finish = () => {
    if (settled || token !== deckToken) return;
    settled = true;
    if (outgoing.isConnected) outgoing.remove();
    incoming.classList.remove("is-incoming");
    incoming.classList.add("is-top");
    incoming.style.transition = "";
    incoming.style.transform = "";
    stack.classList.remove("is-moving");
    lock = false;
    const queued = deckQueued;
    deckQueued = 0;
    if (deckDirty && state.view === "deck") {
      deckDirty = false;
      renderDeck();
      renderTray();
    }
    if (queued && state.view === "deck" && !lock) stepDeck(queued);
  };
  requestAnimationFrame(() => {
    if (token !== deckToken) return;
    incoming.getBoundingClientRect();
    const ease = "transform .46s cubic-bezier(.22, .82, .2, 1)";
    outgoing.style.transition = ease;
    incoming.style.transition = ease;
    outgoing.style.transform = `translateY(${dir > 0 ? "-100%" : "100%"})`;
    incoming.style.transform = "translateY(0)";
  });
  incoming.addEventListener("transitionend", e => {
    if (e.target === incoming && e.propertyName === "transform") finish();
  });
  setTimeout(finish, 560);
}
function nudgeDeck(dir) {
  const card = document.querySelector("#stack .swipe.is-top");
  if (!card || lock || reduceMotion()) return;
  lock = true;
  const token = ++deckToken;
  card.style.transition = "transform .15s ease-out";
  card.style.transform = `translateY(${dir > 0 ? "-14px" : "14px"})`;
  setTimeout(() => {
    if (token !== deckToken) return;
    card.style.transition = "transform .28s cubic-bezier(.2, .8, .2, 1)";
    card.style.transform = "translateY(0)";
    setTimeout(() => {
      if (token !== deckToken) return;
      card.style.transition = "";
      card.style.transform = "";
      lock = false;
      const queued = deckQueued;
      deckQueued = 0;
      if (deckDirty && state.view === "deck") {
        deckDirty = false;
        renderDeck();
      }
      if (queued && state.view === "deck" && !lock) stepDeck(queued);
    }, 280);
  }, 140);
}
function stepDeck(dir) {
  const cafes = visibleCafes(state.city);
  if (!cafes.length || state.view !== "deck") return;
  if (lock) {
    deckQueued = dir;
    return;
  }
  const i = deckIndex();
  const next = i + dir;
  if (next < 0 || next >= cafes.length) {
    nudgeDeck(dir);
    return;
  }
  state.deckAt[state.city] = next;
  renderDeck({ dir });
}
function toggleSavedCafe(cafe) {
  if (!cafe) return;
  if (isSaved(cafe)) forget(cafe.city, cafe.id);
  else remember(cafe.city, cafe.id);
  syncSaveButton(cafe);
  renderTray();
  syncRouteAfterListChange();
}
function syncSaveButton(cafe) {
  if (!cafe) return;
  const on = isSaved(cafe);
  const label = on ? T[state.lang].saved : T[state.lang].keep;
  const apply = btn => {
    btn.textContent = label;
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  };
  const deckBtn = document.querySelector("#actions .save-btn");
  if (deckBtn && currentCafe() && currentCafe().id === cafe.id) apply(deckBtn);
  if (!state.pc) return;
  const shown = cafeById(state.pc.ids[state.pc.i]);
  const pcBtn = document.querySelector("#postcard [data-pc='save']");
  if (pcBtn && shown && shown.id === cafe.id) apply(pcBtn);
}
function nodeFrom(html) {
  const h = document.createElement("div");
  h.innerHTML = html;
  return h.firstElementChild;
}
function saveButtonHtml(c) {
  const t = T[state.lang];
  const on = isSaved(c);
  return `<button type="button" class="save-btn${on ? " is-on" : ""}" data-act="save" aria-pressed="${on ? "true" : "false"}" aria-keyshortcuts="Space Enter">${esc(on ? t.saved : t.keep)}</button>`;
}
function photoCard(c) {
  const src = deckPhotoSrc(c);
  const photos = cafePhotos(c);
  const multi = photos.length > 1;
  const count = multi ? `<span class="deck-photo-count">${cafePhotoIndex(c) + 1} / ${photos.length}</span>` : "";
  return `<article class="swipe is-top${src ? "" : " is-plain"}${multi ? " is-multi" : ""}" data-id="${esc(c.id)}">${
    src ? `<img src="${src}" alt="${esc(cafeName(c))}" draggable="false">${count}` : phHtml(c)
  }</article>`;
}
function metaHtml(c) {
  const note = noteOf(c);
  const tags = tagText(c);
  const name = cafeName(c);
  const area = cafeArea(c);
  return `<p class="swipe-area">${esc(area)}</p>
    <h2 class="swipe-name">${esc(name)}</h2>
    <p class="swipe-note">${note ? esc(note) : "&nbsp;"}</p>
    <p class="swipe-tags">${tags.length ? esc(tags.join(" / ")) : "&nbsp;"}</p>`;
}
function soonHtml(city) {
  const n = String(DATA.cities.findIndex(c => c.id === city.id) + 1).padStart(2, "0");
  return `<article class="soon-card"><p class="soon-no">${n}</p><h2>${esc(cityName(city))}</h2><p class="soon-body">${esc(T[state.lang].soonBody)}</p></article>`;
}
function actionHtml(i, n) {
  const t = T[state.lang];
  const cafe = visibleCafes(state.city)[i];
  return `<button type="button" class="step" data-act="prev" aria-label="${esc(t.prevCafe)}" aria-keyshortcuts="ArrowUp k"${i <= 0 ? " disabled" : ""}>↑</button>
    ${cafe ? saveButtonHtml(cafe) : "<span></span>"}
    <button type="button" class="step" data-act="next" aria-label="${esc(t.nextCafe)}" aria-keyshortcuts="ArrowDown j"${i >= n - 1 ? " disabled" : ""}>↓</button>`;
}
function pinnedSaved(cityId) {
  return savedCafes(cityId).filter(c => c.lat != null && c.lng != null);
}
function plannedRoute(cityId) {
  const saved = savedCafes(cityId);
  const startId = state.routeStartId;
  return (typeof planRoute === "function" ? planRoute(saved, { startId }) : saved).filter(Boolean);
}
function routeStops() {
  const byId = new Map(cafesIn(state.city).map(c => [c.id, c]));
  return state.routeIds.map(id => byId.get(id)).filter(c => c && c.lat != null && c.lng != null);
}
function planAndEnter() {
  const saved = savedCafes(state.city);
  const pinned = pinnedSaved(state.city);
  if (pinned.length < 2) {
    state.needTwo = true;
    renderTray();
    $("tray").classList.add("is-open");
    return;
  }
  state.needTwo = false;
  state.hood[state.city] = "";
  state.routeStartId = null;
  enterCity(state.city, { route: true, planned: plannedRoute(state.city) });
}
function applyPlannedRoute() {
  const planned = plannedRoute(state.city);
  state.routeIds = planned.map(c => c.id);
  if (state.routeStartId && !state.routeIds.includes(state.routeStartId)) state.routeStartId = null;
}
function syncRouteAfterListChange() {
  if (!state.routeMode || state.view !== "city") return;
  if (pinnedSaved(state.city).length < 2) {
    exitRouteMode();
    return;
  }
  applyPlannedRoute();
  renderCity(true, true);
}
function exitRouteMode() {
  if (!state.routeMode) return;
  state.routeMode = false;
  state.routeIds = [];
  state.routeStartId = null;
  state.active = null;
  appEl.classList.remove("route-mode");
  if (state.view === "city") renderCity(true, true);
}
function setRouteStart(id) {
  if (!state.routeMode || !id) return;
  state.routeStartId = id;
  applyPlannedRoute();
  renderCity(true, true);
}
function dropRouteStop(id) {
  if (!id) return;
  forget(state.city, id);
  renderTray();
  syncRouteAfterListChange();
}
function focusRouteStop(id, fly) {
  if (!id) return;
  setActive(id, !!fly);
  const row = listEl.querySelector(`.route-stop[data-id="${CSS.escape(id)}"]`);
  if (row) row.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "nearest" });
}

/* ---------- tray ---------- */
function renderTray() {
  const t = T[state.lang];
  const items = savedCafes(state.city);
  if (pinnedSaved(state.city).length >= 2) state.needTwo = false;
  $("tray").innerHTML = `
    <div class="tray-bar">
      <button type="button" class="tray-toggle" data-tray="toggle"><span>${esc(t.list)}</span><span class="tray-count">${items.length}</span></button>
      <button type="button" class="route-btn" data-tray="route">${esc(t.route)}</button>
    </div>
    ${state.needTwo ? `<p class="tray-hint">${esc(t.needTwo)}</p>` : ""}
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
  const opened = cafeById(list[i]);
  const startPhoto = state.view === "deck" && opened ? cafePhotoIndex(opened) : 0;
  state.pc = { ids: list, i, photo: startPhoto };
  if (state.view === "deck") {
    const at = visibleCafes(state.city).findIndex(c => c.id === list[i]);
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
  rememberPostcardPhoto();
  const el = $("postcard");
  el.classList.remove("on");
  el.hidden = true;
  el.innerHTML = "";
  state.pc = null;
  if (state.view === "deck") renderDeck();
}
function rememberPostcardPhoto() {
  const pc = state.pc;
  if (!pc) return;
  const cafe = cafeById(pc.ids[pc.i]);
  if (cafe) state.deckPhoto[cafe.id] = pc.photo || 0;
}
function stepPostcard(dir) {
  const pc = state.pc;
  if (!pc || pc.ids.length < 2) return;
  pc.i = (pc.i + dir + pc.ids.length) % pc.ids.length;
  pc.photo = 0;
  const id = pc.ids[pc.i];
  if (state.view === "deck") {
    const at = visibleCafes(state.city).findIndex(c => c.id === id);
    if (at >= 0) state.deckAt[state.city] = at;
  }
  renderPostcard();
  if (state.view === "city") setActive(id, true);
}
function stepPhoto(dir) {
  const pc = state.pc;
  if (!pc) return;
  const cafe = cafeById(pc.ids[pc.i]);
  const photos = cafePhotos(cafe);
  if (photos.length < 2) return;
  pc.photo = (pc.photo + dir + photos.length) % photos.length;
  const img = document.querySelector("#postcard .pc-media img");
  if (img) img.src = "images/" + photos[pc.photo] + ".jpg";
  document.querySelectorAll("#postcard .pc-dot").forEach((dot, n) => {
    dot.classList.toggle("on", n === pc.photo);
    dot.setAttribute("aria-selected", n === pc.photo ? "true" : "false");
  });
  const count = document.querySelector("#postcard .pc-count");
  if (count) count.textContent = (pc.photo + 1) + " / " + photos.length;
  rememberPostcardPhoto();
}
function renderPostcard() {
  const pc = state.pc;
  if (!pc) return;
  const cafe = cafeById(pc.ids[pc.i]);
  if (!cafe) { closePostcard(); return; }
  const t = T[state.lang];
  const note = noteOf(cafe);
  const intro = introOf(cafe);
  const photos = cafePhotos(cafe);
  const pi = photos.length ? ((pc.photo || 0) % photos.length + photos.length) % photos.length : 0;
  pc.photo = pi;
  const src = photos.length ? "images/" + photos[pi] + ".jpg" : "";
  preloadStems(photos);
  const multi = photos.length > 1;
  const root = $("postcard");
  root.classList.toggle("is-plain", !src);
  root.classList.toggle("is-multi", multi);
  const name = cafeName(cafe);
  const area = cafeArea(cafe);
  const long = name.length > 16 ? " long" : "";
  const on = isSaved(cafe);
  const ig = igHandle(cafe);
  const frames = multi ? `
    <button type="button" class="pc-nav pc-prev" data-pc="photo" data-dir="-1" aria-label="${esc(t.prevPhoto)}">‹</button>
    <button type="button" class="pc-nav pc-next" data-pc="photo" data-dir="1" aria-label="${esc(t.nextPhoto)}">›</button>
    <div class="pc-count">${pi + 1} / ${photos.length}</div>
    <div class="pc-dots">${photos.map((_, n) =>
      `<button type="button" class="pc-dot${n === pi ? " on" : ""}" data-pc="dot" data-i="${n}" aria-label="${n + 1} / ${photos.length}" aria-selected="${n === pi ? "true" : "false"}"></button>`
    ).join("")}</div>` : "";
  root.innerHTML = `
    <button type="button" class="pc-close" data-pc="close">${esc(t.close)}</button>
    <div class="pc-media">${src ? `<img src="${src}" alt="${esc(name)}">` : phHtml(cafe)}${frames}</div>
    ${src ? `<div class="pc-shade"></div>` : ""}
    <div class="pc-copy">
      ${area ? `<p class="pc-area">${esc(area)}</p>` : ""}
      <h2 class="pc-name${long}">${esc(name)}</h2>
      ${note ? `<p class="pc-note">${esc(note)}</p>` : ""}
      ${intro ? `<p class="pc-intro">${esc(intro)}</p>` : ""}
      <div class="pc-row">
        <button type="button" data-pc="save" class="${on ? "is-on" : ""}" aria-pressed="${on ? "true" : "false"}">${esc(on ? t.saved : t.keepWord)}</button>
        ${ig ? `<a href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">@${esc(ig)}</a>` : ""}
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
  map.on("zoomend", () => { updateLabels(); spreadRouteMarkers(); });
}
function pinIcon(n, active, routed, dim) {
  const stop = state.routeMode && routed;
  const size = stop ? 26 : 30;
  return L.divIcon({
    className: "npin" + (active ? " is-active" : "") + (routed ? " is-route" : "") + (dim ? " is-dim" : "") + (stop ? " is-stop" : ""),
    html: `<span class="nt">${n}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
}
function spreadRouteMarkers() {
  if (!map || !state.routeMode) return;
  const stops = routeStops();
  if (stops.length < 2) return;
  const pts = stops.map(c => map.latLngToLayerPoint([c.lat, c.lng]));
  const shift = stops.map(() => [0, 0]);
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const dx = (pts[j].x + shift[j][0]) - (pts[i].x + shift[i][0]);
      const dy = (pts[j].y + shift[j][1]) - (pts[i].y + shift[i][1]);
      const d = Math.hypot(dx, dy);
      if (d >= 28) continue;
      const ux = d < 1 ? 0 : dx / d;
      const uy = d < 1 ? -1 : dy / d;
      const push = (28 - d) / 2;
      shift[i][0] -= ux * push;
      shift[i][1] -= uy * push;
      shift[j][0] += ux * push;
      shift[j][1] += uy * push;
    }
  }
  stops.forEach((c, i) => {
    const mk = markers[c.id];
    if (!mk) return;
    const el = mk.m.getElement();
    if (!el) return;
    el.style.marginLeft = shift[i][0] + "px";
    el.style.marginTop = shift[i][1] + "px";
  });
}
function updateLabels() {
  if (map) mapEl.classList.toggle("labels-off", map.getZoom() < LABEL_ZOOM);
}
function updateNote() {
  const t = T[state.lang];
  const lines = [];
  if (visibleCafes(state.city).some(c => c.lat == null || c.lng == null)) lines.push(t.noPin);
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
function framePins(animate) {
  if (!map) return;
  const cfg = cityById(state.city);
  const size = map.getSize();
  const pinned = state.routeMode
    ? routeStops()
    : visibleCafes(state.city).filter(c => c.lat != null && c.lng != null);
  if (size.x < 20 || size.y < 20 || !pinned.length) {
    if (cfg && size.x >= 20 && size.y >= 20) map.setView(cfg.center, cfg.zoom, { animate: false });
    return;
  }
  const bounds = L.latLngBounds(pinned.map(c => [c.lat, c.lng]));
  const pad = state.routeMode ? (size.x < 700 ? 48 : 72) : (size.x < 700 ? 36 : 56);
  const opts = { padding: [pad, pad], maxZoom: state.routeMode ? 16 : 15 };
  if (animate && !reduceMotion()) map.flyToBounds(bounds, Object.assign({ duration: 0.7 }, opts));
  else map.fitBounds(bounds, Object.assign({ animate: false }, opts));
}
function renderMarkers(resetView, animate) {
  layer.clearLayers();
  markers = {};
  if (resetView) framePins(!!animate);
  const cafes = visibleCafes(state.city);
  const line = lineCafes(cafes);
  if (line.length > 1) {
    const pts = line.map(c => [c.lat, c.lng]);
    if (state.routeMode) {
      L.polyline(pts, { color: "#FBFAF7", weight: 6, opacity: .78, lineJoin: "round", lineCap: "round", interactive: false }).addTo(layer);
      L.polyline(pts, { color: "#24345A", weight: 2.4, opacity: .9, dashArray: "5 7", lineJoin: "round", lineCap: "round", interactive: false }).addTo(layer);
    } else {
      L.polyline(pts, { color: "#FFFFFF", weight: 9, opacity: .9, lineJoin: "round", lineCap: "round", interactive: false }).addTo(layer);
      L.polyline(pts, { color: "#24345A", weight: 5, opacity: .92, lineJoin: "round", lineCap: "round", interactive: false }).addTo(layer);
    }
  }
  const routed = new Set(state.routeMode ? state.routeIds : []);
  const stopNo = {};
  if (state.routeMode) routeStops().forEach((c, i) => { stopNo[c.id] = i + 1; });
  cafes.forEach((c, i) => {
    if (c.lat == null || c.lng == null) return;
    const onRoute = routed.has(c.id);
    const dim = state.routeMode && !onRoute;
    const n = state.routeMode ? (stopNo[c.id] || "") : (i + 1);
    const tags = tagText(c);
    const m = L.marker([c.lat, c.lng], {
      icon: pinIcon(n, false, onRoute, dim),
      zIndexOffset: onRoute ? 400 : 0,
      opacity: dim ? 0.38 : 1,
      keyboard: !dim
    });
    m.bindTooltip(`<b>${esc(cafeName(c))}</b>${tags.length ? `<small>${esc(tags.join(" / "))}</small>` : ""}`, {
      permanent: true, direction: "right", offset: [18, 0], className: "lbl" + (dim ? " is-dim" : ""), interactive: false
    });
    m.on("click", () => {
      if (state.routeMode) {
        if (!onRoute) return;
        state.userScrolled = true;
        focusRouteStop(c.id, false);
        return;
      }
      state.userScrolled = true;
      setActive(c.id, false);
      scrollToCard(c.id);
      openPostcard(cafes.map(x => x.id), c.id);
    });
    m.addTo(layer);
    markers[c.id] = { m, n, routed: onRoute, dim };
  });
  spreadRouteMarkers();
  updateNote();
  updateLabels();
}
function renderItinerary() {
  renderHoods();
  const t = T[state.lang];
  const city = cityById(state.city);
  const stops = routeStops();
  const totals = typeof routeTotals === "function" ? routeTotals(stops) : { stops: stops.length, km: 0, minutes: 0, legs: [] };
  const km = typeof formatKm === "function" ? formatKm(totals.km) : totals.km.toFixed(1);
  const cityMaps = city && city.maps === "amap";
  const href = cityMaps
    ? (typeof amapRouteUrl === "function" ? amapRouteUrl(stops, cafeName) : "")
    : (typeof googleRouteUrl === "function" ? googleRouteUrl(stops) : "");
  const navLabel = cityMaps ? t.openAmap : t.openGoogle;
  const rows = stops.map((c, i) => {
    const n = i + 1;
    const isStart = i === 0;
    const startBtn = isStart
      ? `<span class="route-start is-on">${esc(t.startStop)}</span>`
      : `<button type="button" class="route-start" data-route="start" data-id="${esc(c.id)}">${esc(t.setStart)}</button>`;
    const leg = i < stops.length - 1 && totals.legs[i]
      ? `<li class="route-leg">${esc((totals.legs[i].walk ? t.walkLeg : t.rideLeg)(totals.legs[i].minutes, formatKm(totals.legs[i].km)))}</li>`
      : "";
    return `<li class="route-stop${state.active === c.id ? " active" : ""}" data-id="${esc(c.id)}">
      <button type="button" class="route-stop-main" data-route="focus" data-id="${esc(c.id)}">
        <span class="nt">${n}</span>
        <span class="route-copy">
          <span class="route-name">${esc(cafeName(c))}</span>
          ${cafeArea(c) ? `<span class="route-area">${esc(cafeArea(c))}</span>` : ""}
        </span>
      </button>
      ${startBtn}
      <button type="button" class="route-drop" data-route="drop" data-id="${esc(c.id)}" aria-label="${esc(t.dropStop)}">×</button>
    </li>${leg}`;
  }).join("");
  listEl.innerHTML = `
    <div class="route-panel">
      <button class="back" id="exitRoute" type="button">${esc(t.exitRoute)}</button>
      <h1 class="ctitle">${esc(cityName(city))}</h1>
      <p class="route-sum">${esc(t.routeSummary(totals.stops, km, totals.minutes))}</p>
      <ol class="route-stops">${rows}</ol>
      ${href ? `<a class="route-nav" href="${esc(href)}" target="_blank" rel="noopener">${esc(navLabel)}</a>` : ""}
    </div>`;
  $("exitRoute").addEventListener("click", () => exitRouteMode());
  $("expandBtn").textContent = state.expanded ? t.collapse : t.expand;
}

function renderList() {
  if (state.routeMode) {
    renderItinerary();
    return;
  }
  renderHoods();
  const t = T[state.lang];
  const k = state.city;
  const city = cityById(k);
  const cafes = visibleCafes(k);
  const photos = galleryPhotos(k);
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
    prev.m.setIcon(pinIcon(prev.n, false, prev.routed, prev.dim));
    prev.m.setZIndexOffset(0);
    const el = prev.m.getTooltip() && prev.m.getTooltip().getElement();
    if (el) el.classList.remove("is-active");
  }
  state.active = id;
  listEl.querySelectorAll(".card, .route-stop").forEach(c => c.classList.toggle("active", c.dataset.id === id));
  const mk = markers[id];
  if (!mk) return;
  mk.m.setIcon(pinIcon(mk.n, true, mk.routed, mk.dim));
  mk.m.setZIndexOffset(1000);
  const el = mk.m.getTooltip() && mk.m.getTooltip().getElement();
  if (el) el.classList.add("is-active");
  if (fly && map) {
    const zoom = state.routeMode ? Math.max(map.getZoom(), 15) : Math.max(map.getZoom(), 16);
    map.flyTo(mk.m.getLatLng(), zoom, { duration: state.routeMode ? 0.55 : 0.9 });
  }
}
let io;
function observeCards() {
  if (io) io.disconnect();
  if (state.routeMode) return;
  io = new IntersectionObserver(entries => {
    if (!state.userScrolled) return;
    const hit = entries.find(e => e.isIntersecting);
    if (hit && hit.target.dataset.id !== state.active) setActive(hit.target.dataset.id, true);
  }, { root: listEl, rootMargin: "-35% 0px -60% 0px", threshold: 0 });
  listEl.querySelectorAll(".card").forEach(c => io.observe(c));
}
function renderCity(resetView, animate) {
  if (resetView) {
    state.active = null;
    state.userScrolled = false;
    listEl.scrollTop = 0;
  }
  const top = listEl.scrollTop;
  const active = state.active;
  ensureMap();
  map.invalidateSize();
  renderMarkers(!!resetView, !!animate);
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
  appEl.classList.toggle("route-mode", state.routeMode);
  renderNav();
  requestAnimationFrame(() => {
    renderCity(true);
    setTimeout(() => {
      if (!map || state.view !== "city") return;
      map.invalidateSize();
      framePins(state.routeMode || !!activeHood(state.city));
      spreadRouteMarkers();
    }, 80);
  });
}
function showDeck(id) {
  if (id) state.city = id;
  state.view = "deck";
  state.routeMode = false;
  state.routeIds = [];
  state.routeStartId = null;
  appEl.classList.remove("route-mode");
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
function bindLens() {
  const lens = $("lens");
  if (!lens || lens.dataset.wired) return;
  lens.dataset.wired = "1";
  lens.addEventListener("pointerdown", e => {
    if (!lensOn || e.button > 0) return;
    if (e.target.closest("button, a")) return;
    e.stopPropagation();
    const thumb = e.target.closest(".thumb");
    lensPtr = {
      pid: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
      lastAng: pointerRingAngle(e.clientX, e.clientY),
      moved: false,
      thumb,
      onFocus: !!e.target.closest(".ring-focus"),
      type: e.pointerType || "mouse"
    };
    try { lens.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
  });
  lens.addEventListener("pointermove", e => {
    if (!lensOn) return;
    if (lensPtr && e.pointerId === lensPtr.pid) {
      const dx = e.clientX - lensPtr.x;
      const dy = e.clientY - lensPtr.y;
      if (!lensPtr.moved && Math.hypot(dx, dy) > RING_DRAG_PX) {
        lensPtr.moved = true;
        if (!lensPtr.onFocus && !ring.focus) {
          ring.dragging = true;
          lens.classList.add("is-dragging");
        }
      }
      if (!lensPtr.moved || lensPtr.onFocus || ring.focus) return;
      const now = performance.now();
      const dt = Math.max(8, now - lensPtr.lastT);
      const step = pointerRingDelta(e.clientX, e.clientY, lensPtr.lastX, lensPtr.lastY, lensPtr.lastAng);
      ring.angle = (ring.angle + step.delta) % 360;
      if (ring.angle < 0) ring.angle += 360;
      ring.vel = clampRingVel(step.delta / dt);
      lensPtr.lastX = e.clientX;
      lensPtr.lastY = e.clientY;
      lensPtr.lastT = now;
      lensPtr.lastAng = step.ang;
      applyRingTransform();
      return;
    }
    if (e.pointerType && e.pointerType !== "mouse") return;
    if (ring.paused || ring.dragging || ring.focus || ring.focusBusy) {
      setRingHover(null);
      return;
    }
    setRingHover(e.target.closest(".thumb"));
    if (reduceMotion()) return;
    if (e.target.closest(".lcenter, .ring-focus, button, a")) {
      ring.hoverAng = null;
      return;
    }
    if (!pointerOnRingBand(e.clientX, e.clientY)) {
      ring.hoverAng = null;
      return;
    }
    const ang = pointerRingAngle(e.clientX, e.clientY);
    const now = performance.now();
    if (ring.hoverAng == null) {
      ring.hoverAng = ang;
      ring.hoverX = e.clientX;
      ring.hoverY = e.clientY;
      ring.hoverT = now;
      return;
    }
    const step = pointerRingDelta(e.clientX, e.clientY, ring.hoverX, ring.hoverY, ring.hoverAng);
    const dt = Math.max(8, now - ring.hoverT);
    ring.hoverAng = step.ang;
    ring.hoverX = e.clientX;
    ring.hoverY = e.clientY;
    ring.hoverT = now;
    if (!step.delta) return;
    const gain = 0.58;
    ring.angle = (ring.angle + step.delta * gain) % 360;
    if (ring.angle < 0) ring.angle += 360;
    ring.vel = clampRingVel((step.delta * gain) / dt);
    applyRingTransform();
  });
  const endLensPtr = e => {
    if (!lensPtr || e.pointerId !== lensPtr.pid) return;
    const ptr = lensPtr;
    lensPtr = null;
    ring.dragging = false;
    lens.classList.remove("is-dragging");
    if (reduceMotion()) ring.vel = 0;
    if (ptr.moved) return;
    if (ring.focus || ring.focusBusy) {
      if (ptr.onFocus || !ptr.thumb) closeRingFocus();
      else if (ptr.thumb !== ring.focus.thumb) openRingFocus(ptr.thumb);
      return;
    }
    if (ptr.thumb) openRingFocus(ptr.thumb);
  };
  lens.addEventListener("pointerup", endLensPtr);
  lens.addEventListener("pointercancel", e => {
    if (!lensPtr || e.pointerId !== lensPtr.pid) return;
    lensPtr = null;
    ring.dragging = false;
    lens.classList.remove("is-dragging");
    if (reduceMotion()) ring.vel = 0;
  });
  lens.addEventListener("pointerleave", () => {
    ring.hoverAng = null;
    setRingHover(null);
  });
}
function showGlobe() {
  if (state.pc) closePostcard();
  closeLB();
  stopGlobeMotion();
  state.view = "intro";
  state.routeMode = false;
  state.routeIds = [];
  state.routeStartId = null;
  appEl.classList.remove("route-mode");
  appEl.hidden = true;
  const deck = $("deck");
  deck.hidden = true;
  deck.classList.remove("is-in");
  const intro = $("intro");
  intro.hidden = false;
  intro.classList.remove("is-leaving");
  renderNav();
  renderIntroCopy();
  renderHoods();
  state.picked = null;
  hideLens();
  sizes();
  rot = targetRot(state.city);
  draw();
  syncGlobePaint();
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
  $("cities").addEventListener("pointerover", e => {
    if (state.view !== "intro") return;
    if (e.pointerType && e.pointerType !== "mouse") return;
    const b = e.target.closest("[data-city]");
    if (!b) return;
    lookAtCity(b.dataset.city);
  });
  $("actions").addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "prev") stepDeck(-1);
    else if (act === "next") stepDeck(1);
    else if (act === "save") toggleSavedCafe(currentCafe());
  });
  $("toMap").addEventListener("click", () => enterCity(state.city));
  const hoodEl = $("hoods");
  hoodEl.addEventListener("click", e => {
    const b = e.target.closest("[data-hood]");
    if (!b) return;
    const row = b.closest(".hood-row");
    if (row) hoodScroll[state.city] = row.scrollLeft;
    setHood(b.dataset.hood || "");
  });
  hoodEl.addEventListener("scroll", e => {
    if (e.target.classList && e.target.classList.contains("hood-row")) hoodScroll[state.city] = e.target.scrollLeft;
  }, true);
  document.querySelectorAll(".hoods").forEach(el => {
    el.addEventListener("wheel", e => {
      const row = el.querySelector(".hood-row");
      if (!row || row.scrollWidth <= row.clientWidth + 2) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      row.scrollLeft += e.deltaY;
      hoodScroll[state.city] = row.scrollLeft;
      e.preventDefault();
    }, { passive: false });
  });
  const deckMain = document.querySelector(".deck-main");
  deckMain.addEventListener("click", e => {
    $("tray").classList.remove("is-open");
    if (swallowClick) { swallowClick = false; return; }
    if (state.view !== "deck" || state.pc) return;
    if (e.target.closest("button, a")) return;
    if (!e.target.closest(".swipe, .deck-meta")) return;
    const c = currentCafe();
    if (!c) return;
    if (e.target.closest(".swipe") && cafePhotos(c).length > 1) {
      stepDeckPhoto(c);
      return;
    }
    openPostcard(visibleCafes(state.city).map(x => x.id), c.id);
  });
  deckMain.addEventListener("pointerdown", e => {
    if (state.view !== "deck" || state.pc || lock || e.button > 0) return;
    if (e.target.closest("button, a")) return;
    const card = document.querySelector("#stack .swipe.is-top");
    if (!card || !e.target.closest(".swipe, .deck-meta")) return;
    deckDrag = {
      pid: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      dx: 0,
      dy: 0,
      t: performance.now(),
      card,
      type: e.pointerType,
      onPhoto: !!e.target.closest(".swipe")
    };
    try { deckMain.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
  });
  deckMain.addEventListener("pointermove", e => {
    if (!deckDrag || e.pointerId !== deckDrag.pid) return;
    deckDrag.dx = e.clientX - deckDrag.x;
    deckDrag.dy = e.clientY - deckDrag.y;
    if (deckDrag.type !== "touch" && deckDrag.type !== "pen") return;
    if (Math.abs(deckDrag.dy) < 8 || Math.abs(deckDrag.dy) <= Math.abs(deckDrag.dx)) return;
    const i = state.deckAt[state.city] || 0;
    const n = visibleCafes(state.city).length;
    let dy = deckDrag.dy;
    if ((i <= 0 && dy > 0) || (i >= n - 1 && dy < 0)) dy *= 0.32;
    deckDrag.card.style.transition = "none";
    deckDrag.card.classList.add("is-dragging");
    deckDrag.card.style.transform = `translateY(${dy}px)`;
  });
  const endDeckPointer = e => {
    if (!deckDrag || e.pointerId !== deckDrag.pid) return;
    const drag = deckDrag;
    deckDrag = null;
    const adx = Math.abs(drag.dx);
    const ady = Math.abs(drag.dy);
    const dt = Math.max(1, performance.now() - drag.t);
    const touchLike = drag.type === "touch" || drag.type === "pen";
    if (ady < 10 && adx < 10) {
      drag.card.classList.remove("is-dragging");
      drag.card.style.transform = "";
      // Pointer capture retargets the click onto the deck, so open from the tap.
      if (state.view === "deck" && !state.pc) {
        const c = currentCafe();
        if (c) {
          swallowClick = true;
          if (drag.onPhoto && cafePhotos(c).length > 1) stepDeckPhoto(c);
          else openPostcard(visibleCafes(state.city).map(x => x.id), c.id);
        }
      }
      return;
    }
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 350);
    if (!touchLike) {
      drag.card.classList.remove("is-dragging");
      drag.card.style.transition = "";
      drag.card.style.transform = "";
      return;
    }
    const go = ady > adx && (ady > 54 || (ady > 26 && Math.abs(drag.dy) / dt > 0.45));
    const dir = drag.dy < 0 ? 1 : -1;
    const n = visibleCafes(state.city).length;
    const i = state.deckAt[state.city] || 0;
    drag.card.classList.remove("is-dragging");
    if (!go || i + dir < 0 || i + dir >= n) {
      drag.card.style.transition = "transform .3s cubic-bezier(.2, .8, .2, 1)";
      drag.card.style.transform = "translateY(0)";
      return;
    }
    state.deckAt[state.city] = i + dir;
    renderDeck({ dir: dir });
  };
  deckMain.addEventListener("pointerup", endDeckPointer);
  deckMain.addEventListener("pointercancel", endDeckPointer);
  deckMain.addEventListener("wheel", e => {
    if (e.target.closest(".hoods")) return;
    if (state.view !== "deck" || state.pc || !$("lightbox").hidden) return;
    if (e.ctrlKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15) return;
    e.preventDefault();
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 18;
    else if (e.deltaMode === 2) dy *= 400;
    const dir = Math.sign(dy);
    if (!dir) return;
    // One trackpad flick is a burst of wheel events plus a tail of inertia.
    // Lock the gesture until that tail goes quiet so a single flick
    // cannot skip ahead by two or three cafés.
    if (wheel.gesture || lock) {
      clearTimeout(wheel.timer);
      wheel.timer = setTimeout(releaseWheel, 150);
      return;
    }
    if (dir !== wheel.dir) {
      wheel.acc = 0;
      wheel.dir = dir;
    }
    wheel.acc += dy;
    clearTimeout(wheel.timer);
    wheel.timer = setTimeout(() => {
      wheel.acc = 0;
      wheel.dir = 0;
    }, 130);
    const threshold = e.deltaMode === 0 ? 48 : 16;
    if (Math.abs(wheel.acc) < threshold) return;
    wheel.acc = 0;
    wheel.gesture = true;
    stepDeck(dir);
    clearTimeout(wheel.timer);
    wheel.timer = setTimeout(releaseWheel, 150);
  }, { passive: false });
  $("tray").addEventListener("click", e => {
    const b = e.target.closest("[data-tray]");
    if (!b) return;
    const kind = b.dataset.tray;
    if (kind === "toggle") $("tray").classList.toggle("is-open");
    else if (kind === "route") planAndEnter();
    else if (kind === "remove") {
      forget(state.city, b.dataset.id);
      renderTray();
      if (state.view === "deck") {
        if (lock) deckDirty = true;
        else renderDeck();
      }
      syncRouteAfterListChange();
    } else if (kind === "open") {
      openPostcard(cafesIn(state.city).map(c => c.id), b.dataset.id);
    }
  });
  $("postcard").addEventListener("click", e => {
    if (!state.pc) return;
    const b = e.target.closest("[data-pc]");
    const cafe = cafeById(state.pc.ids[state.pc.i]);
    if (!b) {
      if (pcSkipClick) { pcSkipClick = false; return; }
      if (cafe && cafePhotos(cafe).length > 1 && e.target.closest(".pc-media img")) stepPhoto(1);
      return;
    }
    if (b.dataset.pc === "close") closePostcard();
    else if (b.dataset.pc === "save" && cafe) toggleSavedCafe(cafe);
    else if (b.dataset.pc === "photo") stepPhoto(Number(b.dataset.dir) || 1);
    else if (b.dataset.pc === "dot") stepPhoto(Number(b.dataset.i) - (state.pc.photo || 0));
  });
  let pcDrag = null;
  let pcSkipClick = false;
  $("postcard").addEventListener("pointerdown", e => {
    if (e.target.closest("a, button")) return;
    pcDrag = { x: e.clientX, y: e.clientY, pid: e.pointerId };
  });
  $("postcard").addEventListener("pointerup", e => {
    if (!pcDrag || e.pointerId !== pcDrag.pid) return;
    const dx = e.clientX - pcDrag.x;
    const dy = e.clientY - pcDrag.y;
    pcDrag = null;
    const cafe = state.pc && cafeById(state.pc.ids[state.pc.i]);
    const multi = cafe && cafePhotos(cafe).length > 1;
    if (dy > 70 && dy > Math.abs(dx)) {
      pcSkipClick = true;
      closePostcard();
    } else if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) {
      pcSkipClick = true;
      const dir = dx < 0 ? 1 : -1;
      if (multi) stepPhoto(dir);
      else stepPostcard(dir);
    }
  });
  listEl.addEventListener("click", e => {
    const b = e.target.closest("[data-route]");
    if (!b || !state.routeMode) return;
    const id = b.dataset.id;
    if (b.dataset.route === "focus") focusRouteStop(id, true);
    else if (b.dataset.route === "start") setRouteStart(id);
    else if (b.dataset.route === "drop") dropRouteStop(id);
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
    const ids = galleryPhotos(b.dataset.set);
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
      if (state.view === "intro" && (ring.focus || ring.focusBusy || lensOn || state.picked)) dismissLens();
      if (state.view === "city" && state.routeMode) { exitRouteMode(); return; }
      return;
    }
    if (lbOpen) {
      if (e.key === "ArrowRight") stepLB(1);
      if (e.key === "ArrowLeft") stepLB(-1);
      return;
    }
    if (state.pc) {
      const cafe = cafeById(state.pc.ids[state.pc.i]);
      const multi = cafe && cafePhotos(cafe).length > 1;
      if (e.key === "ArrowRight") { e.preventDefault(); multi ? stepPhoto(1) : stepPostcard(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); multi ? stepPhoto(-1) : stepPostcard(-1); }
      else if ((e.key === " " || e.key === "Enter") && !e.repeat && cafe) {
        e.preventDefault();
        toggleSavedCafe(cafe);
      }
      return;
    }
    if (state.view === "intro") {
      if (e.key === "Enter" && lensOn) { e.preventDefault(); finishIntro(); }
      if (e.key === "ArrowRight" || e.key === "ArrowDown") cycleCity(1);
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") cycleCity(-1);
      return;
    }
    if (state.view !== "deck") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); stepDeck(1); }
    else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); stepDeck(-1); }
    else if (e.key === " " || e.key === "Enter") {
      if (e.repeat) return;
      if (e.key === "Enter" && e.target.closest && e.target.closest("button, a")) return;
      e.preventDefault();
      toggleSavedCafe(currentCafe());
    }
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
  document.addEventListener("visibilitychange", () => { syncGlobePaint(); });
  window.addEventListener("resize", () => {
    if (state.view === "intro") {
      sizes();
      if (lensOn) { rot = targetRot(state.city); draw(); showLens(); }
      else draw();
    } else if (state.view === "city" && map) map.invalidateSize();
    revealActiveHood(document.querySelector("#hoods .hood-row"));
  });
  bindLens();
  cv.addEventListener("pointerdown", e => {
    if (state.view !== "intro" || e.button > 0) return;
    stopGlobeMotion();
    introGen += 1;
    hoverPanX = null;
    globeDrag = {
      x: e.clientX, y: e.clientY, r: rot.slice(), moved: false, pid: e.pointerId,
      lastX: e.clientX, lastY: e.clientY, lastT: performance.now(), vx: 0, vy: 0
    };
    cv.setPointerCapture(e.pointerId);
  });
  const onGlobePointerMove = e => {
    if (globeDrag && e.pointerId === globeDrag.pid) {
      const dx = e.clientX - globeDrag.x;
      const dy = e.clientY - globeDrag.y;
      if (!globeDrag.moved && Math.hypot(dx, dy) > 4) {
        globeDrag.moved = true;
        dismissLens();
        cv.classList.add("dragging");
      }
      if (!globeDrag.moved || !G.R) return;
      const now = performance.now();
      const dt = Math.max(8, now - globeDrag.lastT);
      const k = 57.3 / G.R;
      globeDrag.vx = (e.clientX - globeDrag.lastX) * k * (16 / dt);
      globeDrag.vy = -(e.clientY - globeDrag.lastY) * k * (16 / dt);
      globeDrag.lastX = e.clientX;
      globeDrag.lastY = e.clientY;
      globeDrag.lastT = now;
      rot = [globeDrag.r[0] + dx * k, clampGlobeLat(globeDrag.r[1] - dy * k), 0];
      draw();
      return;
    }
    if (state.view !== "intro" || globeDrag || lensOn || globeSpinning) return;
    if (e.pointerType && e.pointerType !== "mouse") return;
    if (reduceMotion()) return;
    if (e.target.closest && e.target.closest(".gpin, .lens, .hint, .tagline, button, a")) {
      hoverPanX = null;
      return;
    }
    if (!pointerOnGlobe(e.clientX, e.clientY) || pinNearPointer(e.clientX, e.clientY)) {
      hoverPanX = e.clientX;
      return;
    }
    if (hoverPanX == null) {
      hoverPanX = e.clientX;
      return;
    }
    const dx = e.clientX - hoverPanX;
    hoverPanX = e.clientX;
    if (!dx || !G.R) return;
    const k = 57.3 / G.R;
    rot = [rot[0] + dx * k * 0.46, rot[1], 0];
    draw();
  };
  homeEl.addEventListener("pointermove", onGlobePointerMove);
  homeEl.addEventListener("pointerleave", () => { hoverPanX = null; });
  const endGlobe = e => {
    if (!globeDrag || e.pointerId !== globeDrag.pid) return;
    const moved = globeDrag.moved;
    const vx = globeDrag.vx;
    const vy = globeDrag.vy;
    globeDrag = null;
    cv.classList.remove("dragging");
    if (!moved && state.view === "intro" && (ring.focus || ring.focusBusy || lensOn || state.picked)) dismissLens();
    else if (moved && !reduceMotion() && (Math.abs(vx) > 0.06 || Math.abs(vy) > 0.06)) {
      inertiaVel = { x: vx * 0.82, y: vy * 0.82 };
      globeSpinning = true;
      cancelAnimationFrame(anim);
      anim = requestAnimationFrame(runGlobeInertia);
    }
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
    if (window.GlobePaint) {
      await GlobePaint.init({
        canvas: $("globePaint"),
        land: LAND,
        frozen: reduceMotion(),
        onFrame: () => { if (state.view === "intro" && G.W) draw(); },
        onFallback: () => { if (state.view === "intro" && G.W) draw(); }
      });
      syncGlobePaint();
    }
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

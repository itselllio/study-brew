# study brew

给 El：改咖啡馆只动 `data/cafes.json`，照片放进 `images/`，不用构建。下面是结构和约定。

A bilingual (中文 / English) static guide to cafés worth a whole afternoon. It is published on GitHub Pages from `main` with no build step. Paths are relative, so the site works at `https://itselllio.github.io/study-brew/`.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page shell. No café data, no land geometry, no embedded fonts. |
| `css/site.css` | All layout and the palette. |
| `js/app.js` | Intro globe, vertical deck, saved list, postcard, city map. |
| `js/globe-paint.js` | WebGL homepage globe surface. Falls back to the canvas drawing in `app.js` if WebGL is missing. |
| `js/globe-paint.glsl` | Fragment shader for the marbled land and sea. Palette, flow speed, warp, and grain sit at the top. |
| `js/route.js` | `planRoute(cafes)` — the only place a future route optimizer plugs in. |
| `data/cafes.json` | Cities, cafés, tags. This is the file to edit. |
| `data/land.json` | Natural Earth land, public domain, drawn on the intro globe. |
| `images/` | JPEGs. A café photo is `images/{photo}.jpg`. City-strip photos use the same folder. |

Libraries, from a CDN: d3 v7 (globe) and Leaflet (city maps, OpenStreetMap tiles). Type is loaded from Google Fonts, not embedded.

Preview locally with a static server. `fetch` of the JSON does not work from a `file://` URL.

```bash
python3 -m http.server 8765
```

## Screens

1. **Intro.** A globe spins onto the home city in about 1.5 seconds, fully inside the frame. Skip, Enter, or the wordmark jumps to the deck. Arrow keys move the globe to another city first.
2. **Homepage.** Five cities, in nav order: Hangzhou, Ann Arbor, New York, San Francisco, Shanghai. The original half-globe, with pins, hint, and tagline. City pins and the photo-ring lens show the city name only. It settles with no lens. Dragging the globe, or moving the pointer across it while no lens is open, turns it; a drag keeps a little inertia. Hovering a city in the top nav turns the globe toward that city. Tapping a pin or a nav city turns the globe and brings in the lens (photo ring, city name, `进入 · N 家咖啡店 →`). Another city swaps the lens. Clicking the empty globe or Escape clears it. The enter link opens that city's deck. Nothing opens on its own. A city whose cafés have no photos yet gets the same paper lens with the name and the enter link, and no empty frames. The heading is only the active language (`杭州` or `Hangzhou`), with one caption of that city's subtitle (`家` / `home sweet home`). Switching `中 / EN` updates the lens in place. The photo ring keeps a slow idle spin. Moving the pointer around the ring, or dragging it, turns the ring with the pointer and then eases back to that idle spin; `prefers-reduced-motion` keeps the ring still unless it is dragged, and skips the inertia. On a mouse, hovering a photo lifts it slightly and dims the others. A click or tap on a photo, if the pointer did not travel far enough to count as a drag, enlarges that photo in its own slot: it grows and lifts outward from the ring as a larger rounded photo, with no café name or link, and it stays clear of the city name. Escape, a click on the enlarged photo, or a click on empty space shrinks it back into the ring; a second Escape or empty click clears the lens. The deck shows one café at a time. Scrolling down, or ArrowDown / `j`, moves to the next café; scrolling up, or ArrowUp / `k`, moves back. A trackpad flick is debounced so one gesture advances one café, and the deck stops at the first and last. Touch swipes the same way. Space or Enter saves or unsaves the café on screen and does not advance. The count reads `1 / 10`. ↑ and ↓ do what the wheel does. A tap on a single photo, or on the name under it, opens the postcard. When a café has two or more photos, a tap on the deck photo advances to the next picture and wraps back to the first; the name under the card still opens the postcard. A small `1 / 2` count sits on the photo. The link under the card opens the full city map.
3. **My list.** Saved cafés for the current city, stored in `localStorage` under `studybrew.saved.v1` as `{ "Hangzhou": ["shenmegui"] }`. Removing one there does not require a swipe. **生成路线 / Plan route** opens the city map with those cafés highlighted.
4. **Postcard.** Full-bleed photo, no frame. Name in the serif, then the one-line note, the area, an optional intro, and the external map link. Close, Escape, or swipe down. A café with one photo still swipes sideways to the next café. A café with several photos shows the first on the card and in the list; inside the postcard, a tap on the photo, dots, side arrows, and a sideways swipe move through that café's photos. ArrowLeft and ArrowRight do the same. A café with no photo gets a paper card instead of an empty box.
5. **City page.** The map and the scrolling list stay. Back returns to that city's deck, not to the globe. Tapping a list card or a pin opens the postcard. The map opens framed on every pin (`fitBounds`), so a spread-out city such as San Francisco or New York shows the whole set. `zoom` is only the fallback when a city has no coordinates yet. Cafés with `lat`/`lng` null stay in the list and off the map. A café with no photo is a text card in the list: name, area, note, address. No empty image box.

A neighborhood bar sits under the nav, above the deck and the city page. It is hidden on the globe, and hidden when a city has no cafés. Each control uses only the active language: `全部` then the Chinese group names in 中文 mode, and `All` then the English group names in EN mode. Switching `中 / EN` redraws the bar and keeps the selected group. Choosing one keeps the deck, the list, and the pins to that group, puts the deck back on the first café in the group, and flies the map to those pins. Pins outside the group leave the map. The tile style does not change. 全部 / All fits the whole city again. Saved cafés stay in the tray either way. The groups live in `js/app.js` and match `area_en`.

A city with no cafés shows a short "coming soon" card. Adding cafés is data only.

## Data

`data/cafes.json`:

```json
{
  "route": ["Hangzhou", "Michigan", "New York"],
  "cities": [
    {
      "id": "Hangzhou",
      "name_en": "Hangzhou",
      "name_zh": "杭州",
      "sub_en": "home sweet home",
      "sub_zh": "家",
      "maps": "amap",
      "geo": [120.155, 30.274],
      "center": [30.272, 120.16],
      "zoom": 13,
      "photos": ["h1", "h3", "h2"]
    }
  ],
  "tags": {
    "dessert": { "zh": "甜品", "en": "desserts" }
  },
  "cafes": [
    {
      "id": "shenmegui",
      "name": "什么鬼",
      "name_en": "Shenmegui (什么鬼)",
      "city": "Hangzhou",
      "area": "上城区",
      "area_en": "Shangcheng District",
      "address": "上城区斗富一桥河东下15号",
      "address_en": "15 Hedongxia, Doufu No. 1 Bridge, Shangcheng District, Hangzhou",
      "lat": 30.2615,
      "lng": 120.1755,
      "note_zh": "你很美味",
      "note_en": "Their motto, roughly: “you're delicious”",
      "intro_zh": "",
      "intro_en": "",
      "tags": [],
      "photo": "shenmegui"
    }
  ]
}
```

A café with more than one picture adds `photos`, primary first, and keeps `photo` equal to that first stem:

```json
"photo": "ping-1",
"photos": ["ping-1", "ping-2"]
```

- `cities` order is the order of the nav. `id` is stable. Ann Arbor's id is still `"Michigan"` because that is what existing cafés use. San Francisco's id is `"sf"`. The labels are `name_zh` / `name_en`.
- `route` is the dotted life-line on the globe only. It stays Hangzhou → Ann Arbor → New York. San Francisco and Shanghai are cities on the globe, and not on that line.
- `geo` is `[longitude, latitude]` for the globe. `center` is `[latitude, longitude]` for Leaflet. `zoom` is the fallback when the city has no pins. When cafés have coordinates, the map opens on `fitBounds` of those pins instead.
- `maps`: `"amap"` (Hangzhou, Shanghai) or `"google"` (everywhere else). The external link uses the address.
- `photos` on a city are ids of files in `images/`, shown in the strip at the top of the city page and in the globe's photo ring. Every café photo is appended after them, including each extra frame in a café's own `photos` list.
- Café `photo` is the primary file stem: `"shenmegui"` means `images/shenmegui.jpg`. It is the picture on the deck card and in the city list. `""` means no photo; the deck and the postcard draw a typographic card. A missing file does the same.
- Café `photos`, when present, is the ordered set the postcard steps through. The first stem matches `photo`. Omit `photos` when there is only one picture.
- `lat` / `lng` may be `null`. The café still appears in the deck and the list. It is not pinned, and it is not a vertex of the map line. Leaflet uses WGS-84, the same system as the OpenStreetMap tiles. A coordinate copied from Amap is GCJ-02 and will sit a few hundred metres off the street until it is converted.
- Café `name` is what 中文 mode shows. `name_en`, `area_en`, and `address_en` are what English mode shows. English mode does not fall back to the Chinese fields. A Chinese café without an English name uses pinyin plus the characters in parentheses, for example `Sanbuqu (散步去)`. A café that already has an English name, such as `neighborhood coffee` or `Black Rainbow`, uses that. US cafés can keep their English names in 中文 mode.
- `note_zh` / `note_en` are the one line on the card. Leave `""` if there isn't one. Each language uses only its own note.
- `intro_zh` / `intro_en` are optional. Omit them, or use `""`, when there is nothing to say. A non-empty intro is a short paragraph on the postcard, under the note.
- `tags` are keys into `tags`. Unknown keys are ignored.
- `ig`, when present, is an Instagram handle without `@`. The postcard shows it as a small link next to the map link. Omit it when there is no public account. It stays off the deck card.

### Add a café

Append an object to `cafes`. Use a new `id` (lowercase, no spaces) and an existing `city` id. To give it a picture, export a JPEG, strip its location metadata, and keep the long edge at most 2400px — leave a smaller original as it is, and keep JPEG quality around 90–92 if you re-encode. Save it as `images/{stem}.jpg` with an ASCII stem. Set `photo` to that stem. For several frames, save `images/{stem}-1.jpg`, `images/{stem}-2.jpg`, and so on, set `photo` to the first, and set `photos` to the stems in order. Bake EXIF orientation into the pixels so a phone photo is not sideways.

### Add a city

Append a city object. Until it has cafés, the deck shows the empty state on its own. Set `maps` to `"amap"` for a city in China.

## Saved list and the route

Saving writes `studybrew.saved.v1` in the browser. Nothing is sent anywhere.

`planRoute` in `js/route.js` receives the saved café objects, in the order they were saved, and returns the order to draw. Today it returns that same order. Replace the function body later; keep cafés that have no coordinates in the array. The map draws the navy line only through returned cafés that have `lat` and `lng`, and marks every returned id on the list and the pins. The list itself stays in the order of `cafes.json`.

Opening the city from "the whole city map" draws the line through every pinned café, which is the previous map, and does not enter route mode.

## Type

One pairing. No switcher.

- English titles: Newsreader roman.
- Chinese: Noto Serif SC. Titles use `font-style: normal` with `font-synthesis: none`, so neither Latin nor Chinese picks up a fake slant.
- Small interface text uses a system sans (`Helvetica Neue`, `PingFang SC`, and the usual fallbacks).

The Google Fonts stylesheet uses `display=swap`. Noto Serif SC is served in unicode-range slices, so the browser downloads the slices the page paints rather than the whole CJK file. If the request is blocked, the stack falls back to Palatino / Songti / STSong.

Palette, kept from the previous page: paper `#FBFAF7`, ink `#141414`, muted `#8C8A86`, rule `#E4E0D8`, coffee `#8A5A3B`, map navy `#24345A`. The homepage globe uses a marbled paint surface: warm peach land, sage sea, and a thin ink coastline. Those colors live at the top of `js/globe-paint.glsl`.

## Later

- A real walking order inside `planRoute`.
- More cafés for cities that already have a list.
- Intro paragraphs, which are data only once `intro_zh` / `intro_en` are filled in.

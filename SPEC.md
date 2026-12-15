# study brew

给 El：改咖啡馆只动 `data/cafes.json`，照片放进 `images/`，不用构建。下面是结构和约定。

A bilingual (中文 / English) static guide to cafés worth a whole afternoon. It is published on GitHub Pages from `main` with no build step. Paths are relative, so the site works at `https://itselllio.github.io/study-brew/`.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page shell. No café data, no land geometry, no embedded fonts. |
| `css/site.css` | All layout and the palette. |
| `js/app.js` | Intro globe, swipe deck, saved list, postcard, city map. |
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
2. **Homepage.** The original half-globe, with pins, hint, tagline, and legend. It settles with no lens. Tapping a pin, a nav city, or a legend city turns the globe and brings in the lens (photo ring, city name, `进入 · N 家咖啡店 →`). Another city swaps the lens. Clicking the empty globe or Escape clears it. The enter link opens that city's deck. Nothing opens on its own. The heading is only the active language (`杭州` or italic `Hangzhou`), with one caption of that city's subtitle and café count (`家 · 8 家咖啡店` / `home sweet home · 8 cafés`). The top photo can be dragged: left skips, right saves. The same actions are buttons and the left/right arrow keys. Up or Enter, or a tap on the photo, opens the postcard. The link under the card opens the full city map.
3. **My list.** Saved cafés for the current city, stored in `localStorage` under `studybrew.saved.v1` as `{ "Hangzhou": ["shenmegui"] }`. Removing one there does not require a swipe. **生成路线 / Plan route** opens the city map with those cafés highlighted.
4. **Postcard.** Full-bleed photo, no frame. Name in italic serif, then the one-line note, the area, an optional intro, and the external map link. Close, Escape, or swipe down. Swipe sideways to the next café. A café with no photo gets a paper card instead of an empty box.
5. **City page.** The map and the scrolling list stay. Back returns to that city's deck, not to the globe. Tapping a list card or a pin opens the postcard. Cafés with `lat`/`lng` null stay in the list and off the map.

Cities with no cafés (Shanghai, until some are added) show a short "coming soon" card. Adding cafés is data only.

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

- `cities` order is the order of the nav. `id` is stable. Ann Arbor's id is still `"Michigan"` because that is what existing cafés use. The labels are `name_zh` / `name_en`.
- `route` is the dotted life-line on the globe only. Shanghai is a city, and not on that line.
- `geo` is `[longitude, latitude]` for the globe. `center` is `[latitude, longitude]` for Leaflet. `zoom` is the city map's opening zoom.
- `maps`: `"amap"` (Hangzhou, Shanghai) or `"google"` (everywhere else). The external link uses the address.
- `photos` on a city are ids of files in `images/`, shown in the strip at the top of the city page. Café photos are appended after them.
- Café `photo` is the file stem: `"shenmegui"` means `images/shenmegui.jpg`. `""` means no photo; the deck and the postcard draw a typographic card. A missing file does the same.
- `lat` / `lng` may be `null`. The café still appears in the deck and the list. It is not pinned, and it is not a vertex of the map line. Three Hangzhou cafés are like this: `neighborhood`, `ping`, `sanbu`.
- Café `name` is what 中文 mode shows. `name_en`, `area_en`, and `address_en` are what English mode shows. English mode does not fall back to the Chinese fields. A Chinese café without an English name uses pinyin plus the characters in parentheses, for example `Sanbuqu (散步去)`. A café that already has an English name, such as `neighborhood coffee` or `Black Rainbow`, uses that. US cafés can keep their English names in 中文 mode.
- `note_zh` / `note_en` are the one line on the card. Leave `""` if there isn't one. Each language uses only its own note.
- `intro_zh` / `intro_en` are optional. Omit them, or use `""`, when there is nothing to say. A non-empty intro is a short paragraph on the postcard, under the note.
- `tags` are keys into `tags`. Unknown keys are ignored.

### Add a café

Append an object to `cafes`. Use a new `id` (lowercase, no spaces) and an existing `city` id. To give it a picture, export a JPEG, strip its location metadata, keep the long edge around 1600px, save it as `images/{id}.jpg`, and set `photo` to that stem.

### Add a city

Append a city object. Until it has cafés, the deck shows the empty state on its own. Set `maps` to `"amap"` for a city in China.

## Saved list and the route

Saving writes `studybrew.saved.v1` in the browser. Nothing is sent anywhere.

`planRoute` in `js/route.js` receives the saved café objects, in the order they were saved, and returns the order to draw. Today it returns that same order. Replace the function body later; keep cafés that have no coordinates in the array. The map draws the navy line only through returned cafés that have `lat` and `lng`, and marks every returned id on the list and the pins. The list itself stays in the order of `cafes.json`.

Opening the city from "the whole city map" draws the line through every pinned café, which is the previous map, and does not enter route mode.

## Type

One pairing. No switcher.

- English titles: Newsreader italic.
- Chinese: Noto Serif SC. Titles use `font-style: italic` with `font-synthesis: none`, so Latin is italic and Chinese stays upright instead of a fake slant.
- Small interface text uses a system sans (`Helvetica Neue`, `PingFang SC`, and the usual fallbacks).

The Google Fonts stylesheet uses `display=swap`. Noto Serif SC is served in unicode-range slices, so the browser downloads the slices the page paints rather than the whole CJK file. If the request is blocked, the stack falls back to Palatino / Songti / STSong.

Palette, kept from the previous page: paper `#FBFAF7`, ink `#141414`, muted `#8C8A86`, rule `#E4E0D8`, coffee `#8A5A3B`, map navy `#24345A`, the globe's sea and land.

## Later

- A real walking order inside `planRoute`.
- Coordinates for neighborhood, 平咖啡, and 散步去.
- Shanghai cafés, which are data only once the city exists.
- Intro paragraphs, which are data only once `intro_zh` / `intro_en` are filled in.

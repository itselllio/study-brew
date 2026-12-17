# study brew

**A bilingual (EN / 中文) map of the cafés I've actually sat in, across the three cities that shaped me.**

Hangzhou is home. Ann Arbor is where I went to college. New York is where work and life happen now. In every one of them, my favorite thing has been finding a café worth a whole afternoon.

## Why I built it

Reviews tell you how the latte tastes. They don't tell you whether you can sit and think there for three hours. I wanted one place for the cafés I'd actually go back to, organized the way I lived them.

## What it does

- **A short globe intro**, then a vertical deck for the city: scroll between cafés, and save the ones worth going back to.
- **A list of the cafés you saved**, kept in the browser, and a route button that opens the city map with those cafés highlighted.
- **A postcard** for each café: the photo full-bleed, the name over it.
- **A street map for each city.** Numbered pins joined by a line; scroll the list and the map flies to each café.
- **English / 中文 toggle**, and one tap to open any café in Google Maps or Amap.

How the files fit together is in `SPEC.md`. Preview with any static server (`python3 -m http.server`) — opening the file directly can't load the JSON.

## How I built it

- Designed and built with AI-assisted coding (Claude), iterating from references I collected
- Café list curated in Notion from my own visits; photos are my own
- d3-geo for the globe, Leaflet with OpenStreetMap tiles for the city maps, Natural Earth land data

## What's next

- More cafés and pins for Hangzhou
- Study tags (Wi-Fi, outlets, noise level)
- A Xiaohongshu launch, tracking views and saves

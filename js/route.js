/* Study brew route planner.
   planRoute is the only function the map asks for an order.
   Distances are Haversine kilometres on WGS-84, then a 1.3× street-grid
   multiplier so walking estimates feel closer to the pavement.
   2–8 pinned cafés: exact shortest open path.
   9+: nearest neighbour, then 2-opt.
   Cafés with no lat/lng stay in the array, after the ordered pins. */

const ROUTE_GRID = 1.3;
const ROUTE_WALK_KM = 1.5;
const ROUTE_WALK_KMH = 4.5;
const ROUTE_RIDE_KMH = 18;

function routeHasPin(c) {
  return c && c.lat != null && c.lng != null && Number.isFinite(+c.lat) && Number.isFinite(+c.lng);
}

function haversineKm(a, b) {
  const R = 6371;
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function travelKm(a, b) {
  if (!routeHasPin(a) || !routeHasPin(b)) return Infinity;
  return haversineKm(a, b) * ROUTE_GRID;
}

function pathCost(order) {
  let sum = 0;
  for (let i = 1; i < order.length; i++) sum += travelKm(order[i - 1], order[i]);
  return sum;
}

function exactOpenPath(items, startId) {
  const n = items.length;
  if (n <= 1) return items.slice();
  const used = new Array(n).fill(false);
  const path = [];
  let best = null;
  let bestCost = Infinity;
  const startLock = startId && items.some(c => c.id === startId) ? startId : null;

  function rec(cost) {
    if (cost >= bestCost) return;
    if (path.length === n) {
      bestCost = cost;
      best = path.slice();
      return;
    }
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      if (!path.length && startLock && items[i].id !== startLock) continue;
      used[i] = true;
      const add = path.length ? travelKm(items[path[path.length - 1]], items[i]) : 0;
      path.push(i);
      rec(cost + add);
      path.pop();
      used[i] = false;
    }
  }
  rec(0);
  return (best || items.map((_, i) => i)).map(i => items[i]);
}

function nearestNeighbor(items, startIndex) {
  const left = items.map((_, i) => i);
  const order = [left.splice(startIndex, 1)[0]];
  while (left.length) {
    const here = items[order[order.length - 1]];
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < left.length; i++) {
      const d = travelKm(here, items[left[i]]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    order.push(left.splice(best, 1)[0]);
  }
  return order.map(i => items[i]);
}

function twoOpt(path, pinStart) {
  const order = path.slice();
  const n = order.length;
  if (n < 4) return order;
  const from = pinStart ? 1 : 0;
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = from; i < n - 2; i++) {
      for (let k = i + 1; k < n - 1; k++) {
        const a = order[i];
        const b = order[i + 1];
        const c = order[k];
        const d = order[k + 1];
        const before = travelKm(a, b) + travelKm(c, d);
        const after = travelKm(a, c) + travelKm(b, d);
        if (after + 1e-9 < before) {
          reverseSeg(order, i + 1, k);
          improved = true;
        }
      }
      const beforeEnd = travelKm(order[i], order[i + 1]);
      const afterEnd = travelKm(order[i], order[n - 1]);
      if (afterEnd + 1e-9 < beforeEnd) {
        reverseSeg(order, i + 1, n - 1);
        improved = true;
      }
    }
  }
  return order;
}

function reverseSeg(order, lo, hi) {
  while (lo < hi) {
    const tmp = order[lo];
    order[lo] = order[hi];
    order[hi] = tmp;
    lo += 1;
    hi -= 1;
  }
}

function heuristicOpenPath(items, startId) {
  const pinStart = !!(startId && items.some(c => c.id === startId));
  const starts = [];
  if (pinStart) starts.push(items.findIndex(c => c.id === startId));
  else for (let i = 0; i < items.length; i++) starts.push(i);
  let best = null;
  let bestCost = Infinity;
  starts.forEach(s => {
    const cooked = twoOpt(nearestNeighbor(items, s), pinStart);
    const cost = pathCost(cooked);
    if (cost < bestCost) {
      bestCost = cost;
      best = cooked;
    }
  });
  return best || items.slice();
}

function planRoute(cafes, opts) {
  opts = opts || {};
  const list = (cafes || []).filter(Boolean);
  const pinned = list.filter(routeHasPin);
  const loose = list.filter(c => !routeHasPin(c));
  if (pinned.length < 2) return pinned.concat(loose);
  const startId = opts.startId || null;
  const ordered = pinned.length <= 8
    ? exactOpenPath(pinned, startId)
    : heuristicOpenPath(pinned, startId);
  return ordered.concat(loose);
}

function routeLeg(a, b) {
  const km = travelKm(a, b);
  const walk = km <= ROUTE_WALK_KM;
  const speed = walk ? ROUTE_WALK_KMH : ROUTE_RIDE_KMH;
  const minutes = Number.isFinite(km) ? Math.max(1, Math.round(km / speed * 60)) : 0;
  return { km, minutes, walk };
}

function routeLegs(stops) {
  const pinned = (stops || []).filter(routeHasPin);
  const legs = [];
  for (let i = 1; i < pinned.length; i++) legs.push(routeLeg(pinned[i - 1], pinned[i]));
  return legs;
}

function routeTotals(stops) {
  const legs = routeLegs(stops);
  return {
    stops: (stops || []).filter(routeHasPin).length,
    km: legs.reduce((s, leg) => s + leg.km, 0),
    minutes: legs.reduce((s, leg) => s + leg.minutes, 0),
    legs
  };
}

function routeTravelMode(stops) {
  const legs = routeLegs(stops);
  if (!legs.length) return "walking";
  const walks = legs.filter(leg => leg.walk).length;
  return walks * 2 >= legs.length ? "walking" : "transit";
}

function formatKm(km) {
  if (!Number.isFinite(km)) return "0.0";
  return (Math.round(km * 10) / 10).toFixed(1);
}

function googleRouteUrl(stops) {
  const pts = (stops || []).filter(routeHasPin);
  if (pts.length < 2) return "";
  const origin = pts[0].lat + "," + pts[0].lng;
  const dest = pts[pts.length - 1].lat + "," + pts[pts.length - 1].lng;
  const mode = routeTravelMode(pts) === "walking" ? "walking" : "transit";
  let url = "https://www.google.com/maps/dir/?api=1"
    + "&origin=" + encodeURIComponent(origin)
    + "&destination=" + encodeURIComponent(dest);
  if (pts.length > 2) {
    const waypoints = pts.slice(1, -1).map(c => c.lat + "," + c.lng).join("|");
    url += "&waypoints=" + encodeURIComponent(waypoints);
  }
  url += "&travelmode=" + mode;
  return url;
}

function amapPoint(c, name) {
  const label = String(name || "").replace(/,/g, " ").trim();
  return c.lng + "," + c.lat + (label ? "," + label : "");
}

function amapRouteUrl(stops, nameOf) {
  const pts = (stops || []).filter(routeHasPin);
  if (pts.length < 2) return "";
  const label = typeof nameOf === "function" ? nameOf : (c => c.name || "");
  const from = amapPoint(pts[0], label(pts[0]));
  const to = amapPoint(pts[pts.length - 1], label(pts[pts.length - 1]));
  const mode = routeTravelMode(pts) === "walking" ? "walk" : "bus";
  let url = "https://uri.amap.com/navigation?from=" + encodeURIComponent(from)
    + "&to=" + encodeURIComponent(to);
  // Official Amap web URI accepts one via point. Extra stops stay on this
  // site's itinerary; origin, destination, and the first via always open.
  if (pts.length > 2) {
    url += "&via=" + encodeURIComponent(amapPoint(pts[1], label(pts[1])));
  }
  url += "&mode=" + mode + "&coordinate=wgs84";
  return url;
}

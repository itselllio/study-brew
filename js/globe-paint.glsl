// Homepage globe surface. Tunable constants sit at the top so the look can
// be adjusted without touching the projection or the rest of the shader.
// Colors are linear 0–1 RGB. FLOW_SPEED is cycles per second; ~0.028 means
// the marble drifts enough to notice over about 30 seconds.

precision highp float;

const vec3 LAND_CREAM   = vec3(0.953, 0.894, 0.792); // #F3E4CA
const vec3 LAND_PEACH   = vec3(0.918, 0.706, 0.545); // #EAB48B
const vec3 LAND_APRICOT = vec3(0.863, 0.608, 0.420); // #DC9B6B
const vec3 LAND_OCHRE   = vec3(0.745, 0.545, 0.345); // #BE8B58
const vec3 LAND_CORAL   = vec3(0.792, 0.435, 0.345); // #CA6F58
const vec3 SEA_CREAM    = vec3(0.918, 0.925, 0.855); // #EAECDA
const vec3 SEA_SAGE     = vec3(0.745, 0.792, 0.678); // #BECAAD
const vec3 SEA_OLIVE    = vec3(0.612, 0.659, 0.518); // #9CA884
const vec3 SEA_MIST     = vec3(0.855, 0.878, 0.800); // #DAE0CC
const vec3 INK          = vec3(0.275, 0.235, 0.175); // coastline / rim
const vec3 PAPER        = vec3(0.984, 0.980, 0.969); // matches --bg #FBFAF7
const vec3 HALO_WARM    = vec3(0.910, 0.820, 0.700);
const vec3 HALO_SAGE    = vec3(0.760, 0.800, 0.700);

const float FLOW_SPEED     = 0.028;
const float WARP_STRENGTH  = 1.42;
const float LAND_SCALE     = 2.35;
const float SEA_SCALE      = 1.72;
const float VEIN_FREQ      = 7.4;
const float VEIN_AMOUNT    = 0.34;
const float GRAIN_AMOUNT   = 0.018;
const float COAST_WIDTH    = 0.048;
const float COAST_OPACITY  = 0.58;
const float LIMB_DARKEN    = 0.26;
const float HALO_STRENGTH  = 0.16;
const float GRATICULE      = 0.0;   // 0 = off, ~0.08 = faint lines
const float PAPER_LIFT     = 0.04;

uniform vec2 u_resolution;
uniform vec2 u_center;
uniform float u_radius;
uniform float u_dpr;
uniform vec3 u_rot;
uniform float u_time;
uniform sampler2D u_land;

varying vec2 v_uv;

const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float fbm(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * snoise(p);
    p = p * 2.02 + vec3(1.7, 9.2, 3.4);
    a *= 0.5;
  }
  return s;
}

vec3 sphereFromLonLat(float lon, float lat) {
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// Inverse of d3.geoOrthographic + rotate([lambda, phi, 0]), matching pin math.
bool invertGlobe(vec2 screen, out float lon, out float lat, out vec3 viewPos) {
  float x = (screen.x - u_center.x) / u_radius;
  float y = (u_center.y - screen.y) / u_radius;
  float r2 = x * x + y * y;
  if (r2 > 1.08) return false;
  float rr = min(r2, 1.0);
  float z = sqrt(max(0.0, 1.0 - rr));
  float nx = x, ny = y;
  if (r2 > 1.0) {
    float inv = inversesqrt(r2);
    nx *= inv;
    ny *= inv;
  }
  viewPos = vec3(nx, ny, z);

  float zlen = sqrt(max(nx * nx + ny * ny, 0.0));
  float lambda = 0.0;
  float phi = 0.0;
  if (zlen > 1e-6) {
    float c = asin(clamp(zlen, 0.0, 1.0));
    float sc = sin(c);
    float cc = cos(c);
    lambda = atan(nx * sc, zlen * cc);
    phi = asin(clamp(ny * sc / zlen, -1.0, 1.0));
  }

  float dL = radians(u_rot.x);
  float dP = radians(u_rot.y);
  float cosPhi = cos(phi);
  float X = cos(lambda) * cosPhi;
  float Y = sin(lambda) * cosPhi;
  float Z = sin(phi);
  float k = Z; // gamma is always 0 on this globe
  lon = atan(Y, X * cos(dP) + k * sin(dP)) - dL;
  lat = asin(clamp(k * cos(dP) - X * sin(dP), -1.0, 1.0));
  lon = mod(lon + PI, TAU) - PI;
  return true;
}

vec2 landUv(float lon, float lat) {
  // Canvas is north-up; UNPACK_FLIP_Y puts that edge at v = 1.
  return vec2(lon / TAU + 0.5, 0.5 + lat / PI);
}

float sampleLand(float lon, float lat) {
  return texture2D(u_land, landUv(lon, lat)).r;
}

vec3 warpField(vec3 p, vec3 flow) {
  vec3 q = vec3(
    fbm(p + flow),
    fbm(p + vec3(5.2, 1.3, 2.8) - flow * 0.7),
    fbm(p + vec3(1.7, 8.4, 4.1) + flow.yzx * 0.55)
  );
  return vec3(
    fbm(p + WARP_STRENGTH * q + vec3(1.7, 9.2, 0.4) + flow * 0.35),
    fbm(p + WARP_STRENGTH * q + vec3(8.3, 2.8, 1.1) - flow * 0.28),
    fbm(p + WARP_STRENGTH * q + vec3(2.4, 4.6, 7.2) + flow.zxy * 0.22)
  );
}

float softVein(vec3 p, vec3 r, float freq) {
  float a = sin((p.x * 1.15 + p.y * 0.72 + r.x * 5.6 + r.y * 2.4) * freq);
  float b = sin((p.y * 1.35 - p.z * 0.88 + r.z * 4.8 - r.x * 1.7) * (freq * 0.73));
  float v = a * 0.62 + b * 0.38;
  return smoothstep(-0.15, 0.85, v);
}

vec3 marbleLand(vec3 p, float t) {
  vec3 flow = vec3(t, t * 0.41, -t * 0.27);
  vec3 r = warpField(p, flow);
  float n = fbm(p + WARP_STRENGTH * r + flow * 0.18);
  float n2 = fbm(p * 1.55 + WARP_STRENGTH * 0.65 * r.yzx - flow * 0.12);
  float vein = softVein(p, r, VEIN_FREQ);
  float vein2 = softVein(p * 1.35 + 2.4, r.zxy, VEIN_FREQ * 0.62);

  float m = clamp(n * 0.72 + 0.5, 0.0, 1.0);
  float m2 = clamp(n2 * 0.72 + 0.5, 0.0, 1.0);
  vec3 col = mix(LAND_CREAM, LAND_PEACH, smoothstep(0.08, 0.42, m));
  col = mix(col, LAND_APRICOT, smoothstep(0.32, 0.66, m2));
  col = mix(col, LAND_OCHRE, smoothstep(0.56, 0.88, m) * 0.76);
  col = mix(col, LAND_CREAM, vein * VEIN_AMOUNT * 0.82);
  col = mix(col, LAND_APRICOT, (1.0 - vein2) * VEIN_AMOUNT * 0.48);
  float coral = smoothstep(0.58, 0.86, m2) * smoothstep(0.42, 0.78, vein);
  col = mix(col, LAND_CORAL, coral * 0.34);
  return col;
}

vec3 marbleSea(vec3 p, float t) {
  vec3 flow = vec3(t * 0.72, -t * 0.33, t * 0.19);
  vec3 r = warpField(p * 0.92, flow);
  float n = fbm(p + WARP_STRENGTH * 0.82 * r + flow * 0.16);
  float n2 = fbm(p * 1.35 + r.yzx * 0.5 - flow * 0.1);
  float vein = softVein(p * 0.9, r, VEIN_FREQ * 0.78);
  float m = clamp(n * 0.68 + 0.5, 0.0, 1.0);
  float m2 = clamp(n2 * 0.68 + 0.5, 0.0, 1.0);
  vec3 col = mix(SEA_CREAM, SEA_MIST, smoothstep(0.16, 0.52, m));
  col = mix(col, SEA_SAGE, smoothstep(0.34, 0.70, m2) * 0.82);
  col = mix(col, SEA_OLIVE, smoothstep(0.60, 0.92, m) * 0.42);
  col = mix(col, SEA_CREAM, vein * 0.14);
  col = mix(col, SEA_CREAM, smoothstep(0.55, 0.92, 1.0 - m2) * 0.24);
  return col;
}

float paperGrain(vec3 p, vec2 screen) {
  float g = snoise(p * 28.0);
  float g2 = snoise(p * 51.0 + vec3(2.1, 0.4, 1.7));
  float g3 = snoise(vec3(screen * 0.045, 2.7));
  return g * 0.46 + g2 * 0.28 + g3 * 0.26;
}

void main() {
  vec2 screen = vec2(gl_FragCoord.x / u_dpr, (u_resolution.y - gl_FragCoord.y) / u_dpr);
  float dist = length(screen - u_center) / max(u_radius, 1.0);
  float aa = 1.6 / max(u_radius * u_dpr, 1.0);

  float lon, lat;
  vec3 viewPos;
  bool onSphere = invertGlobe(screen, lon, lat, viewPos);

  if (!onSphere || dist > 1.0 + aa * 2.0) {
    float halo = exp(-max(dist - 1.0, 0.0) * 7.5) * HALO_STRENGTH;
    if (halo < 0.004 || dist > 1.28) {
      gl_FragColor = vec4(0.0);
      return;
    }
    vec3 wash = mix(HALO_WARM, HALO_SAGE, 0.45 + 0.2 * sin(screen.x * 0.01 + u_time * 0.2));
    gl_FragColor = vec4(mix(PAPER, wash, 0.85), halo);
    return;
  }

  float t = u_time * FLOW_SPEED * TAU;
  vec3 geo = sphereFromLonLat(lon, lat);
  float land = sampleLand(lon, lat);
  float landSoft = smoothstep(0.38, 0.62, land);

  vec3 landCol = marbleLand(geo * LAND_SCALE, t);
  vec3 seaCol = marbleSea(geo * SEA_SCALE, t * 0.85);
  vec3 col = mix(seaCol, landCol, landSoft);

  // Fine coastline from the land-mask gradient, slightly soft like a pen line.
  float e = 0.0018;
  float lx = sampleLand(lon + e * 1.4, lat) - sampleLand(lon - e * 1.4, lat);
  float ly = sampleLand(lon, lat + e) - sampleLand(lon, lat - e);
  float edge = length(vec2(lx, ly));
  float coast = smoothstep(COAST_WIDTH, COAST_WIDTH + 0.22, edge);
  col = mix(col, INK, coast * COAST_OPACITY);

  if (GRATICULE > 0.001) {
    float lonDeg = degrees(lon);
    float latDeg = degrees(lat);
    float gLon = abs(fract(lonDeg / 20.0 + 0.5) - 0.5);
    float gLat = abs(fract(latDeg / 20.0 + 0.5) - 0.5);
    float grat = 1.0 - smoothstep(0.0, 0.018, min(gLon, gLat));
    col = mix(col, INK, grat * GRATICULE);
  }

  float grain = paperGrain(geo, screen);
  col += grain * GRAIN_AMOUNT;
  col = mix(col, PAPER, PAPER_LIFT * 0.15);

  float ndotv = clamp(viewPos.z, 0.0, 1.0);
  float limb = mix(1.0 - LIMB_DARKEN, 1.0, smoothstep(0.0, 0.58, ndotv));
  col *= limb;
  float light = clamp(dot(normalize(viewPos), normalize(vec3(-0.35, 0.42, 0.84))), 0.0, 1.0);
  col += vec3(0.045, 0.038, 0.028) * pow(light, 2.2);
  col *= mix(0.94, 1.0, ndotv);

  float rim = smoothstep(0.965, 1.0, dist);
  col = mix(col, INK, rim * 0.38);

  float alpha = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, dist);
  gl_FragColor = vec4(col, alpha);
}

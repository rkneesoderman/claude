// Ray traces the light in a room and writes it as a lightmap: lamps and sky with soft shadows, sun, and many bounces off every wall.
// g++ -O3 -march=native -ffast-math -pthread trace.cpp -o trace;  ./trace room.bin out.raw [size] [quality]
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <functional>
#include <thread>
#include <vector>
using namespace std;
struct V { float x, y, z; V(float a = 0) : x(a), y(a), z(a) {} V(float a, float b, float c) : x(a), y(b), z(c) {} };
static V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; } static V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; } static V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static V norm(V a) { return a * (1 / sqrtf(dot(a, a))); }
struct Rng { uint64_t s; float operator()() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return (s >> 40) * (1.f / 16777216.f); } };
struct Tri { V p, e1, e2, n; float uv[6]; int m, id; };
struct Mat { float albedo[3], emit[3]; };
struct Node { float lo[3], hi[3]; int a, n; }; // n > 0: leaf of n triangles from a; else children a, a + 1
static vector<Tri> tris; static vector<Mat> mats; static vector<Node> nodes;
static float at(V v, int k) { return k == 0 ? v.x : k == 1 ? v.y : v.z; }
static void build(int ni, int a, int b) {
  float lo[3] = {1e9, 1e9, 1e9}, hi[3] = {-1e9, -1e9, -1e9}, cl[3] = {1e9, 1e9, 1e9}, ch[3] = {-1e9, -1e9, -1e9};
  for (int i = a; i < b; i++) for (int k = 0; k < 3; k++) { float p = at(tris[i].p, k), q = p + at(tris[i].e1, k), r = p + at(tris[i].e2, k), c = (p + q + r) / 3; lo[k] = min({lo[k], p, q, r}); hi[k] = max({hi[k], p, q, r}); cl[k] = min(cl[k], c); ch[k] = max(ch[k], c); }
  Node &n = nodes[ni]; for (int k = 0; k < 3; k++) n.lo[k] = lo[k] - 1e-4f, n.hi[k] = hi[k] + 1e-4f;
  auto leaf = [&] { nodes[ni].a = a; nodes[ni].n = b - a; }; if (b - a <= 3) return leaf();
  float best = 1e30; int bk = -1, bs = 0; const int B = 16; // binned surface area split
  for (int k = 0; k < 3; k++) { if (ch[k] - cl[k] < 1e-5) continue; int cnt[B] = {}; float bl[B][3], bh[B][3]; for (int i = 0; i < B; i++) for (int j = 0; j < 3; j++) bl[i][j] = 1e9, bh[i][j] = -1e9;
    for (int i = a; i < b; i++) { auto &t = tris[i]; float c = at(t.p, k) + (at(t.e1, k) + at(t.e2, k)) / 3; int q = min(B - 1, int((c - cl[k]) / (ch[k] - cl[k]) * B)); cnt[q]++; for (int j = 0; j < 3; j++) { float p = at(t.p, j), u = p + at(t.e1, j), v = p + at(t.e2, j); bl[q][j] = min({bl[q][j], p, u, v}); bh[q][j] = max({bh[q][j], p, u, v}); } }
    for (int s = 1; s < B; s++) { float cost = 0; for (int h = 0; h < 2; h++) { float l[3] = {1e9, 1e9, 1e9}, g[3] = {-1e9, -1e9, -1e9}; int c = 0; for (int q = h ? s : 0; q < (h ? B : s); q++) { c += cnt[q]; for (int j = 0; j < 3; j++) l[j] = min(l[j], bl[q][j]), g[j] = max(g[j], bh[q][j]); } if (!c) { cost = 1e30; break; } float x = g[0] - l[0], y = g[1] - l[1], z = g[2] - l[2]; cost += c * (x * y + y * z + z * x); } if (cost < best) best = cost, bk = k, bs = s; } }
  if (bk < 0) return leaf();
  int m = partition(tris.begin() + a, tris.begin() + b, [&](const Tri &t) { return min(B - 1, int((at(t.p, bk) + (at(t.e1, bk) + at(t.e2, bk)) / 3 - cl[bk]) / (ch[bk] - cl[bk]) * B)) < bs; }) - tris.begin();
  if (m == a || m == b) return leaf();
  int c = nodes.size(); nodes.resize(c + 2); nodes[ni].a = c; nodes[ni].n = 0; build(c, a, m); build(c + 1, m, b);
}
struct Hit { float t, u, v; int i; };
static bool trace(V o, V d, float tmax, Hit &h, bool any) {
  V inv(1 / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)); h.t = tmax; h.i = -1; int st[64], sp = 0; st[sp++] = 0;
  auto slab = [&](const Node &n) { float a = (n.lo[0] - o.x) * inv.x, b = (n.hi[0] - o.x) * inv.x, c = (n.lo[1] - o.y) * inv.y, e = (n.hi[1] - o.y) * inv.y, f = (n.lo[2] - o.z) * inv.z, g = (n.hi[2] - o.z) * inv.z; float t0 = max(max(min(a, b), min(c, e)), max(min(f, g), 0.f)), t1 = min(min(max(a, b), max(c, e)), min(max(f, g), h.t)); return t0 <= t1 ? t0 : 1e30f; };
  while (sp) { const Node &n = nodes[st[--sp]];
    if (n.n) { for (int i = n.a; i < n.a + n.n; i++) { const Tri &t = tris[i]; V p = cross(d, t.e2); float det = dot(t.e1, p); if (fabsf(det) < 1e-12f) continue; float iv = 1 / det; V s = o - t.p; float u = dot(s, p) * iv; if (u < 0 || u > 1) continue; V q = cross(s, t.e1); float v = dot(d, q) * iv; if (v < 0 || u + v > 1) continue; float w = dot(t.e2, q) * iv; if (w > 1e-5f && w < h.t) { h = {w, u, v, i}; if (any) return true; } } continue; }
    float a = slab(nodes[n.a]), b = slab(nodes[n.a + 1]); int f = n.a, g = n.a + 1; if (a > b) swap(a, b), swap(f, g); if (b < 1e29f && b <= h.t) st[sp++] = g; if (a < 1e29f && a <= h.t) st[sp++] = f; }
  return h.i >= 0;
}
static void frame(V n, V &a, V &b) { a = norm(fabsf(n.x) > .7f ? cross(n, V(0, 1, 0)) : cross(n, V(1, 0, 0))); b = cross(n, a); }
static bool water = false; static const V SIGMA(.55f, .1f, .085f);
static float level(V p) { return fabsf(p.x) > 8 || fabsf(p.z) > 8 ? -.08f : -.15f; }
static V murk(V a, V b) { // light lost to the water between two points
  if (!water) return V(1); float l = level((a + b) * .5f), ya = a.y - l, yb = b.y - l; if (ya >= 0 && yb >= 0) return V(1); V d = b - a; float len = sqrtf(dot(d, d)); if (ya > 0 || yb > 0) len *= min(ya, yb) / (min(ya, yb) - max(ya, yb)); return V(expf(-SIGMA.x * len), expf(-SIGMA.y * len), expf(-SIGMA.z * len));
}
static void par(int n, const function<void(int, Rng &)> &f) { atomic<int> k{0}; vector<thread> t; for (unsigned c = 0; c < thread::hardware_concurrency(); c++) t.emplace_back([&, c] { Rng r{88172645463325252ull * (c + 3)}; for (int i; (i = k++) < n;) { r.s ^= (uint64_t)(i + 1) * 0x9E3779B97F4A7C15ull; for (int j = 0; j < 4; j++) r(); f(i, r); } }); for (auto &x : t) x.join(); }
int main(int c, char **v) {
  FILE *f = fopen(v[1], "rb"); int S = c > 3 ? atoi(v[3]) : 2048; float Q = c > 4 ? atof(v[4]) : 1; int head[4]; float sunv[7]; if (!f || fread(head, 4, 4, f) != 4 || fread(sunv, 4, 7, f) != 7) return 1; int nt = head[0], nm = head[1]; water = head[2]; bool sun = head[3];
  mats.resize(nm); if (fread(mats.data(), sizeof(Mat), nm, f) != (size_t)nm) return 1; vector<float> raw(nt * 26); if (fread(raw.data(), 4, raw.size(), f) != raw.size()) return 1; fclose(f);
  struct Px { V p, n; float al; int chart = -1; bool in = false, bad = false; int m; }; vector<Px> px(S * S); struct Lamp { V p, e1, e2, n, c, e; float area; }; vector<Lamp> lamps;
  for (int i = 0; i < nt; i++) { float *r = &raw[i * 26]; Tri t; V a(r[0], r[1], r[2]), b(r[3], r[4], r[5]), d(r[6], r[7], r[8]), N[3] = {V(r[9], r[10], r[11]), V(r[12], r[13], r[14]), V(r[15], r[16], r[17])}; t.p = a; t.e1 = b - a; t.e2 = d - a; t.n = norm(N[0] + N[1] + N[2]); t.m = (int)r[24]; t.id = (int)r[25]; for (int k = 0; k < 6; k++) t.uv[k] = r[18 + k] * S; V x = cross(t.e1, t.e2); float ar = sqrtf(dot(x, x)) / 2; if (ar < 1e-9f) continue; tris.push_back(t);
    Mat &m = mats[t.m]; if (m.emit[0] > 0) { lamps.push_back({t.p, t.e1, t.e2, t.n, t.p + (t.e1 + t.e2) * (1 / 3.f), V(m.emit[0], m.emit[1], m.emit[2]), ar}); continue; }
    float x0 = t.uv[0], y0 = t.uv[1], ux = t.uv[2] - x0, uy = t.uv[3] - y0, wx = t.uv[4] - x0, wy = t.uv[5] - y0, det = ux * wy - uy * wx; if (fabsf(det) < 1e-9f) continue;
    int X0 = max(0.f, floorf(min({0.f, ux, wx}) + x0 - 2)), X1 = min(S - 1.f, ceilf(max({0.f, ux, wx}) + x0 + 2)), Y0 = max(0.f, floorf(min({0.f, uy, wy}) + y0 - 2)), Y1 = min(S - 1.f, ceilf(max({0.f, uy, wy}) + y0 + 2));
    for (int y = Y0; y <= Y1; y++) for (int q = X0; q <= X1; q++) { float sx = q + .5f - x0, sy = y + .5f - y0, u = (sx * wy - sy * wx) / det, w = (ux * sy - uy * sx) / det; bool in = u >= -1e-4 && w >= -1e-4 && u + w <= 1.0001f; Px &P = px[y * S + q]; if (P.in) continue;
      if (!in) { if (P.chart >= 0) continue; u = max(0.f, u); w = max(0.f, w); if (u + w > 1) { float k = 1 / (u + w); u *= k; w *= k; } float dx = u * ux + w * wx - sx, dy = u * uy + w * wy - sy; if (dx * dx + dy * dy > 2.1f) continue; }
      P.p = t.p + t.e1 * u + t.e2 * w; P.n = norm(N[0] * (1 - u - w) + N[1] * u + N[2] * w); P.chart = t.id; P.in = in; P.m = t.m; } }
  nodes.reserve(tris.size() * 2 + 4); nodes.resize(1); build(0, 0, tris.size()); vector<int> L; for (int i = 0; i < S * S; i++) if (px[i].chart >= 0) L.push_back(i);
  fprintf(stderr, "%zu triangles, %zu lamps, %zu texels\n", tris.size(), lamps.size(), L.size());
  vector<V> D(S * S), I(S * S), O(S * S); V sd = norm(V(sunv[0], sunv[1], sunv[2])), sp(sunv[3], sunv[4], sunv[5]), sa, sb; frame(sd, sa, sb);
  const int CH = 4096, nc = (L.size() + CH - 1) / CH; int ns = max(8.f, 48 * Q), nl = max(12.f, 72 * Q);
  auto each = [&](const function<void(int, Rng &)> &g) { par(nc, [&](int k, Rng &r) { for (size_t i = k * CH; i < min(L.size(), size_t(k + 1) * CH); i++) g(L[i], r); }); };
  each([&](int i, Rng &r) { // straight from the sun and the lamps, as incoming light / pi
    Px &P = px[i]; V o = P.p + P.n * 1.5e-3f, sum; Hit h; float cs = dot(P.n, sd);
    if (sun && cs > 0) { V s; for (int k = 0; k < ns; k++) { float a = r() * 6.2832f, q = sqrtf((k + r()) / ns) * .012f; V d = norm(sd + sa * (cosf(a) * q) + sb * (sinf(a) * q)); if (trace(o, d, 1e9, h, false) && mats[tris[h.i].m].emit[0] > 0) s = s + murk(o, o + d * h.t); } sum = sum + s * sp * (cs / ns / 3.14159f); }
    static thread_local vector<float> cdf; cdf.resize(lamps.size()); float tot = 0; for (size_t k = 0; k < lamps.size(); k++) { Lamp &l = lamps[k]; V d = l.c - o; float d2 = dot(d, d), a = dot(d, P.n) / sqrtf(d2), b = -dot(d, l.n) / sqrtf(d2); float reach = sqrtf(l.area / (d2 + 1e-4f)); tot += a < -reach ? 0 : max(a, .1f) * max(b, .1f) * l.area / (d2 + l.area * .3f); cdf[k] = tot; }
    if (tot > 0) { V s; for (int k = 0; k < nl; k++) { float q = (k + r()) / nl * tot; int j = lower_bound(cdf.begin(), cdf.end(), q) - cdf.begin(); j = min<int>(j, lamps.size() - 1); float pr = (cdf[j] - (j ? cdf[j - 1] : 0)) / tot; if (pr <= 0) continue; Lamp &l = lamps[j]; float a = sqrtf(r()), b = r(); V t = l.p + l.e1 * (1 - a) + l.e2 * (a * b), d = t - o; float d2 = dot(d, d), dl = sqrtf(d2); d = d * (1 / dl); float g = dot(d, P.n), e = -dot(d, l.n); if (g <= 0 || e <= 0) continue; if (trace(o, d, dl * .999f - 1e-3f, h, true)) continue; s = s + l.e * murk(o, t) * min(g * e * l.area / (d2 * pr), tot * 6); } sum = sum + s * (1.f / nl / 3.14159f); }
    D[i] = sum; });
  auto blur = [&](vector<V> &A, int rad) { vector<V> B = A; each([&](int i, Rng &) { Px &P = px[i]; int x = i % S, y = i / S; V s; float w = 0; for (int b = -rad; b <= rad; b++) for (int a = -rad; a <= rad; a++) { int X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= S || Y >= S) continue; Px &q = px[Y * S + X]; if (q.chart != P.chart || q.bad || dot(q.n, P.n) < .8f) continue; float g = expf(-(a * a + b * b) / (rad * rad * .7f)); s = s + A[Y * S + X] * g; w += g; } if (w > 0) B[i] = s * (1 / w); }); A.swap(B); };
  const int PASS = 9; for (int p = 0; p < PASS; p++) { // light bouncing on from what earlier passes lit
    bool last = p == PASS - 1; int n = max(8.f, (last ? 144 : 40) * Q), skip = last ? 1 : 2; vector<V> B(S * S);
    each([&](int i, Rng &r) { int x = i % S, y = i / S; if (x % skip || y % skip) return; Px &P = px[i]; V o = P.p + P.n * 1.5e-3f, a, b, s; frame(P.n, a, b); int back = 0; float r0 = r(), r1 = r();
      for (int k = 0; k < n; k++) { float u = fmodf((k + .5f) / n + r0, 1.f), w = fmodf(k * .61803399f + r1, 1.f) * 6.2831853f, q = sqrtf(u); V d = a * (cosf(w) * q) + b * (sinf(w) * q) + P.n * sqrtf(1 - u); Hit h; if (!trace(o, d, 1e9, h, false)) continue; Tri &t = tris[h.i]; Mat &m = mats[t.m]; if (m.emit[0] > 0) continue; if (dot(t.n, d) > 0.f) { back++; continue; }
        float X = t.uv[0] + (t.uv[2] - t.uv[0]) * h.u + (t.uv[4] - t.uv[0]) * h.v, Y = t.uv[1] + (t.uv[3] - t.uv[1]) * h.u + (t.uv[5] - t.uv[1]) * h.v; int j = min(S - 1, max(0, (int)Y)) * S + min(S - 1, max(0, (int)X)); s = s + (D[j] + I[j]) * V(m.albedo[0], m.albedo[1], m.albedo[2]) * murk(o, o + d * h.t); }
      if (back > n * .35f) P.bad = true; else B[i] = s * (1.f / max(1, n - back)); });
    if (skip == 2) each([&](int i, Rng &) { int x = i % S, y = i / S; if (!(x % 2 || y % 2)) return; V s; float w = 0; for (int b = -1; b <= 2; b++) for (int a = -1; a <= 2; a++) { int X = (x & ~1) + a * 2, Y = (y & ~1) + b * 2; if (X < 0 || Y < 0 || X >= S || Y >= S) continue; Px &q = px[Y * S + X]; if (q.chart != px[i].chart || q.bad) continue; float g = 1.f / (1 + (X - x) * (X - x) + (Y - y) * (Y - y)); s = s + B[Y * S + X] * g; w += g; } B[i] = w > 0 ? s * (1 / w) : V(0); });
    I.swap(B); if (last) blur(I, 4); else blur(I, 2); fprintf(stderr, "bounce %d\n", p + 1); }
  blur(D, 1); each([&](int i, Rng &) { V d = water ? px[i].p : V(0); V k(1); if (water && d.y < level(d)) { float l = (level(d) - d.y) * 1.25f; k = V(expf(-SIGMA.x * l), expf(-SIGMA.y * l), expf(-SIGMA.z * l)); } O[i] = (D[i] + I[i]) * k; }); // the way back up to the eye
  vector<char> ok(S * S); for (int i : L) ok[i] = !px[i].bad; // hidden texels take the colour of their neighbours
  for (int k = 0; k < 24; k++) { vector<char> n = ok; vector<V> B = O; par(S, [&](int y, Rng &) { for (int x = 0; x < S; x++) { int i = y * S + x; if (ok[i]) continue; V s; int w = 0; for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) { int X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= S || Y >= S || !ok[Y * S + X]) continue; if (px[i].chart >= 0 && px[Y * S + X].chart != px[i].chart) continue; s = s + O[Y * S + X]; w++; } if (w) B[i] = s * (1.f / w), n[i] = 1; } }); ok = n; O = B; }
  f = fopen(v[2], "wb"); fwrite(O.data(), 12, S * S, f); fclose(f);
}

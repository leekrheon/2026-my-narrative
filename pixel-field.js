/* 은색 픽셀 그래픽 — inmybackyard.kr 의 픽셀 효과(BrainField·MorphField)를 라이브러리 없이 옮긴 것
 * 그림의 밝은 부분을 점으로 뽑아 입자로 세우고, 다른 그림으로 바뀔 때 흩어졌다 다시 모여요.
 * 손가락·마우스: 가까운 입자가 밀려나고 전체가 기울어요. 누르면 한 번 흩어졌다 모여요.
 * PixelField.to(이름) · mount(칸) · still(이름, 크기) */
(function () {
const N = 15000, cache = {};   // 그림 이름은 engine.js 의 KINDS 와 같아요
const calmMotion = matchMedia("(prefers-reduced-motion:reduce)").matches;

/* 그림 → 점 N개 (x, y, 깊이, 밝기). 모든 그림이 같은 개수라 서로 바뀔 수 있어요 */
function shape(name) {
  return cache[name] || (cache[name] = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = `assets/px/${name}.webp`; }).then(im => {
    const G = 300, cv = document.createElement("canvas"); cv.width = cv.height = G; const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, G, G);
    const d = g.getImageData(0, 0, G, G).data, pts = [];
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const l = d[(y * G + x) * 4] / 255; if (l > .09) pts.push([x / G * 2 - 1, 1 - y / G * 2, l]); }
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const out = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { const p = pts[i % pts.length], dup = i >= pts.length, j = dup ? .006 : 0;
      out[i * 4] = p[0] + (Math.random() - .5) * j; out[i * 4 + 1] = p[1] + (Math.random() - .5) * j; out[i * 4 + 2] = (p[2] - .5) * .3; out[i * 4 + 3] = dup ? p[2] * .35 : p[2]; }
    return out;
  }).catch(e => { delete cache[name]; throw e; }));
}

const VERT = `attribute vec4 aA; attribute vec4 aB; attribute vec4 aR;
uniform float uT, uTime, uSize, uPop; uniform vec2 uRot; uniform vec3 uPtr; varying float vL, vS, vF;
void main() {
  float k = clamp(uT * 1.45 - aR.w * .45, 0., 1.), e = k * k * (3. - 2. * k), burst = sin(e * 3.14159) + uPop * (.35 + aR.w * .5);
  vec3 p = mix(aA.xyz, aB.xyz, e) + aR.xyz * burst * (.3 + aR.w * .45);
  p += vec3(sin(uTime * .9 + aR.w * 30.), cos(uTime * .7 + aR.w * 21.), 0.) * (burst * .05 + .003);
  p.z += sin(uTime * 1.3 + p.x * 6. + p.y * 4.) * .012;
  vec2 q = p.xy - uPtr.xy; float m = exp(-dot(q, q) * 16.) * uPtr.z;
  p += vec3(normalize(q + 1e-4) * .16 + aR.xy * .07, .25) * m;
  float cy = cos(uRot.x), sy = sin(uRot.x), cx = cos(uRot.y), sx = sin(uRot.y);
  p = vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy); p = vec3(p.x, p.y * cx - p.z * sx, p.z * cx + p.y * sx);
  float z = 3.4 - p.z; gl_Position = vec4(p.xy * .8 * 3.4 / z, 0., 1.);
  vL = mix(aA.w, aB.w, e); vS = pow(max(0., sin(uTime * (1.2 + aR.w * 2.6) + aR.w * 40.)), 24.) * smoothstep(.5, .9, vL); vF = 1. - min(.6, burst * .35);
  gl_PointSize = uSize * (.75 + vL * .55 + vS * 1.6 + m * .5) * 3.4 / z;
}`;
const FRAG = `precision mediump float; varying float vL, vS, vF;
void main() { vec3 a = vec3(.30, .32, .36), b = vec3(.68, .70, .74), c = vec3(.97, .98, 1.);
  vec3 col = (vL < .5 ? mix(a, b, vL * 2.) : mix(b, c, vL * 2. - 1.)) + vS * 1.2; float al = min(1., .3 + vL * .7 + vS) * vF; gl_FragColor = vec4(col * al, al); }`;

const cv = document.createElement("canvas"); cv.className = "px-cv"; cv.setAttribute("aria-hidden", "true");
let gl = null, U = {}, bufA, bufB, cur = null, want = null, t = 1, pop = 0, last = 0, rot = [0, 0], ptr = [0, 0, 0], aim = [0, 0, 0], raf = 0, busy = false;

function init() {
  if (gl) return true;
  gl = cv.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true }); if (!gl) return false;
  const P = gl.createProgram(); [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("pixel", gl.getShaderInfoLog(s)); gl.attachShader(P, s); });
  gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(P); ["uT", "uTime", "uSize", "uPop", "uRot", "uPtr"].forEach(n => U[n] = gl.getUniformLocation(P, n));
  const cloud = new Float32Array(N * 4), r = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const th = Math.random() * 6.2832, c = Math.random() * 2 - 1, s = Math.sqrt(1 - c * c), v = [s * Math.cos(th), s * Math.sin(th), c], R = .5 + Math.random() * .6;
    r.set([...v, Math.random()], i * 4); cloud.set([v[0] * R, v[1] * R, v[2] * R * .6, .25 + Math.random() * .5], i * 4); }
  const mk = (data, name) => { const b = gl.createBuffer(), l = gl.getAttribLocation(P, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); return b; };
  bufA = mk(cloud, "aA"); bufB = mk(cloud, "aB"); mk(r, "aR"); cur = cloud;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); return true;
}
const put = (b, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); };
async function morph() {   // 변신이 끝나야 다음 그림으로 (겹치면 마지막 것만)
  if (busy || !gl || !want || want === cv.dataset.shape) return; busy = true; const name = want;
  try { const d = await shape(name); put(bufA, cur); put(bufB, d); cur = d; t = calmMotion ? 1 : 0; cv.dataset.shape = name; } catch (e) { console.warn("pixel", name, e); want = null; }
  busy = false;
}
function frame(now) {
  raf = requestAnimationFrame(frame); const box = cv.getBoundingClientRect();
  if (!gl || !box.width || box.bottom < 0 || box.top > innerHeight || !cv.closest(".slide.active")) { last = now; return; }
  const dt = Math.min(.05, (now - last) / 1000 || 0), dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(box.width * dpr); last = now;
  if (cv.width !== w && w) { cv.width = cv.height = w; gl.viewport(0, 0, w, w); }
  if (t < 1) t = Math.min(1, t + dt / 1.6); else morph();
  pop *= Math.pow(.04, dt); for (let i = 0; i < 3; i++) ptr[i] += (aim[i] - ptr[i]) * Math.min(1, dt * 10);
  const L = window.CHROME_LIGHT || { x: .5, y: .5 }, s = now / 1000, idle = calmMotion ? 0 : Math.sin(s * .5) * .28;
  rot[0] += ((L.x - .5) * .9 + idle - rot[0]) * Math.min(1, dt * 4); rot[1] += ((L.y - .5) * .5 - rot[1]) * Math.min(1, dt * 4);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1f(U.uT, t); gl.uniform1f(U.uTime, calmMotion ? 0 : s % 1000); gl.uniform1f(U.uSize, Math.max(1.5, w / 400)); gl.uniform1f(U.uPop, pop); gl.uniform2f(U.uRot, rot[0], rot[1]); gl.uniform3f(U.uPtr, ptr[0], ptr[1], ptr[2]);
  gl.drawArrays(gl.POINTS, 0, N);
}
const point = (e, on) => { const b = cv.getBoundingClientRect(); aim = [((e.clientX - b.left) / b.width * 2 - 1) / .8, (1 - (e.clientY - b.top) / b.height * 2) / .8, on ? 1 : 0]; if (on && ptr[2] < .05) { ptr[0] = aim[0]; ptr[1] = aim[1]; } };
cv.addEventListener("pointermove", e => point(e, true)); cv.addEventListener("pointerdown", e => { point(e, true); if (!calmMotion) pop = 1; });
["pointerleave", "pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, e => { if (n !== "pointerup" || e.pointerType !== "mouse") aim[2] = 0; }));
cv.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; cv.dataset.shape = ""; }); cv.addEventListener("webglcontextrestored", () => { init(); });

/* 저장·공유 이미지에 넣을 정지 그림 */
async function still(name, size) {
  const d = await shape(name), c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"), px = Math.max(1.2, size / 330);
  for (let i = 0; i < N; i++) { const l = d[i * 4 + 3], v = Math.round(80 + l * 175); g.fillStyle = `rgba(${v},${v + 2},${Math.min(255, v + 8)},${.35 + l * .65})`; g.fillRect((d[i * 4] * .46 + .5) * size, (.5 - d[i * 4 + 1] * .46) * size, px * (.7 + l * .5), px * (.7 + l * .5)); }
  return c;
}
window.PixelField = { still,
  to(name) { want = name; },
  mount(box) { if (!box) return; if (!init()) { if (want) still(want, 600).then(c => { c.className = "px-cv"; box.replaceChildren(c); }).catch(() => {}); return; }
    if (cv.parentNode !== box) box.replaceChildren(cv); if (!raf) raf = requestAnimationFrame(frame); } };
})();

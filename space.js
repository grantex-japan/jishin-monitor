// 宇宙と空の様子（Mac版と同じ。電離層は1回の読み込みが重いので、iPhone版では出さない）
(function(){
const SWPC = "https://services.swpc.noaa.gov";
const $ = id => document.getElementById(id);
const store = { get(k, d){ try { const v = localStorage.getItem("jm_" + k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } },
                set(k, v){ try { localStorage.setItem("jm_" + k, JSON.stringify(v)); } catch(e){} } };
const fmtJ = new Intl.DateTimeFormat("ja-JP", {timeZone:"Asia/Tokyo", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"});
const jst = d => { const o = {}; for (const p of fmtJ.formatToParts(d)) o[p.type] = p.value; return o; };
const SW = {
  kp:   {ttl:"磁気嵐（地球の磁場の乱れ）", what:"Kp指数 0〜9：大きいほど乱れている", unit:"", hours:72},
  xray: {ttl:"太陽フレア（太陽の爆発）", what:"太陽から来るX線の強さ", unit:"", hours:24},
  wind: {ttl:"太陽風の速さ", what:"太陽から吹いてくる風", unit:"km/秒", hours:24},
  bz:   {ttl:"太陽風の磁場の向き", what:"マイナス（南向き）が続くと磁気嵐が起きやすい", unit:"nT", hours:24},
  dst:  {ttl:"地磁気の下がり具合", what:"Dst指数：大きくマイナスほど磁気嵐が強い", unit:"nT", hours:72},
};
function initSpace(){
  $("spaceCards").innerHTML = Object.entries(SW).map(([k, c]) => `<div class="sw" id="sw_${k}">
    <div class="hd"><span class="ttl">${c.ttl}</span></div><div class="what">${c.what}</div>
    <div class="val"><span class="num">—</span><span class="unit">${c.unit}</span><span class="lv lx">読み込み中</span></div>
    <canvas></canvas><div class="note"></div></div>`).join("");
}
function setSw(k, num, level, levelText, note){
  const el = $("sw_" + k); if (!el) return;
  el.querySelector(".num").textContent = num;
  const lv = el.querySelector(".lv"); lv.className = "lv l" + level; lv.textContent = levelText;
  if (note != null) el.querySelector(".note").textContent = note;
}
// きれいなグラフ（線・面・帯）
function chart(k, pts, o){
  const cv = $("sw_" + k)?.querySelector("canvas"); if (!cv) return;
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
  cv.width = w * dpr; cv.height = h * dpr; const c = cv.getContext("2d"); c.scale(dpr, dpr); c.clearRect(0, 0, w, h);
  const L = 30, R = 4, T = 4, B = 14, pw = w - L - R, ph = h - T - B;
  const t1 = Date.now(), t0 = t1 - o.hours * 3600e3;
  const f = o.log ? v => Math.log10(Math.max(v, 1e-12)) : v => v;
  const y0 = f(o.min), y1 = f(o.max);
  const X = t => L + (t - t0) / (t1 - t0) * pw, Y = v => T + ph - (Math.min(Math.max(f(v), y0), y1) - y0) / (y1 - y0) * ph;
  // 帯
  for (const b of o.bands || []){ c.fillStyle = b.color; const ya = Y(b.to), yb = Y(b.from); c.fillRect(L, ya, pw, yb - ya);
    if (b.label){ c.fillStyle = "rgba(220,230,255,.55)"; c.font = "9px sans-serif"; c.fillText(b.label, L + 3, Math.min(yb - 2, h - B - 2)); } }
  // 目もり
  c.strokeStyle = "rgba(140,160,200,.18)"; c.fillStyle = "#7d8db0"; c.font = "9px sans-serif"; c.lineWidth = 1;
  for (const v of o.ticks || []){ const y = Y(v); c.beginPath(); c.moveTo(L, y); c.lineTo(L + pw, y); c.stroke(); c.fillText(o.tickFmt ? o.tickFmt(v) : v, 2, y + 3); }
  const step = o.hours > 48 ? 24 : 6;
  for (let t = Math.ceil(t0 / (step * 3600e3)) * step * 3600e3; t < t1; t += step * 3600e3){
    const x = X(t); c.beginPath(); c.moveTo(x, T); c.lineTo(x, T + ph); c.stroke();
    const oo = jst(new Date(t)); c.fillText(step === 24 ? `${+oo.month}/${+oo.day}` : `${+oo.hour}時`, x - 8, h - 2);
  }
  pts = pts.filter(p => p[0] >= t0 && p[1] != null && !isNaN(p[1]));
  if (!pts.length) return;
  if (o.bars){
    const bw = Math.max(2, pw / (o.hours / 3) - 2);
    for (const [t, v] of pts){ c.fillStyle = o.barColor(v); const y = Y(v); c.fillRect(X(t) + 1, y, bw, T + ph - y); }
  } else {
    const base = o.zero != null ? Y(o.zero) : T + ph;
    const g = c.createLinearGradient(0, T, 0, T + ph); g.addColorStop(0, o.color + "88"); g.addColorStop(1, o.color + "08");
    c.beginPath(); c.moveTo(X(pts[0][0]), base); pts.forEach(p => c.lineTo(X(p[0]), Y(p[1]))); c.lineTo(X(pts[pts.length - 1][0]), base); c.closePath();
    c.fillStyle = g; c.fill();
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.strokeStyle = o.color; c.lineWidth = 1.6; c.stroke();
    const lp = pts[pts.length - 1]; c.beginPath(); c.arc(X(lp[0]), Y(lp[1]), 3.2, 0, 7); c.fillStyle = "#fff"; c.fill();
  }
}
const utc = s => new Date(s.endsWith("Z") ? s : s + "Z").getTime();
const getJSON = async u => { const r = await fetch(u, {cache:"no-store"}); if (!r.ok) throw new Error(r.status); return r.json(); };
const spaceData = {};
function kpLevel(v){ return v >= 7 ? [3, "大きな磁気嵐"] : v >= 5 ? [2, "磁気嵐"] : v >= 4 ? [1, "少し乱れ"] : [0, "静か"]; }
async function loadKp(){
  try {
    const [k3, k1] = await Promise.all([getJSON(`${SWPC}/products/noaa-planetary-k-index.json`), getJSON(`${SWPC}/json/planetary_k_index_1m.json`)]);
    spaceData.kp = k3.map(r => [utc(r.time_tag), +r.Kp]);
    const now = k1[k1.length - 1]; const v = +now.estimated_kp;
    const [lv, tx] = kpLevel(v);
    setSw("kp", v.toFixed(1), lv, tx, `3時間ごとの値（棒）と、いまの見込み`);
    drawKp();
  } catch(e){ setSw("kp", "—", "x", "取り直し中"); setTimeout(loadKp, 20e3); }
}
function drawKp(){ chart("kp", spaceData.kp || [], {hours:72, min:0, max:9, bars:true, ticks:[0,3,5,7,9],
  barColor: v => v >= 7 ? "#e60012" : v >= 5 ? "#ff8c00" : v >= 4 ? "#e6c200" : "#2fbf71",
  bands:[{from:5, to:9, color:"rgba(255,80,40,.10)", label:"磁気嵐"}]}); }
function flareClass(f){ const L = [["X",1e-4],["M",1e-5],["C",1e-6],["B",1e-7],["A",1e-8]]; for (const [c, b] of L) if (f >= b) return c + (f / b).toFixed(1); return "A0"; }
async function loadXray(){
  try {
    const d = await getJSON(`${SWPC}/json/goes/primary/xrays-1-day.json`);
    spaceData.xray = d.filter(r => r.energy === "0.1-0.8nm").map(r => [utc(r.time_tag), r.flux]);
    const f = spaceData.xray[spaceData.xray.length - 1][1];
    const lv = f >= 1e-4 ? [3, "とても強いフレア"] : f >= 1e-5 ? [2, "強いフレア"] : f >= 1e-6 ? [1, "ふつう"] : [0, "静か"];
    const mx = spaceData.xray.reduce((m, p) => Math.max(m, p[1]), 0);
    setSw("xray", flareClass(f), lv[0], lv[1], `24時間で一番強かったのは ${flareClass(mx)}（A＜B＜C＜M＜X の順に強い）`);
    drawXray();
  } catch(e){ setSw("xray", "—", "x", "取り直し中"); setTimeout(loadXray, 20e3); }
}
function drawXray(){ chart("xray", spaceData.xray || [], {hours:24, min:1e-9, max:1e-3, log:true, color:"#ffb020", ticks:[1e-8,1e-7,1e-6,1e-5,1e-4],
  tickFmt: v => ({1e-8:"A",1e-7:"B",1e-6:"C",1e-5:"M",1e-4:"X"})[v] || "",
  bands:[{from:1e-5, to:1e-4, color:"rgba(255,140,0,.13)"},{from:1e-4, to:1e-3, color:"rgba(230,0,18,.18)"}]}); }
async function loadWindHistory(){
  try {
    const [w, m] = await Promise.all([getJSON(`${SWPC}/json/rtsw/rtsw_wind_1m.json`), getJSON(`${SWPC}/json/rtsw/rtsw_mag_1m.json`)]);
    spaceData.wind = w.filter(r => r.active && r.proton_speed != null).map(r => [utc(r.time_tag), r.proton_speed]).sort((a, b) => a[0] - b[0]);
    spaceData.bz = m.filter(r => r.active && r.bz_gsm != null).map(r => [utc(r.time_tag), r.bz_gsm]).sort((a, b) => a[0] - b[0]);
    await loadWindNow();
  } catch(e){ setSw("wind", "—", "x", "取り直し中"); setSw("bz", "—", "x", "取り直し中"); setTimeout(loadWindHistory, 30e3); }
}
async function loadWindNow(){
  try {
    const [s, m] = await Promise.all([getJSON(`${SWPC}/products/summary/solar-wind-speed.json`), getJSON(`${SWPC}/products/summary/solar-wind-mag-field.json`)]);
    const v = s[0].proton_speed, bz = m[0].bz_gsm;
    const push = (arr, t, val) => { if (arr && (!arr.length || arr[arr.length - 1][0] < t)) arr.push([t, val]); };
    push(spaceData.wind, utc(s[0].time_tag), v); push(spaceData.bz, utc(m[0].time_tag), bz);
    const lw = v >= 700 ? [3, "とても速い"] : v >= 550 ? [2, "速い"] : v >= 450 ? [1, "やや速い"] : [0, "ふつう"];
    setSw("wind", Math.round(v), lw[0], lw[1], "ふだんは毎秒 300〜450km くらい");
    const lb = bz <= -15 ? [3, "強い南向き"] : bz <= -8 ? [2, "南向き"] : bz < -3 ? [1, "やや南向き"] : [0, bz >= 0 ? "北向き" : "ほぼ0"];
    setSw("bz", (bz > 0 ? "+" : "") + bz, lb[0], lb[1], null);
    drawWind();
  } catch(e){}
}
function drawWind(){
  chart("wind", spaceData.wind || [], {hours:24, min:250, max:900, color:"#3ec6ff", ticks:[300,500,700],
    bands:[{from:550, to:900, color:"rgba(255,120,40,.10)"}]});
  chart("bz", spaceData.bz || [], {hours:24, min:-25, max:25, zero:0, color:"#b388ff", ticks:[-20,-10,0,10,20],
    bands:[{from:-25, to:-8, color:"rgba(230,0,18,.15)", label:"南向き"}]});
}
// 電離層：世界の電離層の電子の量（GloTEC）から日本の上空を取り出す
let tecHist = store.get("tecHist", []);
function tecOfFile(gj){
  let s = 0, a = 0, n = 0;
  for (const f of gj.features){ const [lon, lat] = f.geometry.coordinates;
    if (lon >= 127 && lon <= 147 && lat >= 26 && lat <= 46 && f.properties.tec != null){ s += f.properties.tec; a += f.properties.anomaly || 0; n++; } }
  return n ? {tec:s / n, anom:a / n} : null;
}
async function loadTec(){
  try {
    const idx = await getJSON(`${SWPC}/products/glotec/geojson_2d_urt.json`);
    const have = new Set(tecHist.map(p => p[0]));
    const now = Date.now(), cutoff = now - 26 * 3600e3;
    const list = idx.map(r => ({t:utc(r.time_tag), url:r.url})).filter(r => r.t > cutoff).sort((a, b) => a.t - b.t);
    // 最新は必ず、ほかは3時間おきに取る（1つ2.5MBあるので、初回の読み込みを軽くする）。あとは10分ごとに最新を足していく
    const want = list.filter((r, i) => i === list.length - 1 || (Math.round(r.t / 60e3) % 180 < 10));
    for (const r of want.filter(r => !have.has(r.t)).slice(-10)){
      try { const v = tecOfFile(await getJSON(SWPC + r.url)); if (v) tecHist.push([r.t, +v.tec.toFixed(2), +v.anom.toFixed(2)]); } catch(e){}
    }
    tecHist = tecHist.filter(p => p[0] > cutoff).sort((a, b) => a[0] - b[0]); store.set("tecHist", tecHist);
    const last = tecHist[tecHist.length - 1]; if (!last) throw 0;
    const base = last[1] - last[2], pct = base > 0.5 ? last[2] / base * 100 : 0;
    const lv = pct >= 50 ? [3, "とても高い"] : pct >= 25 ? [2, "高い"] : pct <= -25 ? [1, "低い"] : [0, "ふつう"];
    setSw("tec", last[1].toFixed(1), lv[0], lv[1], `ふだんより ${pct >= 0 ? "+" : ""}${pct.toFixed(0)}%（水色の線＝電子の量／点線＝ふだん）`);
    drawTec();
  } catch(e){ setSw("tec", "—", "x", "取れません"); }
}
function drawTec(){
  const pts = tecHist.map(p => [p[0], p[1]]), base = tecHist.map(p => [p[0], p[1] - p[2]]);
  const mx = Math.max(10, ...pts.map(p => p[1]), ...base.map(p => p[1])) * 1.15;
  chart("tec", pts, {hours:24, min:0, max:mx, color:"#4dd8c8", ticks:[0, Math.round(mx / 2), Math.round(mx * .9)]});
  const cv = $("sw_tec")?.querySelector("canvas"); if (!cv || !base.length) return;
  const c = cv.getContext("2d"), w = cv.clientWidth, h = cv.clientHeight, L = 30, pw = w - 34, T = 4, ph = h - 18, t1 = Date.now(), t0 = t1 - 24 * 3600e3;
  c.setLineDash([3, 3]); c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 1.2; c.beginPath();
  base.filter(p => p[0] >= t0).forEach((p, i) => { const x = L + (p[0] - t0) / (t1 - t0) * pw, y = T + ph - p[1] / mx * ph; i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.stroke(); c.setLineDash([]);
}
async function loadDst(){
  try {
    const d = await getJSON(`${SWPC}/products/kyoto-dst.json`);
    spaceData.dst = d.map(r => [utc(r.time_tag), +r.dst]);
    const v = spaceData.dst[spaceData.dst.length - 1][1];
    const lv = v <= -200 ? [3, "とても強い磁気嵐"] : v <= -100 ? [2, "強い磁気嵐"] : v <= -50 ? [1, "磁気嵐"] : [0, "静か"];
    setSw("dst", v, lv[0], lv[1], "1時間ごと（京都大学の値）");
    drawDst();
  } catch(e){ setSw("dst", "—", "x", "取り直し中"); setTimeout(loadDst, 30e3); }
}
function drawDst(){ chart("dst", spaceData.dst || [], {hours:72, min:-150, max:50, zero:0, color:"#ff7aa8", ticks:[-100,-50,0],
  bands:[{from:-150, to:-50, color:"rgba(230,0,18,.13)", label:"磁気嵐"}]}); }
function redrawSpace(){ drawKp(); drawXray(); drawWind(); drawTec(); drawDst(); }
function stampSpace(){ const o = jst(new Date()); $("spaceTime").textContent = `${o.hour}:${o.minute} 更新`; }
window.startSpace = function(){
  initSpace();
  loadKp(); loadXray(); loadDst(); loadWindHistory().then(stampSpace);
  setInterval(() => { if (document.hidden) return; loadKp(); loadWindNow(); stampSpace(); }, 60e3);
  setInterval(() => { if (document.hidden) return; loadXray(); loadWindHistory(); loadDst(); }, 10 * 60e3);
  let rsz; addEventListener("resize", () => { clearTimeout(rsz); rsz = setTimeout(redrawSpace, 150); });
};
})();

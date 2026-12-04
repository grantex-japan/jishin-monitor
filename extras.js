// Mac版とiPhone版で同じものを使う：津波の海岸線（点滅）と、全国の天気の帯
(function(){
  "use strict";
  const GRADES = ["Watch", "Warning", "MajorWarning"];   // 下にかくものから順に
  const lines = () => window.TSUNAMI_LINES || {};

  // 色をつける津波予報区（注意報＝黄、警報・大津波警報＝赤）
  function activeAreas(d){
    if (!d || d.cancelled) return [];
    return (d.areas || []).filter(a => GRADES.includes(a.grade) && lines()[a.name])
      .sort((a, b) => GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade));
  }
  window.tsunamiKey = d => activeAreas(d).map(a => a.grade + a.name).join("|");

  // 地図に入れる範囲 [西, 南, 東, 北] のリスト
  window.tsunamiBoxes = d => activeAreas(d).map(a => {
    let b = null;
    for (const l of lines()[a.name]) for (const [x, y] of l){
      if (!b) b = [x, y, x, y]; else { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } }
    return b;
  }).filter(Boolean);

  // 地図にかく線（SVG）。X, Y は経度・緯度を画面の位置にする関数
  window.tsunamiSvg = (d, X, Y) => activeAreas(d).map(a => {
    const red = a.grade !== "Watch", w = a.grade === "MajorWarning" ? 5 : 4;
    const path = lines()[a.name].map(l => "M" + l.map(p => X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("L")).join("");
    return `<path class="tline" d="${path}" fill="none" stroke="${red ? "#ff1a1a" : "#ffe600"}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join("");

  // ===== 全国の天気の帯（気象庁の天気予報：全国22地点） =====
  const URL = "https://www.jma.go.jp/bosai/forecast/data/forecast/010000.json";
  const first = v => Array.isArray(v) ? v[0] : v;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const ymd = d => new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Tokyo"}).format(d);   // 2026-12-05
  const ICON = "https://www.jma.go.jp/bosai/forecast/img/";   // 気象庁の天気の絵
  const color = code => { const c = String(code || "")[0]; return c === "1" ? "#ffb347" : c === "3" ? "#6fb7ff" : c === "4" ? "#e8f4ff" : "#b8c4d8"; };

  function oneCity(o){
    const ts = o.srf?.timeSeries || [];
    const w = first(ts[0]?.areas) || {}, p = first(ts[1]?.areas) || {}, t = first(ts[2]?.areas) || {};
    const text = String((w.weathers || [])[0] || "").replace(/[\s　]+/g, "");
    if (!text) return "";
    const today = ymd(new Date()), defs = ts[2]?.timeDefines || [], temps = t.temps || [];
    let hi = "", lo = "";
    defs.forEach((s, i) => {
      const v = temps[i]; if (v == null || v === "") return;
      const day = s.slice(0, 10), hour = s.slice(11, 13);
      if (hour === "09" && hi === "") hi = `${day === today ? "今日" : "明日"}の最高 ${v}℃`;
      if (hour === "00" && day > today && lo === "") lo = `明日の朝 ${v}℃`;
    });
    const pop = (p.pops || []).find(v => v !== "");
    const code = String((w.weatherCodes || [])[0] || "");
    const img = /^\d{3}$/.test(code) ? `<img class="wi" src="${ICON}${code}.svg" alt="${esc(text)}" title="${esc(text)}" onerror="this.onerror=null;this.src='${ICON}${code[0]}00.svg'">` : esc(text);
    return `<span class="wc"><b>${esc(o.name)}</b> ${img}` +
      `${hi ? "　" + esc(hi) : ""}${lo ? "　" + esc(lo) : ""}${pop != null ? "　雨の確率 " + esc(pop) + "%" : ""}</span>`;
  }

  window.startWeatherTicker = function(el){
    if (!el) return;
    const run = el.querySelector(".run");
    async function load(){
      try {
        const arr = await (await fetch(URL, {cache:"no-store"})).json();
        const html = arr.map(oneCity).filter(Boolean).join('<span class="sep">◆</span>');
        if (!html) return;
        const rt = arr[0]?.srf?.reportDatetime ? new Date(arr[0].srf.reportDatetime) : null;
        const when = rt ? `${new Intl.DateTimeFormat("ja-JP", {timeZone:"Asia/Tokyo", month:"numeric", day:"numeric", hour:"numeric"}).format(rt)}発表` : "";
        run.innerHTML = `<span class="wc"><b>全国の天気</b>（気象庁 ${esc(when)}）</span><span class="sep">◆</span>` + html;
        run.style.animationDuration = Math.max(60, run.textContent.length * 0.28) + "s";
        el.style.display = "";
      } catch(e){}
    }
    load(); setInterval(load, 30 * 60e3);
  };
})();

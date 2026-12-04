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
  // 天気の絵（明るく平らな、ふつうの天気予報の絵）
  const ICONS = {
    sun:'<svg viewBox="0 0 24 24"><g stroke="#ffa000" stroke-width="2" stroke-linecap="round"><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/></g><circle cx="12" cy="12" r="5.2" fill="#ffb300"/></svg>',
    cloud:'<svg viewBox="0 0 24 24"><path d="M6.5 19h11a4.5 4.5 0 0 0 .6-8.96A6 6 0 0 0 6.6 9.1 5 5 0 0 0 6.5 19z" fill="#eef3fa"/></svg>',
    rain:'<svg viewBox="0 0 24 24"><path d="M12 3C6.8 3 2.6 6.9 2.2 12h19.6C21.4 6.9 17.2 3 12 3z" fill="#3d9bff"/><path d="M12 3v15.5a2 2 0 0 1-4 0" fill="none" stroke="#cfe3ff" stroke-width="1.8" stroke-linecap="round"/></svg>',
    snow:'<svg viewBox="0 0 24 24"><g stroke="#9fe0ff" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2"/></g></svg>'
  };
  const KIND = t => /晴/.test(t) ? "sun" : /雪/.test(t) ? "snow" : /雨|雷/.test(t) ? "rain" : /くもり|曇/.test(t) ? "cloud" : null;
  const KIND_CODE = { "1":"sun", "2":"cloud", "3":"rain", "4":"snow" };
  // 「くもり　時々　晴れ　夜　は　雨」→ 雲（大）＋太陽（小）→ 傘、のように絵を並べる
  function weatherIcons(text, code){
    const words = String(text || "").split(/[\s　]+/).filter(Boolean);
    let main = null, html = "", n = 0;
    for (let i = 0; i < words.length && n < 3; i++){
      const k = KIND(words[i]); if (!k) continue;
      if (!main){ main = k; html += `<i class="wb">${ICONS[k]}</i>`; n++; continue; }
      const prev = words.slice(Math.max(0, i - 3), i).join("");
      if (/後|のち/.test(prev)) html += `<b class="wa">→</b><i class="wb">${ICONS[k]}</i>`;
      else html += `<i class="ws">${ICONS[k]}</i>`;
      n++;
    }
    if (!main){ const k = KIND_CODE[String(code || "")[0]]; html = k ? `<i class="wb">${ICONS[k]}</i>` : esc(text); }
    return html;
  }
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
    const img = `<span class="wi" title="${esc(text)}">${weatherIcons((w.weathers || [])[0], (w.weatherCodes || [])[0])}</span>`;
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

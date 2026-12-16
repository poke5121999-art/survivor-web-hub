/*
 * Phễu hướng dẫn người chơi mới (ftue-funnel.html). Chỉ đọc: trang gọi hàm gs-funnel, hàm phát bản cache dưới 60 phút (không tốn hạn mức
 * truy vấn GameSpark); quá 60 phút thì hàm tự tính lại, hết hạn mức thì phát bản cũ kèm giờ của nó. Mọi chuỗi từ dữ liệu đi qua textContent.
 * Định nghĩa truy vấn: REPO_Meta tools/ftue-funnel-core.mjs (chép ở supabase/functions/gs-funnel/funnel-core.js).
 */
(function (root) {
  "use strict";

  // Thứ tự chơi, tên Việt và beat tuỳ chọn KHÔNG nằm ở đây: lõi (funnel-core.js) đọc online md_ftue_rules.beats và trả sẵn data.rows
  // (pct so với cohort, drop so với beat không-tuỳ-chọn liền trước, repeat khi thấy nhiều người hơn bước trước). Trang chỉ vẽ.
  var SECTIONS = { open: "Mở đầu", c1: "Ca 1 · 2 nhà", after1: "Sau ca 1", c2: "Ca 2 · 3 nhà", after2: "Sau ca 2", c3: "Ca 3 · 4 nhà", other: "Beat khác" };
  var STUCK_SEC = 25;      // md_ftue_rules.stuckSec mặc định: "kẹt" = quá ngần này giây ở một beat mà chưa xong
  var STUCK_BADGE = 0.10;  // huy hiệu vàng khi tỉ lệ kẹt vượt ngần này
  var BAD_DROP = 5;        // rơi từ ngần này điểm % trở lên thì đỏ (ngoài 3 chỗ rơi nhiều nhất)

  var DASH = "−";
  function fmtN(n) { return Number(n || 0).toLocaleString("vi-VN"); }
  function pctText(x) { return Math.round(x) + "%"; }
  function dropText(d) { var r = Math.round(d); return r > 0 ? DASH + r + "%" : (r < 0 ? "+" + (-r) + "%" : "0%"); }
  function secText(v) { return v == null ? "—" : (v < 10 ? v.toFixed(1).replace(".", ",") : String(Math.round(v))) + " s"; }

  // ---------- Mô hình hiển thị: thuần, không đụng DOM (test gọi thẳng) ----------
  function model(data) {
    var list = (((data && data.rows) || [])).map(function (x) {
      return { id: x.id, name: x.vi || x.id, sec: x.sec, side: !!x.optional, repeat: !!x.repeat, raw: !!x.unknown, b: x, pct: x.pct == null ? 0 : x.pct, drop: x.drop };
    });
    list.forEach(function (r) {
      r.stuckRate = r.b.shown ? r.b.stuck / r.b.shown : 0;
      r.exits = (r.b.quit || 0) + (r.b.close || 0) + (r.b.background || 0);
    });
    var main = list.filter(function (r) { return !r.side && r.drop != null; });
    var base = (data && data.kpi && data.kpi.base) || 0;
    var ranked = main.filter(function (r) { return r.drop != null && r.drop > 0; }).sort(function (a, b) { return b.drop - a.drop; });
    var top3 = ranked.slice(0, 3);
    list.forEach(function (r) { r.bad = r.drop != null && r.drop > 0 && (top3.indexOf(r) >= 0 || r.drop >= BAD_DROP); });
    var end = (data && data.endCount) || {};
    var d1 = (data && data.d1) || {};
    // KPI cùng MỘT cohort (người gửi ít nhất một ftue_beat) do lõi tính sẵn; null = "—". Bản cache cũ chưa có kpi thì không đoán.
    var k = (data && data.kpi) || null;
    var base0 = k ? k.base : 0;
    return {
      rows: list, base: base, top3: top3, empty: list.length === 0,
      kpis: k && k.base ? {
        base: k.base,
        ca1: k.won1 == null ? null : (100 * k.won1) / k.base,
        all3: k.won3 == null ? null : (100 * k.won3) / k.base,
        d1: k.d1 && k.d1.n ? (100 * k.d1.kept) / k.d1.n : null,
        warn: k.warn || []
      } : { base: k ? 0 : null, ca1: null, all3: null, d1: null, warn: [] },
      end: end, d1: d1
    };
  }

  // Câu thường cho một chỗ rơi: kẹt, trung vị, và cách người chơi rời đi.
  function sentence(r) {
    var parts = [], b = r.b;
    if (r.stuckRate > 0) parts.push(Math.round(100 * r.stuckRate) + "% người kẹt quá " + STUCK_SEC + " giây ở đây" + (b.p50 != null ? ", trung vị " + Math.round(b.p50) + " giây" : ""));
    else if (b.p50 != null) parts.push("Trung vị " + Math.round(b.p50) + " giây ở bước này");
    var ex = [["bấm thoát", b.quit || 0], ["tắt app", b.close || 0], ["xuống nền", b.background || 0]].sort(function (x, y) { return y[1] - x[1]; });
    if (r.exits > 0) parts.push(ex[0][1] / r.exits > 0.5 ? "Phần lớn " + ex[0][0] : "Rời game rải đều giữa bấm thoát, tắt app, xuống nền");
    return parts.length ? parts.join(". ") + "." : "Chưa có số kẹt hay thoát cho bước này.";
  }

  // ---------- DOM ----------
  function $(id) { return document.getElementById(id); }
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else if (k === "style") el.style.cssText = v; else el.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  function renderBody(data, sel, onSel) {
    var m = model(data), body = $("ff-body");
    if (!sel && !m.empty) sel = (m.top3[0] || m.rows[0]).id;   // mặc định: chỗ rơi nhiều nhất
    clear(body);
    var kp = m.kpis;
    var kpiEl = h("div", { class: "kpis" }, [
      kpi(kp.base ? fmtN(kp.base) : "—", "người mới vào hướng dẫn"),
      kpi(kp.ca1 == null ? "—" : pctText(kp.ca1), "xong ca 1"),
      kpi(kp.all3 == null ? "—" : pctText(kp.all3) + (kp.warn.length ? " ⚠" : ""), "xong cả 3 ca", kp.warn.join("; ")),
      kpi(kp.d1 == null ? "—" : pctText(kp.d1), "quay lại ngày 2")
    ]);
    body.appendChild(kpiEl);

    if (m.empty) {
      body.appendChild(h("div", { class: "empty" }, [
        h("b", { text: "Chưa có số cho phễu từng bước" }),
        h("p", { text: "Chưa người mới nào gửi nhịp hướng dẫn (ftue_beat) trong khoảng và bộ lọc này." }),
        h("p", { text: "Kho phân tích nạp mỗi giờ, và bản game có bộ gửi nhịp phải lên thì mới có số. Số của server (kết cục, quay lại ngày 2) hiện bên dưới nếu có." })
      ]));
    }

    var left = h("div", { class: "card" }, [h("h2", { text: "Từng bước · tỉ lệ còn lại · rơi so với bước trước" })]);
    var curSec = null;
    m.rows.forEach(function (r) {
      if (r.sec !== curSec) { curSec = r.sec; left.appendChild(h("div", { class: "run", text: SECTIONS[r.sec] })); }
      var name = [h("span", { text: r.name })];
      if (r.stuckRate > STUCK_BADGE) name.push(h("span", { class: "stuck", text: "kẹt " + Math.round(100 * r.stuckRate) + "%" }));
      if (r.side) name.push(h("span", { class: "stuck", style: "background:#262d3f;color:#9aa3b5", text: "tuỳ chọn" }));
      if (r.repeat) name.push(h("span", { class: "stuck", style: "background:#262d3f;color:#9aa3b5", title: "Nhiều người hơn bước trước: có người bỏ qua hay chơi lại", text: "lặp" }));
      var row = h("div", { class: "row" + (r.id === sel ? " sel" : "") + (r.side ? " side" : ""), "data-beat": r.id, tabindex: "0", role: "button" }, [
        h("span", { class: "name" }, name),
        h("div", { class: "bar" }, [h("i", { style: "width:" + r.pct.toFixed(1) + "%" })]),
        h("span", { class: "pct", text: pctText(r.pct) }),
        h("span", { class: "drop" + (r.bad ? " bad" : ""), text: r.drop == null ? "—" : (r.repeat ? "0%" : dropText(r.drop)) })
      ]);
      row.addEventListener("click", function () { onSel(r.id); });
      row.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSel(r.id); } });
      left.appendChild(row);
    });

    var right = h("div", { class: "side-col" });
    if (!m.empty) {
      var ol = h("ol");
      if (!m.top3.length) ol.appendChild(h("li", { text: "Chưa chỗ nào rơi so với bước trước." }));
      m.top3.forEach(function (r) {
        ol.appendChild(h("li", null, [h("b", { text: r.name + ": " + dropText(r.drop) + "." }), " " + sentence(r)]));
      });
      right.appendChild(h("div", { class: "card ctop" }, [h("h2", { text: "3 chỗ rơi nhiều nhất" }), ol]));

      var cur = null;
      m.rows.forEach(function (r) { if (r.id === sel) cur = r; });
      if (!cur) cur = m.top3[0] || m.rows[0];
      right.appendChild(detail(cur));
    }
    right.appendChild(endCard(m));

    if (m.empty) { body.appendChild(right); }
    else { body.appendChild(h("div", { class: "grid" }, [left, right])); }
    return m;
  }

  function kpi(big, label, title) { return h("div", { class: "kpi", title: title || null }, [h("b", { text: big }), h("span", { text: label })]); }

  function detail(r) {
    var b = r.b, ex = r.exits;
    var line = function (k, v) { return h("div", { class: "line" }, [h("span", { text: k }), h("b", { text: v })]); };
    var w = function (n) { return ex ? (100 * n / ex).toFixed(1) + "%" : "0%"; };
    var share = function (n) { return ex ? Math.round(100 * n / ex) + "%" : "0%"; };
    return h("div", { class: "card detail" }, [
      h("h2", { text: "Bấm một bước để xem: " + r.name }),
      line("Người tới bước này", fmtN(b.shown)),
      line("Thời gian ở bước (trung vị / p90, xấp xỉ)", secText(b.p50) + " / " + secText(b.p90)),
      line("Kẹt quá " + STUCK_SEC + " s", r.stuckRate > 0 ? Math.round(100 * r.stuckRate) + "%" : "0%"),
      line("Rời game ở bước này", fmtN(ex) + " người"),
      h("div", { class: "split" }, [h("span", { class: "q", style: "width:" + w(b.quit || 0) }), h("span", { class: "c", style: "width:" + w(b.close || 0) }), h("span", { class: "b", style: "width:" + w(b.background || 0) })]),
      h("div", { class: "legend" }, [
        h("i", { style: "background:#ff9f43" }), "bấm thoát " + share(b.quit || 0),
        h("i", { style: "background:#ff6b6b" }), "tắt app " + share(b.close || 0),
        h("i", { style: "background:#8e7dff" }), "xuống nền " + share(b.background || 0)
      ])
    ]);
  }

  function endCard(m) {
    var d = m.d1 || {};
    var cell = function (k, label) {
      var x = d[k] || { n: 0, kept: 0 };
      return h("div", null, [h("b", { text: x.n ? pctText(100 * x.kept / x.n) : "—" }), label, h("small", { text: x.n ? x.kept + " / " + x.n : "chưa có" })]);
    };
    var e = m.end || {};
    var tot = (e.finished || 0) + (e.quit || 0) + (e.skipped || 0);
    var kids = [h("h2", { text: "Quay lại ngày 2 theo cách kết thúc hướng dẫn" }),
      h("div", { class: "end" }, [cell("finished", "đi hết"), cell("quit", "thoát giữa chừng"), cell("skipped", "Steam bỏ qua"), cell("never", "bỏ dở ca 1")])];
    if (tot) kids.push(h("div", { class: "note", text: "Kết thúc hướng dẫn trong khoảng: đi hết " + (e.finished || 0) + " · thoát " + (e.quit || 0) + " · bỏ qua " + (e.skipped || 0) + "." }));
    return h("div", { class: "card" }, kids);
  }

  // ---------- Gọi hàm (cùng cách như player.js) ----------
  var QS = new URLSearchParams(root.location ? root.location.search : "");
  var API = QS.get("api") || (((root.SUPABASE_CONFIG || {}).url || "").replace(/\/+$/, "") + "/functions/v1/gs-funnel");

  function refreshSession() {
    var s = root.HubSession && root.HubSession.get();
    if (!root.HubAuth || !s || s.kind !== "member") return Promise.resolve(false);
    return root.HubAuth.refresh(s).then(function (r) {
      if (r && r.ok) { root.HubSession.set(r.session); return true; }
      return false;
    });
  }
  function fail(res, j) {
    var er = (j && j.error) || {};
    var e = new Error(er.message || ("HTTP " + res.status));
    e.code = er.code || ("HTTP_" + res.status); e.status = res.status;
    throw e;
  }
  function call(body, retried) {
    var pre = (root.HubSession && root.HubSession.isExpired() && !retried) ? refreshSession() : Promise.resolve();
    return pre.then(function () {
      var s = root.HubSession && root.HubSession.get();
      var hd = { "Content-Type": "application/json" };
      var c = root.SUPABASE_CONFIG || {};
      if (c.anonKey) hd.apikey = c.anonKey;
      if (s && s.accessToken) hd.Authorization = "Bearer " + s.accessToken;
      return fetch(API, { method: "POST", headers: hd, body: JSON.stringify(body), cache: "no-store" }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (j) {
          if (res.status === 401 && !retried) return refreshSession().then(function (ok) { return ok ? call(body, true) : fail(res, j); });
          if (!res.ok || !j || j.ok === false) return fail(res, j);
          return j;
        });
      }, function () { var e = new Error("Không kết nối được tới máy chủ"); e.code = "NETWORK"; e.status = 0; throw e; });
    });
  }
  function errText(e) {
    var code = e.code || "LỖI";
    if (code === "NETWORK") return "Không kết nối được tới máy chủ (NETWORK). Kiểm tra mạng rồi thử lại.";
    if (e.status === 401) return "Phiên đăng nhập hết hạn hoặc không hợp lệ (" + code + "). Hãy đăng nhập lại.";
    if (code === "NOT_DESIGNER") return "Tài khoản này chưa nằm trong danh sách designer (NOT_DESIGNER). Nhờ admin thêm vào.";
    return (e.message || "Lỗi") + " (" + code + ")";
  }

  // ---------- Trang ----------
  var S = { env: "dev", range: 7, platform: "all", build: "", test: false, sel: null, data: null, options: [], envs: ["dev"], busy: false };

  function hhmm(ms) { var d = new Date(ms), p = function (n) { return (n < 10 ? "0" : "") + n; }; return p(d.getHours()) + ":" + p(d.getMinutes()); }
  function ageText(sec) { return sec < 90 ? "vài giây" : (sec < 5400 ? Math.round(sec / 60) + " phút" : Math.round(sec / 3600) + " giờ"); }

  function renderFilters() {
    var f = $("ff-filters"); clear(f);
    var chip = function (label, on, fn) {
      var c = h("button", { type: "button", class: "chip" + (on ? " on" : ""), text: label });
      if (S.busy) c.disabled = true;
      c.addEventListener("click", fn); return c;
    };
    var set = function (k, v) { return function () { if (S[k] === v) return; S[k] = v; if (k === "env") { S.build = ""; S.options = []; } S.sel = null; load(); }; };
    f.appendChild(chip("7 ngày", S.range === 7, set("range", 7)));
    f.appendChild(chip("30 ngày", S.range === 30, set("range", 30)));
    f.appendChild(h("span", { class: "sep" }));
    f.appendChild(chip("Mọi nền tảng", S.platform === "all", set("platform", "all")));
    f.appendChild(chip("Mobile", S.platform === "mobile", set("platform", "mobile")));
    f.appendChild(chip("Steam", S.platform === "steam", set("platform", "steam")));
    var sel = h("select", { class: "chip" + (S.build ? " on" : ""), "aria-label": "Bản build", id: "ff-build" }, [h("option", { value: "", text: "Mọi bản" })]);
    S.options.forEach(function (o) { var op = h("option", { value: o.name, text: o.name + " · " + o.players }); if (o.name === S.build) op.selected = true; sel.appendChild(op); });
    if (S.build && !S.options.some(function (o) { return o.name === S.build; })) { var op = h("option", { value: S.build, text: S.build }); op.selected = true; sel.appendChild(op); }
    if (S.busy) sel.disabled = true;
    sel.addEventListener("change", function () { S.build = sel.value; S.sel = null; load(); });
    f.appendChild(sel);
    f.appendChild(h("span", { class: "sep" }));
    f.appendChild(chip("hiện dữ liệu test", S.test, function () { S.test = !S.test; S.sel = null; load(); }));
    if (S.envs.indexOf("live") >= 0) {
      f.appendChild(h("span", { class: "sep" }));
      f.appendChild(chip("DEV", S.env === "dev", set("env", "dev")));
      f.appendChild(chip("LIVE (chỉ đọc)", S.env === "live", set("env", "live")));
    }
  }

  function renderStamp(r) {
    var tag = $("ff-env"); tag.textContent = S.env.toUpperCase(); tag.className = "envtag " + S.env;
    var st = $("ff-stamp"), bn = $("ff-banner");
    st.className = "stamp"; bn.hidden = true;
    var where = S.range + " ngày · " + ({ all: "mọi nền tảng", mobile: "mobile", steam: "Steam" }[S.platform]) + (S.build ? " · bản " + S.build : "");
    if (r.state === "empty") {
      st.textContent = "Chưa có bản tính nào cho bộ lọc này · " + where;
      st.className = "stamp warn";
    } else {
      st.textContent = "cập nhật lúc " + hhmm(r.computedAt) + " · " + where + (r.state === "stale" ? " · bản cũ " + ageText(r.ageSec) + " trước" : "");
      if (r.state === "stale") st.className = "stamp warn";
    }
    var msgs = [];
    if (r.state !== "fresh" && r.state !== "computed" && r.message) msgs.push(r.message + (r.state === "stale" ? " Đang hiện bản cũ." : " Thử lại sau ít phút."));
    if (S.env === "dev") msgs.push("DEV: số của người chơi thử và máy test, không phải người chơi thật.");
    else msgs.push("LIVE: người chơi thật, trang chỉ đọc số.");
    bn.hidden = false; bn.textContent = msgs.join(" ");
    bn.style.background = S.env === "live" ? "#2a1218" : ""; bn.style.borderColor = S.env === "live" ? "#5a1620" : ""; bn.style.color = S.env === "live" ? "#ff9aa8" : "";
    $("ff-note").textContent = "Người = người khác nhau trong từng tuần lịch (thứ Hai–Chủ nhật), cộng các tuần: không cộng lặp theo ngày. Thứ tự và tên bước đọc online từ md_ftue_rules.beats; bước tuỳ chọn (xám) không tính rơi; \"lặp\" = nhiều người hơn bước trước nên tính rơi 0, số thô vẫn là số người thấy bước. Bốn ô trên cùng cùng một nhóm: người gửi ít nhất một nhịp hướng dẫn (ftue_beat); thắng ca và quay lại ngày 2 tính trong nhóm đó, dấu — là không tính được. Dữ liệu test (beat smoke_*) bị loại, bật \"hiện dữ liệu test\" để xem. Trung vị và p90 nội suy từ lưới 5/10/15/25/40/75/150 giây nên chỉ là xấp xỉ.";
  }

  function paint() {
    var r = S.last;
    renderFilters();
    if (!r) return;
    renderStamp(r);
    if (!r.data) {
      clear($("ff-body"));
      $("ff-body").appendChild(h("div", { class: "empty" }, [h("b", { text: "Chưa có số" }), h("p", { text: r.message || "Chưa có bản tính nào." })]));
      return;
    }
    renderBody(r.data, S.sel, function (id) { S.sel = id; paint(); });
  }

  function load() {
    S.busy = true; renderFilters();
    clear($("ff-body")); $("ff-body").appendChild(h("div", { class: "loading", text: "Đang lấy số liệu. Lần tính lại đầu tiên trong giờ có thể mất tới một phút." }));
    $("ff-stamp").textContent = "Đang tải…"; $("ff-stamp").className = "stamp";
    return call({ env: S.env, range: S.range, platform: S.platform, build: S.build, test: S.test }).then(function (r) {
      S.busy = false; S.last = r; if (r.options && r.options.length) S.options = r.options; paint();
    }, function (e) {
      S.busy = false; S.last = null; renderFilters();
      $("ff-stamp").textContent = "Không lấy được số"; $("ff-stamp").className = "stamp warn";
      var bn = $("ff-banner"); bn.hidden = false; bn.textContent = errText(e);
      clear($("ff-body"));
    });
  }

  function start() {
    call({ action: "info" }).then(function (r) { S.envs = (r && r.envs) || ["dev"]; }, function () { S.envs = ["dev"]; }).then(load);
  }

  root.FtueFunnel = { SECTIONS: SECTIONS, model: model, sentence: sentence, renderBody: renderBody };
  if (typeof document !== "undefined" && document.getElementById("ff-body")) start();
})(typeof window !== "undefined" ? window : globalThis);

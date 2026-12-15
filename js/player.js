/*
 * Tra cứu người chơi Boo Haul (player.html). Chỉ đọc: một lần bấm = một lời gọi gs-design action "player"
 * (+ "player_extra" khi bấm nút). Không tự làm mới, không lưu dữ liệu người chơi vào localStorage hay log.
 * Mọi chuỗi từ dữ liệu đi qua textContent, không innerHTML.
 */
(function () {
  "use strict";

  var QS = new URLSearchParams(location.search);
  var API = QS.get("api") || (((window.SUPABASE_CONFIG || {}).url || "").replace(/\/+$/, "") + "/functions/v1/gs-design");
  var session = window.HubSession && window.HubSession.get();
  var busy = false;

  function $(id) { return document.getElementById(id); }
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else el.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }

  // ---------- API (cùng cách gọi như design.js) ----------

  function refreshSession() {
    var s = window.HubSession && window.HubSession.get();
    if (!window.HubAuth || !s || s.kind !== "member") return Promise.resolve(false);
    return window.HubAuth.refresh(s).then(function (r) {
      if (r && r.ok) { window.HubSession.set(r.session); session = r.session; return true; }
      return false;
    });
  }

  function fail(res, j) {
    var er = (j && j.error) || {};
    var e = new Error(er.message || ("HTTP " + res.status));
    e.code = er.code || ("HTTP_" + res.status);
    e.status = res.status;
    throw e;
  }

  function call(body, retried) {
    var pre = (window.HubSession && window.HubSession.isExpired() && !retried) ? refreshSession() : Promise.resolve();
    return pre.then(function () {
      var s = window.HubSession && window.HubSession.get();
      var hd = { "Content-Type": "application/json" };
      var c = window.SUPABASE_CONFIG || {};
      if (c.anonKey) hd.apikey = c.anonKey;
      if (s && s.accessToken) hd.Authorization = "Bearer " + s.accessToken;
      return fetch(API, { method: "POST", headers: hd, body: JSON.stringify(body), cache: "no-store" }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (j) {
          if (res.status === 401 && !retried) {
            return refreshSession().then(function (ok) { return ok ? call(body, true) : fail(res, j); });
          }
          if (!res.ok || !j || j.ok === false) return fail(res, j);
          return j;
        });
      }, function () {
        var e = new Error("Không kết nối được tới máy chủ");
        e.code = "NETWORK"; e.status = 0;
        throw e;
      });
    });
  }

  function errText(e) {
    var code = e.code || "LỖI";
    if (code === "NETWORK") return "Không kết nối được tới máy chủ (NETWORK). Kiểm tra mạng rồi thử lại.";
    if (e.status === 401) return "Phiên đăng nhập hết hạn hoặc không hợp lệ (" + code + "). Hãy đăng nhập lại.";
    if (code === "NOT_DESIGNER") return "Tài khoản" + (session && session.email ? " " + session.email : "") + " chưa nằm trong danh sách designer (NOT_DESIGNER). Nhờ admin thêm vào.";
    if (code === "NOT_FOUND") return e.message + " (NOT_FOUND)";
    if (code === "NO_LIVE") return "Hàm chưa được cấp khoá LIVE chỉ đọc (NO_LIVE).";
    if (e.status === 502 || code === "GAMESPARK") return "GameSpark đang lỗi (" + code + "): " + e.message;
    if (e.status === 400) return e.message + " (" + code + ")";
    return "Có lỗi (" + code + "): " + e.message;
  }

  // ---------- format ----------

  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function when(ms) {
    if (ms == null || ms === "") return "—";
    var d = new Date(typeof ms === "number" ? ms : Date.parse(ms));
    if (isNaN(d.getTime())) return String(ms);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function ago(ms) {
    if (typeof ms !== "number") return "";
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 3600) return Math.round(s / 60) + " phút trước";
    if (s < 86400) return Math.round(s / 3600) + " giờ trước";
    return Math.round(s / 86400) + " ngày trước";
  }
  function num(n) { return typeof n === "number" ? n.toLocaleString("vi-VN") : String(n == null ? "—" : n); }
  function short(v) { return typeof v === "object" ? JSON.stringify(v) : String(v); }

  function link(q, stage, text) {
    var api = QS.get("api") ? "&api=" + encodeURIComponent(QS.get("api")) : "";
    return h("a", { href: "player.html?stage=" + encodeURIComponent(stage) + "&q=" + encodeURIComponent(q) + api, text: text });
  }

  // ---------- render ----------

  function card(title, kids, sub) {
    var c = h("section", { class: "pl-card" }, [h("h2", { text: title })]);
    if (sub) c.appendChild(h("p", { class: "pl-sub", text: sub }));
    (kids || []).forEach(function (k) { c.appendChild(k); });
    return c;
  }
  function errLine(e) { return h("p", { class: "pl-err", text: "Không đọc được (" + e.code + "): " + e.message }); }
  function empty(t) { return h("p", { class: "pl-empty", text: t }); }
  function kv(rows) {
    var dl = h("dl", { class: "pl-kv" });
    rows.forEach(function (r) {
      if (r == null) return;
      dl.appendChild(h("dt", { text: r[0] }));
      var dd = h("dd");
      if (r[1] instanceof Node) dd.appendChild(r[1]); else dd.textContent = r[1] == null || r[1] === "" ? "—" : String(r[1]);
      dl.appendChild(dd);
    });
    return dl;
  }
  function table(head, rows) {
    var t = h("table", { class: "pl-table" });
    t.appendChild(h("thead", null, [h("tr", null, head.map(function (x) { return h("th", { text: x }); }))]));
    var tb = h("tbody");
    rows.forEach(function (r) {
      tb.appendChild(h("tr", null, r.map(function (c) { return h("td", null, [c instanceof Node ? c : String(c == null || c === "" ? "—" : c)]); })));
    });
    t.appendChild(tb);
    return t;
  }

  function sectionOrErr(d, key, build) {
    if (d.errors && d.errors[key]) return errLine(d.errors[key]);
    return build();
  }

  function renderHead(d) {
    var p = d.player || {};
    var cardData = (p.data && p.data.frCard) || {};
    var name = p.displayName || cardData.n || "(không có tên)";
    var avatar = h("div", { class: "pl-avatar", text: (name.replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase() });
    var ids = h("div", { class: "pl-ids" }, [
      h("span", { class: "pl-env pl-env--" + d.stage, text: d.stage.toUpperCase() }),
      h("span", { class: "pl-tag", text: d.tag ? "#" + d.tag : "chưa có #ID" }),
      h("span", { class: "pl-tag", text: d.playerId }),
      p.banned ? h("span", { class: "pl-ban", text: "ĐANG BỊ KHOÁ" }) : null,
    ]);
    return h("div", { class: "pl-head" }, [avatar, h("div", null, [h("h2", { class: "pl-name", text: name }), ids])]);
  }

  function renderProfile(d) {
    var p = d.player;
    if (!p) return card("Hồ sơ", [d.errors && d.errors.player ? errLine(d.errors.player) : empty("Không có hồ sơ nền tảng cho người này (chỉ có bản lưu).")]);
    var segs = p.segments ? Object.keys(p.segments).map(function (k) { return k + "=" + (p.segments[k] && p.segments[k].v); }).join(", ") : "";
    var att = p.attribution || null;
    var cardData = (p.data && p.data.frCard) || {};
    var rows = [
      ["Tên hiển thị", p.displayName],
      ["Thẻ bạn bè", cardData.n ? cardData.n + (cardData.a ? " · avatar " + cardData.a : " · chưa chọn avatar") + (cardData.r ? " · rank " + cardData.r : "") : "—"],
      ["Tạo lúc", when(p.createdAt) + (p.createdAt ? " (" + ago(p.createdAt) + ")" : "")],
      ["Vào gần nhất", when(p.lastSeenAt) + (p.lastSeenAt ? " (" + ago(p.lastSeenAt) + ")" : "")],
      ["Đăng nhập bằng", (p.links || []).map(function (l) { return l.kind + " " + when(l.linkedAt); }).join(" · ")],
      ["Phân khúc", segs],
      att ? ["Thiết bị khai", [att.platform, att.osVersion, att.appVersion, att.model, att.country].filter(Boolean).join(" · ")] : null,
      p.banned ? ["Khoá đến", p.banUntil ? when(p.banUntil) : "vô thời hạn"] : null,
    ];
    var kids = [kv(rows)];
    var extra = h("div", { id: "pl-extra-box" }, [h("button", { class: "btn btn--ghost", type: "button", id: "pl-extra", text: "Tải thêm: quốc gia, nền tảng, bản app, sổ cái" })]);
    kids.push(extra);
    return card("Hồ sơ", kids, d.stage === "live" ? "LIVE: nền tảng che tên, thiết bị và quốc gia trong hồ sơ." : null);
  }

  function renderWallet(d) {
    var kids = [];
    kids.push(sectionOrErr(d, "wallets", function () {
      if (!d.wallets || !d.wallets.length) return empty("Chưa có ví.");
      return table(["Tiền", "Số dư", "Giữ", "Cập nhật"], d.wallets.map(function (w) { return [w.code, num(w.balance), num(w.reserved), when(w.updatedAt)]; }));
    }));
    kids.push(sectionOrErr(d, "items", function () {
      if (!d.items || !d.items.length) return empty("Chưa có vật phẩm / nhân vật.");
      return table(["Vật phẩm", "SL", "Cập nhật"], d.items.map(function (w) { return [w.item, num(w.qty), when(w.updatedAt)]; }));
    }));
    return card("Tiền và kho", kids, "Vàng, vé, gem (cả gem nạp nếu nền tảng tách mã riêng) và nhân vật đang có.");
  }

  function renderProgress(d) {
    var s = d.save;
    if (d.errors && d.errors.save) return card("Tiến trình", [errLine(d.errors.save)]);
    if (!s) return card("Tiến trình", [empty("Chưa có bản lưu (cd_save).")]);
    var rows = [];
    if (s.squad) rows.push(["Đội hình", "chủ lực " + (s.squad.lead || "—") + " · đồng đội " + ((s.squad.mates || []).filter(Boolean).join(", ") || "—")]);
    if (s.ftue) rows.push(["FTUE", s.ftue.step]);
    if (s.epoch != null) rows.push(["Epoch", s.epoch]);
    if (s.rev != null) rows.push(["Rev", s.rev]);
    if (s.paid != null) rows.push(["Gói trả phí", short(s.paid)]);
    if (s.paidUntil != null) rows.push(["Hết hạn gói", short(s.paidUntil)]);
    var kids = [kv(rows)];
    if (s.levels && Object.keys(s.levels).length) {
      kids.push(h("p", { class: "pl-sub", text: "Cấp nhân vật" }));
      kids.push(table(["Nhân vật", "Cấp"], Object.keys(s.levels).map(function (k) { return [k, short(s.levels[k])]; })));
    }
    if (s.counters) {
      kids.push(h("p", { class: "pl-sub", text: "Bộ đếm" }));
      kids.push(table(["Mục", "Giá trị"], Object.keys(s.counters).map(function (k) { return [k, num(s.counters[k])]; })));
    }
    if (s.endless) kids.push(h("p", { class: "pl-sub", text: "Vô Tận: " + short(s.endless).slice(0, 200) }));
    return card("Tiến trình và bộ đếm", kids);
  }

  function renderFriends(d) {
    if (d.errors && d.errors.friends) return card("Bạn bè", [errLine(d.errors.friends)]);
    var f = d.friends;
    if (!f) return card("Bạn bè", [empty("Không có dữ liệu.")]);
    var kids = [kv([
      ["Số bạn", f.list.length + (f.more ? "+" : "")],
      ["Đã gửi lời mời", f.outgoing], ["Lời mời chờ", f.incoming],
      ["Đã chặn", f.blocked], ["Bị chặn bởi", f.blockedBy],
    ])];
    if (d.errors && d.errors.friendNames) kids.push(errLine(d.errors.friendNames));
    if (f.list.length) {
      kids.push(table(["Tên", "#ID", "Kết bạn", "Vào gần nhất", ""], f.list.map(function (x) {
        return [x.name || "(chưa rõ)", x.tag ? "#" + x.tag : "—", when(x.since), when(x.lastSeenAt), link(x.playerId, d.stage, "Mở hồ sơ")];
      })));
    } else kids.push(empty("Chưa có bạn."));
    return card("Bạn bè", kids);
  }

  function renderPurchases(d) {
    var kids = [sectionOrErr(d, "purchases", function () {
      if (!d.purchases || !d.purchases.length) return empty("Chưa có giao dịch IAP.");
      return table(["Lúc", "Gói", "Store", "Trạng thái"], d.purchases.map(function (x) { return [when(x.purchasedAt), x.packCode || x.productId, x.store + (x.environment ? " · " + x.environment : ""), x.state]; }));
    })];
    return card("Mua hàng (IAP)", kids);
  }

  function renderMail(d) {
    var kids = [sectionOrErr(d, "mail", function () {
      if (!d.mail || !d.mail.length) return empty("Không có thư trong hộp cũ (cd_mail). Thư mới của nền tảng không đọc được qua hàm này.");
      return table(["Lúc", "Thư", "Đã nhận"], d.mail.map(function (m) { return [when(m._createdAt), m.title || m.subject || m.kind || m._id, m.claimed ? "rồi" : "chưa"]; }));
    })];
    return card("Thư gần đây", kids);
  }

  function renderLogs(d) {
    var kids = [sectionOrErr(d, "logs", function () {
      var l = d.logs;
      if (!l) return empty("Không có dữ liệu.");
      var note = "Nguồn " + l.source + ": đọc " + l.read + " dòng gần nhất, lọc warn/error trong " + l.days + " ngày" + (l.hasMoreOlder ? " (còn log cũ hơn chưa đọc)" : "") + ".";
      if (!l.lines.length) return h("div", null, [empty("Không có dòng warn/error trong " + l.days + " ngày qua."), h("p", { class: "pl-sub", text: note })]);
      var t = table(["Lúc", "Mức", "Nguồn", "Nội dung"], l.lines.map(function (x) {
        return [when(x.at), h("span", { class: "pl-level-" + x.level, text: x.level }), x.src, x.msg];
      }));
      return h("div", null, [h("p", { class: "pl-sub", text: note }), t]);
    })];
    return card("Log 7 ngày (warn / error)", kids);
  }

  function renderIncidents(d) {
    var kids = [sectionOrErr(d, "incidents", function () {
      var i = d.incidents;
      if (!i) return empty("Không có dữ liệu.");
      if (!i.items.length) return empty("Không có sự cố SDK nào của người này trong " + i.range + ".");
      return h("div", null, [
        h("p", { class: "pl-sub", text: i.groupsMatched + " nhóm khớp, đọc " + i.groupsRead + " nhóm mới nhất." }),
        table(["Lúc", "Loại", "Tiêu đề", "Màn", "Bản app", "Nền tảng", "Máy"], i.items.map(function (x) {
          return [when(x.at), x.kind, x.title, x.scene, x.appVersion, x.platform, [x.deviceModel, x.osVersion].filter(Boolean).join(" · ")];
        })),
      ]);
    })];
    return card("Sự cố (gs_incidents, 7 ngày)", kids, "Cũng là nguồn nền tảng + bản app mới nhất của người này khi có sự cố.");
  }

  function renderRaw(d) {
    var det = h("details", null, [h("summary", { text: "JSON thô (bản lưu cd_save và hồ sơ players)" })]);
    var pre = h("pre", { class: "pl-raw pl-mono" });
    pre.textContent = JSON.stringify({ player: d.player, save: d.save }, null, 2);
    det.appendChild(pre);
    return card("Dữ liệu thô", [det]);
  }

  function renderResult(d) {
    var out = $("pl-out");
    out.textContent = "";
    if (d.candidates) {
      out.appendChild(card("Có " + d.candidates.length + (d.more ? "+" : "") + " người khớp tên, chọn một", [
        table(["Tên", "#ID", "Vào gần nhất", ""], d.candidates.map(function (c) { return [c.name, c.tag ? "#" + c.tag : "—", when(c.lastSeenAt), link(c.playerId, d.stage, "Mở hồ sơ")]; })),
      ]));
      return;
    }
    out.appendChild(renderHead(d));
    out.appendChild(renderProfile(d));
    var cols = h("div", { class: "pl-cols" }, [renderWallet(d), renderProgress(d)]);
    out.appendChild(cols);
    out.appendChild(renderFriends(d));
    out.appendChild(h("div", { class: "pl-cols" }, [renderPurchases(d), renderMail(d)]));
    out.appendChild(renderLogs(d));
    out.appendChild(renderIncidents(d));
    if (window.PlayerGift && window.GsPlayer) {
      var gbox = h("div", { id: "pl-gift" });
      out.appendChild(gbox);
      window.PlayerGift.mount(gbox, { stage: d.stage, playerId: d.playerId, tag: d.tag, name: (d.player && (d.player.displayName || (d.player.data && d.player.data.frCard && d.player.data.frCard.n))) || "" },
        { h: h, card: card, table: table, empty: empty, num: num, when: when, call: call });
    }
    out.appendChild(renderRaw(d));
    var btn = $("pl-extra");
    if (btn) btn.addEventListener("click", function () { loadExtra(d, btn); });
  }

  function loadExtra(d, btn) {
    btn.disabled = true;
    btn.textContent = "Đang tải…";
    call({ action: "player_extra", playerId: d.playerId, stage: d.stage }).then(function (x) {
      var box = $("pl-extra-box");
      box.textContent = "";
      var kids = [];
      if (x.profile) {
        kids.push(kv([
          ["Quốc gia / thành phố", [x.profile.country, x.profile.city].filter(Boolean).join(" · ")],
          ["Mạng cài đặt", x.profile.network],
          ["Số ngày / phút chơi", num(x.profile.days) + " ngày · " + num(x.profile.minutes) + " phút · " + num(x.profile.devices) + " máy"],
          ["Đã trả", "$" + num(x.profile.paidUsd) + " · " + num(x.profile.purchases) + " giao dịch"],
        ]));
      }
      if (x.logins.length) {
        kids.push(h("p", { class: "pl-sub", text: "Đăng nhập gần đây" }));
        kids.push(table(["Lúc", "Kiểu", "Nền tảng", "Bản app", "SDK", "Quốc gia"], x.logins.map(function (l) { return [l.time, l.kind, l.plat, l.app, l.sdk, [l.country, l.city].filter(Boolean).join(" · ")]; })));
      }
      if (x.ledger.length) {
        kids.push(h("p", { class: "pl-sub", text: "Sổ cái gần đây (thưởng, mua, tiêu)" }));
        kids.push(table(["Lúc", "Mã", "Đổi", "Còn", "Lý do", "Sự kiện"], x.ledger.map(function (l) { return [when(l.at), l.code, l.delta, l.balance, l.reason, l.event]; })));
      }
      if (!kids.length) kids.push(empty("Nền tảng không trả dòng nào."));
      if (!x.done) kids.push(h("p", { class: "pl-sub", text: "Export chưa hết trang: danh sách có thể thiếu." }));
      kids.push(h("p", { class: "pl-sub", text: x.rows + " dòng export." }));
      kids.forEach(function (k) { box.appendChild(k); });
    }, function (e) {
      btn.disabled = false;
      btn.textContent = "Thử lại";
      showBanner(errText(e));
    });
  }

  function showBanner(t) {
    var b = $("pl-banner");
    b.textContent = t || "";
    b.hidden = !t;
  }

  function lookup(q, stage) {
    if (busy) return;
    q = (q || "").trim();
    if (!q) { showBanner("Chưa nhập #ID, playerId hoặc tên."); return; }
    busy = true;
    showBanner("");
    $("pl-go").disabled = true;
    $("pl-out").textContent = "";
    $("pl-out").appendChild(h("p", { class: "pl-loading", text: "Đang tra " + stage.toUpperCase() + "…" }));
    call({ action: "player", q: q, stage: stage }).then(function (d) {
      renderResult(d);
      var u = new URL(location.href);
      u.searchParams.set("stage", stage);
      u.searchParams.set("q", d.playerId || q);
      history.replaceState(null, "", u.pathname + u.search);
    }, function (e) {
      $("pl-out").textContent = "";
      showBanner(errText(e));
    }).then(function () { busy = false; $("pl-go").disabled = false; });
  }

  $("pl-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    lookup($("pl-q").value, $("pl-stage").value);
  });

  var st0 = QS.get("stage") === "live" ? "live" : "dev";
  $("pl-stage").value = st0;
  if (QS.get("q")) {
    $("pl-q").value = QS.get("q");
    lookup(QS.get("q"), st0);
  } else {
    $("pl-q").focus();
  }
})();

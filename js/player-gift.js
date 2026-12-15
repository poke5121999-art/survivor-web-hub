/*
 * Mục "Tặng quà" của player.html: designer tặng MỘT người chơi một thư có quà (vàng, gem, vé X) vào hộp thư trong game.
 * Đi đúng đường của trang design khi ghi LIVE: đăng nhập GameSpark như một người chơi (js/gs-player.js, khoá client từ
 * gs-design event_targets) rồi gọi event GIFT_SEND / GIFT_LOG của cloudcode. Quyền = danh sách designer của môi trường
 * (live_config/_editors ∪ md_live_editors): không có thì LIVE_EDIT_DENIED, trang báo kèm mã và tự đăng ký như design.js.
 * Không gửi hàng loạt (thư toàn server ở design.html > Thư). Mọi chuỗi từ dữ liệu đi qua textContent.
 *
 * Chống gửi đôi: mỗi bản xem trước sinh một reqId; gửi lại cùng reqId (bấm đúp, mạng đứt rồi thử lại) server không gửi thêm.
 */
(function () {
  "use strict";

  var DEFAULT_TITLE = "A gift from Boo Haul";
  var DEFAULT_TEXT = "Thank you for playing Boo Haul! Here is a small gift from the team.";
  var FIELDS = [["gold", "Vàng"], ["gem", "Gem"], ["ticketX", "Vé X"]];
  var players = {};

  function newReqId() {
    var a = new Uint8Array(12);
    (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); });
    return "g" + Date.now().toString(36) + Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }

  function giftError(r, stage) {
    var er = (r && r.error) || {};
    var e = new Error(er.message || "GameSpark lỗi");
    e.code = er.code || "GAMESPARK";
    if (e.code === "UNKNOWN_TYPE") {
      e.code = "GIFT_NOT_READY";
      e.message = stage.toUpperCase() + " chưa có bản cloudcode hỗ trợ tặng quà, cần snapshot.";
    }
    return e;
  }

  // Người chơi GameSpark của trình duyệt này, theo môi trường. Cùng khoá localStorage với trang design (scope "dev" của ô chat, "live").
  function player(lib, stage) {
    if (players[stage]) return players[stage];
    var pr = players[stage] = lib.call({ action: "event_targets" }).then(function (j) {
      var t = j.targets && j.targets[stage];
      if (!t) {
        var e = new Error("gs-design chưa có khoá client " + stage.toUpperCase() + " (GS_" + stage.toUpperCase() + "_CLIENT_KEY / GS_" + stage.toUpperCase() + "_CLIENT_SECRET).");
        e.code = "NO_TARGET";
        throw e;
      }
      var store;
      try { store = window.localStorage; } catch (er) { store = { getItem: function () { return null; }, setItem: function () {} }; }
      return window.GsPlayer.create({ base: t.base, project: t.project, apiKey: t.apiKey, apiSecret: t.apiSecret, scope: t.testOnDev ? "live-on-dev" : stage }, store);
    });
    pr.catch(function () { delete players[stage]; });
    return pr;
  }

  function ev(lib, stage, type, body) {
    return player(lib, stage).then(function (p) {
      return p.ev(type, body).then(function (r) {
        if (!r || r.ok === false) {
          var e = giftError(r, stage);
          e.playerId = p.playerId;
          throw e;
        }
        return r;
      });
    });
  }

  function mount(box, info, lib) {
    // h của player.js chỉ biết class, text, setAttribute: thêm onclick là hàm.
    function h(tag, attrs, kids) {
      var fn = attrs && attrs.onclick;
      if (fn) { attrs = Object.assign({}, attrs); delete attrs.onclick; }
      var el = lib.h(tag, attrs, kids);
      if (fn) el.addEventListener("click", fn);
      return el;
    }
    var stage = info.stage;
    var ENV = stage.toUpperCase();
    var S = { caps: null, me: null, rows: [], denied: null, preview: null };
    var panel = h("div", { id: "pg-panel", class: "pg" });
    box.appendChild(panel);

    function chips(g) {
      var wrap = h("div", { class: "pg-chips" });
      FIELDS.forEach(function (f) { if (g[f[0]] > 0) wrap.appendChild(h("span", { class: "pg-chip", text: f[1] + " " + lib.num(g[f[0]]) })); });
      return wrap;
    }
    function giftText(g) {
      return FIELDS.filter(function (f) { return g[f[0]] > 0; }).map(function (f) { return f[1] + " " + lib.num(g[f[0]]); }).join(" · ") || "—";
    }

    function loadLog() {
      return ev(lib, stage, "GIFT_LOG", { playerId: info.playerId, limit: 20 }).then(function (r) {
        S.caps = JSON.parse(r.capsJson || "{}");
        S.me = JSON.parse(r.meJson || "{}");
        S.rows = JSON.parse(r.rowsJson || "[]");
        S.denied = null;
      }, function (e) {
        S.denied = e;
        if (e.code === "LIVE_EDIT_DENIED" && e.playerId) {
          lib.call({ action: "editor_request", playerId: e.playerId, stage: stage }).then(function (j) { S.registered = j.label; render(); }, function (er) { S.registerErr = er.code + ": " + er.message; render(); });
        }
      });
    }

    function deniedBox() {
      var e = S.denied;
      var kids = [];
      if (e.code === "LIVE_EDIT_DENIED") {
        kids.push(h("p", { class: "pl-err", text: "Không có quyền tặng quà trên " + ENV + " (" + e.code + "): " + e.message }));
        if (S.registered) kids.push(h("p", { class: "pl-sub", text: "Đã đăng ký tài khoản này làm designer (" + S.registered + "). " + (stage === "dev" ? "Có hiệu lực sau chừng 10 giây, bấm Tải lại." : "Có hiệu lực sau lần chụp snapshot " + ENV + " tới.") }));
        if (S.registerErr) kids.push(h("p", { class: "pl-err", text: "Tự đăng ký lỗi (" + S.registerErr + ")." }));
      } else if (e.code === "NETWORK") {
        kids.push(h("p", { class: "pl-err", text: "Không kết nối được tới " + ENV + " (NETWORK). Kiểm tra mạng rồi bấm Tải lại." }));
      } else {
        kids.push(h("p", { class: "pl-err", text: "Không mở được mục tặng quà (" + e.code + "): " + e.message }));
      }
      kids.push(h("button", { class: "btn btn--ghost", type: "button", id: "pg-reload", text: "Tải lại", onclick: function () { start(); } }));
      return kids;
    }

    function field(id, label, attrs) {
      return h("label", { class: "pg-f" }, [h("span", { text: label }), h("input", Object.assign({ id: id, class: "pg-in", autocomplete: "off" }, attrs))]);
    }

    function values() {
      var v = { title: $("pg-title").value, text: $("pg-text").value, days: Number($("pg-days").value) };
      FIELDS.forEach(function (f) { v[f[0]] = $("pg-" + f[0]).value === "" ? 0 : Number($("pg-" + f[0]).value); });
      return v;
    }
    function $(id) { return document.getElementById(id); }

    function setMsg(text, kind) {
      var m = $("pg-msg");
      m.textContent = text || "";
      m.className = "pg-msg" + (kind ? " pg-msg--" + kind : "");
    }

    function invalidate() {
      S.preview = null;
      var out = $("pg-preview");
      if (out) out.textContent = "";
      var s = $("pg-send");
      if (s) s.disabled = true;
    }

    function previewCard(g) {
      return h("div", { class: "pg-mail" }, [
        h("div", { class: "pg-mail__label", text: "Người chơi sẽ thấy trong hộp thư (client 0.3.114 trở lên)" }),
        h("div", { class: "pg-mail__title", text: g.title }),
        h("div", { class: "pg-mail__text", text: g.text || "(không có nội dung)" }),
        chips(g),
        h("div", { class: "pg-mail__exp", text: "Hạn nhận: " + g.days + " ngày kể từ lúc gửi" }),
      ]);
    }

    function doPreview() {
      var v = values();
      var reqId = newReqId();
      setMsg("Đang kiểm…");
      $("pg-previewbtn").disabled = true;
      ev(lib, stage, "GIFT_SEND", { playerId: info.playerId, reqId: reqId, title: v.title, text: v.text, gold: v.gold, gem: v.gem, ticketX: v.ticketX, days: v.days, dryRun: true }).then(function (r) {
        var g = JSON.parse(r.giftJson);
        S.preview = { reqId: reqId, gift: g };
        var out = $("pg-preview");
        out.textContent = "";
        out.appendChild(previewCard(g));
        $("pg-send").disabled = false;
        setMsg("Xem trước xong. Bấm Tặng quà để xác nhận.", "ok");
      }, function (e) {
        invalidate();
        setMsg(errLine(e), "err");
      }).then(function () { $("pg-previewbtn").disabled = false; });
    }

    function errLine(e) {
      if (e.code === "NETWORK") return "Không kết nối được tới " + ENV + " (NETWORK).";
      return e.message + " (" + e.code + ")";
    }

    function confirmDialog() {
      var pv = S.preview;
      if (!pv) return;
      var back = h("div", { class: "pg-modal", id: "pg-modal", role: "dialog", "aria-modal": "true", "aria-label": "Xác nhận tặng quà" });
      var name = info.name || "(không có tên)";
      var ok = h("button", { class: "btn btn--primary", type: "button", id: "pg-confirm", text: "Tặng cho " + name + " trên " + ENV });
      var cancel = h("button", { class: "btn btn--ghost", type: "button", id: "pg-cancel", text: "Huỷ" });
      var msg = h("p", { class: "pg-msg", id: "pg-dlgmsg" });
      function close() { document.removeEventListener("keydown", onKey); if (back.parentNode) back.parentNode.removeChild(back); }
      function onKey(ev2) { if (ev2.key === "Escape" && !ok.disabled) close(); }
      document.addEventListener("keydown", onKey);
      cancel.addEventListener("click", close);
      ok.addEventListener("click", function () {
        ok.disabled = true; cancel.disabled = true;
        msg.textContent = "Đang gửi…"; msg.className = "pg-msg";
        var g = pv.gift;
        ev(lib, stage, "GIFT_SEND", { playerId: info.playerId, reqId: pv.reqId, title: g.title, text: g.text, gold: g.gold, gem: g.gem, ticketX: g.ticketX, days: g.days, dryRun: false }).then(function (r) {
          close();
          S.preview = null;
          S.lastSent = { mailId: r.mailId, duplicate: !!r.duplicate };
          return loadLog().then(function () { render(); setMsg((r.duplicate ? "Quà này đã được gửi trước đó (cùng mã yêu cầu), không gửi lại. " : "Đã tặng quà. ") + "Mã thư " + r.mailId + ".", "ok"); });
        }, function (e) {
          ok.disabled = false; cancel.disabled = false;
          msg.className = "pg-msg pg-msg--err";
          msg.textContent = e.code === "NETWORK"
            ? "Mất kết nối, chưa rõ quà đã gửi hay chưa. Bấm lại nút này là an toàn: cùng mã yêu cầu nên server không gửi hai lần. (NETWORK)"
            : errLine(e);
        });
      });
      back.appendChild(h("div", { class: "pg-dlg" }, [
        h("h3", { text: "Xác nhận tặng quà" }),
        stage === "live" ? h("p", { class: "pg-warn", text: "ĐÂY LÀ LIVE: người chơi thật sẽ nhận thư và quà, không thu hồi được." }) : h("p", { class: "pg-sub", text: "Môi trường DEV (thử nghiệm)." }),
        h("dl", { class: "pl-kv" }, [
          h("dt", { text: "Môi trường" }), h("dd", { text: ENV }),
          h("dt", { text: "Người nhận" }), h("dd", { text: name }),
          h("dt", { text: "#ID" }), h("dd", { text: info.tag ? "#" + info.tag : "chưa có #ID" }),
          h("dt", { text: "playerId" }), h("dd", { class: "pl-mono", text: info.playerId }),
          h("dt", { text: "Tiêu đề" }), h("dd", { text: g0(pv).title }),
          h("dt", { text: "Nội dung" }), h("dd", { text: g0(pv).text || "—" }),
          h("dt", { text: "Quà" }), h("dd", { id: "pg-dlggift", text: giftText(g0(pv)) }),
          h("dt", { text: "Hạn nhận" }), h("dd", { text: g0(pv).days + " ngày" }),
          h("dt", { text: "Mã yêu cầu" }), h("dd", { class: "pl-mono", text: pv.reqId }),
        ]),
        msg,
        h("div", { class: "pg-actions" }, [cancel, ok]),
      ]));
      document.body.appendChild(back);
      cancel.focus();
    }
    function g0(pv) { return pv.gift; }

    function historyCard() {
      if (!S.rows.length) return lib.empty("Chưa tặng quà nào cho người này trên " + ENV + ".");
      return lib.table(["Lúc (VN)", "Ai tặng", "Thư", "Quà", "Hạn", "Mã thư"], S.rows.map(function (r) {
        return [r.atVn || lib.when(r.at), r.label || r.by, r.title, giftText(r), lib.when(r.expiresAt), r.mailId];
      }));
    }

    function render() {
      var keepMsg = $("pg-msg") ? $("pg-msg").textContent : "";
      var keepKind = $("pg-msg") ? $("pg-msg").className : "pg-msg";
      var kids = [];
      if (S.denied) {
        kids = deniedBox();
      } else {
        var c = S.caps || {};
        kids.push(h("p", { class: "pg-who", text: "Gửi bằng tài khoản người chơi của trình duyệt này: " + (S.me.playerId || "?") + " · designer " + (S.me.label || "có") + ". Mỗi lần tặng được ghi sổ (ai, lúc nào, quà gì) bên dưới." }));
        kids.push(h("div", { class: "pg-form" }, [
          field("pg-title", "Tiêu đề thư (tối đa 60)", { maxlength: "60", value: DEFAULT_TITLE }),
          h("label", { class: "pg-f pg-f--wide" }, [h("span", { text: "Nội dung (tối đa 400). Thư chỉ có một bản chữ: client 0.3.114 không chọn ngôn ngữ theo thư, nên viết tiếng Anh." }),
            h("textarea", { id: "pg-text", class: "pg-in", rows: "3", maxlength: "400", text: DEFAULT_TEXT })]),
          field("pg-gold", "Vàng (tối đa " + lib.num(c.gold) + ")", { type: "number", min: "0", max: String(c.gold), step: "1", value: "0" }),
          field("pg-gem", "Gem (tối đa " + lib.num(c.gem) + ")", { type: "number", min: "0", max: String(c.gem), step: "1", value: "0" }),
          field("pg-ticketX", "Vé X (tối đa " + lib.num(c.ticketX) + ")", { type: "number", min: "0", max: String(c.ticketX), step: "1", value: "0" }),
          field("pg-days", "Hạn nhận (ngày, tối đa " + c.days + ")", { type: "number", min: "1", max: String(c.days), step: "1", value: String(Math.min(7, c.days || 7)) }),
        ]));
        kids.push(h("p", { class: "pg-sub", text: "Không có Ngọc nạp (GEM_PAID): đó là tiền người chơi mua, designer không phát. Tặng hàng loạt dùng design.html > Thư." }));
        kids.push(h("div", { class: "pg-actions" }, [
          h("button", { class: "btn btn--ghost", type: "button", id: "pg-previewbtn", text: "Xem trước", onclick: doPreview }),
          h("button", { class: "btn btn--primary", type: "button", id: "pg-send", text: "Tặng quà…", disabled: "disabled", onclick: confirmDialog }),
        ]));
        kids.push(h("p", { id: "pg-msg", class: "pg-msg" }));
        kids.push(h("div", { id: "pg-preview" }));
      }
      panel.textContent = "";
      panel.appendChild(lib.card("Tặng quà", kids, "Gửi một thư có quà vào hộp thư trong game của người này (" + ENV + "). Người chơi nhận như mọi thư, không cần cập nhật app."));
      if (!S.denied) {
        panel.querySelectorAll(".pg-in").forEach(function (el) { el.addEventListener("input", invalidate); });
        if (keepMsg) setMsg(keepMsg, /pg-msg--(\w+)/.test(keepKind) ? RegExp.$1 : "");
      }
      var hist = lib.card("Quà đã tặng", [S.denied ? lib.empty("Không đọc được sổ vì chưa có quyền hoặc chưa kết nối.") : historyCard()], "Sổ nằm ở cloudcode (cd_mail_gift_log), chỉ thêm, đọc được ở cả DEV và LIVE.");
      hist.id = "pg-history";
      panel.appendChild(hist);
    }

    function idle() {
      panel.textContent = "";
      panel.appendChild(lib.card("Tặng quà", [
        h("p", { class: "pg-sub", text: "Tặng người này một thư có quà (vàng, gem, vé X) và xem sổ quà đã tặng. Mở mục này sẽ đăng nhập " + ENV + " như một người chơi (khoá client), nên không tự mở khi tra cứu." }),
        h("button", { class: "btn btn--ghost", type: "button", id: "pg-open", text: "Mở mục Tặng quà", onclick: start }),
      ]));
    }

    function start() {
      panel.textContent = "";
      panel.appendChild(lib.card("Tặng quà", [h("p", { class: "pl-loading", text: "Đang đăng nhập " + ENV + " và đọc sổ quà…" })]));
      loadLog().then(render);
    }
    idle();
  }

  window.PlayerGift = { mount: mount };
})();

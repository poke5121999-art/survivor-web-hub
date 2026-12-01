/*
 * Hàm thuần của tab "Thư" (cd_live_config/mail_campaigns) trên trang design. Chạy cả trong trình duyệt (window.MailCampaigns)
 * lẫn Node (require) để test. Cùng luật với hợp đồng mail-campaigns (REPO_Meta) và mailRule trong supabase/functions/gs-design/core.js.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MailCampaigns = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var ID_RE = /^[a-z0-9_]{3,40}$/;
  var REPEATS = ["none", "daily", "weekly"];
  var AUDIENCES = ["existing", "everyone"];
  var HOUR = 3600e3, DAY = 24 * HOUR;
  var PERIOD = { daily: DAY, weekly: 7 * DAY };
  var VN_OFFSET = 7 * HOUR;
  var STALE_MS = DAY; // an occurrence older than this is never sent (the server logs a WARN instead)
  var LIMITS = { title: 80, text: 500, note: 200, expiresMin: 1, expiresMax: 30 };

  // <input type="datetime-local"> value in VN time (UTC+7) <-> epoch ms. 0 = empty.
  function vnToInput(ms) { return ms ? new Date(ms + VN_OFFSET).toISOString().slice(0, 16) : ""; }
  function inputToVn(v) { var t = v ? Date.parse(v + ":00Z") : NaN; return isNaN(t) ? 0 : t - VN_OFFSET; }
  function fmtVn(ms) {
    if (!ms) return "";
    var s = new Date(ms + VN_OFFSET).toISOString();
    return s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) + " " + s.slice(11, 16) + " (giờ VN)";
  }

  var isInt = function (v) { return typeof v === "number" && Number.isInteger(v); };
  var isNat = function (v) { return typeof v === "number" && Number.isFinite(v) && v >= 0; };

  // field -> message (Vietnamese, for designers). Empty object = the row is valid. ids = the other rows' ids, for the duplicate check.
  function rowErrors(d, ids) {
    var e = {};
    if (!ID_RE.test(String(d._id))) e._id = "Mã chỉ gồm chữ thường không dấu, số và dấu _, 3 đến 40 ký tự.";
    else if (ids && ids.indexOf(d._id) >= 0) e._id = "Đã có thư mã này.";
    if (typeof d.title !== "string" || !d.title.trim()) e.title = "Nhập tiêu đề.";
    else if (d.title.length > LIMITS.title) e.title = "Tiêu đề tối đa " + LIMITS.title + " ký tự.";
    if (typeof d.text !== "string") e.text = "Nội dung phải là chữ.";
    else if (d.text.length > LIMITS.text) e.text = "Nội dung tối đa " + LIMITS.text + " ký tự (đang " + d.text.length + ").";
    ["gold", "gem", "ticketX"].forEach(function (k) {
      if (!(isInt(d[k]) && d[k] >= 0)) e[k] = "Phải là số nguyên từ 0.";
    });
    if (!isNat(d.sendAt) || !d.sendAt) e.sendAt = "Chọn giờ gửi (giờ VN).";
    if (REPEATS.indexOf(d.repeat) < 0) e.repeat = "Lặp phải là none, daily hoặc weekly.";
    if (!isNat(d.until)) e.until = "Giờ kết thúc không hợp lệ.";
    else if (d.until && d.repeat !== "none" && d.until < d.sendAt) e.until = "Giờ kết thúc phải sau giờ gửi đầu tiên.";
    if (!(isInt(d.expiresDays) && d.expiresDays >= LIMITS.expiresMin && d.expiresDays <= LIMITS.expiresMax)) e.expiresDays = "Hạn thư là số nguyên từ 1 đến 30 ngày.";
    if (AUDIENCES.indexOf(d.audience) < 0) e.audience = "Người nhận phải là existing hoặc everyone.";
    if (typeof d.on !== "boolean") e.on = "Bật phải là true hoặc false.";
    if (typeof d.note !== "string") e.note = "Ghi chú phải là chữ.";
    else if (d.note.length > LIMITS.note) e.note = "Ghi chú tối đa " + LIMITS.note + " ký tự.";
    return e;
  }
  function rowError(d, ids) { var e = rowErrors(d, ids); var k = Object.keys(e)[0]; return k ? e[k] : null; }

  /*
   * What the server's tick (every 5 min) does with a row at time `now`. Returns { state, t, next }:
   *   off        on is false, nothing is sent
   *   scheduled  first send still ahead: t = sendAt
   *   due        an occurrence t within the last 24 h: sent by the next tick if it has not been yet (idempotent per t)
   *   stale      none-repeat sendAt older than 24 h: never sent (WARN in the log)
   *   waiting    repeat: the last occurrence t is past/stale, next = the following one
   *   ended      repeat: until is passed, nothing more
   * next = ms of the next occurrence still to come (or null).
   */
  function nextSend(d, now) {
    if (!d.on) return { state: "off", t: null, next: null };
    var s = d.sendAt, p = PERIOD[d.repeat];
    if (!p) {
      if (s > now) return { state: "scheduled", t: s, next: s };
      return now - s < STALE_MS ? { state: "due", t: s, next: null } : { state: "stale", t: s, next: null };
    }
    if (s > now) return d.until && s > d.until ? { state: "ended", t: null, next: null } : { state: "scheduled", t: s, next: s };
    var k = Math.floor((now - s) / p);
    if (d.until) {
      if (d.until < s) return { state: "ended", t: null, next: null };
      k = Math.min(k, Math.floor((d.until - s) / p));
    }
    var t = s + k * p, nx = t + p;
    var more = !d.until || nx <= d.until;
    if (now - t < STALE_MS) return { state: "due", t: t, next: more ? nx : null };
    return more ? { state: "waiting", t: t, next: nx } : { state: "ended", t: t, next: null };
  }

  var STATE_TEXT = {
    off: "Đang tắt: sẽ không gửi.",
    scheduled: "Chưa tới giờ gửi đầu tiên.",
    due: "Đã tới giờ: tick 5 phút kế tiếp gửi nếu chưa gửi (mỗi lần gửi chỉ một lần).",
    stale: "CẢNH BÁO: giờ gửi đã quá 24 giờ, server sẽ KHÔNG gửi (chỉ ghi log). Bấm Gửi ngay hoặc đặt giờ mới.",
    waiting: "Chờ lần lặp kế tiếp.",
    ended: "Đã hết hạn lặp: không còn lần gửi nào."
  };
  function nextText(d, now) {
    var r = nextSend(d, now), out = STATE_TEXT[r.state];
    if (r.next && r.state !== "off") out += " Lần gửi kế tiếp: " + fmtVn(r.next) + ".";
    return { state: r.state, text: out, warn: r.state === "stale" };
  }

  // The card as a player sees the mail (English). chips only for amounts above 0.
  function preview(d) {
    var chips = [["gold", "Gold"], ["gem", "Gems"], ["ticketX", "Tickets"]].filter(function (c) { return d[c[0]] > 0; })
      .map(function (c) { return { cur: c[0], label: c[1], amount: d[c[0]] }; });
    var n = d.expiresDays;
    return { title: d.title || "", text: d.text || "", chips: chips, expires: "Expires in " + n + (n === 1 ? " day" : " days") };
  }

  return { ID_RE: ID_RE, REPEATS: REPEATS, AUDIENCES: AUDIENCES, STALE_MS: STALE_MS, LIMITS: LIMITS, vnToInput: vnToInput, inputToVn: inputToVn,
    fmtVn: fmtVn, rowErrors: rowErrors, rowError: rowError, nextSend: nextSend, nextText: nextText, preview: preview };
});

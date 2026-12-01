/*
 * Trang "Cùng làm bằng Claude" (join.html): hướng dẫn tĩnh, không gọi mạng, không chứa link hay khoá bí mật.
 * Cổng đăng nhập khớp js/downloads.js (member/admin; fail-open, cổng UX chứ không phải access control: Pages là công khai).
 * Nút "Chép" chép đúng khối lệnh ngay cạnh nó.
 */
(function () {
  "use strict";

  var SESSION_KEY = "hub.session.v1";
  var ALLOW = { member: 1, admin: 1 };
  try {
    var raw = null;
    try { raw = window.localStorage.getItem(SESSION_KEY); } catch (e) { raw = null; }
    var session = null;
    if (raw) { try { session = JSON.parse(raw); } catch (e) { session = null; } }
    var role = session && session.role;
    var ok = !session ? false : role ? !!ALLOW[role] : session.kind === "member";
    if (!ok) {
      if (session && session.kind === "member") location.replace("index.html?gate=" + encodeURIComponent(role || "pending"));
      else location.replace("login.html?next=join.html");
      return;
    }
  } catch (e) {
    /* fail-open */
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy") ? resolve() : reject(new Error("copy refused")); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  document.addEventListener("click", function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest(".join-copy") : null;
    if (!btn) return;
    var code = btn.parentNode.querySelector("pre code");
    if (!code) return;
    copyText(code.textContent).then(function () {
      btn.textContent = "Đã chép";
      setTimeout(function () { btn.textContent = "Chép"; }, 1500);
    }, function () {
      btn.textContent = "Chép lỗi";
    });
  });
})();

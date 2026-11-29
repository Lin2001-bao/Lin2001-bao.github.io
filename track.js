/* ============================================================
 * 会玩修仙站点 · 本地体验版埋点
 * 所有事件只写入本机浏览器 localStorage，不联网、不上传
 * 体验完成后可再切换 LeanCloud / Vercel KV 等后端存储
 * ============================================================ */
(function () {
  var LOG_KEY = "qiyu_track_logs";
  var UID_KEY = "qiyu_track_uid";
  var MAX_LOGS = 500;

  // ---------- 匿名访客 ID（本机浏览器留存）----------
  function getUid() {
    var u = "";
    try { u = localStorage.getItem(UID_KEY) || ""; } catch (e) {}
    if (!u) {
      u = "u-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      try { localStorage.setItem(UID_KEY, u); } catch (e) {}
    }
    return u;
  }

  // ---------- 设备 / 环境指纹（前端可采集部分）----------
  function env() {
    var ua = navigator.userAgent;
    var os = /iPhone|iPad/i.test(ua) ? "iOS"
      : /Android/i.test(ua) ? "Android"
      : /Windows/i.test(ua) ? "Windows"
      : /Mac OS X/i.test(ua) ? "macOS" : "Other";
    var browser = /MicroMessenger/i.test(ua) ? "微信内置"
      : /QQ\//i.test(ua) ? "QQ内置"
      : /Edg\//i.test(ua) ? "Edge"
      : /Chrome\//i.test(ua) ? "Chrome"
      : /Safari\//i.test(ua) ? "Safari" : "Other";
    return {
      ua: ua,
      os: os,
      browser: browser,
      mobile: /Mobi|Android/i.test(ua),
      screen: screen.width + "x" + screen.height,
      lang: navigator.language || "",
      tz: (Intl.DateTimeFormat().resolvedOptions().timeZone) || "",
      referrer: document.referrer || ""
    };
  }

  // ---------- 本地读写 ----------
  function loadLogs() {
    try { return JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); }
    catch (e) { return []; }
  }
  function saveLogs(arr) {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(arr.slice(-MAX_LOGS))); } catch (e) {}
  }

  // ---------- 记录一条事件 ----------
  function report(event, content, extra) {
    var e = env();
    var rec = Object.assign({
      id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      event: event,
      page: location.pathname.split("/").pop() || "index.html",
      pageTitle: document.title,
      uid: getUid(),
      content: (content || "").slice(0, 300),
      os: e.os, browser: e.browser, mobile: e.mobile,
      screen: e.screen, lang: e.lang, tz: e.tz, referrer: e.referrer,
      ua: e.ua,
      createdAt: new Date().toISOString()
    }, extra || {});
    var arr = loadLogs();
    arr.push(rec);
    saveLogs(arr);
    console.debug("[track·本地]", rec);
  }

  // ---------- 事件绑定 ----------
  function init() {
    // 页面浏览
    report("page_view", document.title);

    // 题库搜索框 #q（捕获阶段先取值，避免被页面自身逻辑清空后读空）
    var q = document.getElementById("q");
    if (q) {
      q.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" && q.value.trim()) report("search", q.value.trim());
      }, true);
    }

    // AI 聊天框 #aiInput
    var ai = document.getElementById("aiInput");
    if (ai) {
      ai.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" && ai.value.trim()) report("chat_send", ai.value.trim());
      }, true);
      var send = document.getElementById("aiSend");
      if (send) send.addEventListener("click", function () {
        if (ai.value.trim()) report("chat_send", ai.value.trim());
      }, true);
    }

    // 站内复制按钮（联系页 会玩ID / 微信 / QQ）
    document.addEventListener("click", function (ev) {
      var cp = ev.target.closest && ev.target.closest(".copy");
      if (!cp) return;
      var row = cp.closest(".row");
      var kind = row && row.querySelector(".k") ? row.querySelector(".k").textContent.trim() : "";
      var val = row && row.querySelector(".v") ? row.querySelector(".v").textContent.trim() : cp.textContent.trim();
      report("copy_id", (kind || "复制") + "：" + val, { kind: kind });
    });

    // 全局文本复制
    document.addEventListener("copy", function () {
      var sel = "";
      try { sel = (getSelection() && getSelection().toString() || "").trim(); } catch (e) {}
      if (sel) report("copy_text", sel.slice(0, 200));
    });

    // 导航点击
    document.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[href]");
      if (a) {
        var href = a.getAttribute("href") || "";
        if (/admin\.html/.test(href)) return;
        var txt = (a.textContent || "").trim();
        if (txt) report("nav_click", txt, { href: href });
        return;
      }
      var btn = ev.target.closest && ev.target.closest("button, .btn, [role=button]");
      if (btn) {
        var t = (btn.textContent || "").trim();
        if (t) report("tool_click", t);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.QiyuTrack = { report: report, getUid: getUid, loadLogs: loadLogs };
})();

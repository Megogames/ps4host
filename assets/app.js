/* MEGO PLAYSTATION — PS4 GoldHEN Host (single page, auto cache + auto run, ES5-safe) */
(function () {
  "use strict";

  var info = window.MEGO || { isPS4: false, fw: "", n: 0, group: null };
  var ac = window.applicationCache;
  var acStatus = -1;
  try { if (ac) { acStatus = ac.status; } } catch (e) {}

  var IDLE = 1, UPDATEREADY = 4;

  function byId(id) { return document.getElementById(id); }

  var body = document.body;
  var fwchip = byId("fwchip");
  var msgs = byId("msgs");
  var runBtn = byId("runBtn");
  var hint = byId("hint");
  var bar = byId("bar");
  var progress = byId("progress");
  var fwpick = byId("fwpick");
  var fwlist = byId("fwlist");
  var fwtoggle = byId("fwtoggle");

  var started = false;
  var watcher = null;
  var cachedNow = false;

  function setStatus(text, cls) {
    msgs.className = "status" + (cls ? " " + cls : "");
    msgs.style.color = "";
    msgs.innerHTML = text;
  }

  function setHint(text) {
    hint.innerHTML = text || "";
  }

  function setProgress(pct) {
    if (!bar) { return; }
    if (pct < 0) { pct = 0; }
    if (pct > 100) { pct = 100; }
    bar.style.width = pct + "%";
  }

  function showProgress(on) {
    if (!progress) { return; }
    progress.style.display = on ? "block" : "none";
  }

  /* ---- firmware chip + version cards ---- */
  function paintChip() {
    if (!fwchip) { return; }
    if (!info.isPS4) {
      fwchip.className = "chip";
      fwchip.innerHTML = "افتح اللينك من متصفح البلايستيشن";
      return;
    }
    if (info.group) {
      fwchip.className = "chip chip-ok";
      fwchip.innerHTML = "جهازك: PlayStation 4 <b>" + info.fw + "</b> — مدعوم";
    } else {
      fwchip.className = "chip chip-bad";
      fwchip.innerHTML = "جهازك: PlayStation 4 <b>" + (info.fw || "?") + "</b> — مش مدعوم";
    }
  }

  function paintCards() {
    var cards = document.getElementsByTagName("article");
    for (var i = 0; i < cards.length; i++) {
      var g = cards[i].getAttribute("data-group");
      var st = cards[i].getElementsByTagName("span")[1];
      if (info.group && g === info.group) {
        if (cards[i].className.indexOf("is-mine") === -1) {
          cards[i].className += " is-mine";
        }
        if (st) { st.innerHTML = "جهازك"; }
      } else {
        cards[i].className = cards[i].className.replace(/\s*is-mine/g, "");
        if (st) { st.innerHTML = ""; }
      }
    }
  }

  paintChip();
  paintCards();

  /* ---- non PS4: show info only ---- */
  if (!info.isPS4) {
    setStatus("الصفحة دي بتشتغل من متصفح البلايستيشن");
    setHint("من على الموبايل أو الكمبيوتر مفيش حاجة تتحمّل — افتح نفس اللينك من متصفح الجهاز.");
    showProgress(false);
    if (runBtn) { runBtn.style.display = "none"; }
    if ("serviceWorker" in navigator) {
      try { navigator.serviceWorker.register("sw.js"); } catch (e) {}
    }
    return;
  }

  /* ---- manual firmware picker (in case the console version wasn't detected) ---- */
  function pickFirmware(group, fw) {
    info.group = group;
    info.fw = fw;
    info.n = parseFloat(fw) || 0;
    window.MEGO = info;
    paintChip();
    paintCards();
    if (fwlist) { fwlist.style.display = "none"; }
    if (!started) {
      setHint("الإصدار المختار: " + fw + " — جاري تشغيل GoldHEN...");
      start();
    }
  }

  if (fwlist) {
    fwlist.onclick = function (ev) {
      var t = ev.target || ev.srcElement;
      while (t && t !== fwlist && t.tagName !== "BUTTON") { t = t.parentNode; }
      if (!t || t === fwlist) { return false; }
      var g = t.getAttribute("data-g");
      var f = t.getAttribute("data-fw");
      if (g && f) { pickFirmware(g, f); }
      return false;
    };
  }

  if (fwtoggle) {
    fwtoggle.onclick = function () {
      if (!fwlist) { return false; }
      fwlist.style.display = (fwlist.style.display === "none") ? "block" : "none";
      return false;
    };
  }

  if (!info.group) {
    setStatus("Unsupported Firmware: " + (info.fw || "?"), "status-bad");
    setHint("إصدار الجهاز مش اتقرا — اختار إصدارك من القائمة تحت، وهيشغّل GoldHEN على طول.");
    showProgress(false);
    if (fwlist) { fwlist.style.display = "block"; }
    return;
  }

  /* ---- watch what the exploit writes in #msgs ---- */
  function watchResult() {
    if (watcher) { return; }
    watcher = setInterval(function () {
      var txt = msgs.innerHTML || "";
      if (txt.indexOf("Loaded") !== -1) {
        clearInterval(watcher);
        watcher = null;
        setStatus(txt, "status-ok");
        setHint("تم تشغيل GoldHEN ✔ — اقفل المتصفح بالكامل (زرار PS ← Close Browser) وافتحه تاني وادخل نفس اللينك، هيشتغل لوحده أوتوماتيك.");
        body.className += " done";
      } else if (txt.indexOf("Failed") !== -1) {
        clearInterval(watcher);
        watcher = null;
        setStatus(txt, "status-bad");
        setHint("لو الجهاز كان عليه GoldHEN قبل كده: اعمل ريستارت للجهاز، اقفل المتصفح بالكامل وافتحه تاني. ولو طلعت «لا توجد مساحة كافية»، امسح بيانات المتصفح من إعدادات الجهاز وجرّب تاني.");
      }
    }, 400);
  }

  /* ---- run payload ---- */
  function start() {
    if (started) { return; }
    started = true;
    showProgress(false);

    setStatus("Loading GoldHEN v2.4b19.3... Please Wait");
    watchResult();

    var s = document.createElement("script");

    if (info.group === "505") {
      s.src = "505/exploit.js";
      s.onerror = function () {
        setStatus("Content not Found! - Clear Browser Data and Re-Install Cache ...", "status-bad");
      };
      document.head.appendChild(s);
      return;
    }

    if (info.group === "700") {
      s.type = "module";
      s.src = "700/alert.js";
      s.onerror = function () {
        setStatus("Content not Found! - Clear Browser Data and Re-Install Cache ...", "status-bad");
      };
      document.head.appendChild(s);
      return;
    }

    /* 9.00 - 14.02 */
    s.src = "wobkot/main.js";
    s.onerror = function () {
      setStatus("Content not Found! - Clear Browser Data and Re-Install Cache ...", "status-bad");
    };
    s.onload = function () {
      setTimeout(function () {
        if (typeof window.main === "function") {
          window.main();
        } else {
          setStatus("Failed to Load! Restart Your Console ...", "status-bad");
        }
      }, 100);
    };
    document.head.appendChild(s);
  }

  if (runBtn) {
    runBtn.onclick = function () {
      if (started) {
        setHint("الهاك اشتغل في الصفحة دي خلاص ✔ عايز تشغّله تاني؟ اقفل المتصفح بالكامل وافتح نفس اللينك من جديد.");
        return;
      }
      setHint("جاري تشغيل GoldHEN...");
      start();
    };
  }

  /* ---- cache install finished ---- */
  function onCacheDone() {
    if (cachedNow) { return; }
    cachedNow = true;
    setProgress(100);
    setStatus("تم تثبيت الكاش ✔ — جاري تشغيل GoldHEN...", "status-ok");
    setHint("الكاش اتثبت على الجهاز — بعد ما GoldHEN يشتغل، اقفل المتصفح وافتحه تاني.");
    setTimeout(function () { start(); }, 500);
  }

  function onCacheError() {
    if (cachedNow) { return; }
    setStatus("مش عارف ينزّل الكاش — هنجرّب نشغّل من النت", "status-bad");
    setHint("امسح بيانات المتصفح من إعدادات الجهاز وافتح اللينك تاني. ولو لسه، شيل الكاش بالكامل وجرّب.");
    setTimeout(function () { start(); }, 600);
  }

  /* ---- go ---- */
  if (acStatus === IDLE || acStatus === UPDATEREADY) {
    if (acStatus === UPDATEREADY) {
      try { ac.swapCache(); } catch (e) {}
    }
    showProgress(false);
    setStatus("الكاش جاهز على الجهاز ✔ — جاري تشغيل GoldHEN...");
    setHint("الكاش متثبت — الصفحة شغالة من غير نت، وGoldHEN هيشتغل لوحده.");
    setTimeout(function () { start(); }, 500);
  } else if (ac) {
    showProgress(true);
    setProgress(0);
    setStatus("جاري تنزيل الكاش على الجهاز...");
    setHint("أول مرة بس — استنى شوية، الصفحة بتنزّل الملفات لوحدها وبعدين تشغّل GoldHEN.");

    try {
      ac.addEventListener("progress", function (e) {
        if (e && e.total > 0) {
          var p = Math.round(e.loaded / e.total * 100);
          setProgress(p);
          setStatus("جاري تنزيل الكاش: " + p + "%");
        }
      }, false);

      ac.addEventListener("cached", onCacheDone, false);

      ac.addEventListener("updateready", function () {
        try { ac.swapCache(); } catch (er) {}
        onCacheDone();
      }, false);

      ac.addEventListener("error", onCacheError, false);

      ac.addEventListener("noupdate", function () {
        if (ac.status === IDLE) { onCacheDone(); }
      }, false);
    } catch (e) {}

    /* safety: if nothing happened after a while, still try to run from network */
    setTimeout(function () {
      if (!started && !cachedNow) {
        try {
          if (ac.status === IDLE || ac.status === UPDATEREADY) { onCacheDone(); return; }
        } catch (e2) {}
      }
    }, 12000);
  } else {
    showProgress(false);
    setTimeout(function () { start(); }, 500);
  }

  /* ---- keep the cache fresh in the background ---- */
  try {
    if (ac) {
      ac.addEventListener("updateready", function () {
        try { ac.swapCache(); } catch (e) {}
      }, false);
    }
  } catch (e) {}
})();

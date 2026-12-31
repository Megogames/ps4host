/* MEGO PLAYSTATION — PS4 GoldHEN Host (ES5-safe) */
(function () {
  "use strict";

  var info = window.MEGO || { isPS4: false, fw: "", n: 0, group: null };
  var ac = window.applicationCache;
  var cacheStatus = -1;
  try { if (ac) { cacheStatus = ac.status; } } catch (e) {}
  var cached = cacheStatus > 0;

  function byId(id) { return document.getElementById(id); }

  var body = document.body;
  var baseClass = info.isPS4 ? "ps4" : "web";
  body.className = baseClass + (cached ? " cached" : "");

  var fwchip = byId("fwchip");
  var msgs = byId("msgs");
  var runBtn = byId("runBtn");
  var cacheBtn = byId("cacheBtn");
  var hint = byId("hint");

  /* ---- remember that GoldHEN got loaded (so we never run the exploit twice) ---- */
  var OK_KEY = "mego_ok_at";
  var RAN_KEY = "mego_ran";

  function okAt() {
    try { return parseInt(localStorage.getItem(OK_KEY) || "0", 10) || 0; } catch (e) { return 0; }
  }

  function markOk() {
    try {
      localStorage.setItem(OK_KEY, String(new Date().getTime()));
      localStorage.removeItem("mego_fail_at");
      sessionStorage.setItem(RAN_KEY, "1");
    } catch (e) {}
  }

  function failAt() {
    try { return parseInt(localStorage.getItem("mego_fail_at") || "0", 10) || 0; } catch (e) { return 0; }
  }

  function markFail() {
    try { localStorage.setItem("mego_fail_at", String(new Date().getTime())); } catch (e) {}
  }

  function alreadyRan() {
    try { if (sessionStorage.getItem(RAN_KEY) === "1") { return true; } } catch (e) {}
    var t = okAt();
    if (t > 0 && (new Date().getTime() - t) < 5 * 60 * 1000) { return true; }
    var f = failAt();
    return f > 0 && (new Date().getTime() - f) < 2 * 60 * 1000;
  }

  /* ---- firmware chip ---- */
  if (info.isPS4) {
    if (info.group) {
      fwchip.className = "chip chip-ok";
      fwchip.innerHTML = "جهازك: PlayStation 4 <b>" + info.fw + "</b> — مدعوم";
    } else {
      fwchip.className = "chip chip-bad";
      fwchip.innerHTML = "جهازك: PlayStation 4 <b>" + info.fw + "</b> — مش مدعوم";
    }
  } else {
    fwchip.className = "chip";
    fwchip.innerHTML = "افتح اللينك من متصفح البلايستيشن";
  }

  /* ---- highlight the version card for this console ---- */
  (function () {
    var cards = document.getElementsByTagName("article");
    for (var i = 0; i < cards.length; i++) {
      var g = cards[i].getAttribute("data-group");
      var st = cards[i].getElementsByTagName("span")[1];
      if (info.group && g === info.group) {
        cards[i].className += " is-mine";
        if (st) { st.innerHTML = "جهازك"; }
      } else if (info.isPS4 && info.group) {
        if (st) { st.innerHTML = ""; }
      } else {
        if (st) { st.innerHTML = ""; }
      }
    }
  })();

  /* ---- state ---- */
  if (!info.isPS4) {
    msgs.innerHTML = "الصفحة دي بتشتغل من متصفح البلايستيشن";
    msgs.className = "status";
    hint.innerHTML = "من على الموبايل أو الكمبيوتر مفيش حاجة تتحمّل — افتح نفس اللينك من متصفح الجهاز.";
    if ("serviceWorker" in navigator) {
      try { navigator.serviceWorker.register("sw.js"); } catch (e) {}
    }
    return;
  }

  if (!info.group) {
    msgs.innerHTML = "Unsupported Firmware: " + info.fw;
    msgs.className = "status status-bad";
    hint.innerHTML = "إصدار الجهاز بتاعك مش داخل في قائمة الإصدارات المدعومة.";
    return;
  }

  if (cached) {
    hint.innerHTML = "الكاش متثبت على الجهاز — الصفحة دي شغالة من غير نت.";
  } else if (ac) {
    hint.innerHTML = "الكاش لسه مش متثبت — اضغط «تنزيل الكاش للأوفلاين» عشان تشتغل من غير نت.";
  } else {
    hint.innerHTML = "";
  }

  /* ---- run payload ---- */
  var started = false;
  var watcher = null;

  function fail(msg) {
    msgs.className = "status status-bad";
    msgs.style.color = "";
    msgs.innerHTML = msg;
  }

  /* watch what the exploit writes in #msgs, so we know when it finished */
  function watchResult() {
    if (watcher) { return; }
    watcher = setInterval(function () {
      var txt = msgs.innerHTML || "";
      if (txt.indexOf("Loaded") !== -1) {
        clearInterval(watcher);
        watcher = null;
        markOk();
        msgs.className = "status status-ok";
        msgs.style.color = "";
        hint.innerHTML = "تم تشغيل GoldHEN ✔ — اقفل المتصفح كليًا. لو عملت ريستارت للجهاز بعدين، افتح نفس اللينك تاني.";
      } else if (txt.indexOf("Failed") !== -1) {
        clearInterval(watcher);
        watcher = null;
        markFail();
        msgs.className = "status status-bad";
        hint.innerHTML = "لو الجهاز كان عليه GoldHEN قبل كده: اعمل ريستارت للجهاز، اقفل المتصفح بالكامل وافتحه تاني. ولو طلعت رسالة «لا توجد مساحة كافية»، امسح بيانات المتصفح من إعدادات الجهاز وجرّب تاني.";
      }
    }, 400);
  }

  function start() {
    if (started) { return; }
    started = true;

    msgs.className = "status";
    msgs.style.color = "";
    msgs.innerHTML = "Loading GoldHEN v2.4b19.3... Please Wait";
    watchResult();

    var s = document.createElement("script");

    if (info.group === "505") {
      s.src = "505/exploit.js";
      s.onerror = function () {
        fail("Content not Found! - Clear Browser Data and Re-Install Cache ...");
      };
      document.head.appendChild(s);
      return;
    }

    if (info.group === "700") {
      s.type = "module";
      s.src = "700/alert.js";
      s.onerror = function () {
        fail("Content not Found! - Clear Browser Data and Re-Install Cache ...");
      };
      document.head.appendChild(s);
      return;
    }

    /* 9.00 - 14.02 */
    s.src = "wobkot/main.js";
    s.onerror = function () {
      fail("Content not Found! - Clear Browser Data and Re-Install Cache ...");
    };
    s.onload = function () {
      setTimeout(function () {
        if (typeof window.main === "function") {
          window.main();
        } else {
          fail("Failed to Load! Restart Your Console ...");
        }
      }, 100);
    };
    document.head.appendChild(s);
  }

  runBtn.onclick = function () {
    if (started) {
      hint.innerHTML = "الهاك اشتغل في الصفحة دي خلاص ✔ عايز تشغّله تاني؟ اقفل المتصفح كليًا وافتح نفس اللينك من جديد.";
      return;
    }
    start();
  };

  cacheBtn.onclick = function () {
    window.location.href = "offline.html";
  };

  /* ---- offline cache: only offered when the host really serves the manifest ---- */
  function checkManifest(cb) {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("HEAD", "mego.manifest", true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState === 4) {
          var ct = "";
          try { ct = xhr.getResponseHeader("Content-Type") || ""; } catch (e) {}
          cb(xhr.status === 200 && ct.indexOf("cache-manifest") !== -1);
        }
      };
      xhr.send(null);
    } catch (e) {
      cb(false);
    }
  }

  function autoStart() {
    if (alreadyRan()) {
      msgs.className = "status status-ok";
      msgs.style.color = "";
      msgs.innerHTML = "GoldHEN شغال عندك بالفعل ✔";
      hint.innerHTML = "مش محتاج تشغّله تاني — لو الجهاز عمل ريستارت اضغط زر «تشغيل GoldHEN» من فوق.";
      return;
    }
    start();
  }

  if (cached) {
    setTimeout(autoStart, 700);
  } else if (ac) {
    checkManifest(function (ok) {
      if (ok) {
        window.location.replace("offline.html");
        return;
      }
      cacheBtn.style.display = "none";
      hint.innerHTML = "الأوفلاين مش متاح على اللينك ده — تشغيل GoldHEN محتاج نت.";
      autoStart();
    });
  } else {
    setTimeout(autoStart, 700);
  }

  /* ---- keep the cache fresh in the background (PS4 appcache) ---- */
  try {
    if (ac) {
      ac.addEventListener("updateready", function () {
        try { ac.swapCache(); } catch (e) {}
      }, false);
      if (ac.status !== 0) { ac.update(); }
    }
  } catch (e) {}
})();

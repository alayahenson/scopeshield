(function () {
  "use strict";
  var SAMPLES = [
    "帮我设计一个logo，很简单随便做做，先做出来看看再说钱，顺便再加一个海报，改到满意为止，越快越好，什么都行你看着办",
    "请你剪一个宣传视频，预算先不谈，做完再说。片子里要加动画，还要配音，另外再剪一个15秒的竖版一起做了吧，要跟这个参考片一模一样，今天就要，很急",
    "想请你剪一个产品短片，预算 ¥3000，先付 50% 定金，下周五交片，包含改2次，源文件最后一起给"
  ];
  var currentReplies = null, tone = "firm";
  var $ = function (id) { return document.getElementById(id); };

  document.querySelectorAll("[data-sample]").forEach(function (b) {
    b.addEventListener("click", function () { $("input").value = SAMPLES[+b.dataset.sample]; run(); });
  });
  document.querySelectorAll(".tab").forEach(function (b) {
    b.addEventListener("click", function () {
      tone = b.dataset.tone;
      document.querySelectorAll(".tab").forEach(function (x) { x.classList.toggle("active", x === b); });
      if (currentReplies) $("reply").textContent = currentReplies[tone];
    });
  });
  $("analyze").addEventListener("click", run);
  $("copy").addEventListener("click", function () {
    navigator.clipboard.writeText($("reply").textContent).then(function () { $("copied").textContent = "Copied ✓"; });
  });

  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function list(items) { return "<ul>" + items.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") + "</ul>"; }

  function run() {
    var text = $("input").value.trim();
    if (!text) { alert("Paste a brief first — or try a sample."); return; }
    var a = ScopeShield.analyze(text);
    var sheet = ScopeShield.buildScopeSheet(a, text);
    currentReplies = ScopeShield.buildReplies(a, sheet);

    var risk = $("risk");
    risk.className = "risk " + a.riskLevel;
    risk.textContent = "Scope risk: " + a.riskScore + " / 100 — " + a.riskLevel;
    $("flags").innerHTML = a.flags.map(function (f) {
      return "<li><b>" + esc(f.label) + "</b> — " + esc(f.detail) + "</li>";
    }).join("") || "<li>No red-flag phrases detected.</li>";

    $("sheet").innerHTML =
      "<h3>✅ Included</h3>" + list(sheet.included) +
      "<h3>🚫 Not included</h3>" + list(sheet.notIncluded) +
      "<h3>🗓 Deadline</h3><p>" + esc(sheet.deadline) + "</p>" +
      "<h3>✏️ Revisions</h3><p>" + esc(sheet.revisions) + "</p>" +
      "<h3>💰 Payment</h3><p>" + esc(sheet.payment) + "</p>" +
      "<h3>❓ Ask before starting</h3>" + list(sheet.questions);
    $("reply").textContent = currentReplies[tone];
  }
})();

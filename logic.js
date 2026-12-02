/* ScopeShield logic layer — pure functions, runs in browser and Node.
 * Local NLP rule pipeline: sentence split -> pattern extraction -> red-flag
 * classification -> weighted risk score -> scope sheet + reply generation.
 * No network, no API keys, input text never leaves the device. */
(function (global) {
  "use strict";

  var RED_FLAGS = [
    { re: /(改到满意|改到我满意|满意为止|一直改|无限改|包满意)/, label: "Unlimited revisions implied", detail: "\"Revise until I'm happy\" means no revision cap.", weight: 22 },
    { re: /(很简单|挺简单|随便做做|简单做一下|五分钟|很快的|顺手)/, label: "Effort downplayed", detail: "\"It's simple / just quickly\" usually precedes a low budget for real work.", weight: 12 },
    { re: /(先做(出来)?(看看|再说)|先干着|做完再说钱|钱好说|钱不是问题|后面再谈钱|先出个稿)/, label: "Payment deferred / vague", detail: "Work first, money later — payment terms are not agreed.", weight: 20 },
    { re: /(顺便|另外再|再加(一个|个)|还要(一个)?|一起做了吧|打包)/, label: "Scope quietly expanding", detail: "Extra deliverables are being added inside the same sentence as the original ask.", weight: 14 },
    { re: /(免费|白嫖|不给钱| exposure |拿曝光(换|抵)|用曝光抵)/i, label: "Exposure instead of pay", detail: "Payment offered as exposure rather than money.", weight: 20 },
    { re: /(越快越好|今天就要|马上要|立刻|通宵|加急却不|很急)/, label: "Rush without rush terms", detail: "Urgent deadline language with no rush fee or firm date.", weight: 10 },
    { re: /(跟这个一模一样|照着这个做|抄一下|仿一个|1:1|一比一)/, label: "Copy-a-reference request", detail: "Asked to replicate an existing work — IP and expectation risk.", weight: 12 },
    { re: /(什么都行|你看着办|随便|无所谓|都行)/, label: "No decision criteria", detail: "\"Anything is fine\" now usually means many rejected drafts later.", weight: 10 }
  ];

  var DELIVERABLE_VERBS = /(做|设计|剪|写|拍|画|开发|制作|出一?个?|给)/;
  var DELIVERABLE_NOUNS = /(logo|标志|海报|视频|短片|剪辑|文案|文章|网站|网页|小程序|app|PPT|幻灯片|封面|图|照片|动画|配音|脚本|方案|名片|包装|详情页|主图|banner|横幅)/i;
  var TIME_RE = /(\d+\s*(天|周|星期|小时|月底|号|日)|\d{1,2}月\d{1,2}[日号]?|下周.|本周.|周[一二三四五六日天]|明天|后天|今天|月底|月初|deadline|下个月)/i;
  var MONEY_RE = /(¥|￥|元|块钱|预算|报价|定金|尾款|预付|先付|结款|一口价|\$\s?\d|\d+\s*(元|块|万))/;
  var REVISION_RE = /(改(\d+|几|两|三)次|修改(\d+|几)次|改稿|免费改|包改)/;

  function splitSentences(text) {
    return String(text || "")
      .split(/[\n。！？!?；;]+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  function analyze(text) {
    var sentences = splitSentences(text);
    var deliverables = [], times = [], flags = [];
    var hasMoney = MONEY_RE.test(text), hasRevisionTerms = REVISION_RE.test(text);

    sentences.forEach(function (s) {
      if (DELIVERABLE_NOUNS.test(s) && (DELIVERABLE_VERBS.test(s) || s.length <= 24)) {
        if (deliverables.indexOf(s) === -1) deliverables.push(s);
      }
      var tm = s.match(new RegExp(TIME_RE.source, "gi"));
      if (tm) times = times.concat(tm);
    });
    RED_FLAGS.forEach(function (f) {
      if (f.re.test(text)) flags.push({ label: f.label, detail: f.detail, weight: f.weight });
    });

    var missing = [];
    if (!hasMoney) missing.push("Budget & payment schedule (deposit / final payment)");
    if (!times.length) missing.push("A firm deadline (a date, not \"ASAP\")");
    if (!hasRevisionTerms) missing.push("Revision cap (how many rounds are included)");
    if (!deliverables.length) missing.push("A concrete deliverable list (what exactly is included)");
    missing.push("Source files & formats needed at hand-off");
    if (deliverables.length) missing = missing.slice(0, 5);

    var score = flags.reduce(function (a, f) { return a + f.weight; }, 0);
    if (!hasMoney) score += 10;
    if (!hasRevisionTerms) score += 8;
    if (!times.length) score += 6;
    score = Math.min(100, score);
    var level = score >= 55 ? "HIGH" : score >= 30 ? "MEDIUM" : "LOW";

    return {
      deliverables: deliverables, times: times, flags: flags,
      hasMoney: hasMoney, hasRevisionTerms: hasRevisionTerms,
      missing: missing, riskScore: score, riskLevel: level,
      sentenceCount: sentences.length
    };
  }

  function buildScopeSheet(a, rawText) {
    return {
      included: a.deliverables.length ? a.deliverables : ["(not specified in the brief — confirm before starting)"],
      notIncluded: ["Extra deliverables not listed above", "Unlimited revisions", "Rush delivery without agreed rush terms", "Source-file hand-off unless agreed"],
      deadline: a.times.length ? a.times.join(", ") : "(not specified — confirm)",
      revisions: a.hasRevisionTerms ? "As mentioned in the brief (confirm the exact number)" : "(not specified — propose a cap, e.g. 2 rounds)",
      payment: a.hasMoney ? "Mentioned in the brief (confirm deposit % and final-payment trigger)" : "(not specified — do not start before this is agreed)",
      questions: a.missing
    };
  }

  function buildReplies(a, sheet) {
    var items = sheet.included.slice(0, 4).join("; ");
    var qs = a.missing.slice(0, 3).map(function (q, i) { return (i + 1) + ". " + q; }).join("\n");
    return {
      firm: "Thanks for laying this out! Before I start, let me lock the scope so neither of us gets a surprise later.\nIncluded: " + items + ".\nDeadline I heard: " + sheet.deadline + ". Revisions: " + sheet.revisions + ".\nA few things I still need from you:\n" + qs + "\nOnce you confirm these, I'll start right away — and anything outside this list we can quote separately. Fair?",
      warm: "This sounds fun, I'd love to do it! So I can plan my schedule properly, could we quickly confirm the details?\nWhat I'm taking on: " + items + ".\nStill fuzzy for me:\n" + qs + "\nSend those over whenever you have a moment and I'll get going. Thank you!",
      short: "Got it! Quick scope check before I start — included: " + items + ". Still need: " + a.missing.slice(0, 2).join(" + ") + ". Confirm and I start today."
    };
  }

  var api = { analyze: analyze, buildScopeSheet: buildScopeSheet, buildReplies: buildReplies, RED_FLAGS: RED_FLAGS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.ScopeShield = api;
})(typeof window !== "undefined" ? window : globalThis);

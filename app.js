(function () {
  "use strict";
  var SAMPLES = [
    "帮我设计一个logo，很简单随便做做，先做出来看看再说钱，顺便再加一个海报，改到满意为止，越快越好，什么都行你看着办",
    "请你剪一个宣传视频，预算先不谈，做完再说。片子里要加动画，还要配音，另外再剪一个15秒的竖版一起做了吧，要跟这个参考片一模一样，今天就要，很急",
    "想请你剪一个产品短片，预算 ¥3000，先付 50% 定金，下周五交片，包含改2次，源文件最后一起给"
  ];
  var MAX_INPUT_LENGTH = (typeof ScopeShield !== "undefined" && ScopeShield.MAX_INPUT_LENGTH) || 10000;
  var WARN_THRESHOLD = Math.floor(MAX_INPUT_LENGTH * 0.85);
  var COPY_SUCCESS_DURATION = 2500;
  var COPY_ERROR_DURATION = 5000;
  var COPY_ERROR_MSG = "Copy failed — please select and copy manually.";
  var currentAnalysis = null;
  var currentSheet = null;
  var currentReplies = null;
  var tone = "firm";
  var copyTimers = {
    sheet: null,
    reply: null
  };

  var $ = function (id) { return document.getElementById(id); };
  var sampleButtons = Array.prototype.slice.call(document.querySelectorAll("[data-sample]"));
  var tabButtons = Array.prototype.slice.call(document.querySelectorAll('[role="tab"][data-tone]'));

  var ICONS = {
    alert: '<svg class="icon icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.2L2.8 16h14.4L10 3.2z"></path><path d="M10 8v3.6"></path><circle cx="10" cy="14" r="0.6" fill="currentColor"></circle></svg>',
    info: '<svg class="icon icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5"></circle><path d="M10 9.2v4.3"></path><circle cx="10" cy="6.6" r="0.6" fill="currentColor"></circle></svg>',
    checkCircle: '<svg class="icon icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5"></circle><path d="M6.8 10.2l2.1 2.2 4.4-4.6"></path></svg>',
    ban: '<svg class="icon icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5"></circle><path d="M4.8 4.8l10.4 10.4"></path></svg>',
    calendar: '<svg class="icon icon-xs" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="1.8"></rect><path d="M5 1.8V4"></path><path d="M11 1.8V4"></path><path d="M2 6.5h12"></path></svg>',
    revisions: '<svg class="icon icon-xs" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.2 7.5A5.3 5.3 0 0 0 3.8 4.6"></path><path d="M2.8 8.5a5.3 5.3 0 0 0 9.4 2.9"></path><path d="M3.2 2.4v2.6h2.6"></path><path d="M12.8 13.6V11h-2.6"></path></svg>',
    payment: '<svg class="icon icon-xs" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.8" y="3.5" width="12.4" height="9" rx="1.8"></rect><path d="M1.8 6.8h12.4"></path><path d="M4.5 10h2.5"></path></svg>',
    checklist: '<svg class="icon icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 5.5h8"></path><path d="M8.5 10h8"></path><path d="M8.5 14.5h8"></path><path d="M3.5 5.5l1.2 1.2 2.1-2.2"></path><path d="M3.5 10l1.2 1.2 2.1-2.2"></path><path d="M3.5 14.5l1.2 1.2 2.1-2.2"></path></svg>'
  };

  function formatNum(n) {
    return String(Math.max(0, Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function updateCharCount() {
    var countEl = $("char-count");
    if (!countEl) return;
    var len = $("input").value.length;
    countEl.textContent = formatNum(len) + " / " + formatNum(MAX_INPUT_LENGTH) + " chars";
    countEl.classList.toggle("char-count--warn", len >= WARN_THRESHOLD && len <= MAX_INPUT_LENGTH);
    countEl.classList.toggle("char-count--over", len > MAX_INPUT_LENGTH);
  }

  function showNotice(type, message) {
    var noticeEl = $("input-notice");
    if (!noticeEl) return;
    var icon = type === "info" ? ICONS.info : ICONS.alert;
    noticeEl.className = "input-notice input-notice--" + type;
    noticeEl.innerHTML =
      '<span class="input-notice-icon" aria-hidden="true">' + icon + '</span>' +
      '<span class="input-notice-text">' + esc(message) + '</span>';
  }

  function clearNotice() {
    var noticeEl = $("input-notice");
    if (!noticeEl) return;
    noticeEl.className = "input-notice is-empty";
    noticeEl.innerHTML = "";
  }

  function clearInputError() {
    $("input").removeAttribute("aria-invalid");
    clearNotice();
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isUnconfirmed(value) {
    return typeof value === "string" && value.trim().charAt(0) === "(";
  }

  function setActiveSample(activeIndex) {
    sampleButtons.forEach(function (btn) {
      var isMatch = activeIndex !== null && +btn.dataset.sample === activeIndex;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
    });
  }

  function activateTab(targetTab, shouldFocus) {
    tone = targetTab.dataset.tone;
    tabButtons.forEach(function (btn) {
      var selected = btn === targetTab;
      btn.classList.toggle("active", selected);
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      btn.setAttribute("tabindex", selected ? "0" : "-1");
    });
    if (targetTab.id) {
      $("reply").setAttribute("aria-labelledby", targetTab.id);
    }
    if (shouldFocus) {
      targetTab.focus();
    }
    if (currentReplies) {
      $("reply").textContent = currentReplies[tone];
      clearCopyFeedback("reply", $("copy"), $("copied"));
    }
  }

  function setExportActionsEnabled(enabled) {
    var ids = ["copy-sheet", "print-sheet", "copy"];
    for (var i = 0; i < ids.length; i++) {
      var btn = $(ids[i]);
      if (btn) {
        btn.disabled = !enabled;
      }
    }
  }

  function clearCopyFeedback(key, buttonEl, statusEl) {
    if (copyTimers[key]) {
      clearTimeout(copyTimers[key]);
      copyTimers[key] = null;
    }
    if (buttonEl) {
      buttonEl.classList.remove("is-copied");
    }
    if (statusEl) {
      statusEl.textContent = "";
      statusEl.classList.remove("copy-status--error");
    }
  }

  function showCopyFeedback(key, buttonEl, statusEl, message, isError) {
    clearCopyFeedback(key, buttonEl, statusEl);
    if (buttonEl && !isError) {
      buttonEl.classList.add("is-copied");
    }
    if (statusEl) {
      statusEl.classList.toggle("copy-status--error", Boolean(isError));
      statusEl.textContent = message;
    }
    copyTimers[key] = setTimeout(function () {
      clearCopyFeedback(key, buttonEl, statusEl);
    }, isError ? COPY_ERROR_DURATION : COPY_SUCCESS_DURATION);
  }

  function fallbackCopyText(text, onSuccess, onError) {
    var helper = document.createElement("textarea");
    var copied = false;
    var activeEl = document.activeElement;
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.setAttribute("aria-hidden", "true");
    helper.style.position = "fixed";
    helper.style.top = "-9999px";
    helper.style.left = "-9999px";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    try {
      helper.focus({ preventScroll: true });
    } catch (err) {
      try { helper.focus(); } catch (err2) { /* ignore */ }
    }
    helper.select();
    try {
      helper.setSelectionRange(0, text.length);
    } catch (err) {
      // Ignore if setSelectionRange is unavailable
    }
    try {
      copied = Boolean(document.execCommand && document.execCommand("copy"));
    } catch (err) {
      copied = false;
    }
    if (helper.parentNode) {
      helper.parentNode.removeChild(helper);
    }
    if (activeEl && typeof activeEl.focus === "function" && activeEl !== document.body) {
      try {
        activeEl.focus({ preventScroll: true });
      } catch (err) {
        try { activeEl.focus(); } catch (err2) { /* ignore */ }
      }
    }
    if (copied) {
      if (typeof onSuccess === "function") onSuccess();
    } else if (typeof onError === "function") {
      onError();
    }
  }

  function copyText(text, onSuccess, onError) {
    if (typeof text !== "string" || !text.length) {
      if (typeof onError === "function") onError();
      return;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        var promise = navigator.clipboard.writeText(text);
        if (promise && typeof promise.then === "function") {
          promise.then(
            function () {
              if (typeof onSuccess === "function") onSuccess();
            },
            function () {
              fallbackCopyText(text, onSuccess, onError);
            }
          );
          return;
        }
      } catch (err) {
        // Fall through to off-screen textarea execCommand fallback
      }
    }
    fallbackCopyText(text, onSuccess, onError);
  }

  sampleButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var idx = +btn.dataset.sample;
      $("input").value = SAMPLES[idx];
      setActiveSample(idx);
      updateCharCount();
      clearInputError();
      run();
    });
  });

  $("input").addEventListener("input", function () {
    var val = $("input").value;
    var matched = SAMPLES.indexOf(val);
    setActiveSample(matched === -1 ? null : matched);
    updateCharCount();
    clearInputError();
  });

  tabButtons.forEach(function (btn, idx) {
    btn.addEventListener("click", function () {
      activateTab(btn, false);
    });
    btn.addEventListener("keydown", function (e) {
      var nextIdx = null;
      if (e.key === "ArrowRight") {
        nextIdx = (idx + 1) % tabButtons.length;
      } else if (e.key === "ArrowLeft") {
        nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = tabButtons.length - 1;
      }
      if (nextIdx !== null) {
        e.preventDefault();
        activateTab(tabButtons[nextIdx], true);
      }
    });
  });

  $("analyze").addEventListener("click", run);

  if ($("copy-sheet")) {
    $("copy-sheet").addEventListener("click", function () {
      if (!currentSheet || !currentAnalysis) return;
      var text = ScopeShield.formatScopeSheetText(currentSheet, currentAnalysis);
      copyText(
        text,
        function () {
          showCopyFeedback("sheet", $("copy-sheet"), $("sheet-copy-status"), "Scope sheet copied ✓", false);
        },
        function () {
          showCopyFeedback("sheet", $("copy-sheet"), $("sheet-copy-status"), COPY_ERROR_MSG, true);
        }
      );
    });
  }

  if ($("print-sheet")) {
    $("print-sheet").addEventListener("click", function () {
      if (!currentSheet || !currentAnalysis) return;
      if (typeof window.print === "function") {
        window.print();
      }
    });
  }

  $("copy").addEventListener("click", function () {
    if (!currentReplies) return;
    var text = currentReplies[tone] || $("reply").textContent;
    copyText(
      text,
      function () {
        showCopyFeedback("reply", $("copy"), $("copied"), "Draft copied ✓", false);
      },
      function () {
        showCopyFeedback("reply", $("copy"), $("copied"), COPY_ERROR_MSG, true);
      }
    );
  });

  function renderRisk(analysis) {
    var score = Math.max(0, Math.min(100, Number(analysis.riskScore) || 0));
    var level = analysis.riskLevel || "LOW";
    var flagCount = analysis.flags.length;
    var flagSummary = flagCount === 1
      ? "1 red flag detected"
      : flagCount + " red flags detected";

    var risk = $("risk");
    risk.className = "risk " + level;
    risk.innerHTML =
      '<div class="risk-top">' +
        '<div class="risk-score-block">' +
          '<div class="risk-score-readout" aria-hidden="true">' +
            '<span class="risk-score-num">' + esc(score) + '</span>' +
            '<span class="risk-score-denom">/ 100</span>' +
          '</div>' +
          '<div class="risk-meta">' +
            '<p class="risk-summary">Scope risk: ' + esc(score) + ' / 100 — ' + esc(level) + '</p>' +
            '<p class="risk-count">' + esc(flagSummary) + '</p>' +
          '</div>' +
        '</div>' +
        '<span class="risk-badge">' + esc(level) + ' RISK</span>' +
      '</div>' +
      '<div class="risk-meter" role="progressbar" aria-label="Scope risk score" aria-valuenow="' + esc(score) + '" aria-valuemin="0" aria-valuemax="100">' +
        '<div class="risk-meter-fill" style="width: ' + esc(score) + '%"></div>' +
      '</div>';
  }

  function renderFlags(flags) {
    var listEl = $("flags");
    if (!flags.length) {
      listEl.innerHTML =
        '<li class="flag-card flag-card--clear">' +
          '<span class="flag-icon" aria-hidden="true">' + ICONS.checkCircle + '</span>' +
          '<div class="flag-body">' +
            '<div class="flag-head">' +
              '<span class="flag-label">No red-flag phrases detected</span>' +
            '</div>' +
            '<p class="flag-detail">No common scope-creep, vague-payment, or unlimited-revision phrases were found in this brief.</p>' +
          '</div>' +
        '</li>';
      return;
    }

    listEl.innerHTML = flags.map(function (f) {
      var matchHtml = f.match
        ? '<p class="flag-match"><span class="flag-match-badge">Matched: &quot;' + esc(f.match) + '&quot;</span></p>'
        : "";
      return (
        '<li class="flag-card">' +
          '<span class="flag-icon" aria-hidden="true">' + ICONS.alert + '</span>' +
          '<div class="flag-body">' +
            '<div class="flag-head">' +
              '<span class="flag-label">' + esc(f.label) + '</span>' +
              '<span class="flag-weight">+' + esc(f.weight) + ' pts</span>' +
            '</div>' +
            '<p class="flag-detail">' + esc(f.detail) + '</p>' +
            matchHtml +
          '</div>' +
        '</li>'
      );
    }).join("");
  }

  function renderListItems(items, checkUnconfirmed) {
    return items.map(function (item) {
      var cls = checkUnconfirmed && isUnconfirmed(item) ? ' class="is-unconfirmed"' : "";
      return "<li" + cls + ">" + esc(item) + "</li>";
    }).join("");
  }

  function renderTermCard(title, iconSvg, value) {
    var unconfirmed = isUnconfirmed(value);
    var cardClass = unconfirmed ? "term-card term-card--unconfirmed" : "term-card term-card--confirmed";
    var badgeClass = unconfirmed ? "term-status term-status--unconfirmed" : "term-status term-status--confirmed";
    var badgeLabel = unconfirmed ? "Unconfirmed" : "Mentioned";

    return (
      '<div class="' + cardClass + '">' +
        '<div class="term-head">' +
          '<h3 class="term-title">' + iconSvg + '<span>' + esc(title) + '</span></h3>' +
          '<span class="' + badgeClass + '">' + esc(badgeLabel) + '</span>' +
        '</div>' +
        '<p class="term-value">' + esc(value) + '</p>' +
      '</div>'
    );
  }

  function renderScopeSheet(sheet) {
    $("sheet").innerHTML =
      '<div class="sheet-doc">' +
        '<div class="sheet-section sheet-section--included">' +
          '<h3 class="sheet-heading">' +
            '<span class="sheet-heading-icon sheet-heading-icon--included" aria-hidden="true">' + ICONS.checkCircle + '</span>' +
            '<span>Included</span>' +
          '</h3>' +
          '<ul class="sheet-list sheet-list--included">' + renderListItems(sheet.included, true) + '</ul>' +
        '</div>' +

        '<div class="sheet-section sheet-section--excluded">' +
          '<h3 class="sheet-heading">' +
            '<span class="sheet-heading-icon sheet-heading-icon--excluded" aria-hidden="true">' + ICONS.ban + '</span>' +
            '<span>Explicitly not included</span>' +
          '</h3>' +
          '<ul class="sheet-list sheet-list--excluded">' + renderListItems(sheet.notIncluded, false) + '</ul>' +
        '</div>' +

        '<div class="terms-grid" aria-label="Key project terms">' +
          renderTermCard("Deadline", ICONS.calendar, sheet.deadline) +
          renderTermCard("Revisions", ICONS.revisions, sheet.revisions) +
          renderTermCard("Payment", ICONS.payment, sheet.payment) +
        '</div>' +

        '<div class="sheet-section sheet-section--questions">' +
          '<h3 class="sheet-heading">' +
            '<span class="sheet-heading-icon sheet-heading-icon--questions" aria-hidden="true">' + ICONS.checklist + '</span>' +
            '<span>Ask before starting</span>' +
          '</h3>' +
          '<ol class="sheet-checklist">' + renderListItems(sheet.questions, false) + '</ol>' +
        '</div>' +
      '</div>';
  }

  function run() {
    var inputEl = $("input");
    var rawText = inputEl.value;
    updateCharCount();

    var a = ScopeShield.analyze(rawText);
    if (a.isEmpty) {
      inputEl.setAttribute("aria-invalid", "true");
      showNotice("error", "Paste a client brief — or choose a sample above — to run the check.");
      inputEl.focus();
      return;
    }

    inputEl.removeAttribute("aria-invalid");
    if (a.truncated) {
      var truncMsg =
        "This brief is " + formatNum(a.inputLength) + " characters long — analyzed the first " +
        formatNum(a.maxLength) + " characters to keep checks instant.";
      if (!a.deliverables.length) {
        truncMsg += " No concrete deliverables were automatically detected — verify and fill in the Included section below.";
      }
      showNotice("warning", truncMsg);
    } else if (!a.deliverables.length) {
      showNotice(
        "info",
        "No concrete deliverables were automatically detected in this brief — verify and fill in the Included section below before sending."
      );
    } else {
      clearNotice();
    }

    var sheet = ScopeShield.buildScopeSheet(a, rawText);
    currentAnalysis = a;
    currentSheet = sheet;
    currentReplies = ScopeShield.buildReplies(a, sheet);

    renderRisk(a);
    renderFlags(a.flags);
    renderScopeSheet(sheet);

    var replyEl = $("reply");
    replyEl.textContent = currentReplies[tone];
    replyEl.classList.add("has-reply");

    clearCopyFeedback("sheet", $("copy-sheet"), $("sheet-copy-status"));
    clearCopyFeedback("reply", $("copy"), $("copied"));
    setExportActionsEnabled(true);
  }

  updateCharCount();
  setExportActionsEnabled(false);
})();

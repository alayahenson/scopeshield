/* ScopeShield logic layer — pure functions, runs in browser and Node.
 * Local NLP rule pipeline: safe normalization -> sentence split -> pattern
 * extraction -> red-flag classification -> weighted risk score -> scope sheet
 * + reply generation.
 * No network, no API keys, input text never leaves the device. */
(function (global) {
  "use strict";

  var MAX_INPUT_LENGTH = 10000;
  var MAX_TIMES = 8;
  var MAX_DELIVERABLES = 12;
  var MAX_DELIVERABLE_CHARS = 160;

  var HAS_MEANINGFUL_CHAR_RE = /[A-Za-z0-9\u00C0-\u024F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/;
  var ABBREV_END_RE = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|sr|jr|st|inc|ltd|approx|jan|feb|mar|apr|aug|sep|sept|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)$/i;
  var LIST_NUM_ONLY_RE = /^\s*\d{1,3}$/;

  var RED_FLAGS = [
    {
      re: /(?:改到满意|改到我满意|满意为止|一直改|无限改|包满意|\bunlimited\s+(?:revisions?|edits?|changes?|rounds?)\b|\b(?:revise|revisions?|edits?|tweaks?|changes?|keep\s+(?:revising|editing|tweaking|changing|working))\s+until\s+(?:i'?m|we'?re|it'?s|you'?re|the\s+client\s+is)\s+(?:happy|satisfied|perfect|good|approved)\b|\buntil\s+(?:i'?m|we'?re)\s+(?:happy|satisfied)\b|\buntil\s+(?:i|we)\s+(?:love|like|approve)\s+it\b|\buntil\s+it'?s\s+perfect\b|\bas\s+many\s+(?:revisions?|edits?|changes?|rounds?)\s+as\s+(?:needed|it\s+takes|necessary|we\s+need)\b|\b(?:no|without(?:\s+a)?)\s+revision\s+(?:cap|limits?)\b|\b(?:no|without(?:\s+a)?)\s+(?:cap|limits?)\s+on\s+(?:revisions?|edits?|changes?)\b|\bendless\s+(?:revisions?|edits?)\b|\brevisions?\s+(?:included\s+)?until\s+(?:approval|perfection|satisfaction)\b)/i,
      label: "Unlimited revisions implied",
      detail: "\"Revise until I'm happy\" means no revision cap.",
      weight: 22
    },
    {
      re: /(?:很简单|挺简单|随便做做|简单做一下|五分钟|很快的|顺手|\bit'?s\s+(?:super\s+|really\s+|very\s+|pretty\s+|just\s+)?(?:easy|simple|quick|basic|nothing\s+hard)\b|\bshould(?:n'?t|\s+not)\s+take\s+(?:long|much\s+time|more\s+than\s+(?:a\s+few\s+)?(?:minutes?|an?\s+hour))\b|\bwon'?t\s+take\s+(?:long|much\s+time)\b|\bshould\s+(?:only\s+)?take\s+(?:a\s+few\s+minutes?|\d+\s*(?:mins?|minutes?)|five\s+minutes?|ten\s+minutes?|no\s+time)\b|\b(?:take|takes|taking)\s+(?:only\s+|like\s+)?(?:\d+|five|ten|a\s+few)\s*(?:mins?|minutes?)\b|\b(?:\d+|five|ten)[-\s]+minute\s+(?:job|task|gig|work)\b|\b(?:just|only)\s+(?:a\s+)?(?:5|10|15|few|couple(?:\s+of)?)\s*(?:mins?|minutes?)\s+(?:of\s+work|job|task)\b|\bjust\s+(?:a\s+)?quick\s+(?:job|task|gig|favor|fix|thing|one|draft|logo|poster|edit|design)\b|\b(?:super|really|very|pretty)\s+(?:easy|simple|quick)\s+(?:job|task|gig|work|project|for\s+(?:you|a\s+pro))\b|\bshould\s+be\s+(?:super\s+|really\s+|very\s+|pretty\s+)?(?:easy|simple|quick)\b|\beasy\s+for\s+(?:you|someone\s+like\s+you|a\s+pro)\b|\b(?:whip|throw|slap|knock)\s+(?:something|it|one)\s+(?:up|together|out)\b|\bwhip\s+up\s+(?:a\s+)?(?:quick\s+)?(?:logo|poster|design|video|draft|site|banner)\b|\bquick\s+(?:and|&)\s+easy\b|\bpiece\s+of\s+cake\b)/i,
      label: "Effort downplayed",
      detail: "\"It's simple / just quickly\" usually precedes a low budget for real work.",
      weight: 12
    },
    {
      re: /(?:先做(?:出来)?(?:看看|再说)|先干着|做完再说钱|钱好说|钱不是问题|后面再谈钱|先出个稿|(?:不给|不付)定金|\b(?:pay|payment|budget|money|price|fee)\s+(?:later|after(?:wards)?|once\s+(?:it'?s\s+done|we\s+see|i\s+see)|when\s+(?:it'?s\s+done|we\s+launch|we\s+make\s+money|revenue\s+comes\s+in))\b|\b(?:talk|discuss|figure\s+out|sort\s+out|settle|work\s+out)\s+(?:the\s+)?(?:budget|payment|money|price|pricing|pay|rate|fees?)\s+(?:later|after(?:wards)?|down\s+the\s+road|once\s+(?:we|i)\s+see)\b|\b(?:see|send|show(?:\s+me)?)\s+(?:a\s+|some\s+|the\s+)?(?:drafts?|samples?|mockups?|concepts?|designs?|work|results?)\s+first(?:,\s*|\s+)(?:(?:and|then|before)\s+)?(?:(?:we'?ll|we\s+can)\s+)?(?:talk|discuss|agree(?:\s+on)?|pay|decide|budget|money|price)\b|\b(?:do|make|design|build|create|start)\s+(?:the\s+work|it|something)\s+first(?:,\s*|\s+)(?:then|and\s+then|before)\s+(?:(?:we'?ll|we\s+can)\s+)?(?:talk|discuss|pay|figure\s+out|agree)\b|\bwork\s+first(?:,\s*|\s+)(?:pay|money|payment|budget)\s+later\b|\bpay\s+(?:you\s+)?(?:if|only\s+if|once|when|after)\s+(?:i|we)\s+(?:like|love|approve|see)\s+(?:it|the\s+(?:work|draft|result|design))\b|\b(?:free\s+)?(?:spec\s+work|test\s+(?:project|task|piece)|unpaid\s+(?:trial|test|sample))\b|\bmoney\s+is\s+(?:no|not\s+an?)\s+(?:object|issue|problem)\b|\b(?:budget|payment|pay|pricing|rate)\s+(?:is\s+)?(?:tbd|tba|to\s+be\s+(?:determined|decided|discussed)|later)\b|\b(?:no|zero)\s+(?:deposits?|upfront(?:\s+payments?)?)\b|\b(?:can'?t|won'?t|don'?t|doesn'?t|never)\s+(?:do|pay|offer)\s+(?:a\s+|any\s+)?(?:deposits?(?:\s+upfront)?|upfront(?:\s+(?:payments?|deposits?))?)\b|\bpay\s+(?:you\s+)?on\s+(?:delivery|completion)\s+only\b|\bonly\s+pay\s+(?:if|when|once)\b|\bdeferred\s+payment\b|\b(?:equity|profit\s+share)\s+only\b|\bmore\s+paid\s+work\s+later\b)/i,
      label: "Payment deferred / vague",
      detail: "Work first, money later — payment terms are not agreed.",
      weight: 20
    },
    {
      re: /(?:顺便|另外再|再加(?:一个|个)|还要(?:一个)?|一起做了吧|打包|\bwhile\s+you'?re\s+at\s+it\b|\b(?:also\s+)?(?:throw|toss)\s+in\s+(?:a|an|some|the|\d+)\b|\bas\s+a\s+(?:bonus|freebie)\b|\b(?:just\s+)?(?:add|include|bundle)\s+(?:a\s+|an\s+)?(?:quick\s+)?(?:extra|few\s+more|couple(?:\s+of)?\s+more|one\s+more)\b|\bone\s+more\s+(?:quick\s+)?(?:thing|deliverable|version|size|format|poster|banner|video|page|logo)\b|\b(?:by\s+the\s+way|btw)(?:,\s*|\s+)(?:(?:can|could)\s+you\s+)?(?:also\s+|please\s+)?(?:add|make|do|create|design|include|throw\s+in|build)\b|\bmight\s+as\s+well\s+(?:also\s+)?(?:add|do|make|include|design|build|create)\b|\bsince\s+you'?re\s+already\s+(?:doing|making|designing|building|editing|working\s+on)\b|\bfor\s+the\s+same\s+(?:price|budget|rate|fee)\b|\bat\s+no\s+(?:extra|additional)\s+(?:cost|charge|fee)\b|\bsqueeze\s+in\s+(?:a|an|one\s+more|some)\b)/i,
      label: "Scope quietly expanding",
      detail: "Extra deliverables are being added inside the same sentence as the original ask.",
      weight: 14
    },
    {
      re: /(?:免费|白嫖|不给钱|拿曝光(?:换|抵)|用曝光抵|\b(?:for|in\s+exchange\s+for|paid\s+in|great|good|huge|tons?\s+of|lots?\s+of)\s+(?:the\s+)?exposure\b|\bexposure\s+(?:instead\s+of|over|rather\s+than)\s+(?:pay|money|payment|cash|budget)\b|\b(?:great|good)\s+(?:for\s+your\s+|addition\s+to\s+your\s+)?portfolio\b|\bportfolio\s+piece\b|\bcredit\s+(?:you|your\s+name)\s+(?:instead|in\s+the\s+description|on\s+social)\b|\bshout[\s-]?out\s+(?:instead|for\s+your\s+work|on\s+(?:ig|instagram|tiktok|social))\b|\b(?:do|work|design|make|create|build|edit|write|help|shoot|animate)\b(?:\s+\w+){0,3}\s+for\s+free\b|\bunpaid\s+(?:work|job|gig|project|collab|collaboration|internship|trial)\b|\bno\s+(?:pay|budget|compensation|payment)\b|\bfor\s+(?:exposure|credit|a\s+shout[\s-]?out)\b|\bpro\s+bono\b|\bvolunteer\s+(?:basis|work)\b)/i,
      label: "Exposure instead of pay",
      detail: "Payment offered as exposure rather than money.",
      weight: 20
    },
    {
      re: /(?:越快越好|今天就要|马上要|立刻|通宵|加急却不|很急|\bneed\s+(?:it|this|them|the\s+(?:logo|video|poster|design|draft|files?|site|website|deck|copy|edits?))\s+(?:today|tonight|yesterday|immediately|right\s+away|now|asap|by\s+tonight)\b|\b(?:deliver|finish|done|ready|turned\s+around)\s+(?:today|tonight|immediately|right\s+away|overnight|asap)\b|\basap\b|\bas\s+soon\s+as\s+possible\b|\b(?:super|very|really)\s+urgent\b|\b(?:this\s+is|it'?s)\s+urgent\b|\burgent\s+(?:request|job|project|task|deadline|turnaround|need)\b|\brush\s+(?:job|order|turnaround|delivery)\b|\bby\s+tonight\b|\bpull\s+an?\s+all[\s-]?nighter\b|\bsuper\s+tight\s+(?:deadline|turnaround|timeline)\b|\bno\s+rush\s+fee\b)/i,
      label: "Rush without rush terms",
      detail: "Urgent deadline language with no rush fee or firm date.",
      weight: 10
    },
    {
      re: /(?:跟这个一模一样|照着这个做|抄一下|仿一个|1:1|一比一|\bexact\s+(?:copy|replica|clone|duplicate)\b|\bcopy\s+(?:(?:this|that)\s+(?:design|logo|site|website|video|style|layout|reference|example|page|template|poster|one)|their|the\s+(?:design|logo|site|website|video|style|layout|reference|example|page|template|poster))\b|\bclone\s+(?:this|that|their|the\s+(?:site|website|app|design|landing\s+page))\b|\brip\s+off\b|\bmake\s+it\s+(?:look\s+)?(?:exactly\s+like|identical\s+to|the\s+exact\s+same\s+as)\b|\b(?:exactly\s+like|identical\s+to)\s+(?:this|that|their|the\s+(?:reference|example|original))\b|\b1[\s:-]?to[\s:-]?1\s+(?:copy|replica|recreation|match|clone)\b|\bcopy[\s-]?paste\s+(?:this|that|their)\b)/i,
      label: "Copy-a-reference request",
      detail: "Asked to replicate an existing work — IP and expectation risk.",
      weight: 12
    },
    {
      re: /(?:什么都行|你看着办|随便|无所谓|都行|\bwhatever\s+(?:you\s+think|works|is\s+fine|looks\s+good)\b|\banything\s+(?:is\s+fine|works|goes)\b|\bup\s+to\s+you\b|\bsurprise\s+me\b|\b(?:i|we)'?ll\s+know\s+it\s+when\s+(?:i|we)\s+see\s+it\b|\bno\s+(?:specific\s+)?(?:requirements?|direction|brief|idea|guidelines|criteria)\b|\bjust\s+(?:make\s+it\s+(?:pop|cool|nice|look\s+good)|wing\s+it|go\s+wild|be\s+creative)\b|\byou'?re\s+the\s+(?:expert|designer|pro)(?:,\s*|\s+)(?:you\s+)?decide\b|\bdon'?t\s+(?:really\s+)?care\s+(?:what|how)\b)/i,
      label: "No decision criteria",
      detail: "\"Anything is fine\" now usually means many rejected drafts later.",
      weight: 10
    }
  ];

  var DELIVERABLE_VERBS = /(?:做|设计|剪|写|拍|画|开发|制作|出一?个?|给|\b(?:designs?|designed|designing|creates?|created|creating|builds?|built|building|makes?|made|making|edits?|edited|editing|writes?|written|writing|shoots?|shot|shooting|films?|filmed|filming|draws?|drawn|drawing|illustrates?|illustrated|illustrating|develops?|developed|developing|produces?|produced|producing|drafts?|drafted|drafting|cuts?|cutting|animates?|animated|animating|codes?|coded|coding|delivers?|delivered|delivering|redesigns?|redesigned|redesigning)\b)/i;

  var DELIVERABLE_NOUNS = /(?:标志|海报|视频|短片|剪辑|文案|文章|网站|网页|小程序|幻灯片|封面|图|照片|动画|配音|脚本|方案|名片|包装|详情页|主图|横幅|\b(?:logos?|posters?|videos?|clips?|reels?|shorts?|edits?|copy|articles?|blogs?|posts?|websites?|webpages?|landing\s+pages?|sites?|apps?|decks?|slides?|ppts?|presentations?|covers?|thumbnails?|graphics?|illustrations?|photos?|animations?|voiceovers?|scripts?|proposals?|business\s+cards?|packaging|banners?|flyers?|brochures?|prototypes?|wireframes?|branding|identity|icons?|newsletters?|ui|ux)\b)/i;

  var TIME_RE = /(?:\d+(?:\.\d+)?\s*(?:天|周|星期|小时)|\d+\s*(?:月底|号|日)|\d{1,2}月\d{1,2}[日号]?|下周.|本周.|周[一二三四五六日天]|明天|后天|今天|月底|月初|下个月|\b20\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])\b|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(?:0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?(?:,\s*20\d{2})?\b|\b(?:0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b|\b(?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12]\d|3[01])(?:\/(?:20)?\d{2})?\b|\bend\s+of\s+(?:the\s+)?(?:week|month|day)\b|\b(?:next|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|week|month)\b|\b\d+(?:\.\d+)?\s+(?:business\s+|working\s+)?(?:days?|weeks?|hours?|hrs?|months?)\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\b(?:by|on)\s+(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\.?\b|\b(?:tomorrow|today|tonight|eod|eow)\b)/gi;

  var NEGATED_MONEY_RE = /(?:\b(?:no|without|zero|not\s+(?:paying|offering|doing)|(?:can'?t|won'?t|don'?t|doesn'?t|never)\s+(?:do|pay|offer))\s+(?:a\s+|any\s+)?(?:budget|deposits?(?:\s+upfront)?|retainers?|upfront(?:\s+(?:payments?|deposits?))?|milestones?|flat\s+fee|fixed\s+price|hourly\s+rate)\b|(?:预算|报价)\s*(?:tbd|tba|先不谈|待定|暂定|未定|暂不确定|不确定|还没定|之后再?说|后面再?谈|再说|另议)|(?:不谈|没有|无|不给|不付|无需|免)(?:预算|定金|预付))/gi;

  var MONEY_RE = /(?:¥|￥|元|块钱|预算|报价|定金|尾款|预付|先付|结款|一口价|\d+\s*(?:元|块|万)|[$€£]\s?[1-9]\d*|\b[1-9]\d*(?:[,.]\d+)?k?\s*(?:usd|eur|gbp|rmb|cny|dollars?)\b|\b(?:deposit|retainer|upfront|milestone|flat\s+fee|fixed\s+price|hourly\s+rate|net\s*\d+)\b|\bbudget\s*(?:is|of|:|=)\s*(?:[$€£])?\s?[1-9]\d*)/i;

  var NEGATED_REVISION_RE = /\b(?:no|without(?:\s+a)?)\s+revision\s+(?:cap|limits?)\b/gi;

  var REVISION_RE = /(?:改(?:\d+|几|两|三)次|修改(?:\d+|几)次|改稿|免费改|包改|\b(?:\d+|one|two|three|four|five)\s+(?:rounds?\s+of\s+)?(?:revisions?|edits?|changes?)\b|\brevision\s+(?:cap|limit|rounds?)\b|\b(?:includes?|including|up\s+to)\s+(?:\d+|one|two|three|four|five)\s+(?:rounds?|revisions?|edits?)\b)/i;

  function toSafeString(input) {
    if (typeof input === "string") return input;
    if (input instanceof String) return input.valueOf();
    return "";
  }

  function detectLanguage(text) {
    var zhMatches = text.match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/g);
    var enMatches = text.match(/[A-Za-z]/g);
    var zhCount = zhMatches ? zhMatches.length : 0;
    var enCount = enMatches ? enMatches.length : 0;
    if (zhCount === 0 && enCount === 0) return "unknown";
    if (zhCount === 0) return "en";
    if (enCount === 0) return "zh";
    var enWordMatches = text.match(/[A-Za-z]{2,}/g);
    var enWords = enWordMatches ? enWordMatches.length : 0;
    if (enWords <= 1 && zhCount >= 6 && enCount <= 6) return "zh";
    return "mixed";
  }

  function clipDeliverable(s) {
    var clean = s.replace(/\s+/g, " ").trim();
    if (clean.length <= MAX_DELIVERABLE_CHARS) return clean;
    var cut = clean.slice(0, MAX_DELIVERABLE_CHARS - 1);
    var lastSpace = cut.lastIndexOf(" ");
    if (lastSpace > MAX_DELIVERABLE_CHARS - 25) {
      cut = cut.slice(0, lastSpace);
    }
    return cut.replace(/[\s,，、；;:：]+$/, "") + "…";
  }

  function splitSentences(text) {
    var str = toSafeString(text);
    if (!str) return [];
    var out = [];
    var start = 0;
    var len = str.length;
    for (var i = 0; i < len; i++) {
      var ch = str.charAt(i);
      var isHardBreak = (
        ch === "\n" || ch === "\r" ||
        ch === "。" || ch === "！" || ch === "？" ||
        ch === "!" || ch === "?" ||
        ch === "；" || ch === ";"
      );
      if (isHardBreak) {
        var seg = str.slice(start, i).trim();
        if (seg) out.push(seg);
        start = i + 1;
        continue;
      }
      if (ch === ".") {
        if ((i > 0 && str.charAt(i - 1) === ".") || (i + 1 < len && str.charAt(i + 1) === ".")) {
          continue;
        }
        var next = i + 1 < len ? str.charAt(i + 1) : "";
        if (next !== "" && !/\s/.test(next)) {
          continue;
        }
        var prefix = str.slice(Math.max(start, i - 12), i);
        if (ABBREV_END_RE.test(prefix) || LIST_NUM_ONLY_RE.test(str.slice(start, i))) {
          continue;
        }
        var sent = str.slice(start, i).trim();
        if (sent) out.push(sent);
        start = i + 1;
      }
    }
    var tail = str.slice(start).trim();
    if (tail) out.push(tail);
    return out;
  }

  function analyze(text) {
    var raw = toSafeString(text);
    var inputLength = raw.length;
    var truncated = inputLength > MAX_INPUT_LENGTH;
    var bounded = truncated ? raw.slice(0, MAX_INPUT_LENGTH) : raw;
    var analyzedLength = bounded.length;
    var trimmed = bounded.trim();
    var isEmpty = !trimmed || !HAS_MEANINGFUL_CHAR_RE.test(trimmed);
    var language = isEmpty ? "unknown" : detectLanguage(bounded);

    var sentences = isEmpty ? [] : splitSentences(bounded);
    var deliverables = [];
    var times = [];
    var flags = [];
    var hasMoney = false;
    var hasRevisionTerms = false;

    if (!isEmpty) {
      var moneyText = bounded.replace(NEGATED_MONEY_RE, " ");
      hasMoney = MONEY_RE.test(moneyText);
      var revisionText = bounded.replace(NEGATED_REVISION_RE, " ");
      hasRevisionTerms = REVISION_RE.test(revisionText);

      var seenDeliverables = Object.create(null);
      var seenTimes = Object.create(null);

      for (var si = 0; si < sentences.length; si++) {
        var s = sentences[si];
        if (
          deliverables.length < MAX_DELIVERABLES &&
          DELIVERABLE_NOUNS.test(s) &&
          (DELIVERABLE_VERBS.test(s) || s.length <= 24)
        ) {
          var clipped = clipDeliverable(s);
          var dKey = clipped.toLowerCase();
          if (clipped && !seenDeliverables[dKey]) {
            seenDeliverables[dKey] = true;
            deliverables.push(clipped);
          }
        }
        if (times.length < MAX_TIMES) {
          TIME_RE.lastIndex = 0;
          var tm = s.match(TIME_RE);
          if (tm) {
            for (var ti = 0; ti < tm.length && times.length < MAX_TIMES; ti++) {
              var t = tm[ti].trim();
              if (!t) continue;
              var tKey = t.toLowerCase();
              if (!seenTimes[tKey]) {
                seenTimes[tKey] = true;
                times.push(t);
              }
            }
          }
        }
      }

      for (var fi = 0; fi < RED_FLAGS.length; fi++) {
        var f = RED_FLAGS[fi];
        var m = f.re.exec(bounded);
        if (m) {
          flags.push({
            label: f.label,
            detail: f.detail,
            weight: f.weight,
            match: m[0].trim()
          });
        }
      }
    }

    var missing = [];
    if (!hasMoney) missing.push("Budget & payment schedule (deposit / final payment)");
    if (!times.length) missing.push("A firm deadline (a date, not \"ASAP\")");
    if (!hasRevisionTerms) missing.push("Revision cap (how many rounds are included)");
    if (!deliverables.length) missing.push("A concrete deliverable list (what exactly is included)");
    missing.push("Source files & formats needed at hand-off");
    if (deliverables.length) missing = missing.slice(0, 5);

    var score = flags.reduce(function (acc, item) { return acc + item.weight; }, 0);
    if (!hasMoney) score += 10;
    if (!hasRevisionTerms) score += 8;
    if (!times.length) score += 6;
    score = Math.min(100, score);
    var level = score >= 55 ? "HIGH" : score >= 30 ? "MEDIUM" : "LOW";

    return {
      deliverables: deliverables,
      times: times,
      flags: flags,
      hasMoney: hasMoney,
      hasRevisionTerms: hasRevisionTerms,
      missing: missing,
      riskScore: score,
      riskLevel: level,
      sentenceCount: sentences.length,
      isEmpty: isEmpty,
      inputLength: inputLength,
      analyzedLength: analyzedLength,
      truncated: truncated,
      maxLength: MAX_INPUT_LENGTH,
      language: language
    };
  }

  function buildScopeSheet(a, rawText) {
    var safe = (a && typeof a === "object") ? a : analyze(rawText);
    var deliverables = Array.isArray(safe.deliverables) ? safe.deliverables : [];
    var times = Array.isArray(safe.times) ? safe.times : [];
    var missing = Array.isArray(safe.missing) ? safe.missing : [];
    var hasRevisionTerms = Boolean(safe.hasRevisionTerms);
    var hasMoney = Boolean(safe.hasMoney);

    return {
      included: deliverables.length ? deliverables.slice() : ["(not specified in the brief — confirm before starting)"],
      notIncluded: ["Extra deliverables not listed above", "Unlimited revisions", "Rush delivery without agreed rush terms", "Source-file hand-off unless agreed"],
      deadline: times.length ? times.join(", ") : "(not specified — confirm)",
      revisions: hasRevisionTerms ? "As mentioned in the brief (confirm the exact number)" : "(not specified — propose a cap, e.g. 2 rounds)",
      payment: hasMoney ? "Mentioned in the brief (confirm deposit % and final-payment trigger)" : "(not specified — do not start before this is agreed)",
      questions: missing.slice()
    };
  }

  function buildReplies(a, sheet) {
    var safeA = (a && typeof a === "object") ? a : analyze("");
    var safeSheet = (sheet && typeof sheet === "object") ? sheet : buildScopeSheet(safeA);
    var included = Array.isArray(safeSheet.included) && safeSheet.included.length
      ? safeSheet.included
      : ["(not specified in the brief — confirm before starting)"];
    var missing = Array.isArray(safeA.missing)
      ? safeA.missing
      : (Array.isArray(safeSheet.questions) ? safeSheet.questions : []);
    var deadline = typeof safeSheet.deadline === "string" && safeSheet.deadline
      ? safeSheet.deadline
      : "(not specified — confirm)";
    var revisions = typeof safeSheet.revisions === "string" && safeSheet.revisions
      ? safeSheet.revisions
      : "(not specified — propose a cap, e.g. 2 rounds)";

    var items = included.slice(0, 4).join("; ");
    var qs = missing.length
      ? missing.slice(0, 3).map(function (q, i) { return (i + 1) + ". " + q; }).join("\n")
      : "1. Confirm deliverables, timeline, and payment terms";
    var shortNeed = missing.length
      ? missing.slice(0, 2).join(" + ")
      : "confirmation of scope and terms";

    return {
      firm: "Thanks for laying this out! Before I start, let me lock the scope so neither of us gets a surprise later.\nIncluded: " + items + ".\nDeadline I heard: " + deadline + ". Revisions: " + revisions + ".\nA few things I still need from you:\n" + qs + "\nOnce you confirm these, I'll start right away — and anything outside this list we can quote separately. Fair?",
      warm: "This sounds fun, I'd love to do it! So I can plan my schedule properly, could we quickly confirm the details?\nWhat I'm taking on: " + items + ".\nStill fuzzy for me:\n" + qs + "\nSend those over whenever you have a moment and I'll get going. Thank you!",
      short: "Got it! Quick scope check before I start — included: " + items + ". Still need: " + shortNeed + ". Confirm and I start today."
    };
  }

  function formatScopeSheetText(sheet, analysis) {
    var hasSheet = Boolean(sheet && typeof sheet === "object" && !Array.isArray(sheet));
    var fallback = buildScopeSheet(analysis);

    function cleanLine(val) {
      var str = typeof val === "string"
        ? val
        : (val instanceof String ? val.valueOf() : "");
      return str.replace(/\r?\n+/g, " ").trim();
    }

    function pickList(candidate, defaultList) {
      if (Array.isArray(candidate)) {
        var cleaned = [];
        for (var i = 0; i < candidate.length; i++) {
          var item = cleanLine(candidate[i]);
          if (item) cleaned.push(item);
        }
        if (cleaned.length) return cleaned;
      }
      return defaultList;
    }

    function pickText(candidate, defaultText) {
      var cleaned = cleanLine(candidate);
      return cleaned || defaultText;
    }

    var included = pickList(hasSheet ? sheet.included : null, fallback.included);
    var notIncluded = pickList(hasSheet ? sheet.notIncluded : null, fallback.notIncluded);
    var deadline = pickText(hasSheet ? sheet.deadline : null, fallback.deadline);
    var revisions = pickText(hasSheet ? sheet.revisions : null, fallback.revisions);
    var payment = pickText(hasSheet ? sheet.payment : null, fallback.payment);
    var questions = pickList(hasSheet ? sheet.questions : null, fallback.questions);

    var lines = [
      "Scope Confirmation Sheet",
      "",
      "Included:"
    ];
    for (var i = 0; i < included.length; i++) {
      lines.push("- " + included[i]);
    }
    lines.push("");
    lines.push("Explicitly Not Included:");
    for (var j = 0; j < notIncluded.length; j++) {
      lines.push("- " + notIncluded[j]);
    }
    lines.push("");
    lines.push("Deadline: " + deadline);
    lines.push("Revisions: " + revisions);
    lines.push("Payment: " + payment);
    lines.push("");
    lines.push("Questions to Confirm Before Starting:");
    for (var k = 0; k < questions.length; k++) {
      lines.push((k + 1) + ". " + questions[k]);
    }

    return lines.join("\n");
  }

  var api = {
    MAX_INPUT_LENGTH: MAX_INPUT_LENGTH,
    analyze: analyze,
    buildScopeSheet: buildScopeSheet,
    buildReplies: buildReplies,
    formatScopeSheetText: formatScopeSheetText,
    RED_FLAGS: RED_FLAGS
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.ScopeShield = api;
})(typeof window !== "undefined" ? window : globalThis);

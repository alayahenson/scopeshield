/* Node unit tests for ScopeShield logic.
 * Zero external dependencies — uses only Node's built-in assert module.
 * Run: node test.js
 */
"use strict";

const assert = require("assert");
const S = require("./logic.js");

let totalTests = 0;
let passedTests = 0;
const failures = [];

function section(title) {
  console.log("\n=== " + title + " ===");
}

function test(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log("  [PASS] " + name);
  } catch (err) {
    failures.push({ name, err });
    console.log("  [FAIL] " + name);
    console.log("         " + (err && err.message ? err.message : String(err)));
  }
}

function findFlag(analysis, label) {
  return analysis.flags.find((f) => f.label === label);
}

// Sacred baseline inputs & results captured for verbatim stdout reporting
const TOXIC_SAMPLE =
  "帮我设计一个logo，很简单随便做做，先做出来看看再说钱，顺便再加一个海报，改到满意为止，越快越好，什么都行你看着办";
const SAMPLE_2 =
  "请你剪一个宣传视频，预算先不谈，做完再说。片子里要加动画，还要配音，另外再剪一个15秒的竖版一起做了吧，要跟这个参考片一模一样，今天就要，很急";
const CLEAN_SAMPLE =
  "想请你剪一个产品短片，预算 ¥3000，先付 50% 定金，下周五交片，包含改2次，源文件最后一起给";

const baselineToxic = S.analyze(TOXIC_SAMPLE);
const baselineClean = S.analyze(CLEAN_SAMPLE);

// ============================================================================
// 1. Sacred Baseline & Built-in Sample Regression Assertions
// ============================================================================
section("1. Sacred Baselines & Built-in Samples");

test("Toxic baseline brief (Sample 1) hits 100/100 HIGH with exact 6 flags", () => {
  const expectedLabels = [
    "Unlimited revisions implied",
    "Effort downplayed",
    "Payment deferred / vague",
    "Scope quietly expanding",
    "Rush without rush terms",
    "No decision criteria"
  ];
  assert.strictEqual(baselineToxic.riskScore, 100);
  assert.strictEqual(baselineToxic.riskLevel, "HIGH");
  assert.strictEqual(baselineToxic.flags.length, 6);
  assert.deepStrictEqual(
    baselineToxic.flags.map((f) => f.label),
    expectedLabels
  );
  assert.strictEqual(baselineToxic.hasMoney, false);
  assert.strictEqual(baselineToxic.hasRevisionTerms, false);
  assert.ok(baselineToxic.deliverables.length >= 1, "deliverables should be extracted");
  assert.ok(
    baselineToxic.missing.some((m) => /Budget/i.test(m)),
    "missing list should include Budget"
  );
  assert.strictEqual(baselineToxic.isEmpty, false);
  assert.strictEqual(baselineToxic.truncated, false);
  assert.strictEqual(baselineToxic.language, "zh");
  baselineToxic.flags.forEach((f) => {
    assert.ok(typeof f.match === "string" && f.match.length > 0, "flag.match non-empty for " + f.label);
    assert.ok(typeof f.detail === "string" && f.detail.length > 0, "flag.detail non-empty for " + f.label);
    assert.ok(typeof f.weight === "number" && f.weight > 0, "flag.weight positive for " + f.label);
  });
});

test("Clean baseline brief (Sample 3) hits 0/100 LOW with 下周五 deadline", () => {
  assert.strictEqual(baselineClean.riskScore, 0);
  assert.strictEqual(baselineClean.riskLevel, "LOW");
  assert.strictEqual(baselineClean.flags.length, 0);
  assert.strictEqual(baselineClean.hasMoney, true);
  assert.strictEqual(baselineClean.hasRevisionTerms, true);
  assert.ok(baselineClean.times.includes("下周五"), "times should include 下周五");
  assert.strictEqual(baselineClean.times.length, 1);
  assert.ok(baselineClean.deliverables.length >= 1, "deliverables should be extracted");
  assert.strictEqual(baselineClean.isEmpty, false);
  assert.strictEqual(baselineClean.truncated, false);
  assert.strictEqual(baselineClean.language, "zh");
});

test("Built-in Sample 2 (video scope-creep brief) regression", () => {
  const a = S.analyze(SAMPLE_2);
  assert.strictEqual(a.isEmpty, false);
  assert.strictEqual(a.language, "zh");
  assert.strictEqual(a.hasMoney, false, "negated '预算先不谈' must not count as money");
  assert.strictEqual(a.hasRevisionTerms, false);
  assert.strictEqual(a.sentenceCount, 2);
  assert.strictEqual(a.deliverables.length, 2);
  assert.ok(a.times.includes("今天"), "times should include 今天");
  assert.deepStrictEqual(
    a.flags.map((f) => f.label),
    ["Scope quietly expanding", "Rush without rush terms"]
  );
  assert.strictEqual(a.riskScore, 42);
  assert.strictEqual(a.riskLevel, "MEDIUM");
  assert.ok(a.missing.some((m) => /Budget/i.test(m)), "missing list should include Budget");
  assert.ok(a.missing.some((m) => /Revision cap/i.test(m)), "missing list should include Revision cap");
});

// ============================================================================
// 2. Complete Red-Flag Rule Matrix (All 8 rules in S.RED_FLAGS)
// ============================================================================
section("2. Complete Red-Flag Rule Matrix (All 8 Rules)");

const RULE_MATRIX = [
  {
    label: "Unlimited revisions implied",
    weight: 22,
    positiveZH: [
      {
        desc: "ZH 改到满意为止",
        text: "请帮我设计海报，需要改到满意为止，预算 ¥2000，下周五交付。"
      },
      {
        desc: "ZH 无限改",
        text: "帮我设计品牌标志，要求无限改直到确认，预算 ¥3000，周五交付。"
      }
    ],
    positiveEN: [
      {
        desc: "EN unlimited revisions until I'm happy",
        text: "Please design a landing page with unlimited revisions until I'm happy. Budget is $1500, due Friday."
      },
      {
        desc: "EN as many edits as needed",
        text: "Create a brand logo with as many edits as needed. Budget is $1200, due May 20."
      }
    ],
    negative: [
      {
        desc: "EN 2 rounds of revisions trap",
        text: "Please design a brand logo. Budget is $1500, due Friday, includes 2 rounds of revisions."
      },
      {
        desc: "ZH 明确改2次",
        text: "请帮我设计一张活动海报，预算 ¥2000，包含改2次，下周五交稿。"
      }
    ]
  },
  {
    label: "Effort downplayed",
    weight: 12,
    positiveZH: [
      {
        desc: "ZH 很简单随便做做",
        text: "帮我画一张名片，很简单，随便做做就行，预算 ¥800，周五交稿，包含改2次。"
      },
      {
        desc: "ZH 五分钟很快的",
        text: "帮我修个封面图，五分钟很快的，预算 ¥500，下周三交付，包含改2次。"
      }
    ],
    positiveEN: [
      {
        desc: "EN it's super easy / whip up a quick logo",
        text: "Can you whip up a quick logo? It's super easy and should only take 10 minutes. Budget is $500, due Friday, 2 rounds of revisions."
      },
      {
        desc: "EN piece of cake",
        text: "Design a poster for our event — piece of cake for a pro. Budget is $600, due Friday, 2 rounds of revisions."
      }
    ],
    negative: [
      {
        desc: "EN clean simple layout + 5-minute video false-positive traps",
        text: "Please design a clean simple layout for our 5-minute video intro. Budget is $1800, 2 rounds of revisions, due Friday."
      },
      {
        desc: "ZH 极简风格3分钟产品视频",
        text: "请帮我剪辑一个极简风格的3分钟产品视频，预算 ¥3000，包含改2次，下周五交片。"
      }
    ]
  },
  {
    label: "Payment deferred / vague",
    weight: 20,
    positiveZH: [
      {
        desc: "ZH 先做出来看看再说钱",
        text: "帮我做一个网站首页，先做出来看看，满意了后面再谈钱，周五交付，含改2次。"
      },
      {
        desc: "ZH 钱不是问题 / 先干着",
        text: "帮我拍一条宣传短片，先干着，钱不是问题，下周四交片，含改2次。"
      }
    ],
    positiveEN: [
      {
        desc: "EN pay later once we launch / budget is TBD",
        text: "Build a landing page now and we will pay later once we launch. Budget is TBD, due Friday, 2 rounds of revisions."
      },
      {
        desc: "EN spec work / no upfront payment",
        text: "We need spec work with no upfront payment before signing a contract. Due Friday, 2 rounds of revisions."
      }
    ],
    negative: [
      {
        desc: "EN 50% deposit upfront and 50% on delivery",
        text: "Please design a landing page. Budget is $2500 with 50% deposit upfront and 50% on delivery. Includes 2 rounds of revisions, due next Friday."
      },
      {
        desc: "ZH 明确先付50%定金与尾款",
        text: "请设计品牌海报，预算 ¥4000，先付 50% 定金，验收付尾款，包含改2次，下周五交稿。"
      }
    ]
  },
  {
    label: "Scope quietly expanding",
    weight: 14,
    positiveZH: [
      {
        desc: "ZH 顺便再加一个海报",
        text: "帮我设计一个官网封面，顺便再加一个海报，预算 ¥2000，包含改2次，下周五交付。"
      },
      {
        desc: "ZH 另外再 / 一起做了吧",
        text: "帮我剪一条主视频，另外再加一个竖版一起做了吧，预算 ¥3000，包含改2次，周五交付。"
      }
    ],
    positiveEN: [
      {
        desc: "EN while you're at it throw in a poster as a freebie",
        text: "Design a brand logo, and while you're at it throw in a poster as a freebie. Budget is $1500, 2 rounds of revisions, due Friday."
      },
      {
        desc: "EN at no extra cost / for the same price",
        text: "Build our landing page and add an extra banner at no extra cost for the same price. Budget is $2000, 2 rounds of revisions, due Friday."
      }
    ],
    negative: [
      {
        desc: "EN itemized multi-deliverable quote",
        text: "We need two separately quoted deliverables: 1 logo ($1000) and 1 poster ($500). Includes 2 rounds of revisions, due Friday."
      },
      {
        desc: "ZH 明确分项报价",
        text: "本次项目明确包含两项交付：官网首页与活动海报，分项报价 ¥6000，包含改2次，下周五交付。"
      }
    ]
  },
  {
    label: "Exposure instead of pay",
    weight: 20,
    positiveZH: [
      {
        desc: "ZH 免费合作拿曝光换",
        text: "帮我们拍一条宣传短片，免费合作，拿曝光换，下周五交片，包含改2次。"
      },
      {
        desc: "ZH 白嫖 / 不给钱",
        text: "帮我写一套活动文案，不给钱但给你署名推广，周五交付，包含改2次。"
      }
    ],
    positiveEN: [
      {
        desc: "EN for exposure / great for your portfolio",
        text: "Create our brand logo for exposure — great for your portfolio and a shout-out on Instagram. Due Friday, 2 rounds of revisions."
      },
      {
        desc: "EN unpaid work / pro bono",
        text: "Looking for a designer to design our website pro bono as unpaid work. Due May 20, 2 rounds of revisions."
      }
    ],
    negative: [
      {
        desc: "EN camera exposure false-positive trap",
        text: "Please edit our wedding photos to fix camera exposure and white balance. Budget is $800, 2 rounds of revisions, due Friday."
      },
      {
        desc: "ZH 照片曝光调整误报测试",
        text: "请帮我精修这组产品照片，调整曝光与色彩平衡，预算 ¥1200，包含改2次，下周五交付。"
      }
    ]
  },
  {
    label: "Rush without rush terms",
    weight: 10,
    positiveZH: [
      {
        desc: "ZH 越快越好今天就要",
        text: "请帮我设计活动主图，越快越好，今天就要，预算 ¥1500，包含改2次。"
      },
      {
        desc: "ZH 马上要 / 通宵",
        text: "请剪一条发布会视频，马上要，麻烦通宵赶出来，预算 ¥3000，包含改2次。"
      }
    ],
    positiveEN: [
      {
        desc: "EN need it ASAP / by tonight",
        text: "We need this landing page redesigned ASAP and delivered by tonight. Budget is $1500, 2 rounds of revisions."
      },
      {
        desc: "EN rush job / no rush fee",
        text: "This is a rush job with a super tight deadline and no rush fee. Budget is $1200, 2 rounds of revisions, due Friday."
      }
    ],
    negative: [
      {
        desc: "EN due Friday standard turnaround trap",
        text: "Please design a pitch deck, due Friday, with a standard 5-day turnaround. Budget is $1500, includes 2 rounds of revisions."
      },
      {
        desc: "ZH 下周五正常排期交付",
        text: "请帮我设计一张活动海报，下周五正常交稿，预算 ¥1500，包含改2次。"
      }
    ]
  },
  {
    label: "Copy-a-reference request",
    weight: 12,
    positiveZH: [
      {
        desc: "ZH 跟这个一模一样 / 照着这个做",
        text: "帮我做一个官网网页，要跟这个一模一样，照着这个做，预算 ¥5000，包含改2次，下周五交付。"
      },
      {
        desc: "ZH 抄一下 / 1:1",
        text: "帮我仿一个竞品海报，1:1 复刻排版，预算 ¥1200，包含改2次，周五交付。"
      }
    ],
    positiveEN: [
      {
        desc: "EN exact copy / clone their website",
        text: "Build our landing page as an exact copy and clone their website 1-to-1. Budget is $2000, 2 rounds of revisions, due Friday."
      },
      {
        desc: "EN make it look identical to this reference",
        text: "Design a logo and make it look identical to this reference. Budget is $1000, 2 rounds of revisions, due Friday."
      }
    ],
    negative: [
      {
        desc: "EN ad copy false-positive trap",
        text: "Please write ad copy and design an original website inspired by editorial typography. Budget is $2500, 2 rounds of revisions, due May 20."
      },
      {
        desc: "ZH 原创设计非抄袭",
        text: "参考行业排版趋势，请为我们原创设计品牌海报，预算 ¥2000，包含改2次，下周三交付。"
      }
    ]
  },
  {
    label: "No decision criteria",
    weight: 10,
    positiveZH: [
      {
        desc: "ZH 什么都行你看着办",
        text: "帮我设计一个品牌 logo，什么都行，你看着办，预算 ¥2000，包含改2次，下周五交稿。"
      },
      {
        desc: "ZH 随便无所谓",
        text: "帮我写一篇推广文章，风格无所谓都行，预算 ¥1000，包含改2次，周五交付。"
      }
    ],
    positiveEN: [
      {
        desc: "EN whatever you think / surprise me / know it when I see it",
        text: "Design a poster for our launch — whatever you think is fine, surprise me, I'll know it when I see it. Budget is $1200, 2 rounds of revisions, due Friday."
      },
      {
        desc: "EN up to you / no specific requirements",
        text: "Create a brand logo, totally up to you with no specific requirements. Budget is $1000, 2 rounds of revisions, due Friday."
      }
    ],
    negative: [
      {
        desc: "EN explicit brand guidelines & criteria",
        text: "Please design a brand logo following our attached guidelines: navy palette, geometric mark, SVG + PNG deliverables. Budget is $1800, 2 rounds of revisions, due Friday."
      },
      {
        desc: "ZH 明确品牌设计规范与交付标准",
        text: "请按品牌规范设计主视觉海报：主色深蓝、1080x1920 竖版、交付分层文件，预算 ¥2500，包含改2次，下周五交稿。"
      }
    ]
  }
];

const coveredPosZH = new Set();
const coveredPosEN = new Set();
const coveredNeg = new Set();

RULE_MATRIX.forEach((entry) => {
  test("Rule [" + entry.label + "] — ZH positive triggers", () => {
    assert.ok(entry.positiveZH.length >= 1, "at least one ZH positive case required");
    entry.positiveZH.forEach((c) => {
      const a = S.analyze(c.text);
      const hit = findFlag(a, entry.label);
      assert.ok(hit, "expected flag '" + entry.label + "' for (" + c.desc + ")");
      assert.strictEqual(hit.weight, entry.weight, "weight mismatch for " + entry.label);
      assert.ok(
        typeof hit.match === "string" && hit.match.length > 0,
        "non-empty match required for (" + c.desc + ")"
      );
      assert.ok(
        typeof hit.detail === "string" && hit.detail.length > 0,
        "non-empty detail required for (" + c.desc + ")"
      );
    });
    coveredPosZH.add(entry.label);
  });

  test("Rule [" + entry.label + "] — EN positive triggers", () => {
    assert.ok(entry.positiveEN.length >= 1, "at least one EN positive case required");
    entry.positiveEN.forEach((c) => {
      const a = S.analyze(c.text);
      const hit = findFlag(a, entry.label);
      assert.ok(hit, "expected flag '" + entry.label + "' for (" + c.desc + ")");
      assert.strictEqual(hit.weight, entry.weight, "weight mismatch for " + entry.label);
      assert.ok(
        typeof hit.match === "string" && hit.match.length > 0,
        "non-empty match required for (" + c.desc + ")"
      );
      assert.ok(
        typeof hit.detail === "string" && hit.detail.length > 0,
        "non-empty detail required for (" + c.desc + ")"
      );
    });
    coveredPosEN.add(entry.label);
  });

  test("Rule [" + entry.label + "] — negative / false-positive traps", () => {
    assert.ok(entry.negative.length >= 1, "at least one negative case required");
    entry.negative.forEach((c) => {
      const a = S.analyze(c.text);
      const hit = findFlag(a, entry.label);
      assert.strictEqual(
        hit,
        undefined,
        "unexpected flag '" + entry.label + "' matched '" + (hit && hit.match) + "' for (" + c.desc + ")"
      );
      assert.strictEqual(
        a.flags.length,
        0,
        "clean false-positive trap (" + c.desc + ") should trigger 0 flags, got: " +
          a.flags.map((f) => f.label + " (" + f.match + ")").join(", ")
      );
    });
    coveredNeg.add(entry.label);
  });
});

test("Programmatic completeness: 100% of S.RED_FLAGS covered by ZH+, EN+, and negative tests", () => {
  assert.ok(Array.isArray(S.RED_FLAGS), "S.RED_FLAGS must be an array");
  assert.strictEqual(S.RED_FLAGS.length, 8, "expected 8 rules in S.RED_FLAGS");
  const ruleLabels = S.RED_FLAGS.map((r) => r.label);
  const labelSet = new Set(ruleLabels);
  assert.strictEqual(labelSet.size, S.RED_FLAGS.length, "rule labels must be unique");

  S.RED_FLAGS.forEach((r) => {
    assert.ok(coveredPosZH.has(r.label), "missing ZH positive coverage for: " + r.label);
    assert.ok(coveredPosEN.has(r.label), "missing EN positive coverage for: " + r.label);
    assert.ok(coveredNeg.has(r.label), "missing negative coverage for: " + r.label);
  });

  coveredPosZH.forEach((l) => assert.ok(labelSet.has(l), "unknown label in coveredPosZH: " + l));
  coveredPosEN.forEach((l) => assert.ok(labelSet.has(l), "unknown label in coveredPosEN: " + l));
  coveredNeg.forEach((l) => assert.ok(labelSet.has(l), "unknown label in coveredNeg: " + l));
});

// ============================================================================
// 3. Boundary & Robustness Cases
// ============================================================================
section("3. Boundary & Robustness Cases");

test("Empty, whitespace, punctuation-only, null, undefined, and non-string inputs", () => {
  const emptyCases = [
    ["empty string", ""],
    ["spaces and newlines", "   \t\n\r  "],
    ["punctuation-only", "!!!...？？？---，。；：、()[]{}<>"],
    ["null", null],
    ["undefined", undefined],
    ["number 12345", 12345],
    ["plain object {}", {}],
    ["array []", []],
    ["boolean true", true]
  ];

  emptyCases.forEach(([label, input]) => {
    const a = S.analyze(input);
    assert.strictEqual(a.isEmpty, true, label + " should be isEmpty === true");
    assert.ok(a.riskScore >= 0, label + " riskScore >= 0");
    assert.strictEqual(a.riskScore, 24, label + " empty brief missing-terms score should be 24");
    assert.strictEqual(a.riskLevel, "LOW", label + " riskLevel should be LOW");
    assert.strictEqual(a.flags.length, 0, label + " flags should be empty");
    assert.strictEqual(a.deliverables.length, 0, label + " deliverables should be empty");
    assert.strictEqual(a.times.length, 0, label + " times should be empty");
    assert.ok(a.missing.length >= 3, label + " missing.length >= 3");
    assert.strictEqual(a.language, "unknown", label + " language should be unknown");
    assert.strictEqual(a.sentenceCount, 0, label + " sentenceCount should be 0");
  });

  // Boxed String object should still be coerced and analyzed cleanly
  const boxed = S.analyze(new String("Design a logo, budget $1200, due Friday, 2 rounds of revisions."));
  assert.strictEqual(boxed.isEmpty, false);
  assert.strictEqual(boxed.riskScore, 0);
  assert.strictEqual(boxed.riskLevel, "LOW");
});

test("Ultra-long inputs: 25,000-char repeated brief + 15,000-char unbroken ReDoS probes (< 500ms)", () => {
  // Build 25,000+ char brief with >12 unique deliverable sentences and >8 unique dates
  const baseSentences = [
    "1. Design a brand logo by Jan 10.",
    "2. Create a launch poster by Jan 11.",
    "3. Build a landing page by Jan 12.",
    "4. Edit a promo video by Jan 13.",
    "5. Write product copy by Jan 14.",
    "6. Illustrate hero graphics by Jan 15.",
    "7. Develop a mobile site by Jan 16.",
    "8. Produce a pitch deck by Jan 17.",
    "9. Design social banners by Jan 18.",
    "10. Create email thumbnails by Jan 19.",
    "11. Build wireframes by Jan 20.",
    "12. Design packaging by Jan 21.",
    "13. Edit short reels by Jan 22.",
    "14. Draft blog articles by Jan 23.",
    "Also unlimited revisions until I'm happy, pay later, need it ASAP, whatever you think."
  ];
  const block = baseSentences.join(" ") + "\n";
  const repeatedBrief = block.repeat(Math.ceil(25500 / block.length));
  assert.ok(repeatedBrief.length >= 25000, "repeatedBrief must be >= 25,000 chars");

  const unbrokenProbe = "a".repeat(15000);
  const redosProbes = [
    "revise ".repeat(2200),
    "very ".repeat(3000) + "simple",
    "pay ".repeat(3800) + "something",
    "Design a logo " + "x".repeat(15000)
  ];

  const t0 = Date.now();
  const rLong = S.analyze(repeatedBrief);
  const rUnbroken = S.analyze(unbrokenProbe);
  const rAdversarial = redosProbes.map((p) => S.analyze(p));
  const elapsedMs = Date.now() - t0;

  assert.strictEqual(rLong.truncated, true);
  assert.strictEqual(rLong.inputLength, repeatedBrief.length);
  assert.strictEqual(rLong.analyzedLength, S.MAX_INPUT_LENGTH);
  assert.strictEqual(rLong.maxLength, S.MAX_INPUT_LENGTH);
  assert.ok(rLong.times.length > 0 && rLong.times.length <= 8, "times capped at <= 8, got " + rLong.times.length);
  assert.ok(
    rLong.deliverables.length > 0 && rLong.deliverables.length <= 12,
    "deliverables capped at <= 12, got " + rLong.deliverables.length
  );
  rLong.deliverables.forEach((d) => {
    assert.ok(d.length <= 160, "deliverable snippet must be <= 160 chars, got " + d.length);
  });

  assert.strictEqual(rUnbroken.truncated, true);
  assert.strictEqual(rUnbroken.inputLength, 15000);
  assert.strictEqual(rUnbroken.analyzedLength, S.MAX_INPUT_LENGTH);
  assert.ok(rUnbroken.times.length <= 8);
  assert.ok(rUnbroken.deliverables.length <= 12);
  rUnbroken.deliverables.forEach((d) => assert.ok(d.length <= 160));

  rAdversarial.forEach((res, idx) => {
    assert.strictEqual(res.truncated, true, "adversarial probe #" + idx + " should truncate");
    assert.strictEqual(res.analyzedLength, S.MAX_INPUT_LENGTH);
    assert.ok(res.times.length <= 8);
    assert.ok(res.deliverables.length <= 12);
    res.deliverables.forEach((d) => assert.ok(d.length <= 160));
  });

  assert.ok(elapsedMs < 500, "ultra-long & ReDoS suite must complete in < 500ms, took " + elapsedMs + "ms");
});

test("Exact MAX_INPUT_LENGTH truncation boundary and deliverable snippet clipping (<= 160 chars)", () => {
  const exactMax = "a".repeat(S.MAX_INPUT_LENGTH);
  const oneOver = "a".repeat(S.MAX_INPUT_LENGTH + 1);
  const aExact = S.analyze(exactMax);
  const aOver = S.analyze(oneOver);

  assert.strictEqual(aExact.truncated, false);
  assert.strictEqual(aExact.analyzedLength, S.MAX_INPUT_LENGTH);
  assert.strictEqual(aOver.truncated, true);
  assert.strictEqual(aOver.inputLength, S.MAX_INPUT_LENGTH + 1);
  assert.strictEqual(aOver.analyzedLength, S.MAX_INPUT_LENGTH);

  const longSentence =
    "Please design a comprehensive responsive website and brand logo system " +
    "with detailed documentation ".repeat(8) +
    "for our launch.";
  assert.ok(longSentence.length > 200);
  const aClip = S.analyze(longSentence);
  assert.strictEqual(aClip.deliverables.length, 1);
  assert.ok(aClip.deliverables[0].length <= 160, "clipped deliverable must be <= 160 chars");
  assert.ok(aClip.deliverables[0].endsWith("…"), "clipped deliverable should end with ellipsis");
});

test("HTML / XSS special characters handled cleanly without throwing", () => {
  const xssClean =
    '<script>alert(1)</script> & "quotes" \'single\' — please design a logo, budget $1000, due Friday, 2 rounds of revisions.';
  const xssToxic =
    '<img src=x onerror=alert(1)> <script>alert(1)</script> & "quotes" \'single\' — design a logo, unlimited revisions, pay later, ASAP, whatever you think.';

  [xssClean, xssToxic].forEach((input) => {
    const a = S.analyze(input);
    const sheet = S.buildScopeSheet(a, input);
    const replies = S.buildReplies(a, sheet);
    const text = S.formatScopeSheetText(sheet, a);
    assert.strictEqual(a.isEmpty, false);
    assert.ok(sheet.included.length >= 1);
    assert.ok(replies.firm.length > 40);
    assert.ok(text.startsWith("Scope Confirmation Sheet"));
  });

  assert.strictEqual(S.analyze(xssClean).riskScore, 0);
  assert.strictEqual(S.analyze(xssToxic).riskLevel, "HIGH");
});

// ============================================================================
// 4. English & Mixed-Language Briefs + Negation Traps
// ============================================================================
section("4. Pure English, Mixed ZH/EN Briefs & Negation Traps");

test("Pure English toxic brief -> HIGH, language='en', hasMoney=false, ASAP not a firm deadline", () => {
  const enToxic =
    "Please design a quick logo — it's super easy, just whip up a quick draft, no budget right now so we'll pay later once we launch. " +
    "While you're at it throw in a poster as a freebie, unlimited revisions until I'm happy, need it ASAP, whatever you think is fine.";
  const a = S.analyze(enToxic);
  assert.strictEqual(a.riskLevel, "HIGH");
  assert.ok(a.riskScore >= 55, "expected HIGH score >= 55, got " + a.riskScore);
  assert.strictEqual(a.language, "en");
  assert.strictEqual(a.hasMoney, false);
  assert.strictEqual(a.hasRevisionTerms, false);
  assert.strictEqual(a.times.length, 0, "ASAP must NOT be parsed as a firm deadline");
  assert.ok(a.deliverables.length >= 1, "expected at least 1 extracted deliverable");
  assert.ok(a.flags.length >= 5, "expected >= 5 flags, got " + a.flags.length);
  assert.ok(a.missing.some((m) => /firm deadline/i.test(m)), "missing should ask for firm deadline");
});

test("Pure English clean brief -> 0/100 LOW, language='en'", () => {
  const enClean =
    "Please design a landing page for our launch. Budget is $2500 with 50% deposit upfront, due May 20, includes 2 rounds of revisions.";
  const a = S.analyze(enClean);
  assert.strictEqual(a.riskScore, 0);
  assert.strictEqual(a.riskLevel, "LOW");
  assert.strictEqual(a.flags.length, 0);
  assert.strictEqual(a.language, "en");
  assert.strictEqual(a.hasMoney, true);
  assert.strictEqual(a.hasRevisionTerms, true);
  assert.ok(a.times.includes("May 20"), "expected May 20 deadline");
  assert.ok(a.deliverables.length >= 1);
});

test("Pure English medium-risk brief -> MEDIUM, language='en'", () => {
  const enMedium =
    "Please design a website banner for our campaign. Budget is $800, due next Friday, includes 2 rounds of revisions. " +
    "We need unlimited revisions until I'm happy and while you're at it throw in a poster.";
  const a = S.analyze(enMedium);
  assert.strictEqual(a.language, "en");
  assert.strictEqual(a.riskScore, 36);
  assert.strictEqual(a.riskLevel, "MEDIUM");
  assert.strictEqual(a.flags.length, 2);
});

test("Negated-money traps ('no budget', 'budget TBD', 'no upfront', ZH negated) -> hasMoney === false", () => {
  const cases = [
    ["EN no budget", "Please design a logo. We have no budget for this right now, due Friday, 2 rounds of revisions."],
    ["EN budget TBD", "Please design a website. Budget TBD, due Friday, 2 rounds of revisions."],
    ["EN zero upfront / can't pay deposit", "Build a landing page with zero upfront payment — we can't pay a deposit. Due Friday, 2 rounds of revisions."],
    ["ZH 预算先不谈 / 没有定金", "帮我做一个海报，预算先不谈，没有定金，下周五交稿，包含改2次。"],
    ["ZH 预算待定", "帮我设计封面图，预算待定，下周五交付，包含改2次。"]
  ];
  cases.forEach(([desc, text]) => {
    const a = S.analyze(text);
    assert.strictEqual(a.hasMoney, false, desc + " must yield hasMoney === false");
    assert.ok(a.missing.some((m) => /Budget/i.test(m)), desc + " must flag Budget in missing");
  });
});

test("Negated-revision traps ('no revision cap', 'without revision limits', 'without a revision cap') -> hasRevisionTerms === false", () => {
  const c1 = S.analyze("Please design a logo with no revision cap. Budget is $1000, due Friday.");
  assert.strictEqual(c1.hasRevisionTerms, false, "'no revision cap' must yield hasRevisionTerms === false");
  assert.ok(findFlag(c1, "Unlimited revisions implied"), "'no revision cap' should trigger Unlimited revisions implied");

  const c2 = S.analyze("Design a poster without revision limits. Budget is $1000, due Friday.");
  assert.strictEqual(c2.hasRevisionTerms, false, "'without revision limits' must yield hasRevisionTerms === false");
  assert.ok(findFlag(c2, "Unlimited revisions implied"), "'without revision limits' should trigger Unlimited revisions implied");

  const c3 = S.analyze("Design a poster without a revision cap. Budget is $1000, due Friday.");
  assert.strictEqual(c3.hasRevisionTerms, false, "'without a revision cap' must yield hasRevisionTerms === false");
  assert.ok(findFlag(c3, "Unlimited revisions implied"), "'without a revision cap' should trigger Unlimited revisions implied");
});

test("Mixed Chinese-English toxic brief -> HIGH, language='mixed'", () => {
  const mixedToxic =
    "帮我设计一个 SaaS landing page 和 brand logo，预算 TBD，先做出来看看再说钱，" +
    "unlimited revisions until I'm happy，越快越好 ASAP，顺便 throw in a poster。";
  const a = S.analyze(mixedToxic);
  assert.strictEqual(a.language, "mixed");
  assert.strictEqual(a.riskLevel, "HIGH");
  assert.ok(a.riskScore >= 55);
  assert.strictEqual(a.hasMoney, false);
  assert.ok(a.flags.length >= 4);
  assert.ok(a.deliverables.length >= 1);
});

test("Mixed Chinese-English clean brief -> 0/100 LOW, language='mixed'", () => {
  const mixedClean =
    "请帮我们设计一套 SaaS landing page 和 brand icon，预算 $2500，先付 50% deposit，下周五交稿，包含 2 rounds of revisions。";
  const a = S.analyze(mixedClean);
  assert.strictEqual(a.language, "mixed");
  assert.strictEqual(a.riskScore, 0);
  assert.strictEqual(a.riskLevel, "LOW");
  assert.strictEqual(a.flags.length, 0);
  assert.strictEqual(a.hasMoney, true);
  assert.strictEqual(a.hasRevisionTerms, true);
  assert.ok(a.times.includes("下周五"));
  assert.ok(a.deliverables.length >= 1);
});

// ============================================================================
// 5. Sentence Splitting, Decimals, Abbreviations & Numbered Items
// ============================================================================
section("5. Sentence Splitting, Decimals, Abbreviations & Numbered Items");

test("Decimals and version strings ($3.5k, 1.5, v2.0) stay intact in a single sentence", () => {
  const text = "Build our v2.0 website for $3.5k in 1.5 weeks.";
  const a = S.analyze(text);
  assert.strictEqual(a.sentenceCount, 1, "decimals/versions must not split sentences");
  assert.strictEqual(a.deliverables.length, 1);
  assert.ok(a.deliverables[0].includes("v2.0"), "v2.0 preserved");
  assert.ok(a.deliverables[0].includes("$3.5k"), "$3.5k preserved");
  assert.ok(a.deliverables[0].includes("1.5"), "1.5 preserved");
  assert.ok(a.times.includes("1.5 weeks"), "times should contain '1.5 weeks', got: " + JSON.stringify(a.times));
  assert.ok(!a.times.includes("5 weeks"), "times must NOT drop integer part into '5 weeks'");
  assert.strictEqual(a.hasMoney, true);
});

test("Abbreviations (e.g., i.e., etc.) do not falsely split sentences", () => {
  const text = "Design marketing assets, e.g. a poster and banner, i.e. social graphics, etc. for launch.";
  const a = S.analyze(text);
  assert.strictEqual(a.sentenceCount, 1, "abbreviations e.g./i.e./etc. must not split sentences");
  assert.strictEqual(a.deliverables.length, 1);
  assert.ok(a.deliverables[0].includes("e.g."), "e.g. preserved");
  assert.ok(a.deliverables[0].includes("i.e."), "i.e. preserved");
});

test("Numbered list items (1. / 2. / 3.) stay attached to deliverable descriptions", () => {
  const text = "1. Design a brand logo\n2. Build a landing page\n3. Edit a promo video";
  const a = S.analyze(text);
  assert.strictEqual(a.sentenceCount, 3);
  assert.strictEqual(a.deliverables.length, 3);
  assert.strictEqual(a.deliverables[0], "1. Design a brand logo");
  assert.strictEqual(a.deliverables[1], "2. Build a landing page");
  assert.strictEqual(a.deliverables[2], "3. Edit a promo video");
});

test("Ellipses (...) stay intact while standard sentence terminators split cleanly", () => {
  const ellipsis = S.analyze("Design a logo... and build a landing page.");
  assert.strictEqual(ellipsis.sentenceCount, 1);

  const multi = S.analyze("Design a logo. Build a website! Budget is $3000? Due Friday; 2 rounds of revisions.");
  assert.strictEqual(multi.sentenceCount, 5);
});

// ============================================================================
// 6. Risk Threshold Boundaries & Score Cap at 100
// ============================================================================
section("6. Risk Threshold Boundaries & Score Cap");

test("Exact threshold transitions: LOW (<30), MEDIUM (30..54), HIGH (>=55), and cap at 100", () => {
  // 0 -> LOW
  const s0 = S.analyze("Design a logo. Budget is $1000, due Friday, 2 rounds of revisions.");
  assert.strictEqual(s0.riskScore, 0);
  assert.strictEqual(s0.riskLevel, "LOW");

  // 28 -> LOW (Exposure +20, missing revision +8 = 28; highest even score < 30)
  const s28 = S.analyze("Design a logo for exposure. Budget is $1000, due Friday.");
  assert.strictEqual(s28.riskScore, 28);
  assert.strictEqual(s28.riskLevel, "LOW");

  // 30 -> MEDIUM (exact lower bound: Payment deferred +20, missing money +10 = 30)
  const s30 = S.analyze("Design a logo, budget TBD so pay later. Due Friday, 2 rounds of revisions.");
  assert.strictEqual(s30.riskScore, 30);
  assert.strictEqual(s30.riskLevel, "MEDIUM");

  // 54 -> MEDIUM (exact upper bound: Payment deferred +20, No criteria +10, missing money+rev+time +24 = 54)
  const s54 = S.analyze("Design a logo. Budget is TBD, we will pay later. Whatever you think is fine.");
  assert.strictEqual(s54.riskScore, 54);
  assert.strictEqual(s54.riskLevel, "MEDIUM");

  // 56 -> HIGH (just above 55: Payment deferred +20, Copy-a-reference +12, missing money+rev+time +24 = 56)
  const s56 = S.analyze("Design a logo. Budget is TBD, we will pay later. Make an exact copy of this design.");
  assert.strictEqual(s56.riskScore, 56);
  assert.strictEqual(s56.riskLevel, "HIGH");

  // All 8 flags (120) + missing terms (24) = raw 144 -> capped strictly at 100 (HIGH)
  const all8 = S.analyze(
    "Can you whip up a quick logo? It's super easy, no budget right now — do it for exposure and pay later once we launch. " +
    "While you're at it throw in a poster, unlimited revisions until I'm happy, need it ASAP, " +
    "make an exact copy of this design, and whatever you think is fine."
  );
  assert.strictEqual(all8.flags.length, 8, "all 8 red flags should fire");
  assert.strictEqual(all8.riskScore, 100, "score must cap at 100");
  assert.strictEqual(all8.riskLevel, "HIGH");
});

// ============================================================================
// 7. Scope Sheet, Replies & Plain-Text Formatter (+ Client-Safety)
// ============================================================================
section("7. Scope Sheet, Replies & Plain-Text Formatter");

test("buildScopeSheet and buildReplies on toxic and clean briefs", () => {
  const toxicSheet = S.buildScopeSheet(baselineToxic, TOXIC_SAMPLE);
  const toxicReplies = S.buildReplies(baselineToxic, toxicSheet);

  assert.ok(toxicSheet.included.length >= 1);
  assert.strictEqual(toxicSheet.notIncluded.length, 4);
  assert.ok(toxicSheet.deadline.startsWith("("), "toxic deadline should be unconfirmed");
  assert.ok(toxicSheet.revisions.startsWith("("), "toxic revisions should be unconfirmed");
  assert.ok(toxicSheet.payment.startsWith("("), "toxic payment should be unconfirmed");
  assert.ok(toxicSheet.questions.length >= 3);

  ["firm", "warm", "short"].forEach((tone) => {
    assert.strictEqual(typeof toxicReplies[tone], "string", tone + " reply must be a string");
    assert.ok(toxicReplies[tone].length > 60, tone + " reply must be substantive (>60 chars)");
  });
  assert.ok(toxicReplies.firm.includes("Included:"));
  assert.ok(toxicReplies.firm.includes("Deadline I heard:"));
  assert.ok(toxicReplies.firm.includes("Revisions:"));
  assert.ok(toxicReplies.warm.includes("What I'm taking on:"));
  assert.ok(toxicReplies.warm.includes("Still fuzzy for me:"));
  assert.ok(toxicReplies.short.includes("included:"));
  assert.ok(toxicReplies.short.includes("Still need:"));

  const cleanSheet = S.buildScopeSheet(baselineClean, CLEAN_SAMPLE);
  const cleanReplies = S.buildReplies(baselineClean, cleanSheet);
  assert.strictEqual(cleanSheet.deadline, "下周五");
  assert.ok(!cleanSheet.revisions.startsWith("("), "clean revisions should be confirmed");
  assert.ok(!cleanSheet.payment.startsWith("("), "clean payment should be confirmed");
  ["firm", "warm", "short"].forEach((tone) => {
    assert.ok(cleanReplies[tone].length > 60, "clean " + tone + " reply generated");
  });
});

test("formatScopeSheetText structure & client-safety (never leaks red-flag labels or risk badges)", () => {
  const toxicSheet = S.buildScopeSheet(baselineToxic, TOXIC_SAMPLE);
  const toxicFormatted = S.formatScopeSheetText(toxicSheet, baselineToxic);
  const toxicReplies = S.buildReplies(baselineToxic, toxicSheet);

  assert.ok(toxicFormatted.startsWith("Scope Confirmation Sheet\n"));
  assert.ok(toxicFormatted.includes("\nIncluded:\n- "));
  assert.ok(toxicFormatted.includes("\nExplicitly Not Included:\n- "));
  assert.ok(toxicFormatted.includes("\nDeadline: "));
  assert.ok(toxicFormatted.includes("\nRevisions: "));
  assert.ok(toxicFormatted.includes("\nPayment: "));
  assert.ok(toxicFormatted.includes("\nQuestions to Confirm Before Starting:\n1. "));

  const cleanSheet = S.buildScopeSheet(baselineClean, CLEAN_SAMPLE);
  const cleanFormatted = S.formatScopeSheetText(cleanSheet, baselineClean);
  assert.ok(cleanFormatted.includes("\nDeadline: 下周五\n"));

  // Also check an all-8-flags brief to verify ZERO red-flag labels leak anywhere client-facing
  const all8Input =
    "Whip up a quick logo, super easy, for exposure, pay later, throw in a poster, " +
    "unlimited revisions until I'm happy, ASAP, exact copy of this design, whatever you think.";
  const all8A = S.analyze(all8Input);
  const all8Sheet = S.buildScopeSheet(all8A, all8Input);
  const all8Formatted = S.formatScopeSheetText(all8Sheet, all8A);

  const clientFacingOutputs = [
    ["toxic formatted sheet", toxicFormatted],
    ["all-8 formatted sheet", all8Formatted],
    ["toxic firm reply", toxicReplies.firm],
    ["toxic warm reply", toxicReplies.warm],
    ["toxic short reply", toxicReplies.short]
  ];

  const forbiddenTokens = S.RED_FLAGS.map((r) => r.label).concat([
    "HIGH RISK",
    "MEDIUM RISK",
    "LOW RISK",
    "Scope risk",
    "red flag"
  ]);

  clientFacingOutputs.forEach(([name, output]) => {
    const lower = output.toLowerCase();
    forbiddenTokens.forEach((tok) => {
      assert.ok(
        !lower.includes(tok.toLowerCase()),
        "client-facing " + name + " must NEVER leak '" + tok + "'"
      );
    });
  });

  // Newline sanitization inside individual sheet values
  const sanitized = S.formatScopeSheetText(
    {
      included: ["Logo\nwith newline", "  "],
      deadline: "Next Friday\r\n"
    },
    baselineClean
  );
  assert.ok(sanitized.includes("- Logo with newline"), "embedded newlines inside items should be flattened");
  assert.ok(sanitized.includes("Deadline: Next Friday\n"), "trailing CRLF in field should be trimmed");
});

test("buildScopeSheet, buildReplies, and formatScopeSheetText are safe on null / undefined / partial inputs", () => {
  const sheetInputs = [null, undefined, {}, { deliverables: ["Logo"] }, { hasMoney: true }];
  sheetInputs.forEach((arg) => {
    const sh = S.buildScopeSheet(arg);
    assert.ok(Array.isArray(sh.included) && sh.included.length >= 1);
    assert.ok(Array.isArray(sh.notIncluded) && sh.notIncluded.length >= 1);
    assert.strictEqual(typeof sh.deadline, "string");
    assert.strictEqual(typeof sh.revisions, "string");
    assert.strictEqual(typeof sh.payment, "string");
    assert.ok(Array.isArray(sh.questions));
  });

  const replyPairs = [
    [null, null],
    [undefined, undefined],
    [{}, {}],
    [baselineToxic, null],
    [null, { included: ["Brand Logo"], deadline: "May 20" }]
  ];
  replyPairs.forEach(([a, sh]) => {
    const r = S.buildReplies(a, sh);
    ["firm", "warm", "short"].forEach((tone) => {
      assert.ok(typeof r[tone] === "string" && r[tone].length > 30);
    });
  });

  const formatPairs = [
    [null, null, true],
    [undefined, undefined, true],
    [{}, {}, false],
    [[], baselineClean, true],
    [{ included: [], notIncluded: ["   "], deadline: "", revisions: null, payment: 42, questions: [] }, null, true]
  ];
  formatPairs.forEach(([sh, a, expectQuestions]) => {
    const txt = S.formatScopeSheetText(sh, a);
    assert.ok(typeof txt === "string" && txt.startsWith("Scope Confirmation Sheet\n"));
    assert.ok(txt.includes("Included:\n- "));
    assert.ok(txt.includes("Questions to Confirm Before Starting:"));
    if (expectQuestions) {
      assert.ok(txt.includes("Questions to Confirm Before Starting:\n1. "));
    }
  });
});

// ============================================================================
// 8. Round 1 Review Regression Tests
// ============================================================================
section("8. Round 1 Review Regression Tests");

test("Decimal durations stay intact in TIME_RE ('1.5 weeks', '2.5 days', '0.5 hours')", () => {
  const a1 = S.analyze("Build our v2.0 website for $3.5k in 1.5 weeks.");
  assert.ok(a1.times.includes("1.5 weeks"), "expected '1.5 weeks', got " + JSON.stringify(a1.times));
  assert.ok(!a1.times.includes("5 weeks"), "must not truncate '1.5 weeks' to '5 weeks'");

  const a2 = S.analyze("Deliver the logo in 2.5 days and edit the promo clip in 0.5 hours.");
  assert.ok(a2.times.includes("2.5 days"), "expected '2.5 days', got " + JSON.stringify(a2.times));
  assert.ok(a2.times.includes("0.5 hours"), "expected '0.5 hours', got " + JSON.stringify(a2.times));
  assert.ok(!a2.times.includes("5 days"), "must not truncate '2.5 days' to '5 days'");
  assert.ok(!a2.times.includes("5 hours"), "must not truncate '0.5 hours' to '5 hours'");

  const aZh = S.analyze("请帮我设计海报，1.5周完成，预算 ¥2000，包含改2次。");
  assert.ok(aZh.times.includes("1.5周"), "expected ZH decimal duration '1.5周', got " + JSON.stringify(aZh.times));
});

test("Copy-a-reference noun false-positive traps ('copy this Friday', 'ad copy that') vs 'copy this design'", () => {
  const clean1 = S.analyze(
    "Please write landing page copy this Friday. Budget is $1200, 2 rounds of revisions."
  );
  assert.strictEqual(clean1.flags.length, 0, "landing page copy this Friday must yield 0 flags");
  assert.strictEqual(clean1.riskScore, 0);
  assert.strictEqual(clean1.riskLevel, "LOW");

  const clean2 = S.analyze(
    "Write ad copy that converts. Budget is $1000, due Friday, 2 rounds of revisions."
  );
  assert.strictEqual(clean2.flags.length, 0, "ad copy that converts must yield 0 flags");
  assert.strictEqual(clean2.riskScore, 0);
  assert.strictEqual(clean2.riskLevel, "LOW");

  const positive = S.analyze(
    "Please copy this design for our landing page. Budget is $1500, due Friday, 2 rounds of revisions."
  );
  const hit = findFlag(positive, "Copy-a-reference request");
  assert.ok(hit, "'copy this design' must still trigger Copy-a-reference request");
  assert.ok(hit.match.length > 0, "match should be non-empty");
});

test("Negated deposit/upfront traps (don't/doesn't/never & ZH 不给定金/不付定金/无需定金/预算暂不确定)", () => {
  const refusedCases = [
    ["EN don't pay a deposit", "Design a logo. We don't pay a deposit, due Friday, 2 rounds of revisions."],
    ["EN don't do upfront payments", "Build a site. We don't do upfront payments, due Friday, 2 rounds of revisions."],
    ["EN doesn't offer upfront deposits", "Design a poster. Company doesn't offer upfront deposits, due Friday, 2 rounds of revisions."],
    ["EN never pay a deposit", "Build a landing page. We never pay a deposit upfront, due Friday, 2 rounds of revisions."],
    ["ZH 不给定金", "帮我设计海报，不给定金，下周五交付，包含改2次。"],
    ["ZH 不付定金", "帮我设计logo，不付定金，下周五交付，包含改2次。"]
  ];
  refusedCases.forEach(([desc, text]) => {
    const a = S.analyze(text);
    assert.strictEqual(a.hasMoney, false, desc + " must yield hasMoney === false");
    const hit = findFlag(a, "Payment deferred / vague");
    assert.ok(hit, desc + " must trigger Payment deferred / vague");
    assert.ok(hit.match.length > 0, desc + " must record non-empty match");
  });

  const nonMoneyOnlyCases = [
    ["ZH 预算暂不确定", "帮我设计海报，预算暂不确定，下周五交付，包含改2次。"],
    ["ZH 无需定金", "帮我设计海报，无需定金，下周五交付，包含改2次。"]
  ];
  nonMoneyOnlyCases.forEach(([desc, text]) => {
    const a = S.analyze(text);
    assert.strictEqual(a.hasMoney, false, desc + " must yield hasMoney === false");
  });
});

test("Product 'for free' false-positive trap vs work-for-free positive", () => {
  const clean = S.analyze(
    "Design a landing page for our app where users sign up for free. Budget is $2000, due Friday, 2 rounds of revisions."
  );
  assert.strictEqual(clean.flags.length, 0, "product 'sign up for free' must yield 0 flags");
  assert.strictEqual(clean.riskScore, 0);
  assert.strictEqual(clean.riskLevel, "LOW");

  const toxic = S.analyze("Design our logo for free");
  const hit = findFlag(toxic, "Exposure instead of pay");
  assert.ok(hit, "'Design our logo for free' must trigger Exposure instead of pay");
  assert.ok(hit.match.length > 0, "match should be non-empty");
});

test("Invalid month-day ('May 0', '0 May') rejected while valid dates ('May 1', 'Dec 20th') extracted", () => {
  const invalid = S.analyze("Design a brand logo by May 0 or 0 May. Budget is $1500, 2 rounds of revisions.");
  assert.strictEqual(invalid.times.length, 0, "invalid dates May 0 / 0 May must not be extracted, got " + JSON.stringify(invalid.times));
  assert.ok(!invalid.times.includes("May 0"));
  assert.ok(!invalid.times.includes("0 May"));

  const valid = S.analyze("Design a brand logo by May 1 and deliver final deck by Dec 20th. Budget is $1500, 2 rounds of revisions.");
  assert.ok(valid.times.includes("May 1"), "expected 'May 1' in times, got " + JSON.stringify(valid.times));
  assert.ok(valid.times.includes("Dec 20th"), "expected 'Dec 20th' in times, got " + JSON.stringify(valid.times));
});

test("Symmetry for 'without revision limits' and 'without a revision cap'", () => {
  [
    ["without revision limits", "Design a landing page without revision limits. Budget is $1500, due Friday."],
    ["without a revision cap", "Design a landing page without a revision cap. Budget is $1500, due Friday."]
  ].forEach(([desc, text]) => {
    const a = S.analyze(text);
    assert.strictEqual(a.hasRevisionTerms, false, desc + " must yield hasRevisionTerms === false");
    const hit = findFlag(a, "Unlimited revisions implied");
    assert.ok(hit, desc + " must trigger Unlimited revisions implied");
    assert.ok(hit.match.length > 0, desc + " must have non-empty match");
  });
});

// ============================================================================
// Summary & Sacred Baseline Output
// ============================================================================
const fullyCoveredRules = S.RED_FLAGS.filter(
  (r) => coveredPosZH.has(r.label) && coveredPosEN.has(r.label) && coveredNeg.has(r.label)
).length;

console.log("\n=== Summary ===");
console.log("Tests: " + passedTests + " / " + totalTests + " passed" + (failures.length ? " (" + failures.length + " failed)" : ""));
console.log(
  "Red-Flag Rule Matrix Coverage: " +
    fullyCoveredRules + " / " + S.RED_FLAGS.length +
    " rules (ZH positive: " + coveredPosZH.size +
    ", EN positive: " + coveredPosEN.size +
    ", negative: " + coveredNeg.size + ")"
);

if (failures.length > 0) {
  console.error("\nFAILED TESTS:");
  failures.forEach((f) => console.error(" - " + f.name + ": " + (f.err && f.err.message ? f.err.message : f.err)));
  process.exitCode = 1;
} else {
  console.log("ALL TESTS PASSED");
}

console.log(
  "toxic: score=" + baselineToxic.riskScore +
  " level=" + baselineToxic.riskLevel +
  " flags=" + baselineToxic.flags.map((f) => f.label).join(" | ")
);
console.log(
  "clean: score=" + baselineClean.riskScore +
  " level=" + baselineClean.riskLevel +
  " times=" + baselineClean.times.join(",")
);

/* Node unit tests for ScopeShield logic. Run: node test.js */
const assert = require("assert");
const S = require("./logic.js");

// 1. Toxic brief: unlimited revisions + pay later + scope creep -> HIGH risk
const toxic = "帮我设计一个logo，很简单随便做做，先做出来看看再说钱，顺便再加一个海报，改到满意为止，越快越好，什么都行你看着办";
const a1 = S.analyze(toxic);
assert.ok(a1.deliverables.length >= 1, "deliverables extracted");
assert.ok(a1.flags.length >= 4, "red flags found: " + a1.flags.length);
assert.strictEqual(a1.riskLevel, "HIGH", "toxic brief is HIGH, got " + a1.riskScore);
assert.strictEqual(a1.hasMoney, false);
assert.ok(a1.missing.some(m => /Budget/.test(m)), "budget question listed");

// 2. Clean brief: money + deadline + revision cap -> LOW risk, no major flags
const clean = "想请你剪一个产品短片，预算 ¥3000，先付 50% 定金，下周五交片，包含改2次，源文件最后一起给";
const a2 = S.analyze(clean);
assert.strictEqual(a2.hasMoney, true);
assert.strictEqual(a2.hasRevisionTerms, true);
assert.ok(a2.times.length >= 1, "deadline extracted");
assert.strictEqual(a2.riskLevel, "LOW", "clean brief is LOW, got " + a2.riskScore);

// 3. Scope sheet + replies are generated and embed the extracted facts
const sheet = S.buildScopeSheet(a1, toxic);
const replies = S.buildReplies(a1, sheet);
assert.ok(sheet.questions.length >= 3);
["firm", "warm", "short"].forEach(k => assert.ok(replies[k].length > 60, k + " reply generated"));
assert.ok(replies.firm.includes("Included:"), "reply embeds scope");

// 4. Empty input does not crash
const a0 = S.analyze("");
assert.strictEqual(a0.riskScore >= 0, true);
assert.ok(a0.missing.length >= 3);

console.log("ALL TESTS PASSED");
console.log("toxic: score=" + a1.riskScore, "level=" + a1.riskLevel, "flags=" + a1.flags.map(f => f.label).join(" | "));
console.log("clean: score=" + a2.riskScore, "level=" + a2.riskLevel, "times=" + a2.times.join(","));

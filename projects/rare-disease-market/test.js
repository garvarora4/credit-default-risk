// Run with: node test.js
const assert = require("node:assert/strict");
const A = require("./data/assumptions.js");
const C = require("./calc.js");
const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} is not close to ${b}`);
let n = 0;
function test(name, fn) { fn(); n++; console.log("ok  " + name); }

const simple = { population: 1e6, prevalence: 10, diagnosed: 80, eligible: 50, treated: 50, listPrice: 1000, discount: 20, share: 10 };

test("cascade and money on round numbers", () => {
  const r = C.region(simple);
  close(r.people, 100); close(r.diagnosed, 80); close(r.eligible, 40); close(r.treated, 20); close(r.won, 2);
  close(r.netPrice, 800); close(r.tam, 80000); close(r.sam, 32000); close(r.treatedMarket, 16000); close(r.som, 1600);
});
test("exchange rate applies to Canadian money and leaves people alone", () => {
  const m = C.model({ us: simple, ca: simple, fx: 0.5 });
  close(m.total.treated, 40); close(m.total.treatedMarket, 24000); close(m.ca.treatedMarket, 8000);
});
test("cystic fibrosis base case matches a hand calculation", () => {
  const m = C.model(C.scenario(A.diseases.cf, A.fx, "base"));
  const usTreated = 340110988 * 9.99 / 100000 * 0.927 * 0.80;
  const caTreated = 41288599 * 11.07 / 100000 * 0.927 * 0.60;
  close(m.us.treated, usTreated); close(m.ca.treated, caTreated);
  close(m.total.treatedMarket, usTreated * 346048 * 0.8 + caTreated * 306810 * 0.7 * 0.72);
});
test("derived defaults agree with the cited figures", () => {
  const d = A.diseases, us = 340110988, ca = 41288599;
  close(d.cf.regions.us.prevalence.base, 33989 / us * 1e5, 0.005);
  close(d.cf.regions.ca.prevalence.base, 4571 / ca * 1e5, 0.005);
  close(d.hema.regions.ca.prevalence.base, 3667 / ca * 1e5, 0.005);
  close(d.hema.regions.us.diagnosed.base, 16629 / (us * 6 / 1e5) * 100, 0.005);
  close(d.sma.regions.us.prevalence.base, 9250 / us * 1e5, 0.005);
  close(d.sma.regions.us.treated.base, 77 / 0.95 / 0.95, 0.005);
});
test("low <= base <= high for every disease and measure, and TAM >= SAM >= treated >= SOM", () => {
  for (const d of Object.values(A.diseases)) {
    const [l, b, h] = ["low", "base", "high"].map(s => C.model(C.scenario(d, A.fx, s)).total);
    for (const k of C.METRICS) assert.ok(l[k] <= b[k] && b[k] <= h[k]);
    for (const x of [l, b, h]) assert.ok(x.tam >= x.sam && x.sam >= x.treatedMarket && x.treatedMarket >= x.som);
  }
});
test("sensitivity is sorted, brackets the base case and does not change its input", () => {
  const d = A.diseases.sma, v = C.scenario(d, A.fx, "base"), before = JSON.stringify(v), now = C.model(v).total.treatedMarket;
  const rows = C.sensitivity(v, d, A.fx, "treatedMarket");
  assert.equal(JSON.stringify(v), before);
  rows.forEach((r, i) => {
    if (i) assert.ok(rows[i - 1].swing >= r.swing);
    assert.ok(Math.min(r.low, r.high) <= now * 1.000001 && Math.max(r.low, r.high) >= now * 0.999999);
  });
});
test("every default has a note, and sourced or derived ones cite a known source", () => {
  for (const d of Object.values(A.diseases)) for (const r of Object.values(d.regions)) for (const p of A.params) {
    const x = r[p.key];
    assert.ok(x && x.note);
    if (x.basis !== "assumption") assert.ok(x.sources.length > 0);
    x.sources.forEach(s => assert.ok(A.sources[s] && A.sources[s].url.startsWith("https://")));
  }
});
test("CSV cells with commas, quotes and line breaks are escaped", () => {
  assert.equal(C.toCsv([["a,b", 'say "hi"', "x\ny", 3]]), '"a,b","say ""hi""","x\ny",3');
});
console.log(n + " tests passed");

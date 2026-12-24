/* Pure calculation functions. No page code in here. */
(function (root) {
  var REGIONS = ["us", "ca"];
  var METRICS = ["tam", "sam", "treatedMarket", "som"];

  // One country, in local currency.
  function region(v) {
    var people = v.population * v.prevalence / 100000;
    var diagnosed = people * v.diagnosed / 100;
    var eligible = diagnosed * v.eligible / 100;
    var treated = eligible * v.treated / 100;
    var won = treated * v.share / 100;
    var net = v.listPrice * (1 - v.discount / 100);
    return {
      people: people, diagnosed: diagnosed, eligible: eligible, treated: treated, won: won, netPrice: net,
      tam: people * net, sam: eligible * net, treatedMarket: treated * net, som: won * net
    };
  }

  // Both countries. Money is converted to US$.
  function model(values) {
    var us = region(values.us), ca = region(values.ca), out = { us: us, ca: {}, total: {} };
    Object.keys(ca).forEach(function (k) {
      var money = METRICS.indexOf(k) >= 0;
      out.ca[k] = money ? ca[k] * values.fx : ca[k];
      if (k !== "netPrice") out.total[k] = us[k] + out.ca[k];
    });
    return out;
  }

  // scenario is "low", "base" or "high". Returns plain values.
  function scenario(disease, fx, name) {
    var v = { us: {}, ca: {}, fx: fx[name] };
    REGIONS.forEach(function (r) {
      Object.keys(disease.regions[r]).forEach(function (k) { v[r][k] = disease.regions[r][k][name]; });
    });
    return v;
  }

  function clone(v) { return { us: Object.assign({}, v.us), ca: Object.assign({}, v.ca), fx: v.fx }; }

  // Move one input at a time between its low and high value, others stay as they are.
  function sensitivity(values, disease, fx, metric) {
    var rows = [];
    function run(r, k, item) {
      if (item.low === item.high) return;
      function at(x) {
        var c = clone(values);
        if (r) c[r][k] = x; else c.fx = x;
        return model(c).total[metric];
      }
      var lo = at(item.low), hi = at(item.high);
      if (lo === hi) return;
      rows.push({ region: r, key: k, lowInput: item.low, highInput: item.high, low: lo, high: hi, swing: Math.abs(hi - lo) });
    }
    REGIONS.forEach(function (r) {
      Object.keys(disease.regions[r]).forEach(function (k) { run(r, k, disease.regions[r][k]); });
    });
    run(null, "fx", fx);
    return rows.sort(function (a, b) { return b.swing - a.swing; });
  }

  function csvCell(x) {
    var s = x === null || x === undefined ? "" : String(x);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCsv(rows) { return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n"); }

  var api = { region: region, model: model, scenario: scenario, sensitivity: sensitivity, clone: clone, toCsv: toCsv, METRICS: METRICS };
  root.Calc = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

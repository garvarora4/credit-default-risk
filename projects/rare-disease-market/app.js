(function () {
  var A = window.ASSUMPTIONS, C = window.Calc;
  var $ = function (id) { return document.getElementById(id); };
  var NAMES = { us: "United States", ca: "Canada" };
  var METRIC = { tam: "TAM", sam: "SAM", treatedMarket: "Treated market", som: "SOM" };
  var BASIS = { source: "Source", derived: "Derived", assumption: "Assumption" };
  var ids = Object.keys(A.diseases);
  var state = { disease: ids[0], country: "us", metric: "treatedMarket", values: {} };
  function resetAll() { ids.forEach(function (d) { state.values[d] = C.scenario(A.diseases[d], A.fx, "base"); }); }
  resetAll();

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function money(n) {
    var x = Math.abs(n);
    if (x >= 999.5e6) return "US$" + (n / 1e9).toFixed(2) + "B";
    if (x >= 1e6) return "US$" + Math.round(n / 1e6) + "M";
    return "US$" + Math.round(n).toLocaleString("en-CA");
  }
  function count(n) { return Math.round(n).toLocaleString("en-CA"); }
  function pct(n) { return (n * 100).toFixed(0) + "%"; }
  function param(k) { return A.params.filter(function (p) { return p.key === k; })[0]; }
  function showInput(k, r, v) {
    if (k === "fx") return "US$" + v;
    var u = param(k).unit;
    if (u === "money") return (r === "us" ? "US$" : "C$") + v.toLocaleString("en-CA");
    return u === "%" ? v + "%" : v.toLocaleString("en-CA");
  }
  function table(head, rows) {
    return "<table><thead><tr>" + head.map(function (h) { return '<th scope="col">' + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + "</th>" + r.slice(1).map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
  }
  function sourceLinks(item) {
    return item.sources.map(function (id) {
      var s = A.sources[id];
      return '<a href="' + esc(s.url) + '">' + esc(s.title) + "</a>, " + esc(s.publisher) + ", " + esc(s.year);
    }).join("; ");
  }

  // Controls
  function radios(id, name, options, current, onChange) {
    var box = document.createElement("div"); box.className = "opts";
    box.innerHTML = options.map(function (o) {
      return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (o[0] === current ? " checked" : "") + ">" + esc(o[1]) + "</label>";
    }).join("");
    $(id).appendChild(box);
    box.addEventListener("change", function (e) { onChange(e.target.value); });
  }
  radios("disease", "disease", ids.map(function (d) { return [d, A.diseases[d].short]; }), state.disease, function (v) { state.disease = v; fields(); update(); });
  radios("country", "country", [["us", NAMES.us], ["ca", NAMES.ca]], state.country, function (v) { state.country = v; fields(); update(); });
  $("scenario").addEventListener("click", function (e) {
    var s = e.target.dataset.s; if (!s) return;
    state.values[state.disease] = C.scenario(A.diseases[state.disease], A.fx, s); fields(); update();
  });
  $("reset").addEventListener("click", function () { resetAll(); fields(); update(); });
  $("metric").addEventListener("change", function (e) { state.metric = e.target.value; update(); });
  $("export").addEventListener("click", function () {
    var url = URL.createObjectURL(new Blob(["\ufeff" + C.toCsv(csvRows())], { type: "text/csv;charset=utf-8" }));
    var a = document.createElement("a"); a.href = url; a.download = "rare-disease-market-assumptions.csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  function csvRows() {
    var rows = [["Disease", "Country", "Item", "Unit", "Current value", "Low", "Base", "High", "Basis", "Note", "Sources", "URLs"]];
    ids.forEach(function (d) {
      var D = A.diseases[d], v = state.values[d];
      function add(where, label, unit, cur, it) {
        rows.push([D.name, where, label, unit, cur, it.low, it.base, it.high, BASIS[it.basis], it.note,
          it.sources.map(function (s) { return A.sources[s].title + " (" + A.sources[s].publisher + ", " + A.sources[s].year + ")"; }).join("; "),
          it.sources.map(function (s) { return A.sources[s].url; }).join(" ")]);
      }
      ["us", "ca"].forEach(function (r) {
        A.params.forEach(function (p) { add(NAMES[r], p.label, p.unit === "money" ? (r === "us" ? "US$" : "C$") : p.unit, v[r][p.key], D.regions[r][p.key]); });
      });
      add("Both", "US$ per C$1", "rate", v.fx, A.fx);
      var m = C.model(v);
      C.METRICS.forEach(function (k) { rows.push([D.name, "Both", METRIC[k] + " (result)", "US$", Math.round(m.total[k]), "", "", "", "Calculated", "", "", ""]); });
    });
    return rows;
  }

  // Input panel
  function fieldDefs() {
    var D = A.diseases[state.disease], r = state.country;
    var list = A.params.map(function (p) { return { p: p, item: D.regions[r][p.key] }; });
    if (r === "ca") list.push({ p: { key: "fx", label: "US$ per C$1", unit: "rate", min: 0.4, max: 1.2, step: 0.01 }, item: A.fx });
    return list;
  }
  function get(k) { var v = state.values[state.disease]; return k === "fx" ? v.fx : v[state.country][k]; }
  function set(k, x) { var v = state.values[state.disease]; if (k === "fx") v.fx = x; else v[state.country][k] = x; }

  function fields() {
    $("fields").innerHTML = fieldDefs().map(function (f) {
      var p = f.p, id = "f-" + p.key, v = get(p.key), money = p.unit === "money";
      var pre = money ? (state.country === "us" ? "US$" : "C$") : "", post = p.unit === "%" ? "%" : "";
      var src = sourceLinks(f.item);
      return '<div class="field" data-k="' + p.key + '"><div class="head"><label for="' + id + '">' + esc(p.label) + (p.hint ? "<small>" + esc(p.hint) + "</small>" : "") + '</label><span class="num">' + pre +
        '<input type="number" inputmode="decimal" id="' + id + '" min="' + p.min + '" max="' + p.max + '" step="any" value="' + v + '" aria-describedby="n-' + p.key + '">' + post + "</span></div>" +
        (p.key === "population" ? "" : '<input type="range" aria-label="' + esc(p.label) + ' slider" min="' + p.min + '" max="' + p.max + '" step="' + (money ? 1000 : p.step) + '" value="' + v + '">') +
        '<p class="note" id="n-' + p.key + '"><span class="tag ' + f.item.basis + '">' + BASIS[f.item.basis] + '</span> <span class="ed"></span>' + esc(f.item.note) + (src ? " <br>" + src + "." : "") + "</p></div>";
    }).join("");
    marks();
  }
  function marks() {
    fieldDefs().forEach(function (f) {
      var el = document.querySelector('.field[data-k="' + f.p.key + '"] .ed'), changed = get(f.p.key) !== f.item.base;
      if (changed === !!el.firstChild) return;
      el.innerHTML = changed ? '<span class="tag edited">Changed from ' + esc(f.item.base.toLocaleString("en-CA")) + '</span><button type="button" class="undo" aria-label="Undo change to ' + esc(f.p.label) + '">Undo</button> ' : "";
    });
  }
  $("fields").addEventListener("input", function (e) {
    var box = e.target.closest(".field"), k = box.dataset.k, x = parseFloat(e.target.value);
    if (!isFinite(x)) return;
    var p = fieldDefs().filter(function (f) { return f.p.key === k; })[0].p;
    x = Math.min(p.max, Math.max(p.min, x)); set(k, x);
    var other = box.querySelector(e.target.type === "range" ? "input[type=number]" : "input[type=range]");
    if (other) other.value = x;
    update();
  });
  $("fields").addEventListener("change", function (e) { if (e.target.type === "number") e.target.value = get(e.target.closest(".field").dataset.k); });
  $("fields").addEventListener("click", function (e) {
    if (!e.target.classList.contains("undo")) return;
    var k = e.target.closest(".field").dataset.k;
    set(k, fieldDefs().filter(function (f) { return f.p.key === k; })[0].item.base); fields(); update(); $("f-" + k).focus();
  });

  // Charts
  function svg(h, w, label, body) { return '<svg viewBox="0 0 ' + w + " " + h + '" height="' + h + '" role="img" aria-label="' + esc(label) + '">' + body + "</svg>"; }
  // Square at the left, rounded at the right.
  function bar(x, y, w, h, fill, round, tip) {
    if (w <= 0) return "";
    var r = round ? Math.min(4, w) : 0;
    return '<path data-tip="' + esc(tip) + '" fill="' + fill + '" d="M' + x + " " + y + "h" + (w - r) + "q" + r + " 0 " + r + " " + r + "v" + (h - 2 * r) + "q0 " + r + " " + -r + " " + r + "h" + -(w - r) + 'z"/>';
  }
  function stacked(el, rows, fmt, label) {
    var w = Math.max(280, el.clientWidth), wide = w >= 560, gut = wide ? 170 : 0, right = 88, rh = wide ? 44 : 58;
    var max = Math.max.apply(null, rows.map(function (r) { return r.us + r.ca; })) || 1, W = w - gut - right;
    el.innerHTML = svg(rows.length * rh, w, label, rows.map(function (r, i) {
      var y = i * rh + (wide ? 10 : 24), a = r.us / max * W, b = r.ca / max * W;
      return '<text x="0" y="' + (wide ? y + 16 : y - 7) + '">' + esc(r.name) + "</text>" +
        bar(gut, y, a, 22, "#0F5C5C", b <= 0, r.name + ", United States: " + fmt(r.us)) +
        bar(gut + a + (a ? 2 : 0), y, Math.max(0, b), 22, "#C9822B", true, r.name + ", Canada: " + fmt(r.ca)) +
        '<text x="' + (gut + a + b + 10) + '" y="' + (y + 16) + '" font-weight="600">' + esc(fmt(r.us + r.ca)) + "</text>";
    }).join(""));
  }
  function nice(max) {
    var e = Math.pow(10, Math.floor(Math.log10(max || 1))), f = max / e;
    return (f <= 1.5 ? 0.5 : f <= 3 ? 1 : f <= 7 ? 2 : 5) * e;
  }
  function tick(n) { return n === 0 ? "0" : n >= 1e9 ? "$" + +(n / 1e9).toFixed(2) + "B" : "$" + +(n / 1e6).toFixed(1) + "M"; }
  function rowName(r) { return r.key === "fx" ? "Exchange rate" : (r.region === "us" ? "US " : "Canada ") + { prevalence: "prevalence", diagnosed: "diagnosed", eligible: "eligible", treated: "treated", listPrice: "list price", discount: "discount", share: "entrant share", population: "population" }[r.key]; }

  function tornado(el, rows, now) {
    var w = Math.max(280, el.clientWidth), wide = w >= 560, gut = wide ? 170 : 0, rh = wide ? 34 : 48, top = 8, bottom = 46;
    if (!rows.length) { el.innerHTML = "<p>No input changes this measure.</p>"; return; }
    var lo = Math.min.apply(null, rows.map(function (r) { return Math.min(r.low, r.high, now); })), hi = Math.max.apply(null, rows.map(function (r) { return Math.max(r.low, r.high, now); }));
    var pad = (hi - lo) * 0.06 || 1; lo = Math.max(0, lo - pad); hi += pad;
    var X = function (v) { return gut + (v - lo) / (hi - lo) * (w - gut); }, H = rows.length * rh, step = nice(hi - lo), out = "";
    if (!wide && (hi - lo) / step > 4) step *= 2;
    for (var t = Math.ceil(lo / step) * step; t <= hi; t += step) {
      var tx = X(t);
      out += '<line x1="' + tx + '" x2="' + tx + '" y1="' + top + '" y2="' + (top + H) + '" stroke="#E4E0D6"/>';
      if (tx > gut + 16 && tx < w - 20) out += '<text class="s" text-anchor="middle" x="' + tx + '" y="' + (top + H + 17) + '">' + tick(t) + "</text>";
    }
    rows.forEach(function (r, i) {
      var y = top + i * rh + (wide ? 7 : 20), n = rowName(r);
      out += '<text x="0" y="' + (wide ? y + 15 : y - 5) + '">' + n + "</text>";
      [["low", r.low, r.lowInput, "#8DB9B6"], ["high", r.high, r.highInput, "#0F5C5C"]].forEach(function (b) {
        var x0 = X(Math.min(now, b[1])), bw = Math.abs(X(b[1]) - X(now));
        if (bw > 0.2) out += '<rect x="' + x0 + '" y="' + y + '" width="' + bw + '" height="20" rx="2" fill="' + b[3] + '" data-tip="' + esc(n + " at " + showInput(r.key, r.region, b[2]) + ": " + money(b[1])) + '"/>';
      });
    });
    var nx = X(now), anchor = nx > w - 90 ? "end" : nx < gut + 90 ? "start" : "middle";
    out += '<line x1="' + nx + '" x2="' + nx + '" y1="0" y2="' + (top + H + 22) + '" stroke="#4F5F5E" stroke-width="1.5" stroke-dasharray="6 4"/><text x="' + nx + '" y="' + (top + H + 38) + '" text-anchor="' + anchor + '" font-weight="600">Now ' + money(now) + "</text>";
    el.innerHTML = svg(top + H + bottom, w, "Sensitivity of " + METRIC[state.metric] + ", largest input first: " + rows.map(rowName).join(", "), out);
  }

  var liveTimer;
  function update() {
    var D = A.diseases[state.disease], v = state.values[state.disease], m = C.model(v), T = m.total;
    $("about").textContent = D.about;
    $("tiles").innerHTML = [["tam", "Everyone with the disease"], ["sam", "Diagnosed and eligible"], ["treatedMarket", count(T.treated) + " people on treatment"], ["som", "A new entrant's share"]].map(function (t) {
      return "<div" + (t[0] === "treatedMarket" ? ' class="main"' : "") + "><dt>" + METRIC[t[0]] + '</dt><dd class="v">' + money(T[t[0]]) + '</dd><dd class="d">' + t[1] + "</dd></div>";
    }).join("");
    $("readout").innerHTML = esc(D.short) + " treated market <strong>" + money(T.treatedMarket) + "</strong>";
    marks();

    var same = null;
    ["low", "base", "high"].forEach(function (s) {
      var on = JSON.stringify(C.scenario(D, A.fx, s)) === JSON.stringify(v); if (on) same = s;
      document.querySelector('[data-s="' + s + '"]').setAttribute("aria-pressed", on);
    });

    var steps = [["people", "Living with it"], ["diagnosed", "Diagnosed"], ["eligible", "Eligible"], ["treated", "On treatment"]];
    stacked($("cascade"), steps.map(function (s) { return { name: s[1], us: m.us[s[0]], ca: m.ca[s[0]] }; }), count, "People at each step: " + steps.map(function (s) { return s[1] + " " + count(T[s[0]]); }).join(", "));
    $("cascade-t").innerHTML = table(["Step", "United States", "Canada", "Total", "Share of all people"], steps.map(function (s) { return [s[1], count(m.us[s[0]]), count(m.ca[s[0]]), count(T[s[0]]), T.people ? pct(T[s[0]] / T.people) : "0%"]; }));

    var k = state.metric, cases = [["low", "Low case"], ["base", "Base case"], ["high", "High case"]].map(function (s) { var x = C.model(C.scenario(D, A.fx, s[0])); return { name: s[1], us: x.us[k], ca: x.ca[k] }; });
    if (!same) cases.push({ name: "Your settings", us: m.us[k], ca: m.ca[k] });
    stacked($("scenarios"), cases, money, METRIC[k] + ": " + cases.map(function (c) { return c.name + " " + money(c.us + c.ca); }).join(", "));
    $("scenarios-t").innerHTML = table([METRIC[k], "United States", "Canada", "Total"], cases.map(function (c) { return [c.name, money(c.us), money(c.ca), money(c.us + c.ca)]; }));

    var rows = C.sensitivity(v, D, A.fx, k);
    tornado($("tornado"), rows.slice(0, 8), T[k]);
    $("tornado-t").innerHTML = table(["Input", "Low case", "Result", "High case", "Result", "Swing"], rows.map(function (r) { return [rowName(r), showInput(r.key, r.region, r.lowInput), money(r.low), showInput(r.key, r.region, r.highInput), money(r.high), money(r.swing)]; }));

    $("compare").innerHTML = table(["Disease", "On treatment", "TAM", "SAM", "Treated market", "SOM", "Canada's share", "Cited inputs"], ids.map(function (d) {
      var x = C.model(state.values[d]), n = 0, c = 0;
      ["us", "ca"].forEach(function (r) { Object.keys(A.diseases[d].regions[r]).forEach(function (q) { n++; if (A.diseases[d].regions[r][q].basis !== "assumption") c++; }); });
      return [A.diseases[d].name, count(x.total.treated), money(x.total.tam), money(x.total.sam), money(x.total.treatedMarket), money(x.total.som), x.total.treatedMarket ? pct(x.ca.treatedMarket / x.total.treatedMarket) : "0%", c + " of " + n];
    }));
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function () { $("live").textContent = D.name + " treated market " + money(T.treatedMarket); }, 700);
  }

  // Conclusions, computed from the base case so the text cannot drift from the model.
  (function () {
    var b = {}; ids.forEach(function (d) { b[d] = C.model(C.scenario(A.diseases[d], A.fx, "base")); });
    var hema = A.diseases.hema, hb = C.scenario(hema, A.fx, "base");
    var el = C.sensitivity(hb, hema, A.fx, "treatedMarket").filter(function (r) { return r.region === "us" && r.key === "eligible"; })[0];
    function discSwing(d) { return C.sensitivity(C.scenario(A.diseases[d], A.fx, "base"), A.diseases[d], A.fx, "treatedMarket").filter(function (r) { return r.region === "us" && r.key === "discount"; })[0].swing; }
    var ca = ids.map(function (d) { return b[d].ca.treatedMarket / b[d].total.treatedMarket; });
    var list = [
      ["Cystic fibrosis is the largest market, and most of it is already served.", "Its treated market is about " + money(b.cf.total.treatedMarket) + ", against " + money(b.hema.total.treatedMarket) + " for hemophilia A and " + money(b.sma.total.treatedMarket) + " for SMA. The US prices behind the last two are launch list prices, so check today's before quoting them. About " + pct(b.cf.total.treated / b.cf.total.eligible) + " of eligible people are on treatment in the base case. The untreated eligible group is worth about " + money(b.cf.total.sam - b.cf.total.treatedMarket) + ", so I would ask why those people are not on a drug."],
      ["In hemophilia A, the definition of eligible does much of the work.", "Only " + pct(b.hema.total.eligible / b.hema.total.people) + " of people with the disease reach the eligible step, because I count severe disease. Moving US eligibility from " + el.lowInput + "% to " + el.highInput + "% takes the treated market from " + money(el.low) + " to " + money(el.high) + ". I would settle the target patient first."],
      ["Net price is the number to check next.", "No net price here is sourced. Moving only the US discount between 10% and 35% shifts the treated market by " + money(discSwing("cf")) + " for cystic fibrosis, " + money(discSwing("hema")) + " for hemophilia A and " + money(discSwing("sma")) + " for SMA. Canada is " + pct(Math.min.apply(null, ca)) + " to " + pct(Math.max.apply(null, ca)) + " of the treated market, so I would plan it as its own access case."]
    ];
    $("takeaways").innerHTML = list.map(function (t) { return "<li><h3>" + esc(t[0]) + "</h3><p>" + esc(t[1]) + "</p></li>"; }).join("");
    $("sources").innerHTML = Object.keys(A.sources).map(function (id) { var s = A.sources[id]; return '<li><a href="' + esc(s.url) + '">' + esc(s.title) + "</a>. " + esc(s.publisher) + ", " + esc(s.year) + ".</li>"; }).join("");
  })();

  var tip = $("tip");
  document.addEventListener("pointermove", function (e) {
    var t = e.target.closest && e.target.closest("[data-tip]");
    tip.hidden = !t; if (!t) return;
    tip.textContent = t.getAttribute("data-tip");
    tip.style.left = Math.max(8, Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + "px";
  });
  var lastW = innerWidth;
  addEventListener("resize", function () { if (innerWidth !== lastW) { lastW = innerWidth; update(); } });
  fields(); update();
})();

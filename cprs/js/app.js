/* CPRS Workbench — UI Controller & In-Memory Session Coordinator
 * Strictly client-side. Clinical data stays exclusively in RAM.
 * Only non-PHI settings touch localStorage: theme, custom formulary, ticked setup
 * items, and templates the user chooses to save.
 */
(function () {
  "use strict";

  var CPRS = window.CPRS || {};
  var Utils = CPRS.Utils;
  var Samples = CPRS.Samples;
  var Parser = CPRS.Parser;
  var MedRec = CPRS.MedRec;
  var Consult = CPRS.Consult;
  var Formulary = CPRS.Formulary;
  var Extractor = CPRS.Extractor;
  var Discharge = CPRS.Discharge;

  var Cleaner = CPRS.Cleaner;
  var Templates = CPRS.Templates;
  var Guide = CPRS.Guide;

  var MODULES = {
    setup: {
      title: "Set up CPRS once",
      sub: "Settings that make every shift easier, plus a searchable list of shortcuts and menu paths.",
    },
    templates: {
      title: "Note templates",
      sub: "Pick templates, download one file, and import it into CPRS. After that they work without this site.",
    },
    cleaner: {
      title: "Paste cleaner",
      sub: "Rewrites the characters CPRS turns into question marks and wraps lines to fit.",
    },
    parser: {
      title: "Smart Note & Scut-Sheet Parser",
      sub: "Normalize CPRS vitals, tabular labs, fishbones, imaging, and microbiology in one pass.",
    },
    medrec: {
      title: "Medication Reconciliation & Sig-Diff",
      sub: "Compare prior vs. current regimens, spot therapeutic duplications, and check renal thresholds.",
    },
    consult: {
      title: "Structured Consult & I-PASS Generator",
      sub: "Specialty prerequisite validator with one-click lab/vital pull from the Note Parser.",
    },
    formulary: {
      title: "VA Formulary & CPRS Order-Set Lookup",
      sub: "Instant search across VANF tiers, CFU/PADR justification templates, and customizable paths.",
    },
    extractor: {
      title: "Clinical Data & Cohort Extractor",
      sub: "Batch-extract regex patterns from local de-identified .txt files with ±60 char audit & CSV export.",
    },
    discharge: {
      title: "Discharge & Patient Instructions Translator",
      sub: "Generate a provider handoff skeleton and a plain-language (~6th grade) patient sheet.",
    },
  };

  var sessionState = {
    activeModule: "setup",
    setupDone: [],
    tplPrefs: { objects: Templates.defaultObjects(), custom: [] },
    tplSelected: ["progress", "hp", "event", "dcsumm", "exam", "daily"],
    tplPreview: "progress",
    tplEditing: null,
    lastParsed: null,
    medRecFilter: "ALL",
    lastMedRec: null,
    consultSpecialty: "cardiology",
    consultChecked: {},
    consultFields: {},
    formularyEntries: Formulary.loadEntries(),
    formularyCategory: "ALL",
    extFiles: [],
    extRules: [
      Object.assign({}, Extractor.PRESET_RULES[0]),
      Object.assign({}, Extractor.PRESET_RULES[1]),
    ],
    extResult: { rows: [], errors: [], phiWarnings: [] },
    dcFlags: ["general"],
  };

  function $(id) {
    return document.getElementById(id);
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2200);
  }

  function downloadFile(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 1000);
  }

  function copyText(text, btn, doneMsg) {
    // Everything copied here is headed for CPRS, which only keeps plain ASCII.
    var content = Cleaner.toAscii(String(text || "").trim()).text;
    if (!content) {
      showToast("Nothing to copy yet.");
      return;
    }
    var origLabel = btn ? btn.textContent : "";

    function onSuccess() {
      if (btn) {
        btn.textContent = "Copied!";
        setTimeout(function () {
          btn.textContent = origLabel;
        }, 1500);
      }
      showToast(doneMsg || "Copied CPRS plain-text block.");
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(content).then(onSuccess).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }

    function fallbackCopy() {
      var ta = document.createElement("textarea");
      ta.value = content;
      ta.className = "sr";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        onSuccess();
      } catch (_e) {
        showToast("Copy failed — select text manually.");
      }
      document.body.removeChild(ta);
    }
  }

  // ---------------- THEME & NAVIGATION ----------------
  function initTheme() {
    var pref = null;
    try {
      pref = localStorage.getItem("theme");
    } catch (_e) {}

    function apply(theme) {
      if (theme === "dark" || theme === "light") {
        document.documentElement.dataset.theme = theme;
      } else {
        delete document.documentElement.dataset.theme;
      }
      var isDark =
        theme === "dark" ||
        (!theme &&
          window.matchMedia &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);
      var lbl = $("theme-label");
      if (lbl) lbl.textContent = isDark ? "Light Mode" : "Dark Mode";
    }

    apply(pref);
    $("btn-theme-toggle").addEventListener("click", function () {
      var currentlyDark =
        document.documentElement.dataset.theme === "dark" ||
        (!document.documentElement.dataset.theme &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);
      var next = currentlyDark ? "light" : "dark";
      try {
        localStorage.setItem("theme", next);
      } catch (_e) {}
      apply(next);
    });
  }

  function setDrawerOpen(open) {
    var sidebar = $("sidebar");
    var scrim = $("sidebar-scrim");
    var btn = $("btn-menu-toggle");
    sidebar.classList.toggle("is-open", open);
    scrim.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  }

  function switchModule(modId) {
    if (!MODULES[modId]) return;
    sessionState.activeModule = modId;

    var navBtns = document.querySelectorAll(".nav-btn");
    navBtns.forEach(function (b) {
      var active = b.getAttribute("data-module") === modId;
      b.classList.toggle("is-active", active);
      if (active) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });

    Object.keys(MODULES).forEach(function (id) {
      var sec = $("mod-" + id);
      if (sec) sec.hidden = id !== modId;
    });

    $("topbar-title").textContent = MODULES[modId].title;
    $("topbar-sub").textContent = MODULES[modId].sub;
    setDrawerOpen(false);
    // Lets each tool be bookmarked: /cprs/#templates
    try {
      history.replaceState(null, "", "#" + modId);
    } catch (_e) {}
  }

  // ---------------- SET UP CPRS ----------------
  function renderSetup() {
    var done = sessionState.setupDone;
    $("setup-list").innerHTML = Guide.SETUP.map(function (s, idx) {
      var isDone = done.indexOf(s.id) !== -1;
      return (
        '<div class="setup-item' + (isDone ? " is-done" : "") + '">' +
        '<input type="checkbox" data-setup="' + Utils.escapeHtml(s.id) + '" aria-label="Done: ' +
        Utils.escapeHtml(s.title) + '"' + (isDone ? " checked" : "") + " />" +
        "<details" + (idx === 0 && !isDone ? " open" : "") + "><summary>" + Utils.escapeHtml(s.title) + "</summary>" +
        '<p class="setup-why">' + Utils.escapeHtml(s.why) + "</p><ol>" +
        s.steps
          .map(function (step) {
            return "<li>" + Utils.escapeHtml(step) + "</li>";
          })
          .join("") +
        "</ol>" +
        (s.caution ? '<div class="alert alert-warn">' + Utils.escapeHtml(s.caution) + "</div>" : "") +
        (s.module
          ? '<button type="button" class="btn btn-primary btn-sm" data-goto="' + Utils.escapeHtml(s.module) + '">Open ' +
            Utils.escapeHtml(MODULES[s.module].title) + "</button>"
          : "") +
        "</details></div>"
      );
    }).join("");
    renderSetupProgress();
  }

  function renderSetupProgress() {
    $("setup-progress").textContent =
      sessionState.setupDone.length + " of " + Guide.SETUP.length + " done";
  }

  function renderSetupSearch() {
    var res = Guide.search($("setup-search").value);
    $("setup-where").innerHTML = res.where.length
      ? res.where
          .map(function (w) {
            return (
              "<dt>" + Utils.escapeHtml(w[0]) + "</dt><dd>" + Utils.escapeHtml(w[1]) +
              (w[2] ? '<span class="tag-local">varies by site</span>' : "") + "</dd>"
            );
          })
          .join("")
      : "<dd>No match.</dd>";
    $("setup-keys").innerHTML = res.keys.length
      ? res.keys
          .map(function (k) {
            return (
              "<tr><td>" + Utils.escapeHtml(k[0]) + "</td><td><kbd>" + Utils.escapeHtml(k[1]) +
              "</kbd></td><td>" + Utils.escapeHtml(k[2]) + "</td></tr>"
            );
          })
          .join("")
      : '<tr><td colspan="3" class="empty-cell">No match.</td></tr>';
  }

  // ---------------- NOTE TEMPLATES ----------------
  var OWN_EXAMPLE = {
    dialog: {
      name: "Chest pain admit",
      text: [
        "Risk factors (pick one):",
        "  Low",
        "  Intermediate",
        "  High",
        "Workup:",
        "  Serial troponins and ECG",
        "  Echo ordered",
        "  Cardiology consulted: @@@",
        "Discussed plan with patient",
      ].join("\n"),
    },
    text: {
      name: "Attending update",
      text: "Discussed with Dr. @@@ at @@@.\nAgrees with plan as above. Changes: @@@",
    },
  };

  function allTemplates() {
    return Templates.LIBRARY.concat(sessionState.tplPrefs.custom.map(Templates.customToTemplate));
  }

  function findTemplate(id) {
    return allTemplates().find(function (t) {
      return t.id === id;
    });
  }

  function selectedTemplates() {
    return allTemplates().filter(function (t) {
      return sessionState.tplSelected.indexOf(t.id) !== -1;
    });
  }

  function dialogPreview(tpl) {
    var lines = [];
    tpl.items.forEach(function (it) {
      if (typeof it === "string") {
        lines.push("[ ] " + it.replace(/\n/g, "\n    "));
        return;
      }
      lines.push("[ ] " + it.head);
      it.items.forEach(function (c) {
        lines.push("      " + (it.one ? "( ) " : "[ ] ") + c.trim());
      });
    });
    return lines.join("\n");
  }

  function renderTemplateList() {
    var html = "";
    var lastGroup = "";
    allTemplates().forEach(function (t) {
      if (t.group !== lastGroup) {
        html += '<div class="tpl-group">' + Utils.escapeHtml(t.group) + "</div>";
        lastGroup = t.group;
      }
      var id = Utils.escapeHtml(t.id);
      var checked = sessionState.tplSelected.indexOf(t.id) !== -1;
      html +=
        '<div class="tpl-row' + (t.id === sessionState.tplPreview ? " is-active" : "") + '">' +
        '<input type="checkbox" data-tpl="' + id + '" aria-label="Include ' + Utils.escapeHtml(t.name) + '"' +
        (checked ? " checked" : "") + " />" +
        '<button type="button" class="tpl-name" data-tpl-show="' + id + '">' + Utils.escapeHtml(t.name) + "</button>" +
        (t.group === "My own"
          ? '<button type="button" class="btn btn-ghost btn-sm" data-tpl-edit="' + id + '">Edit</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-tpl-del="' + id + '">Delete</button>'
          : "") +
        "</div>";
    });
    $("tpl-list").innerHTML = html;

    var picked = selectedTemplates();
    $("tpl-count").textContent = picked.length + " selected";
    var problems = [];
    picked.forEach(function (t) {
      Templates.checkTemplate(t).forEach(function (p) {
        problems.push(t.name + ": " + p);
      });
    });
    $("tpl-problems").hidden = !problems.length;
    $("tpl-problems").textContent = problems.join(" ");
  }

  function renderTemplatePreview() {
    var t = findTemplate(sessionState.tplPreview) || Templates.LIBRARY[0];
    $("tpl-preview-title").textContent = t.name;
    $("tpl-preview-desc").textContent =
      t.kind === "dialog"
        ? (t.desc ? t.desc + " " : "") + "CPRS shows this as a window of boxes, and only what you tick goes in the note."
        : t.desc;
    $("tpl-preview").textContent =
      t.kind === "dialog"
        ? dialogPreview(t)
        : Templates.previewText(t, sessionState.tplPrefs.objects);
  }

  function renderTemplateObjects() {
    $("tpl-objects").innerHTML = Templates.OBJECT_SLOTS.map(function (s) {
      return (
        '<label class="field"><span>' + Utils.escapeHtml(s.label) + "</span>" +
        '<input type="text" data-tpl-obj="' + s.id + '" value="' +
        Utils.escapeHtml(sessionState.tplPrefs.objects[s.id] || "") +
        '" placeholder="Leave empty for a @@@ blank" autocomplete="off" />' +
        (s.hint ? '<span class="field-hint">' + Utils.escapeHtml(s.hint) + "</span>" : "") +
        "</label>"
      );
    }).join("");
  }

  function renderOwnHints() {
    var isDialog = $("tpl-own-kind").value === "dialog";
    $("tpl-own-label").textContent = isDialog ? "One checkbox per line" : "Template text";
    $("tpl-own-hint").textContent = isDialog
      ? "End a line with a colon and indent the lines under it to group them. Add (pick one) to allow a single choice. Use @@@ for blanks."
      : "Use @@@ for blanks and |OBJECT NAME| for patient data that CPRS should fill in.";
  }

  function saveOwnTemplate() {
    var name = Templates.prepareName($("tpl-own-name").value);
    var source = $("tpl-own-text").value;
    var err = $("tpl-own-error");
    function fail(msg) {
      err.textContent = msg;
      err.hidden = false;
    }
    err.hidden = true;
    if (!$("tpl-own-name").value.trim()) return fail("Give the template a name.");
    if (!source.trim()) return fail("Type some text for the template.");
    var phi = Extractor.detectPotentialPhi([{ name: name, text: name + "\n" + source }]);
    if (phi.length) {
      return fail(
        "Not saved. This looks like it contains patient information (" +
          phi[0].reasons.join(", ") + "). Replace it with @@@ and save again."
      );
    }
    var item = {
      id: sessionState.tplEditing || "own-" + Date.now(),
      name: name,
      kind: $("tpl-own-kind").value === "dialog" ? "dialog" : "text",
      source: source,
    };
    var problems = Templates.checkTemplate(Templates.customToTemplate(item));
    if (problems.length) return fail(problems[0]);

    var list = sessionState.tplPrefs.custom.filter(function (c) {
      return c.id !== item.id;
    });
    list.push(item);
    sessionState.tplPrefs.custom = list;
    var stored = Templates.savePrefs(window.localStorage, sessionState.tplPrefs);
    if (sessionState.tplSelected.indexOf(item.id) === -1) sessionState.tplSelected.push(item.id);
    sessionState.tplPreview = item.id;
    clearOwnForm();
    renderTemplateList();
    renderTemplatePreview();
    showToast(stored ? "Saved and added to your file." : "Added for now. This browser would not save it.");
  }

  function clearOwnForm() {
    sessionState.tplEditing = null;
    $("tpl-own-name").value = "";
    $("tpl-own-text").value = "";
    $("tpl-own-error").hidden = true;
    $("btn-tpl-save").textContent = "Save template";
  }

  function currentTxml() {
    var picked = selectedTemplates();
    if (!picked.length) {
      showToast("Tick at least one template first.");
      return "";
    }
    return Templates.buildTxml(picked, {
      folder: "Workbench templates",
      objects: sessionState.tplPrefs.objects,
    });
  }

  // ---------------- PASTE CLEANER ----------------
  var CLEAN_SAMPLE =
    "## Discharge plan\n" +
    "\u2022 Start **apixaban 5 mg** BID \u2014 CrCl \u226530, platelets 150\u00d710\u2079/L\n" +
    "\u2022 Levothyroxine 50 \u00b5g daily, take 1\u00bd tablets on Sunday\n" +
    "\u2022 Call if temp >38.0 \u00b0C or \u201cchest tightness\u201d; follow up in 5\u201310 days with the primary care team to recheck kidney function and weight";

  function renderCleaner() {
    var raw = $("clean-input").value;
    if (!raw.trim()) {
      $("clean-output").textContent = "";
      $("clean-stats").textContent = "Nothing pasted yet.";
      $("clean-warning").hidden = true;
      return;
    }
    var res = Cleaner.clean(raw, {
      wrap: $("opt-clean-wrap").checked,
      width: $("opt-clean-consult").checked ? Cleaner.CONSULT_WIDTH : Cleaner.NOTE_WIDTH,
      markdown: $("opt-clean-markdown").checked,
    });
    $("clean-output").textContent = res.text;
    $("clean-stats").textContent =
      res.replaced + " special characters rewritten. " + res.lines + " lines, longest " + res.longest + " characters.";
    var unknown = Object.keys(res.unknown);
    $("clean-warning").hidden = !unknown.length;
    $("clean-warning").textContent = unknown.length
      ? "No plain-text match for: " + unknown.join(" ") + ' Each shows as "?" below. Fix those by hand.'
      : "";
  }

  // ---------------- MODULE 1: PARSER ----------------
  function renderParser() {
    var raw = $("parser-input").value;
    if (!raw.trim()) {
      sessionState.lastParsed = null;
      $("parser-visual-empty").hidden = false;
      $("parser-visual").hidden = true;
      $("parser-output").textContent = "";
      $("parser-stats").textContent =
        "Waiting for input — zero data leaves your browser.";
      $("parser-unread").hidden = true;
      return;
    }

    var parsed = Parser.parseAll(raw);
    sessionState.lastParsed = parsed;

    $("parser-visual-empty").hidden = true;
    $("parser-visual").hidden = false;

    // Stats bar
    var vitalCount = Object.keys(parsed.vitals).filter(function (k) {
      return Boolean(parsed.vitals[k]);
    }).length;
    $("parser-stats").textContent =
      "Parsed " +
      vitalCount +
      " vital types, " +
      parsed.labs.length +
      " unique labs (" +
      parsed.duplicatesRemoved +
      " duplicates collapsed), " +
      parsed.imaging.length +
      " imaging impressions, " +
      parsed.micro.length +
      " micro cultures.";

    // Say so when a row could not be read, so a missing result is never silent.
    var unread = parsed.unreadLabLines || [];
    $("parser-unread").hidden = !unread.length;
    $("parser-unread").textContent = unread.length
      ? "Could not read " + unread.length + " lab " + (unread.length === 1 ? "line" : "lines") +
        ", so check the chart: " + unread.slice(0, 5).join(" / ")
      : "";

    // Vitals cards
    var v = parsed.vitals;
    var vCards = [];
    if (v.temp) {
      vCards.push({
        label: "Temp",
        val: v.temp.latest.valF + " °F",
        range:
          v.temp.count > 1
            ? "24h: " + v.temp.min + "–" + v.temp.max + " °F"
            : v.temp.latest.valC + " °C",
      });
    }
    if (v.hr) {
      vCards.push({
        label: "Heart Rate",
        val: v.hr.latest.val + " bpm",
        range:
          v.hr.count > 1
            ? "24h: " + v.hr.min + "–" + v.hr.max
            : "Latest reading",
      });
    }
    if (v.bp) {
      vCards.push({
        label: "Blood Pressure",
        val: v.bp.latest.sbp + "/" + v.bp.latest.dbp,
        range:
          v.bp.count > 1
            ? "SBP " + v.bp.minSbp + "–" + v.bp.maxSbp + " / DBP " + v.bp.minDbp + "–" + v.bp.maxDbp
            : "Latest reading",
      });
    }
    if (v.rr) {
      vCards.push({
        label: "Resp Rate",
        val: v.rr.latest.val + " /min",
        range: v.rr.count > 1 ? "24h: " + v.rr.min + "–" + v.rr.max : "Latest",
      });
    }
    if (v.spo2) {
      vCards.push({
        label: "SpO2",
        val:
          v.spo2.latest.val +
          "%" +
          (v.spo2.latest.device ? " (" + v.spo2.latest.device + ")" : ""),
        range:
          v.spo2.count > 1
            ? "24h: " + v.spo2.min + "–" + v.spo2.max + "%"
            : "Latest",
      });
    }
    if (v.weight) {
      vCards.push({
        label: "Weight",
        val: v.weight.latest.kg + " kg",
        range: v.weight.latest.lb + " lb",
      });
    }

    $("parser-vitals-wrap").hidden = vCards.length === 0;
    $("parser-vitals-cards").innerHTML = vCards
      .map(function (c) {
        return (
          '<div class="vital-card"><div class="vital-label">' +
          Utils.escapeHtml(c.label) +
          '</div><div class="vital-val">' +
          Utils.escapeHtml(c.val) +
          '</div><div class="vital-range">' +
          Utils.escapeHtml(c.range) +
          "</div></div>"
        );
      })
      .join("");

    // Visual Fishbones
    var map = parsed.labMap;
    function cellHtml(key) {
      var lab = map[key];
      if (!lab) return "<span>--</span>";
      var cls = "";
      if (lab.flag && lab.flag.indexOf("H") !== -1) cls = "val-h";
      else if (lab.flag && lab.flag.indexOf("L") !== -1) cls = "val-l";
      return (
        '<span class="' +
        cls +
        '">' +
        Utils.escapeHtml(lab.value + (lab.flag ? lab.flag : "")) +
        "</span>"
      );
    }

    var fishHtml = "";
    var hasBmp = Parser.BMP_KEYS.some(function (k) {
      return Boolean(map[k]);
    });
    if (hasBmp) {
      fishHtml +=
        '<div class="fishbone-box"><div class="fishbone-title">BMP</div>' +
        '<div class="bmp-bone">' +
        '<div class="bmp-cell top">' + cellHtml("Na") + "</div>" +
        '<div class="bmp-cell top">' + cellHtml("Cl") + "</div>" +
        '<div class="bmp-cell top last-col">' + cellHtml("BUN") + "</div>" +
        '<div class="bmp-glu">' + cellHtml("Glu") + "</div>" +
        '<div class="bmp-cell">' + cellHtml("K") + "</div>" +
        '<div class="bmp-cell">' + cellHtml("CO2") + "</div>" +
        '<div class="bmp-cell last-col">' + cellHtml("Cr") + "</div>" +
        "</div></div>";
    }
    var hasCbc = Parser.CBC_KEYS.some(function (k) {
      return Boolean(map[k]);
    });
    if (hasCbc) {
      fishHtml +=
        '<div class="fishbone-box"><div class="fishbone-title">CBC</div>' +
        '<div class="cbc-bone">' +
        '<div class="cbc-wbc">' + cellHtml("WBC") + "</div>" +
        '<div class="cbc-hgb">' + cellHtml("Hgb") + "</div>" +
        '<div class="cbc-hct">' + cellHtml("Hct") + "</div>" +
        '<div class="cbc-plt">' + cellHtml("Plt") + "</div>" +
        "</div></div>";
    }
    $("parser-fishbone-wrap").hidden = !fishHtml;
    $("parser-fishbones").innerHTML = fishHtml;

    // Labs Table
    $("parser-labs-wrap").hidden = parsed.labs.length === 0;
    $("parser-labs-body").innerHTML = parsed.labs
      .map(function (l) {
        var valClass = "";
        var flagHtml = "—";
        if (l.flag) {
          var isHigh = l.flag.indexOf("H") !== -1;
          valClass = isHigh ? "val-h" : "val-l";
          flagHtml =
            '<span class="' +
            (isHigh ? "flag-h" : "flag-l") +
            '">' +
            Utils.escapeHtml(l.flag) +
            "</span>";
        }
        var unitRef = [l.units, l.ref ? "(" + l.ref + ")" : ""]
          .filter(Boolean)
          .join(" ");
        return (
          "<tr><td><strong>" +
          Utils.escapeHtml(l.key) +
          '</strong></td><td><span class="' +
          valClass +
          '">' +
          Utils.escapeHtml(l.value) +
          "</span></td><td>" +
          flagHtml +
          "</td><td>" +
          Utils.escapeHtml(unitRef || "—") +
          "</td><td>" +
          Utils.escapeHtml(l.priorValue || "—") +
          "</td></tr>"
        );
      })
      .join("");

    // Echo, Imaging & Micro
    var diagHtml = "";
    (parsed.labComments || []).forEach(function (c) {
      diagHtml +=
        '<div class="diag-card"><strong>Lab comment' + (c.when ? " " + Utils.escapeHtml(c.when) : "") +
        "</strong>" + Utils.escapeHtml(c.text) + "</div>";
    });
    if (parsed.echo) {
      var ep = [];
      if (parsed.echo.lvef) ep.push("LVEF: " + parsed.echo.lvef);
      if (parsed.echo.rvsp) ep.push("RVSP: " + parsed.echo.rvsp);
      if (parsed.echo.valves) ep.push("Valves: " + parsed.echo.valves.join(", "));
      if (parsed.echo.wallMotion) ep.push(parsed.echo.wallMotion);
      if (parsed.echo.pericardial) ep.push(parsed.echo.pericardial);
      diagHtml +=
        '<div class="diag-card"><strong>Echocardiogram Summary</strong>' +
        Utils.escapeHtml(ep.join(" | ")) +
        "</div>";
    }
    parsed.imaging.forEach(function (img) {
      diagHtml +=
        '<div class="diag-card"><strong>' +
        Utils.escapeHtml(img.study) +
        "</strong>" +
        Utils.escapeHtml(img.text) +
        "</div>";
    });
    parsed.micro.forEach(function (c) {
      var tags = c.susceptibilities
        .map(function (s) {
          var cls = s.interp === "S" ? "susc-s" : "susc-r";
          return (
            '<span class="susc-tag ' +
            cls +
            '">' +
            Utils.escapeHtml(s.drug + " " + s.mic + " (" + s.interp + ")") +
            "</span>"
          );
        })
        .join("");
      diagHtml +=
        '<div class="diag-card"><strong>' +
        Utils.escapeHtml(c.header) +
        "</strong><div>" +
        Utils.escapeHtml(c.result) +
        "</div>" +
        (tags ? '<div class="mt-sm">' + tags + "</div>" : "") +
        "</div>";
    });
    $("parser-diag-wrap").hidden = !diagHtml;
    $("parser-diag-cards").innerHTML = diagHtml;

    // Plain-text output
    $("parser-output").textContent = Parser.formatCprsText(parsed, {
      abnormalOnly: $("opt-parser-abnormal").checked,
      fishbone: $("opt-parser-fishbone").checked,
      includeImaging: $("opt-parser-imaging").checked,
      includeMicro: $("opt-parser-micro").checked,
      includeMeds: $("opt-parser-meds").checked,
    });
  }

  // ---------------- MODULE 2: MED REC ----------------
  function getPatientRenalParams() {
    var scr = parseFloat($("mr-scr").value);
    var age = parseFloat($("mr-age").value);
    var sex = $("mr-sex").value === "F" ? "F" : "M";
    var weightKg = parseFloat($("mr-weight").value);
    var override = parseFloat($("mr-egfr-override").value);

    var egfr = isFinite(override)
      ? override
      : Utils.calcEgfrCkdEpi2021(scr, age, sex);
    var crcl = Utils.calcCrCl(scr, age, weightKg, sex);

    var readout = "eGFR: —";
    if (egfr != null) {
      readout = "eGFR: " + egfr + " mL/min";
      if (crcl != null) readout += " (CrCl " + crcl + ")";
    }
    $("mr-egfr-readout").textContent = readout;

    return {
      scr: isFinite(scr) ? scr : null,
      age: isFinite(age) ? age : null,
      sex: sex,
      weightKg: isFinite(weightKg) ? weightKg : null,
      egfr: egfr,
      crcl: crcl,
    };
  }

  function renderMedRec() {
    var priorText = $("mr-prior-input").value;
    var currentText = $("mr-current-input").value;
    var params = getPatientRenalParams();

    if (!priorText.trim() && !currentText.trim()) {
      sessionState.lastMedRec = null;
      $("mr-prior-count").textContent = "0 meds";
      $("mr-current-count").textContent = "0 meds";
      $("mr-alerts").innerHTML = "";
      $("mr-diff-body").innerHTML =
        '<tr><td colspan="4" class="empty-cell">Paste medication lists above to compare.</td></tr>';
      $("mr-output").textContent = "";
      return;
    }

    var res = MedRec.reconcile(priorText, currentText, params);
    sessionState.lastMedRec = res;
    $("mr-prior-count").textContent = res.priorCount + " meds";
    $("mr-current-count").textContent = res.currentCount + " meds";

    // Safety alerts
    $("mr-alerts").innerHTML = res.alerts
      .map(function (a) {
        return (
          '<div class="alert alert-' +
          Utils.escapeHtml(a.severity) +
          '"><strong>' +
          Utils.escapeHtml(a.title) +
          "</strong> — " +
          Utils.escapeHtml(a.detail) +
          "</div>"
        );
      })
      .join("");

    // Diff table
    var filter = sessionState.medRecFilter;
    var filtered = res.rows.filter(function (r) {
      if (filter === "ALL") return true;
      if (filter === "CHANGES") return r.change !== "UNCHANGED";
      if (filter === "REMOVED") {
        return r.change === "REMOVED" || r.change === "STATUS";
      }
      return r.change === filter;
    });

    if (!filtered.length) {
      $("mr-diff-body").innerHTML =
        '<tr><td colspan="4" class="empty-cell">No medications match this filter.</td></tr>';
    } else {
      $("mr-diff-body").innerHTML = filtered
        .map(function (r) {
          var priorCell = r.prior
            ? Utils.escapeHtml(r.prior.sigSummary + " [" + r.prior.status + "]")
            : "—";
          var currCell = r.current
            ? Utils.escapeHtml(
                r.current.sigSummary + " [" + r.current.status + "]"
              )
            : "—";
          return (
            '<tr><td><span class="badge badge-' +
            Utils.escapeHtml(r.change) +
            '">' +
            Utils.escapeHtml(r.change) +
            "</span></td><td><strong>" +
            Utils.escapeHtml(r.name) +
            "</strong></td><td>" +
            priorCell +
            "</td><td>" +
            currCell +
            "</td></tr>"
          );
        })
        .join("");
    }

    $("mr-output").textContent = MedRec.formatCprsMedRecText(res, params);
  }

  // ---------------- MODULE 3: CONSULT & I-PASS ----------------
  function renderConsultSpecialtyControls() {
    var pillsEl = $("consult-specialty-pills");
    pillsEl.innerHTML = Object.keys(Consult.SPECIALTIES)
      .map(function (id) {
        var s = Consult.SPECIALTIES[id];
        var cls = sessionState.consultSpecialty === id ? "chip is-active" : "chip";
        return (
          '<button type="button" class="' +
          cls +
          '" data-spec="' +
          Utils.escapeHtml(id) +
          '">' +
          Utils.escapeHtml(s.name) +
          "</button>"
        );
      })
      .join("");

    var spec = Consult.SPECIALTIES[sessionState.consultSpecialty];
    $("consult-form-title").textContent = spec.name;
    $("consult-question-wrap").hidden = spec.isHandoff;
    if (!spec.isHandoff && !$("consult-question").value) {
      $("consult-question").placeholder = spec.defaultQuestion;
    }

    // Prerequisites
    var checked = sessionState.consultChecked[spec.id] || {};
    $("consult-prereq-list").innerHTML = spec.prerequisites
      .map(function (p) {
        var isChecked = Boolean(checked[p.id]);
        return (
          '<label class="prereq-item"><input type="checkbox" data-prereq="' +
          Utils.escapeHtml(p.id) +
          '"' +
          (isChecked ? " checked" : "") +
          " /><span>" +
          Utils.escapeHtml(p.label) +
          (p.critical ? '<span class="req-tag">REQUIRED</span>' : "") +
          "</span></label>"
        );
      })
      .join("");

    // Dynamic fields
    var vals = sessionState.consultFields[spec.id] || {};
    $("consult-dynamic-fields").innerHTML = spec.fields
      .map(function (f) {
        var isLong = f.id === "actions" || f.id === "contingency";
        var val = vals[f.id] || "";
        if (isLong) {
          return (
            '<label class="field"><span>' +
            Utils.escapeHtml(f.label) +
            '</span><textarea rows="3" data-cfield="' +
            Utils.escapeHtml(f.id) +
            '" placeholder="' +
            Utils.escapeHtml(f.placeholder) +
            '">' +
            Utils.escapeHtml(val) +
            "</textarea></label>"
          );
        }
        return (
          '<label class="field"><span>' +
          Utils.escapeHtml(f.label) +
          '</span><input type="text" data-cfield="' +
          Utils.escapeHtml(f.id) +
          '" value="' +
          Utils.escapeHtml(val) +
          '" placeholder="' +
          Utils.escapeHtml(f.placeholder) +
          '" /></label>'
        );
      })
      .join("");

    renderConsultOutput();
  }

  function renderConsultOutput() {
    var spec = Consult.SPECIALTIES[sessionState.consultSpecialty];
    var checked = sessionState.consultChecked[spec.id] || {};
    var fieldValues = sessionState.consultFields[spec.id] || {};

    var valRes = Consult.validatePrerequisites(spec.id, checked);
    var badge = $("consult-prereq-badge");
    var warnBanner = $("consult-warning-banner");

    if (valRes.allCriticalMet) {
      badge.textContent = "All Required Checked";
      badge.className = "badge badge-ADDED";
      warnBanner.hidden = true;
    } else {
      badge.textContent = valRes.missingCritical.length + " Required Missing";
      badge.className = "badge badge-REMOVED";
      warnBanner.hidden = false;
      warnBanner.innerHTML =
        "<strong>Missing Prerequisites Before Calling/Placing:</strong> " +
        valRes.missingCritical
          .map(function (m) {
            return Utils.escapeHtml(m.label);
          })
          .join(" • ");
    }

    $("consult-output").textContent = Consult.formatConsultOutput({
      specialtyId: spec.id,
      question: $("consult-question").value,
      urgency: $("consult-urgency").value,
      clinicalContext: $("consult-context").value,
      vitalsLabs: $("consult-vitals-labs").value,
      checked: checked,
      fieldValues: fieldValues,
    });
  }

  // ---------------- MODULE 4: VA FORMULARY ----------------
  function renderFormularyFilters() {
    var cats = ["ALL"];
    sessionState.formularyEntries.forEach(function (e) {
      if (cats.indexOf(e.category) === -1) cats.push(e.category);
    });
    $("formulary-category-pills").innerHTML = cats
      .map(function (c) {
        var cls = sessionState.formularyCategory === c ? "chip is-active" : "chip";
        return (
          '<button type="button" class="' +
          cls +
          '" data-fcat="' +
          Utils.escapeHtml(c) +
          '">' +
          Utils.escapeHtml(c === "ALL" ? "All Categories" : c) +
          "</button>"
        );
      })
      .join("");
  }

  function renderFormularyResults() {
    var query = $("formulary-search").value;
    var tier = $("formulary-tier").value;
    var list = Formulary.searchEntries(
      sessionState.formularyEntries,
      query,
      sessionState.formularyCategory,
      tier
    );

    if (!list.length) {
      $("formulary-results").innerHTML =
        '<div class="panel empty-state">No matching VA formulary or order-set entries found.</div>';
      return;
    }

    $("formulary-results").innerHTML = list
      .map(function (item) {
        var tierCls =
          item.tier === "Formulary"
            ? "tier-Formulary"
            : item.tier.indexOf("PADR") !== -1
              ? "tier-PADR"
              : "tier-CFU";
        return (
          '<article class="form-card">' +
          '<div class="form-card-head">' +
          '<div><h3>' +
          Utils.escapeHtml(item.generic) +
          "</h3>" +
          (item.brand
            ? '<div class="form-brand">' + Utils.escapeHtml(item.brand) + " · " + Utils.escapeHtml(item.category) + "</div>"
            : '<div class="form-brand">' + Utils.escapeHtml(item.category) + "</div>") +
          '</div><span class="badge ' +
          tierCls +
          '">' +
          Utils.escapeHtml(item.tier) +
          "</span></div>" +
          '<div class="form-detail"><strong>Indication:</strong> ' +
          Utils.escapeHtml(item.indication) +
          "</div>" +
          '<div class="form-detail"><strong>Criteria / Notes:</strong> ' +
          Utils.escapeHtml(item.criteria) +
          "</div>" +
          '<div class="form-detail"><strong>Labs / Monitoring:</strong> ' +
          Utils.escapeHtml(item.baselineLabs) +
          "</div>" +
          '<div class="cprs-path">' +
          Utils.escapeHtml(item.cprsPath) +
          "</div>" +
          '<div class="btn-row">' +
          '<button type="button" class="btn btn-primary btn-sm" data-copy-entry="' +
          Utils.escapeHtml(item.id) +
          '">' +
          (item.justification ? "Copy PADR / CFU Template" : "Copy Order Summary") +
          "</button></div></article>"
        );
      })
      .join("");
  }

  // ---------------- MODULE 5: COHORT EXTRACTOR ----------------
  function renderExtractorFiles() {
    $("ext-file-list").innerHTML = sessionState.extFiles
      .map(function (f) {
        return (
          '<span class="file-chip">' +
          Utils.escapeHtml(f.name) +
          " (" +
          f.text.length +
          " chars)</span>"
        );
      })
      .join("");

    var warnings = Extractor.detectPotentialPhi(sessionState.extFiles);
    var warnEl = $("ext-phi-warning");
    if (warnings.length) {
      warnEl.hidden = false;
      warnEl.innerHTML =
        "<strong>Potential PHI Pattern Detected:</strong> " +
        warnings
          .map(function (w) {
            return Utils.escapeHtml(w.file + " (" + w.reasons.join(", ") + ")");
          })
          .join("; ") +
        ". Verify files are properly de-identified before exporting.";
    } else {
      warnEl.hidden = true;
    }
  }

  function renderExtractorRules() {
    $("ext-preset-pills").innerHTML = Extractor.PRESET_RULES.map(function (p) {
      return (
        '<button type="button" class="chip" data-preset="' +
        Utils.escapeHtml(p.id) +
        '">+ ' +
        Utils.escapeHtml(p.label) +
        "</button>"
      );
    }).join("");

    $("ext-active-rules").innerHTML = sessionState.extRules
      .map(function (r, idx) {
        return (
          '<div class="rule-row"><span><strong>' +
          Utils.escapeHtml(r.label) +
          "</strong> — <code>" +
          Utils.escapeHtml(r.pattern) +
          "</code> (grp " +
          Utils.escapeHtml(r.captureGroup || 0) +
          ')</span><button type="button" class="btn btn-ghost btn-sm" data-del-rule="' +
          idx +
          '">Remove</button></div>'
        );
      })
      .join("");
  }

  function runAndRenderExtractor() {
    if (!sessionState.extFiles.length) {
      sessionState.extResult = { rows: [], errors: [], phiWarnings: [] };
      $("ext-match-count").textContent = "0 matches";
      $("ext-results-body").innerHTML =
        '<tr><td colspan="5" class="empty-cell">Load .txt files and click Run Extraction.</td></tr>';
      return;
    }

    var res = Extractor.runExtraction(
      sessionState.extFiles,
      sessionState.extRules
    );
    sessionState.extResult = res;

    if (res.errors.length) {
      showToast("Regex error in rule: " + res.errors[0].ruleLabel);
    }

    $("ext-match-count").textContent = res.rows.length + " matches";
    if (!res.rows.length) {
      $("ext-results-body").innerHTML =
        '<tr><td colspan="5" class="empty-cell">No matches found for current rules.</td></tr>';
      return;
    }

    $("ext-results-body").innerHTML = res.rows
      .map(function (r, idx) {
        var rowCls =
          r.status === "verified"
            ? "row-verified"
            : r.status === "excluded"
              ? "row-excluded"
              : "";
        return (
          '<tr class="' +
          rowCls +
          '"><td>' +
          Utils.escapeHtml(r.file) +
          "</td><td>" +
          Utils.escapeHtml(r.ruleLabel) +
          "</td><td><strong>" +
          Utils.escapeHtml(r.value) +
          "</strong></td><td><code>" +
          Utils.escapeHtml(r.snippet) +
          '</code></td><td><div class="btn-row">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-audit-idx="' +
          idx +
          '" data-audit-val="verified">Verify</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-audit-idx="' +
          idx +
          '" data-audit-val="excluded">Exclude</button>' +
          "</div></td></tr>"
        );
      })
      .join("");
  }

  // ---------------- MODULE 6: DISCHARGE TRANSLATOR ----------------
  function renderDischargeFlagPills() {
    $("dc-flag-pills").innerHTML = Object.keys(Discharge.RED_FLAG_PRESETS)
      .map(function (k) {
        var p = Discharge.RED_FLAG_PRESETS[k];
        var active = sessionState.dcFlags.indexOf(k) !== -1;
        return (
          '<button type="button" class="chip' +
          (active ? " is-active" : "") +
          '" data-dcflag="' +
          Utils.escapeHtml(k) +
          '">' +
          Utils.escapeHtml(p.label) +
          "</button>"
        );
      })
      .join("");
  }

  function renderDischarge() {
    var out = Discharge.generateDischargeOutputs({
      primaryDx: $("dc-dx").value,
      hospitalCourse: $("dc-course").value,
      medChanges: $("dc-meds").value,
      pending: $("dc-pending").value,
      followUp: $("dc-followup").value,
      flagKeys: sessionState.dcFlags,
    });
    $("dc-provider-output").textContent = out.providerText;
    $("dc-patient-output").textContent = out.patientText;
  }

  // ---------------- WIPE & AUDIT ----------------
  function wipeAllSessionData() {
    // Paste cleaner and unsaved template draft
    $("clean-input").value = "";
    renderCleaner();
    clearOwnForm();

    // Module 1
    $("parser-input").value = "";
    renderParser();

    // Module 2
    $("mr-scr").value = "";
    $("mr-age").value = "";
    $("mr-weight").value = "";
    $("mr-egfr-override").value = "";
    $("mr-prior-input").value = "";
    $("mr-current-input").value = "";
    renderMedRec();

    // Module 3
    sessionState.consultChecked = {};
    sessionState.consultFields = {};
    $("consult-question").value = "";
    $("consult-urgency").value = "";
    $("consult-context").value = "";
    $("consult-vitals-labs").value = "";
    renderConsultSpecialtyControls();

    // Module 4 search input only (keep user's non-PHI facility settings)
    $("formulary-search").value = "";
    renderFormularyResults();

    // Module 5
    sessionState.extFiles = [];
    sessionState.extResult = { rows: [], errors: [], phiWarnings: [] };
    $("ext-file-input").value = "";
    renderExtractorFiles();
    runAndRenderExtractor();

    // Module 6
    $("dc-dx").value = "";
    $("dc-course").value = "";
    $("dc-meds").value = "";
    $("dc-pending").value = "";
    $("dc-followup").value = "";
    sessionState.dcFlags = ["general"];
    renderDischargeFlagPills();
    renderDischarge();

    showToast("All session clinical data wiped from memory.");
  }

  function openAuditModal() {
    var dump = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        var val = localStorage.getItem(key) || "";
        dump[key] =
          val.length > 160 ? val.slice(0, 160) + "... (" + val.length + " chars)" : val;
      }
    } catch (_e) {
      dump.error = "localStorage unavailable";
    }
    $("audit-storage-dump").textContent =
      Object.keys(dump).length > 0
        ? JSON.stringify(dump, null, 2)
        : "(empty — no keys stored)";
    $("audit-modal").hidden = false;
  }

  // ---------------- WIRE EVENTS ----------------
  function bindEvents() {
    // Navigation & drawer
    document.querySelectorAll(".nav-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchModule(btn.getAttribute("data-module"));
      });
    });
    $("btn-menu-toggle").addEventListener("click", function () {
      var open = !$("sidebar").classList.contains("is-open");
      setDrawerOpen(open);
    });
    $("sidebar-scrim").addEventListener("click", function () {
      setDrawerOpen(false);
    });

    // Global Wipe & Audit
    $("btn-wipe-all").addEventListener("click", wipeAllSessionData);
    $("btn-open-audit").addEventListener("click", openAuditModal);
    $("btn-audit-close").addEventListener("click", function () {
      $("audit-modal").hidden = true;
    });

    // Module 1: Parser
    $("parser-input").addEventListener("input", renderParser);
    [
      "opt-parser-abnormal",
      "opt-parser-fishbone",
      "opt-parser-imaging",
      "opt-parser-micro",
      "opt-parser-meds",
    ].forEach(function (id) {
      $(id).addEventListener("change", renderParser);
    });
    $("btn-parser-sample").addEventListener("click", function () {
      $("parser-input").value = Samples.parserInpatient;
      renderParser();
      showToast("Loaded synthetic inpatient case.");
    });
    $("btn-parser-clear").addEventListener("click", function () {
      $("parser-input").value = "";
      renderParser();
    });
    $("btn-parser-copy").addEventListener("click", function () {
      copyText($("parser-output").textContent, this);
    });

    // Module 2: Med Rec
    [
      "mr-scr",
      "mr-age",
      "mr-sex",
      "mr-weight",
      "mr-egfr-override",
      "mr-prior-input",
      "mr-current-input",
    ].forEach(function (id) {
      $(id).addEventListener("input", renderMedRec);
      $(id).addEventListener("change", renderMedRec);
    });
    $("btn-medrec-sample").addEventListener("click", function () {
      $("mr-scr").value = "1.9";
      $("mr-age").value = "82";
      $("mr-sex").value = "M";
      $("mr-weight").value = "58";
      $("mr-egfr-override").value = "";
      $("mr-prior-input").value = Samples.medRecPrior;
      $("mr-current-input").value = Samples.medRecCurrent;
      renderMedRec();
      showToast("Loaded synthetic medication lists.");
    });
    $("btn-medrec-swap").addEventListener("click", function () {
      var tmp = $("mr-prior-input").value;
      $("mr-prior-input").value = $("mr-current-input").value;
      $("mr-current-input").value = tmp;
      renderMedRec();
    });
    $("btn-medrec-clear").addEventListener("click", function () {
      $("mr-prior-input").value = "";
      $("mr-current-input").value = "";
      renderMedRec();
    });
    $("mr-filter-pills").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-filter]");
      if (!btn) return;
      sessionState.medRecFilter = btn.getAttribute("data-filter");
      $("mr-filter-pills")
        .querySelectorAll(".chip")
        .forEach(function (c) {
          c.classList.toggle("is-active", c === btn);
        });
      renderMedRec();
    });
    $("btn-medrec-copy").addEventListener("click", function () {
      copyText($("mr-output").textContent, this);
    });

    // Module 3: Consult
    $("consult-specialty-pills").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-spec]");
      if (!btn) return;
      sessionState.consultSpecialty = btn.getAttribute("data-spec");
      renderConsultSpecialtyControls();
    });
    $("consult-prereq-list").addEventListener("change", function (e) {
      var cb = e.target.closest("[data-prereq]");
      if (!cb) return;
      var specId = sessionState.consultSpecialty;
      sessionState.consultChecked[specId] =
        sessionState.consultChecked[specId] || {};
      sessionState.consultChecked[specId][cb.getAttribute("data-prereq")] =
        cb.checked;
      renderConsultOutput();
    });
    $("consult-dynamic-fields").addEventListener("input", function (e) {
      var inp = e.target.closest("[data-cfield]");
      if (!inp) return;
      var specId = sessionState.consultSpecialty;
      sessionState.consultFields[specId] =
        sessionState.consultFields[specId] || {};
      sessionState.consultFields[specId][inp.getAttribute("data-cfield")] =
        inp.value;
      renderConsultOutput();
    });
    ["consult-question", "consult-urgency", "consult-context", "consult-vitals-labs"].forEach(
      function (id) {
        $(id).addEventListener("input", renderConsultOutput);
      }
    );
    $("btn-consult-pull").addEventListener("click", function () {
      if (!sessionState.lastParsed) {
        showToast("Parse a note in Tool 1 first.");
        return;
      }
      $("consult-vitals-labs").value = Parser.formatCprsText(
        sessionState.lastParsed,
        {
          abnormalOnly: false,
          fishbone: false,
          includeMeds: false,
          includeImaging: true,
          includeMicro: true,
        }
      );
      renderConsultOutput();
      showToast("Pulled vitals, labs, and diagnostics from Parser.");
    });
    $("btn-consult-clear").addEventListener("click", function () {
      sessionState.consultChecked[sessionState.consultSpecialty] = {};
      sessionState.consultFields[sessionState.consultSpecialty] = {};
      $("consult-question").value = "";
      $("consult-urgency").value = "";
      $("consult-context").value = "";
      $("consult-vitals-labs").value = "";
      renderConsultSpecialtyControls();
    });
    $("btn-consult-copy").addEventListener("click", function () {
      copyText($("consult-output").textContent, this);
    });

    // Module 4: Formulary
    $("formulary-search").addEventListener("input", renderFormularyResults);
    $("formulary-tier").addEventListener("change", renderFormularyResults);
    $("formulary-category-pills").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-fcat]");
      if (!btn) return;
      sessionState.formularyCategory = btn.getAttribute("data-fcat");
      renderFormularyFilters();
      renderFormularyResults();
    });
    $("formulary-results").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy-entry]");
      if (!btn) return;
      var id = btn.getAttribute("data-copy-entry");
      var entry = sessionState.formularyEntries.find(function (x) {
        return x.id === id;
      });
      if (entry) {
        copyText(
          entry.justification || Formulary.formatCardCopy(entry),
          btn
        );
      }
    });
    $("btn-formulary-edit").addEventListener("click", function () {
      $("formulary-json-error").hidden = true;
      $("formulary-json-editor").value = JSON.stringify(
        sessionState.formularyEntries,
        null,
        2
      );
      $("formulary-modal").hidden = false;
    });
    $("btn-modal-close").addEventListener("click", function () {
      $("formulary-modal").hidden = true;
    });
    $("btn-json-cancel").addEventListener("click", function () {
      $("formulary-modal").hidden = true;
    });
    $("btn-json-save").addEventListener("click", function () {
      try {
        var parsed = JSON.parse($("formulary-json-editor").value);
        sessionState.formularyEntries = Formulary.saveEntries(parsed);
        sessionState.formularyCategory = "ALL";
        renderFormularyFilters();
        renderFormularyResults();
        $("formulary-modal").hidden = true;
        showToast("Saved custom local formulary JSON.");
      } catch (err) {
        $("formulary-json-error").hidden = false;
        $("formulary-json-error").textContent = "Invalid JSON: " + err.message;
      }
    });
    $("btn-json-export").addEventListener("click", function () {
      var blob = new Blob(
        [JSON.stringify(sessionState.formularyEntries, null, 2)],
        { type: "application/json" }
      );
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "cprs-formulary-custom.json";
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
      }, 1000);
    });
    $("btn-formulary-reset").addEventListener("click", function () {
      sessionState.formularyEntries = Formulary.resetEntries();
      sessionState.formularyCategory = "ALL";
      renderFormularyFilters();
      renderFormularyResults();
      showToast("Formulary reset to default reference entries.");
    });

    // Module 5: Extractor
    function loadFiles(fileList) {
      var files = Array.prototype.slice.call(fileList || []);
      if (!files.length) return;
      Promise.all(
        files.map(function (file) {
          return file.text().then(function (txt) {
            return { name: file.name, text: txt };
          });
        })
      ).then(function (loaded) {
        sessionState.extFiles = sessionState.extFiles.concat(loaded);
        renderExtractorFiles();
        runAndRenderExtractor();
      });
    }

    $("ext-file-input").addEventListener("change", function (e) {
      loadFiles(e.target.files);
    });
    var dz = $("ext-dropzone");
    dz.addEventListener("dragover", function (e) {
      e.preventDefault();
      dz.classList.add("is-dragover");
    });
    dz.addEventListener("dragleave", function () {
      dz.classList.remove("is-dragover");
    });
    dz.addEventListener("drop", function (e) {
      e.preventDefault();
      dz.classList.remove("is-dragover");
      loadFiles(e.dataTransfer.files);
    });
    $("btn-ext-sample").addEventListener("click", function () {
      sessionState.extFiles = Samples.extractorNotes.slice();
      renderExtractorFiles();
      runAndRenderExtractor();
      showToast("Loaded 4 synthetic de-identified notes.");
    });
    $("btn-ext-clear").addEventListener("click", function () {
      sessionState.extFiles = [];
      $("ext-file-input").value = "";
      renderExtractorFiles();
      runAndRenderExtractor();
    });
    $("ext-preset-pills").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-preset]");
      if (!btn) return;
      var pid = btn.getAttribute("data-preset");
      var preset = Extractor.PRESET_RULES.find(function (p) {
        return p.id === pid;
      });
      if (preset) {
        sessionState.extRules.push(Object.assign({}, preset));
        renderExtractorRules();
        runAndRenderExtractor();
      }
    });
    $("btn-ext-add-rule").addEventListener("click", function () {
      var label = $("ext-rule-label").value.trim();
      var pattern = $("ext-rule-pattern").value.trim();
      var group = parseInt($("ext-rule-group").value, 10) || 0;
      if (!pattern) {
        showToast("Enter a regex or keyword pattern.");
        return;
      }
      var check = Extractor.compileRule({ pattern: pattern, flags: "gi" });
      if (!check.ok) {
        showToast("Invalid regex: " + check.error);
        return;
      }
      sessionState.extRules.push({
        id: "custom-" + Date.now(),
        label: label || pattern,
        pattern: pattern,
        flags: "gi",
        captureGroup: group,
      });
      $("ext-rule-label").value = "";
      $("ext-rule-pattern").value = "";
      $("ext-rule-group").value = "0";
      renderExtractorRules();
      runAndRenderExtractor();
    });
    $("ext-active-rules").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-del-rule]");
      if (!btn) return;
      var idx = parseInt(btn.getAttribute("data-del-rule"), 10);
      sessionState.extRules.splice(idx, 1);
      renderExtractorRules();
      runAndRenderExtractor();
    });
    $("btn-ext-run").addEventListener("click", runAndRenderExtractor);
    $("ext-results-body").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-audit-idx]");
      if (!btn) return;
      var idx = parseInt(btn.getAttribute("data-audit-idx"), 10);
      var val = btn.getAttribute("data-audit-val");
      if (sessionState.extResult.rows[idx]) {
        sessionState.extResult.rows[idx].status =
          sessionState.extResult.rows[idx].status === val ? "unreviewed" : val;
        // Update row visual without re-running regexes
        var tr = btn.closest("tr");
        tr.classList.toggle(
          "row-verified",
          sessionState.extResult.rows[idx].status === "verified"
        );
        tr.classList.toggle(
          "row-excluded",
          sessionState.extResult.rows[idx].status === "excluded"
        );
      }
    });
    $("btn-ext-csv").addEventListener("click", function () {
      if (!sessionState.extResult.rows.length) {
        showToast("Run an extraction first.");
        return;
      }
      var csv = Extractor.toCsv(sessionState.extResult.rows, false);
      var blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "cprs-cohort-extract.csv";
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
      }, 1000);
    });

    // Module 6: Discharge
    ["dc-dx", "dc-course", "dc-meds", "dc-pending", "dc-followup"].forEach(
      function (id) {
        $(id).addEventListener("input", renderDischarge);
      }
    );
    $("dc-flag-pills").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-dcflag]");
      if (!btn) return;
      var k = btn.getAttribute("data-dcflag");
      var idx = sessionState.dcFlags.indexOf(k);
      if (idx === -1) sessionState.dcFlags.push(k);
      else sessionState.dcFlags.splice(idx, 1);
      renderDischargeFlagPills();
      renderDischarge();
    });
    $("btn-dc-sample").addEventListener("click", function () {
      $("dc-dx").value = "Acute decompensated HFrEF, RLL CAP, resolved AKI";
      $("dc-course").value = Samples.dischargeCourse;
      $("dc-meds").value = "";
      $("dc-pending").value = "Final sputum culture sensitivities";
      $("dc-followup").value = "";
      sessionState.dcFlags = ["chf", "pneumonia", "aki"];
      renderDischargeFlagPills();
      renderDischarge();
      showToast("Loaded synthetic discharge scenario.");
    });
    $("btn-dc-clear").addEventListener("click", function () {
      $("dc-dx").value = "";
      $("dc-course").value = "";
      $("dc-meds").value = "";
      $("dc-pending").value = "";
      $("dc-followup").value = "";
      sessionState.dcFlags = ["general"];
      renderDischargeFlagPills();
      renderDischarge();
    });
    $("btn-dc-copy-prov").addEventListener("click", function () {
      copyText($("dc-provider-output").textContent, this);
    });
    $("btn-dc-copy-pat").addEventListener("click", function () {
      copyText($("dc-patient-output").textContent, this);
    });

    // Setup
    $("setup-search").addEventListener("input", renderSetupSearch);
    $("btn-setup-print").addEventListener("click", function () {
      window.print();
    });
    $("setup-list").addEventListener("change", function (e) {
      var id = e.target.getAttribute("data-setup");
      if (!id) return;
      sessionState.setupDone = sessionState.setupDone.filter(function (x) {
        return x !== id;
      });
      if (e.target.checked) sessionState.setupDone.push(id);
      e.target.closest(".setup-item").classList.toggle("is-done", e.target.checked);
      Guide.saveDone(window.localStorage, sessionState.setupDone);
      renderSetupProgress();
    });
    $("setup-list").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-goto]");
      if (btn) switchModule(btn.getAttribute("data-goto"));
    });

    // Templates
    $("tpl-list").addEventListener("change", function (e) {
      var id = e.target.getAttribute("data-tpl");
      if (!id) return;
      sessionState.tplSelected = sessionState.tplSelected.filter(function (x) {
        return x !== id;
      });
      if (e.target.checked) sessionState.tplSelected.push(id);
      renderTemplateList();
      var again = $("tpl-list").querySelector('[data-tpl="' + id + '"]');
      if (again) again.focus();
    });
    $("tpl-list").addEventListener("click", function (e) {
      var show = e.target.closest("[data-tpl-show]");
      var edit = e.target.closest("[data-tpl-edit]");
      var del = e.target.closest("[data-tpl-del]");
      if (show) {
        sessionState.tplPreview = show.getAttribute("data-tpl-show");
      } else if (edit) {
        var item = sessionState.tplPrefs.custom.find(function (c) {
          return c.id === edit.getAttribute("data-tpl-edit");
        });
        sessionState.tplEditing = item.id;
        sessionState.tplPreview = item.id;
        $("tpl-own-name").value = item.name;
        $("tpl-own-kind").value = item.kind;
        $("tpl-own-text").value = item.source;
        $("btn-tpl-save").textContent = "Save changes";
        renderOwnHints();
        $("tpl-own-name").focus();
      } else if (del) {
        var delId = del.getAttribute("data-tpl-del");
        var gone = findTemplate(delId);
        if (!window.confirm('Delete "' + gone.name + '" from this browser? A copy already in CPRS stays there.')) return;
        sessionState.tplPrefs.custom = sessionState.tplPrefs.custom.filter(function (c) {
          return c.id !== delId;
        });
        if (sessionState.tplEditing === delId) clearOwnForm();
        if (sessionState.tplPreview === delId) sessionState.tplPreview = Templates.LIBRARY[0].id;
        Templates.savePrefs(window.localStorage, sessionState.tplPrefs);
      } else {
        return;
      }
      renderTemplateList();
      renderTemplatePreview();
    });
    $("btn-tpl-all").addEventListener("click", function () {
      sessionState.tplSelected = allTemplates().map(function (t) {
        return t.id;
      });
      renderTemplateList();
    });
    $("btn-tpl-none").addEventListener("click", function () {
      sessionState.tplSelected = [];
      renderTemplateList();
    });
    $("tpl-objects").addEventListener("input", function (e) {
      var id = e.target.getAttribute("data-tpl-obj");
      if (!id) return;
      sessionState.tplPrefs.objects[id] = e.target.value;
      Templates.savePrefs(window.localStorage, sessionState.tplPrefs);
      renderTemplatePreview();
    });
    $("btn-tpl-objreset").addEventListener("click", function () {
      sessionState.tplPrefs.objects = Templates.defaultObjects();
      Templates.savePrefs(window.localStorage, sessionState.tplPrefs);
      renderTemplateObjects();
      renderTemplatePreview();
    });
    $("btn-tpl-download").addEventListener("click", function () {
      var xml = currentTxml();
      if (!xml) return;
      downloadFile("workbench.txml", xml, "application/octet-stream");
      showToast("Downloaded workbench.txml. Next: import it in CPRS.");
    });
    $("btn-tpl-copyfile").addEventListener("click", function () {
      var xml = currentTxml();
      if (xml) copyText(xml, this, "Copied. Paste into Notepad and save as workbench.txml.");
    });
    $("btn-tpl-copy").addEventListener("click", function () {
      // CPRS only fills |OBJECTS| inside a template, so pasted text gets blanks.
      var t = findTemplate(sessionState.tplPreview) || Templates.LIBRARY[0];
      var text = Templates.previewText(t, sessionState.tplPrefs.objects).replace(/\|[^|\n]+\|/g, "@@@");
      copyText(text, this, "Copied, with @@@ where CPRS data would go.");
    });
    $("tpl-own-kind").addEventListener("change", renderOwnHints);
    $("btn-tpl-save").addEventListener("click", saveOwnTemplate);
    $("btn-tpl-example").addEventListener("click", function () {
      if ($("tpl-own-text").value.trim() && !window.confirm("Replace what you have typed with the example?")) return;
      var ex = OWN_EXAMPLE[$("tpl-own-kind").value];
      clearOwnForm();
      $("tpl-own-name").value = ex.name;
      $("tpl-own-text").value = ex.text;
    });

    // Paste cleaner
    $("clean-input").addEventListener("input", renderCleaner);
    ["opt-clean-wrap", "opt-clean-consult", "opt-clean-markdown"].forEach(function (id) {
      $(id).addEventListener("change", renderCleaner);
    });
    $("btn-clean-sample").addEventListener("click", function () {
      $("clean-input").value = CLEAN_SAMPLE;
      renderCleaner();
    });
    $("btn-clean-clear").addEventListener("click", function () {
      $("clean-input").value = "";
      renderCleaner();
    });
    $("btn-clean-copy").addEventListener("click", function () {
      copyText($("clean-output").textContent, this, "Copied. Ready to paste into CPRS.");
    });

    window.addEventListener("hashchange", function () {
      var id = location.hash.slice(1);
      if (id !== sessionState.activeModule) switchModule(id);
    });

    // Escape key closes modals
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        $("formulary-modal").hidden = true;
        $("audit-modal").hidden = true;
        setDrawerOpen(false);
      }
    });
  }

  function init() {
    initTheme();
    sessionState.setupDone = Guide.loadDone(window.localStorage);
    sessionState.tplPrefs = Templates.loadPrefs(window.localStorage);
    sessionState.tplPrefs.custom.forEach(function (c) {
      sessionState.tplSelected.push(c.id);
    });
    bindEvents();
    renderSetup();
    renderSetupSearch();
    renderTemplateList();
    renderTemplatePreview();
    renderTemplateObjects();
    renderOwnHints();
    if (MODULES[location.hash.slice(1)]) switchModule(location.hash.slice(1));
    renderConsultSpecialtyControls();
    renderFormularyFilters();
    renderFormularyResults();
    renderExtractorRules();
    renderDischargeFlagPills();
    renderDischarge();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

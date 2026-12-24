/* Interactive previews on machaalanimd.github.io */
(function () {
  "use strict";

  var FOLIO_SNIPPETS = {
    hf: {
      cat: "CARDIOLOGY · HFrEF & HFpEF",
      title: "Acute Decompensated Heart Failure",
      body: 'Assess congestion vs. perfusion ("wet/dry, warm/cold"); start IV loop diuretic at 1–2.5× home daily dose and optimize 4-pillar GDMT before discharge.',
    },
    aki: {
      cat: "NEPHROLOGY · RENAL PARENCHYMA",
      title: "Acute Kidney Injury (AKI)",
      body: "Differentiate prerenal, intrinsic (ATN/AIN), and postrenal obstruction with UA microscopy, FENa/FEUrea, and renal ultrasound; hold nephrotoxins early.",
    },
    sepsis: {
      cat: "CRITICAL CARE · INFECTIOUS DISEASE",
      title: "Sepsis & Septic Shock",
      body: "Obtain blood cultures before broad-spectrum antimicrobials, administer balanced crystalloid resuscitation for hypoperfusion, and target MAP ≥65 mmHg.",
    },
    afib: {
      cat: "CARDIOLOGY · ARRHYTHMIAS",
      title: "Atrial Fibrillation & Flutter",
      body: "Evaluate hemodynamic stability, rate vs. rhythm control, reversible triggers (thyroid, PE, infection), and CHA2DS2-VASc anticoagulation eligibility.",
    },
  };

  var CPRS_TABS = {
    template:
      '<pre class="mini-mono">VITALS (most recent):\n  BP:     |BLOOD PRESSURE|\n  Pulse:  |PULSE|\n\n[ ] VTE prophylaxis:\n      ( ) Pharmacologic: @@@\n      ( ) Mechanical only, because: @@@</pre>',
    fishbone:
      '<pre class="mini-mono">  131(L) |  97(L) | 36(H) /\n' +
      "  -------+--------+------&lt; 154(H)\n" +
      "   4.9   |  21(L) | 1.9*  \\\n\n" +
      "LVEF 35-40% · Mod MR · RVSP 46 mmHg\n" +
      "Sputum: S. pneumoniae (CTX S, Azithro R)</pre>",
    medrec:
      '<div class="mini-alert"><strong>Duplicate Anticoagulants</strong>Apixaban 5mg BID + Enoxaparin 40mg SQ — verify bridge vs. overlap.</div>' +
      '<div class="mini-alert"><strong>Apixaban ABC Criteria Met (Age ≥80, Wt ≤60 kg, SCr ≥1.5)</strong>Verify reduction to 2.5 mg BID for NVAF.</div>',
    consult:
      '<pre class="mini-mono">INTERVENTIONAL RADIOLOGY CONSULT\n' +
      "Procedure: US-guided right thoracentesis\n" +
      "[x] INR 1.1 &amp; Plt 210 verified\n" +
      "[x] Anticoagulation held &gt;24h\n" +
      "[ ] Surrogate consent phone documented</pre>",
  };

  function init() {
    // 1. Sage row accordion
    var sageRows = document.querySelectorAll("[data-sage-row]");
    sageRows.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var wasOpen = btn.classList.contains("is-open");
        sageRows.forEach(function (other) {
          other.classList.remove("is-open");
          other.setAttribute("aria-expanded", "false");
        });
        if (!wasOpen) {
          btn.classList.add("is-open");
          btn.setAttribute("aria-expanded", "true");
        }
      });
    });

    // 2. Folio topic switcher
    var folioOut = document.getElementById("folio-peek-out");
    var folioBtns = document.querySelectorAll("[data-folio-topic]");
    folioBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-folio-topic");
        var data = FOLIO_SNIPPETS[key];
        if (!data || !folioOut) return;
        folioBtns.forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        folioOut.innerHTML =
          '<div class="fco-cat">' +
          data.cat +
          "</div><strong>" +
          data.title +
          "</strong><p>" +
          data.body +
          "</p>";
      });
    });

    // 3. CPRS preview tabs
    var cprsStage = document.getElementById("cprs-peek-stage");
    var cprsBtns = document.querySelectorAll("[data-cprs-tab]");
    cprsBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-cprs-tab");
        if (!CPRS_TABS[key] || !cprsStage) return;
        cprsBtns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", String(active));
        });
        cprsStage.innerHTML = CPRS_TABS[key];
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

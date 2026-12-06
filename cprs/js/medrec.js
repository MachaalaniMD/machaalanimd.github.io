/* CPRS Workbench — Tool 2: Medication Reconciliation & Sig-Diff Comparator
 * Parses CPRS medication lines/blocks, normalizes brand/generic & sig frequencies,
 * computes side-by-side diffs, and checks therapeutic duplications & renal dosing rules.
 */
(function (root) {
  "use strict";

  var BRAND_TO_GENERIC = {
    eliquis: "apixaban",
    xarelto: "rivaroxaban",
    pradaxa: "dabigatran",
    savaysa: "edoxaban",
    coumadin: "warfarin",
    jantoven: "warfarin",
    lovenox: "enoxaparin",
    lasix: "furosemide",
    bumex: "bumetanide",
    demadex: "torsemide",
    entresto: "sacubitril/valsartan",
    jardiance: "empagliflozin",
    farxiga: "dapagliflozin",
    invokana: "canagliflozin",
    coreg: "carvedilol",
    "toprol xl": "metoprolol succinate",
    toprol: "metoprolol succinate",
    lopressor: "metoprolol tartrate",
    norvasc: "amlodipine",
    plavix: "clopidogrel",
    brilinta: "ticagrelor",
    effient: "prasugrel",
    glucophage: "metformin",
    neurontin: "gabapentin",
    lyrica: "pregabalin",
    aldactone: "spironolactone",
    inspra: "eplerenone",
    lipitor: "atorvastatin",
    crestor: "rosuvastatin",
    zocor: "simvastatin",
    pravachol: "pravastatin",
    zestril: "lisinopril",
    prinivil: "lisinopril",
    vasotec: "enalapril",
    altace: "ramipril",
    cozaar: "losartan",
    diovan: "valsartan",
    avapro: "irbesartan",
    prilosec: "omeprazole",
    protonix: "pantoprazole",
    nexium: "esomeprazole",
    pepcid: "famotidine",
    macrobid: "nitrofurantoin",
    macrodantin: "nitrofurantoin",
    lantus: "insulin glargine",
    basaglar: "insulin glargine",
    toujeo: "insulin glargine",
    levemir: "insulin detemir",
    humalog: "insulin lispro",
    novolog: "insulin aspart",
    advil: "ibuprofen",
    motrin: "ibuprofen",
    aleve: "naproxen",
    mobic: "meloxicam",
    celebrex: "celecoxib",
    toradol: "ketorolac",
    zyloprim: "allopurinol",
    colcrys: "colchicine",
    betapace: "sotalol",
    lanoxin: "digoxin",
    maxipime: "cefepime",
  };

  var THERAPEUTIC_CLASSES = [
    {
      id: "anticoagulant",
      label: "Anticoagulants",
      severity: "critical",
      drugs: [
        "apixaban",
        "rivaroxaban",
        "dabigatran",
        "edoxaban",
        "warfarin",
        "enoxaparin",
        "heparin",
        "fondaparinux",
      ],
      note: "Duplicate anticoagulants detected. Verify whether intentional inpatient bridge/VTE prophylaxis vs. unsafe overlap.",
    },
    {
      id: "betablocker",
      label: "Beta-Blockers",
      severity: "critical",
      drugs: [
        "metoprolol succinate",
        "metoprolol tartrate",
        "metoprolol",
        "carvedilol",
        "bisoprolol",
        "atenolol",
        "propranolol",
        "labetalol",
        "nebivolol",
      ],
      note: "Multiple beta-blockers active/pending. Confirm if transitioning formulation (e.g., tartrate to succinate/carvedilol).",
    },
    {
      id: "raas",
      label: "RAAS Blockade (ACEi / ARB / ARNI)",
      severity: "critical",
      drugs: [
        "lisinopril",
        "enalapril",
        "ramipril",
        "benazepril",
        "captopril",
        "losartan",
        "valsartan",
        "irbesartan",
        "olmesartan",
        "candesartan",
        "sacubitril/valsartan",
      ],
      note: "Dual RAAS inhibition (ACEi + ARB/ARNI) increases hyperkalemia, AKI, and angioedema risk (36h washout required between ACEi and ARNI).",
    },
    {
      id: "loop",
      label: "Loop Diuretics",
      severity: "warn",
      drugs: ["furosemide", "torsemide", "bumetanide", "ethacrynic acid"],
      note: "Multiple loop diuretics active. Verify intended single agent.",
    },
    {
      id: "statin",
      label: "Statins",
      severity: "warn",
      drugs: [
        "atorvastatin",
        "rosuvastatin",
        "simvastatin",
        "pravastatin",
        "pitavastatin",
        "lovastatin",
      ],
      note: "Duplicate HMG-CoA reductase inhibitors.",
    },
    {
      id: "ppi",
      label: "Proton Pump Inhibitors",
      severity: "warn",
      drugs: [
        "omeprazole",
        "pantoprazole",
        "esomeprazole",
        "lansoprazole",
        "rabeprazole",
      ],
      note: "Duplicate PPIs active.",
    },
    {
      id: "nsaid",
      label: "NSAIDs",
      severity: "warn",
      drugs: [
        "ibuprofen",
        "naproxen",
        "meloxicam",
        "ketorolac",
        "celecoxib",
        "diclofenac",
        "indomethacin",
      ],
      note: "Multiple systemic NSAIDs increase GI bleed and AKI risk.",
    },
    {
      id: "p2y12",
      label: "P2Y12 Antiplatelets",
      severity: "critical",
      drugs: ["clopidogrel", "ticagrelor", "prasugrel"],
      note: "Duplicate P2Y12 antiplatelets active.",
    },
  ];

  function normalizeFrequency(text) {
    var s = String(text || "").toUpperCase();
    if (/\b(?:TWICE\s+(?:A\s+)?DAY|TWICE\s+DAILY|BID|Q12H|EVERY\s+12\s+HOURS?)\b/.test(s)) {
      return "BID";
    }
    if (/\b(?:THREE\s+TIMES\s+(?:A\s+)?DAY|THREE\s+TIMES\s+DAILY|TID|Q8H|EVERY\s+8\s+HOURS?)\b/.test(s)) {
      return "TID";
    }
    if (/\b(?:FOUR\s+TIMES\s+(?:A\s+)?DAY|QID|Q6H|EVERY\s+6\s+HOURS?)\b/.test(s)) {
      return "QID";
    }
    if (/\b(?:AT\s+BEDTIME|BEDTIME|QHS|HS)\b/.test(s)) {
      return "QHS";
    }
    if (/\b(?:EVERY\s+OTHER\s+DAY|QOD)\b/.test(s)) {
      return "QOD";
    }
    if (/\b(?:ONCE\s+A\s+WEEK|ONCE\s+WEEKLY|QWEEK|WEEKLY)\b/.test(s)) {
      return "WEEKLY";
    }
    if (/\b(?:ONCE\s+A\s+DAY|ONCE\s+DAILY|DAILY|QD|Q24H|EVERY\s+24\s+HOURS?|EVERY\s+DAY|EVERY\s+MORNING|QAM)\b/.test(s)) {
      return "DAILY";
    }
    if (/\b(?:Q4H|EVERY\s+4\s+HOURS?)\b/.test(s)) return "Q4H";
    if (/\b(?:PRN|AS\s+NEEDED)\b/.test(s)) return "PRN";
    return "";
  }

  function normalizeRoute(text) {
    var s = String(text || "").toUpperCase();
    if (/\b(?:BY\s+MOUTH|ORAL(?:LY)?|PO)\b/.test(s)) return "PO";
    if (/\b(?:INTRAVENOUS(?:LY)?|IVPB|IV)\b/.test(s)) return "IV";
    if (/\b(?:SUBCUTANEOUS(?:LY)?|SUBQ|SQ|SC)\b/.test(s)) return "SQ";
    if (/\b(?:INTRAMUSCULAR(?:LY)?|IM)\b/.test(s)) return "IM";
    if (/\b(?:INHAL(?:E|ATION)|INH|PUFF|NEB)\b/.test(s)) return "INH";
    if (/\b(?:TOPICAL(?:LY)?|APPLY|CREAM|OINTMENT|PATCH)\b/.test(s)) return "TOP";
    if (/\b(?:SUBLINGUAL|SL)\b/.test(s)) return "SL";
    return "";
  }

  function extractDrugKeyAndStrength(rawText) {
    var clean = String(rawText || "")
      .replace(/\[(?:ACTIVE|PENDING|HOLD|EXPIRED|DISCONTINUED|NON-VA)\]/gi, "")
      .replace(/\bStatus\s*:\s*\w+/gi, "")
      .trim();

    // Extract strength like 20MG, 6.25 MG, 40MG/0.4ML, 24/26 MG, 1GM, 100 UNITS/ML
    var strengthMatch = clean.match(
      /\b(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?\s*(?:MG(?:\/[\d.]+ML)?|MCG|GM|G|MEQ|UNITS?(?:\/ML)?|%))\b/i
    );
    var strength = strengthMatch
      ? strengthMatch[1].toLowerCase().replace(/\s+/g, "")
      : "";

    // Drug name sits before strength or before Sig / verb
    var head = strengthMatch
      ? clean.slice(0, strengthMatch.index).trim()
      : clean.split(/\b(?:TAKE|INJECT|APPLY|INHALE|USE|SIG\s*:|PO|IV|SQ|DAILY|BID|TID|QID|QHS)\b/i)[0].trim();

    head = head
      .toLowerCase()
      .replace(/\b(?:hcl|hydrochloride|sodium|potassium|tartrate\s+sa|er|xr|sr|sa|xl|cr|dr|tab|tablet|cap|capsule|syr|syringe|soln|solution|inj)\b/g, function (m) {
        // Keep tartrate vs succinate distinct for metoprolol!
        return m;
      })
      .replace(/\s+/g, " ")
      .trim();

    // Strip dosage-form/salt tokens EXCEPT keep metoprolol tartrate vs succinate distinct
    var canonical = head;
    if (/metoprolol/i.test(canonical)) {
      if (/succinate|xl|sa|er/i.test(clean)) {
        canonical = "metoprolol succinate";
      } else if (/tartrate/i.test(clean)) {
        canonical = "metoprolol tartrate";
      } else {
        canonical = "metoprolol";
      }
    } else {
      canonical = canonical
        .replace(
          /\b(?:hcl|hydrochloride|sodium|potassium|calcium|maleate|besylate|fumarate|mesylate|calcium|tab|tabs|tablet|tablets|cap|caps|capsule|capsules|syr|syringe|soln|solution|inj|injection|sa|er|xr|sr|xl|cr|dr)\b/gi,
          ""
        )
        .replace(/\s+/g, " ")
        .trim();
    }

    // Check brand-to-generic lookup
    if (BRAND_TO_GENERIC[canonical]) {
      canonical = BRAND_TO_GENERIC[canonical];
    } else {
      var words = canonical.split(" ");
      if (words.length >= 2 && BRAND_TO_GENERIC[words.slice(0, 2).join(" ")]) {
        canonical = BRAND_TO_GENERIC[words.slice(0, 2).join(" ")];
      } else if (BRAND_TO_GENERIC[words[0]]) {
        canonical = BRAND_TO_GENERIC[words[0]];
      }
    }

    return {
      key: canonical || clean.toLowerCase().slice(0, 40),
      displayName: canonical
        ? canonical.replace(/\b\w/g, function (c) {
            return c.toUpperCase();
          })
        : clean,
      strength: strength,
    };
  }

  function parseMedList(rawText) {
    var rawLines = String(rawText || "")
      .replace(/\r\n?/g, "\n")
      .split("\n");

    // Merge multi-line CPRS Sig:/Status: blocks into single logical entries
    var blocks = [];
    for (var i = 0; i < rawLines.length; i++) {
      var line = rawLines[i].trim();
      if (!line) continue;
      if (/^(?:CURRENT|PRIOR|INPATIENT|OUTPATIENT|ACTIVE|NON-VA|MEDICATIONS?)\b.*:$/i.test(line)) {
        continue;
      }
      if (/^(?:Sig|Directions|Status|Qty|Refills|Provider)\s*:/i.test(line) && blocks.length) {
        blocks[blocks.length - 1] += "   " + line;
      } else {
        blocks.push(line.replace(/^[-*•]\s*/, ""));
      }
    }

    var meds = [];
    for (var j = 0; j < blocks.length; j++) {
      var b = blocks[j];
      var statusMatch =
        b.match(/\[(ACTIVE|PENDING|HOLD|EXPIRED|DISCONTINUED|NON-VA)\]/i) ||
        b.match(/\bStatus\s*:\s*(ACTIVE|PENDING|HOLD|EXPIRED|DISCONTINUED|NON-VA)\b/i);
      var status = statusMatch ? statusMatch[1].toUpperCase() : "ACTIVE";
      var info = extractDrugKeyAndStrength(b);
      var route = normalizeRoute(b);
      var freq = normalizeFrequency(b);
      var isPrn = /\b(?:PRN|AS NEEDED)\b/i.test(b);
      var sigSummary = [info.strength, route, freq]
        .filter(Boolean)
        .join(" ");
      if (isPrn && freq !== "PRN") sigSummary += " PRN";

      meds.push({
        key: info.key,
        name: info.displayName,
        strength: info.strength,
        route: route,
        freq: freq,
        isPrn: isPrn,
        status: status,
        sigSummary: sigSummary || b,
        raw: b,
      });
    }
    return meds;
  }

  function isInactiveStatus(status) {
    return status === "HOLD" || status === "EXPIRED" || status === "DISCONTINUED";
  }

  function checkSafetyRules(currentMeds, patient) {
    var alerts = [];
    var activeCurrent = currentMeds.filter(function (m) {
      return !isInactiveStatus(m.status);
    });

    // 1. Therapeutic duplication checks
    THERAPEUTIC_CLASSES.forEach(function (cls) {
      var matches = activeCurrent.filter(function (m) {
        return cls.drugs.indexOf(m.key) !== -1;
      });
      // Deduplicate exact same drug repeated only if distinct drugs or >1 active entries
      if (matches.length >= 2) {
        var names = matches.map(function (m) {
          return m.name + (m.strength ? " " + m.strength : "") + " [" + m.status + "]";
        });
        alerts.push({
          type: "duplication",
          severity: cls.severity,
          title: "Duplicate " + cls.label + ": " + names.join(" + "),
          detail: cls.note,
        });
      }
    });

    // DAPT reminder if aspirin + P2Y12
    var hasAsa = activeCurrent.some(function (m) {
      return m.key === "aspirin";
    });
    var p2y12 = activeCurrent.find(function (m) {
      return ["clopidogrel", "ticagrelor", "prasugrel"].indexOf(m.key) !== -1;
    });
    if (hasAsa && p2y12) {
      alerts.push({
        type: "info",
        severity: "info",
        title: "DAPT Active (Aspirin + " + p2y12.name + ")",
        detail: "Document stent/ACS indication and intended stop date in med rec.",
      });
    }

    // 2. Renal dosing checks
    var egfr = patient && isFinite(patient.egfr) ? patient.egfr : null;
    var scr = patient && isFinite(patient.scr) ? patient.scr : null;
    var age = patient && isFinite(patient.age) ? patient.age : null;
    var weight = patient && isFinite(patient.weightKg) ? patient.weightKg : null;

    if (egfr != null) {
      activeCurrent.forEach(function (m) {
        var doseNum = m.strength ? parseFloat(m.strength) : NaN;

        if (m.key === "metformin") {
          if (egfr < 30) {
            alerts.push({
              type: "renal",
              severity: "critical",
              title: "Metformin with eGFR " + egfr + " (<30)",
              detail: "Contraindicated at eGFR <30 mL/min/1.73m² due to lactic acidosis risk. Hold/discontinue.",
            });
          } else if (egfr < 45) {
            alerts.push({
              type: "renal",
              severity: "warn",
              title: "Metformin with eGFR " + egfr + " (30–44)",
              detail: "Do not initiate; if already taking, assess risk/benefit and limit total dose to <=1000 mg/day.",
            });
          }
        }

        if (m.key === "enoxaparin" && egfr < 30) {
          alerts.push({
            type: "renal",
            severity: "critical",
            title: "Enoxaparin with eGFR " + egfr + " (<30)",
            detail: "Requires renal dose adjustment (e.g., 1 mg/kg q24h for treatment, or 30 mg SQ q24h for prophylaxis) or switch to UFH.",
          });
        }

        if (m.key === "dabigatran" && egfr < 30) {
          alerts.push({
            type: "renal",
            severity: "critical",
            title: "Dabigatran with eGFR " + egfr + " (<30)",
            detail: "Avoid dabigatran in severe renal impairment (CrCl <30 for AFib / <50 with P-gp inhibitors).",
          });
        }

        if (m.key === "rivaroxaban" && egfr < 50) {
          alerts.push({
            type: "renal",
            severity: egfr < 15 ? "critical" : "warn",
            title: "Rivaroxaban with eGFR " + egfr,
            detail:
              egfr < 15
                ? "Avoid rivaroxaban at CrCl/eGFR <15."
                : "For NVAF, CrCl 15–50 requires reduced dose (15 mg daily with evening meal). Verify indication.",
          });
        }

        if (m.key === "apixaban") {
          var abcCount = 0;
          var abcReasons = [];
          if (age != null && age >= 80) {
            abcCount++;
            abcReasons.push("Age >=80");
          }
          if (weight != null && weight <= 60) {
            abcCount++;
            abcReasons.push("Wt <=60 kg");
          }
          if (scr != null && scr >= 1.5) {
            abcCount++;
            abcReasons.push("SCr >=1.5");
          }
          if (abcCount >= 2 && (isNaN(doseNum) || doseNum >= 5)) {
            alerts.push({
              type: "renal",
              severity: "critical",
              title: "Apixaban Dose Reduction Criteria Met (" + abcReasons.join(", ") + ")",
              detail: "Patient meets >=2 of 3 NVAF reduction criteria (Age >=80, Wt <=60 kg, SCr >=1.5) while on " + (m.strength || "5 mg") + ". Verify if 2.5 mg BID is indicated.",
            });
          } else if (egfr < 25) {
            alerts.push({
              type: "renal",
              severity: "warn",
              title: "Apixaban with eGFR " + egfr + " (<25)",
              detail: "Limited clinical trial data in CrCl <25; verify renal dosing and bleeding risk.",
            });
          }
        }

        if ((m.key === "spironolactone" || m.key === "eplerenone") && egfr < 30) {
          alerts.push({
            type: "renal",
            severity: "critical",
            title: m.name + " with eGFR " + egfr + " (<30)",
            detail: "High risk of severe hyperkalemia and worsening renal function; generally avoid if eGFR <30 or K >5.0.",
          });
        }

        if (m.key === "gabapentin") {
          if (egfr < 30 && (isNaN(doseNum) || doseNum > 300 || m.freq === "TID")) {
            alerts.push({
              type: "renal",
              severity: "warn",
              title: "Gabapentin (" + m.sigSummary + ") with eGFR " + egfr + " (<30)",
              detail: "High sedation/neurotoxicity risk. Typical renal max at CrCl 15–29 is 200–700 mg/day.",
            });
          } else if (egfr < 60 && m.freq === "TID" && doseNum >= 600) {
            alerts.push({
              type: "renal",
              severity: "warn",
              title: "High-Dose Gabapentin (" + m.sigSummary + ") with eGFR " + egfr,
              detail: "Consider renal dose reduction (typical CrCl 30–59 max 400–1400 mg/day divided).",
            });
          }
        }

        if (m.key === "nitrofurantoin" && egfr < 30) {
          alerts.push({
            type: "renal",
            severity: "critical",
            title: "Nitrofurantoin with eGFR " + egfr + " (<30)",
            detail: "Contraindicated/ineffective at CrCl/eGFR <30 due to inadequate urinary concentration and toxicity.",
          });
        }

        if (m.key === "cefepime" && egfr < 60) {
          alerts.push({
            type: "renal",
            severity: "warn",
            title: "Cefepime with eGFR " + egfr,
            detail: "Requires renal frequency adjustment to reduce cefepime neurotoxicity/encephalopathy risk.",
          });
        }

        if (m.key === "colchicine" && egfr < 30) {
          alerts.push({
            type: "renal",
            severity: "warn",
            title: "Colchicine with eGFR " + egfr + " (<30)",
            detail: "High risk of toxicity in severe CKD; reduce dose / avoid repeat acute courses.",
          });
        }

        if (m.key === "famotidine" && egfr < 50) {
          alerts.push({
            type: "renal",
            severity: "info",
            title: "Famotidine with eGFR " + egfr + " (<50)",
            detail: "Consider 50% dose reduction or q48h interval to avoid CNS delirium in CKD.",
          });
        }
      });
    }

    return alerts;
  }

  function reconcile(priorText, currentText, patientParams) {
    var priorMeds = parseMedList(priorText);
    var currentMeds = parseMedList(currentText);

    var priorByKey = {};
    priorMeds.forEach(function (m) {
      if (!priorByKey[m.key]) priorByKey[m.key] = [];
      priorByKey[m.key].push(m);
    });

    var currentByKey = {};
    currentMeds.forEach(function (m) {
      if (!currentByKey[m.key]) currentByKey[m.key] = [];
      currentByKey[m.key].push(m);
    });

    var allKeys = [];
    priorMeds.concat(currentMeds).forEach(function (m) {
      if (allKeys.indexOf(m.key) === -1) allKeys.push(m.key);
    });

    var rows = [];
    allKeys.forEach(function (key) {
      var pList = priorByKey[key] || [];
      var cList = currentByKey[key] || [];
      var maxLen = Math.max(pList.length, cList.length);

      for (var i = 0; i < maxLen; i++) {
        var p = pList[i] || null;
        var c = cList[i] || null;
        var change = "UNCHANGED";

        if (!p && c) {
          change = isInactiveStatus(c.status) ? "STATUS" : "ADDED";
        } else if (p && !c) {
          change = "REMOVED";
        } else if (p && c) {
          var sigSame =
            p.strength === c.strength &&
            p.freq === c.freq &&
            p.route === c.route;
          if (isInactiveStatus(c.status) && !isInactiveStatus(p.status)) {
            change = "STATUS";
          } else if (!sigSame) {
            change = "MODIFIED";
          } else if (p.status !== c.status) {
            change = "STATUS";
          } else {
            change = "UNCHANGED";
          }
        }

        rows.push({
          key: key,
          name: (c || p).name,
          change: change,
          prior: p,
          current: c,
        });
      }
    });

    var alerts = checkSafetyRules(currentMeds, patientParams || {});

    var counts = {
      ADDED: 0,
      MODIFIED: 0,
      REMOVED: 0,
      STATUS: 0,
      UNCHANGED: 0,
    };
    rows.forEach(function (r) {
      counts[r.change] = (counts[r.change] || 0) + 1;
    });

    return {
      rows: rows,
      counts: counts,
      alerts: alerts,
      priorCount: priorMeds.length,
      currentCount: currentMeds.length,
    };
  }

  function formatCprsMedRecText(result, patientParams) {
    var out = ["MEDICATION RECONCILIATION SUMMARY:"];
    if (patientParams && isFinite(patientParams.egfr)) {
      var meta = ["eGFR " + patientParams.egfr];
      if (isFinite(patientParams.scr)) meta.push("SCr " + patientParams.scr);
      out.push("Renal context: " + meta.join(" | "));
    }

    var groups = [
      { code: "ADDED", label: "STARTED / ADDED" },
      { code: "MODIFIED", label: "DOSE / FREQUENCY CHANGED" },
      { code: "STATUS", label: "HELD / STATUS CHANGED" },
      { code: "REMOVED", label: "STOPPED / NOT CONTINUED" },
      { code: "UNCHANGED", label: "CONTINUED UNCHANGED" },
    ];

    groups.forEach(function (g) {
      var list = result.rows.filter(function (r) {
        return r.change === g.code;
      });
      if (!list.length) return;
      out.push("");
      out.push(g.label + ":");
      list.forEach(function (r) {
        if (g.code === "ADDED") {
          out.push("  + " + r.name + " " + r.current.sigSummary + " [" + r.current.status + "]");
        } else if (g.code === "MODIFIED") {
          out.push(
            "  ~ " +
              r.name +
              ": " +
              r.prior.sigSummary +
              " -> " +
              r.current.sigSummary +
              " [" +
              r.current.status +
              "]"
          );
        } else if (g.code === "STATUS") {
          out.push(
            "  ! " +
              r.name +
              " " +
              r.current.sigSummary +
              " [" +
              (r.prior ? r.prior.status + " -> " : "") +
              r.current.status +
              "]"
          );
        } else if (g.code === "REMOVED") {
          out.push("  - " + r.name + " " + r.prior.sigSummary + " (was " + r.prior.status + ")");
        } else {
          out.push("  = " + r.name + " " + r.current.sigSummary);
        }
      });
    });

    if (result.alerts.length) {
      out.push("");
      out.push("SAFETY / RECONCILIATION FLAGS TO VERIFY:");
      result.alerts.forEach(function (a) {
        out.push("  [" + a.severity.toUpperCase() + "] " + a.title + " — " + a.detail);
      });
    }

    return out.join("\n").trim();
  }

  var MedRec = {
    parseMedList: parseMedList,
    reconcile: reconcile,
    checkSafetyRules: checkSafetyRules,
    formatCprsMedRecText: formatCprsMedRecText,
    normalizeFrequency: normalizeFrequency,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = MedRec;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.MedRec = MedRec;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

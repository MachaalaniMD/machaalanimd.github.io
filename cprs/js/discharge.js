/* CPRS Workbench — Tool 6: Discharge Summary & Patient Instructions Translator
 * Produces both a provider-to-provider discharge handoff skeleton and a
 * plain-language (6th-grade reading level) "What Changed & When to Call" sheet.
 */
(function (root) {
  "use strict";

  var RED_FLAG_PRESETS = {
    general: {
      label: "General Medicine",
      patientTitle: "reasons to seek medical care right away",
      flags: [
        "Fever of 100.4°F (38.0°C) or higher, or shaking chills",
        "New or worsening trouble breathing, chest pain, or fainting",
        "Confusion, severe dizziness, or inability to keep fluids down",
      ],
    },
    chf: {
      label: "Heart Failure (CHF)",
      patientTitle: "heart failure warning signs",
      flags: [
        "Sudden weight gain of 2–3 pounds in 1 day or 5 pounds in 1 week",
        "Worsening shortness of breath (especially when lying flat or using extra pillows)",
        "New or increasing swelling in your feet, ankles, legs, or belly",
        "Chest pain, racing heart, or feeling faint",
      ],
    },
    pneumonia: {
      label: "Pneumonia / Lung Infection",
      patientTitle: "breathing or infection warning signs",
      flags: [
        "Shortness of breath that gets worse instead of better",
        "New or returning fever over 100.4°F (38.0°C) or shaking chills",
        "Chest pain when breathing deeply or coughing up blood",
      ],
    },
    aki: {
      label: "Kidney Stress (AKI / CKD)",
      patientTitle: "kidney warning signs",
      flags: [
        "Making much less urine than usual, or dark/cola-colored urine",
        "Severe nausea, vomiting, or inability to drink fluids",
        "Avoid over-the-counter pain pills like ibuprofen (Advil/Motrin) or naproxen (Aleve) unless your doctor tells you otherwise",
      ],
    },
    anticoag: {
      label: "Blood Thinners (Anticoagulants)",
      patientTitle: "bleeding warning signs while on blood thinners",
      flags: [
        "Black, tarry stools or bright red blood in your stool or urine",
        "Coughing up blood, vomiting blood, or nosebleeds that do not stop after 10–15 minutes of firm pressure",
        "Any fall or hit to the head (even if you feel okay right after)",
      ],
    },
    copd: {
      label: "COPD / Asthma",
      patientTitle: "breathing flare-up warning signs",
      flags: [
        "Needing your rescue inhaler (albuterol) more often than every 4 hours",
        "Trouble speaking in full sentences due to shortness of breath",
        "Bluish lips/fingernails or worsening confusion/sleepiness",
      ],
    },
    diabetes: {
      label: "Diabetes / Insulin",
      patientTitle: "blood sugar warning signs",
      flags: [
        "Low blood sugar (under 70 mg/dL) with shakiness, sweating, or confusion — use 15g fast sugar (juice or glucose tabs) and recheck in 15 minutes",
        "Blood sugars staying over 300 mg/dL with nausea, vomiting, or belly pain",
      ],
    },
  };

  var JARGON_MAP = [
    [/\bacute decompensated heart failure\b/gi, "a flare-up of fluid buildup from heart failure"],
    [/\bheart failure with reduced ejection fraction\b|\bHFrEF\b/gi, "heart failure (when the heart muscle pumps weakly)"],
    [/\bcommunity-acquired pneumonia\b|\bCAP\b/gi, "lung infection (pneumonia)"],
    [/\bacute kidney injury\b|\bAKI\b/gi, "sudden kidney stress (AKI)"],
    [/\bchronic kidney disease\b|\bCKD\b/gi, "long-term kidney weakness"],
    [/\bhypertension\b|\bHTN\b/gi, "high blood pressure"],
    [/\bhyperlipidemia\b|\bHLD\b/gi, "high cholesterol"],
    [/\btype 2 diabetes mellitus\b|\bT2DM\b|\bDM2\b/gi, "type 2 diabetes"],
    [/\batrial fibrillation\b|\bAFib\b/gi, "irregular heartbeat (atrial fibrillation)"],
    [/\bdeep vein thrombosis\b|\bDVT\b/gi, "blood clot in the leg"],
    [/\bpulmonary embolism\b|\bPE\b/gi, "blood clot in the lung"],
    [/\bNSTEMI\b/gi, "heart attack"],
    [/\bdiuresis\b/gi, "fluid-removal treatment"],
    [/\bIV\b/g, "intravenous (IV)"],
    [/\bPO\b/g, "by mouth"],
    [/\bBID\b/g, "twice a day"],
    [/\bTID\b/g, "3 times a day"],
    [/\bQID\b/g, "4 times a day"],
    [/\bQHS\b/g, "at bedtime"],
    [/\bQD\b|\bQ24H\b|\bdaily\b/gi, "once a day"],
    [/\bPRN\b/g, "as needed"],
    [/\bs\/p\b/gi, "after"],
    [/\bf\/u\b/gi, "follow-up"],
    [/\bBMP\b/g, "kidney and salt blood test (BMP)"],
    [/\bCBC\b/g, "blood count test (CBC)"],
    [/\bNSAIDs?\b/gi, "anti-inflammatory pain pills (like ibuprofen or naproxen)"],
    [/\bNPO\b/g, "nothing to eat or drink"],
  ];

  function simplifyMedicalText(text) {
    var out = String(text || "").trim();
    if (!out) return "";
    JARGON_MAP.forEach(function (pair) {
      out = out.replace(pair[0], pair[1]);
    });
    return out.replace(/\s{2,}/g, " ");
  }

  function extractSectionLines(rawCourse) {
    var lines = String(rawCourse || "")
      .replace(/\r\n?/g, "\n")
      .split("\n");

    var course = [];
    var medChanges = [];
    var followUp = [];
    var pending = [];
    var bucket = "course";

    for (var i = 0; i < lines.length; i++) {
      var trimmed = lines[i].trim();
      if (!trimmed) continue;
      if (/^medication\s+changes?\s*:/i.test(trimmed)) {
        bucket = "meds";
        continue;
      }
      if (/^follow[- ]?up\s*:/i.test(trimmed)) {
        bucket = "followup";
        continue;
      }
      if (/^pending\s*(?:labs|results|studies)?\s*:/i.test(trimmed)) {
        bucket = "pending";
        continue;
      }

      var cleanItem = trimmed.replace(/^[-*•]\s*/, "");
      if (bucket === "meds") medChanges.push(cleanItem);
      else if (bucket === "followup") followUp.push(cleanItem);
      else if (bucket === "pending") pending.push(cleanItem);
      else course.push(trimmed);
    }

    return {
      course: course.join(" "),
      medChanges: medChanges,
      followUp: followUp,
      pending: pending,
    };
  }

  function generateDischargeOutputs(input) {
    var dx = (input.primaryDx || "").trim();
    var parsed = extractSectionLines(input.hospitalCourse || "");
    var medLines = (input.medChanges && input.medChanges.trim())
      ? input.medChanges.trim().split("\n").map(function (l) { return l.replace(/^[-*•]\s*/, "").trim(); }).filter(Boolean)
      : parsed.medChanges;
    var fuLines = (input.followUp && input.followUp.trim())
      ? input.followUp.trim().split("\n").map(function (l) { return l.replace(/^[-*•]\s*/, "").trim(); }).filter(Boolean)
      : parsed.followUp;
    var pendingLines = (input.pending && input.pending.trim())
      ? input.pending.trim().split("\n").map(function (l) { return l.replace(/^[-*•]\s*/, "").trim(); }).filter(Boolean)
      : parsed.pending;

    var selectedFlags = [];
    var presetKeys =
      input.flagKeys && input.flagKeys.length ? input.flagKeys : ["general"];
    presetKeys.forEach(function (key) {
      var preset = RED_FLAG_PRESETS[key];
      if (preset) {
        preset.flags.forEach(function (f) {
          if (selectedFlags.indexOf(f) === -1) selectedFlags.push(f);
        });
      }
    });

    // 1. Provider-to-Provider Discharge Handoff Skeleton
    var prov = [
      "DISCHARGE SUMMARY / PROVIDER HANDOFF",
      "----------------------------------------",
      "PRIMARY DISCHARGE DIAGNOSIS: " + (dx || "[Primary diagnosis]"),
      "",
      "HOSPITAL COURSE:",
      "  " + (parsed.course || "[Summarize admission reason, diagnostics, treatments, and discharge clinical status]"),
      "",
      "MEDICATION CHANGES AT DISCHARGE:",
    ];
    if (medLines.length) {
      medLines.forEach(function (m) {
        prov.push("  - " + m);
      });
    } else {
      prov.push("  - No medication changes / see discharge med list");
    }

    prov.push("");
    prov.push("PENDING STUDIES / RESULTS AT DISCHARGE:");
    if (pendingLines.length) {
      pendingLines.forEach(function (p) {
        prov.push("  [ ] " + p);
      });
    } else {
      prov.push("  None pending at discharge.");
    }

    prov.push("");
    prov.push("OUTPATIENT FOLLOW-UP & ACTION ITEMS:");
    if (fuLines.length) {
      fuLines.forEach(function (f) {
        prov.push("  [ ] " + f);
      });
    } else {
      prov.push("  [ ] Primary care follow-up within 7-14 days");
    }

    // 2. Patient-Facing Plain Language Sheet
    var simpleDx = simplifyMedicalText(dx || parsed.course);
    var pat = [
      "YOUR HOSPITAL DISCHARGE GUIDE",
      "========================================",
      "",
      "1. WHY YOU WERE IN THE HOSPITAL",
      simpleDx
        ? "You were treated for: " + simpleDx
        : "You were treated in the hospital and are now ready to continue recovering at home.",
    ];

    if (parsed.course && dx) {
      pat.push("What happened: " + simplifyMedicalText(parsed.course));
    }

    pat.push("");
    pat.push("2. WHAT CHANGED WITH YOUR MEDICINES");
    if (medLines.length) {
      medLines.forEach(function (m) {
        pat.push("  * " + simplifyMedicalText(m));
      });
    } else {
      pat.push("  * Please follow your updated discharge medicine list carefully.");
    }

    pat.push("");
    pat.push("3. YOUR FOLLOW-UP VISITS & LABS");
    if (fuLines.length) {
      fuLines.forEach(function (f) {
        pat.push("  * " + simplifyMedicalText(f));
      });
    } else {
      pat.push("  * See your primary care doctor within 1 to 2 weeks after leaving the hospital.");
    }
    if (pendingLines.length) {
      pat.push("  * Tests still being checked by your care team:");
      pendingLines.forEach(function (p) {
        pat.push("    - " + simplifyMedicalText(p));
      });
    }

    pat.push("");
    pat.push("4. WHEN TO CALL YOUR DOCTOR OR GO TO THE ER");
    pat.push("Call your clinic right away, or go to the nearest ER / call 911, if you notice:");
    selectedFlags.forEach(function (flag) {
      pat.push("  ! " + flag);
    });

    return {
      providerText: prov.join("\n").trim(),
      patientText: pat.join("\n").trim(),
      redFlags: selectedFlags,
    };
  }

  var Discharge = {
    RED_FLAG_PRESETS: RED_FLAG_PRESETS,
    simplifyMedicalText: simplifyMedicalText,
    generateDischargeOutputs: generateDischargeOutputs,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Discharge;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Discharge = Discharge;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

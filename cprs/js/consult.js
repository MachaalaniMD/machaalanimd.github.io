/* CPRS Workbench — Tool 3: Structured Consult & I-PASS Handoff Generator
 * Specialty-specific consult templates with prerequisite validation & parser auto-fill.
 */
(function (root) {
  "use strict";

  var SPECIALTIES = {
    cardiology: {
      id: "cardiology",
      name: "Cardiology Consult",
      isHandoff: false,
      defaultQuestion: "Evaluation and management recommendations for...",
      prerequisites: [
        { id: "ecg", label: "Recent 12-lead ECG reviewed & rate/rhythm/ischemia noted", critical: true },
        { id: "troponin", label: "Troponin trend documented (or reason not indicated)", critical: true },
        { id: "tte", label: "Most recent TTE / LVEF & date checked", critical: true },
        { id: "anticoag", label: "Anticoagulation / DAPT status & bleeding risk verified", critical: false },
        { id: "tele", label: "Telemetry / rhythm strip status noted", critical: false },
      ],
      fields: [
        { id: "ecgSummary", label: "ECG Findings", placeholder: "e.g. Sinus tach HR 104, no acute ST-T changes, QTc 458 ms" },
        { id: "echoSummary", label: "Recent TTE / LVEF", placeholder: "e.g. TTE 05/2026: LVEF 35-40%, mod MR, RVSP 46 mmHg" },
        { id: "antithrombotics", label: "Anticoagulants / Antiplatelets", placeholder: "e.g. Apixaban 5 mg BID (last dose 08:00), ASA 81 mg" },
      ],
    },
    gi: {
      id: "gi",
      name: "Gastroenterology (GI) Consult",
      isHandoff: false,
      defaultQuestion: "Evaluation for suspected GI bleed / endoscopic evaluation...",
      prerequisites: [
        { id: "coags", label: "Recent CBC (Hgb/Plt) and INR/PT checked", critical: true },
        { id: "anticoagHold", label: "Anticoagulation & antiplatelet hold status / last dose", critical: true },
        { id: "npo", label: "NPO status & time of last oral intake documented", critical: true },
        { id: "typeScreen", label: "Active Type & Screen / IV access verified (if bleeding)", critical: false },
        { id: "consent", label: "Decision-making capacity / surrogate contact confirmed", critical: false },
      ],
      fields: [
        { id: "coagSummary", label: "Hgb / Plt / INR", placeholder: "e.g. Hgb 8.4 (baseline 11.2), Plt 195, INR 1.1" },
        { id: "anticoagHold", label: "Anticoag / Antiplatelet & Last Dose", placeholder: "e.g. Clopidogrel held today; last dose yesterday 09:00" },
        { id: "npoStatus", label: "NPO Since & IV Access", placeholder: "e.g. NPO since midnight; two 18G peripheral IVs" },
      ],
    },
    ir: {
      id: "ir",
      name: "Interventional Radiology (IR) Consult",
      isHandoff: false,
      defaultQuestion: "Requested procedure (e.g. paracentesis, thoracentesis, biopsy, drain, line)...",
      prerequisites: [
        { id: "coagsIr", label: "INR (<=1.5–1.8 per procedure) & Platelets (>=50k) verified", critical: true },
        { id: "anticoagIr", label: "Anticoagulant / antiplatelet hold window confirmed", critical: true },
        { id: "imagingIr", label: "Target imaging reviewed (date, modality, window/anatomy)", critical: true },
        { id: "npoIr", label: "NPO status (if moderate sedation anticipated)", critical: false },
        { id: "consentIr", label: "Patient consentable or surrogate phone number listed", critical: true },
      ],
      fields: [
        { id: "procedure", label: "Requested Procedure & Side/Site", placeholder: "e.g. US-guided right thoracentesis / diagnostic + therapeutic" },
        { id: "coagsIr", label: "Platelets / INR / Cr", placeholder: "e.g. Plt 210, INR 1.1, Cr 1.2" },
        { id: "anticoagIr", label: "Anticoagulation Hold Status", placeholder: "e.g. Enoxaparin held >24h; no antiplatelets" },
        { id: "consentContact", label: "NPO & Consent / Surrogate Contact", placeholder: "e.g. NPO since 00:00; patient has capacity" },
      ],
    },
    nephrology: {
      id: "nephrology",
      name: "Nephrology Consult",
      isHandoff: false,
      defaultQuestion: "Evaluation of AKI / electrolyte derangement / RRT consideration...",
      prerequisites: [
        { id: "baselineCr", label: "Baseline Cr (prior 3–12 mo) vs. current Cr & trajectory", critical: true },
        { id: "uop", label: "Urine output (24h/hourly) & bladder scan / Foley status", critical: true },
        { id: "urineStudies", label: "UA + microscopy, Urine Na/Cr (FENa/FEUrea), Urine protein", critical: true },
        { id: "renalUs", label: "Renal ultrasound ordered/reviewed to exclude obstruction", critical: false },
        { id: "nephrotoxins", label: "Nephrotoxins reviewed & held (NSAIDs, ACEi/ARB, vanc, contrast)", critical: false },
      ],
      fields: [
        { id: "crTrajectory", label: "Baseline Cr -> Peak -> Current", placeholder: "e.g. Baseline Cr 1.0 (02/2026) -> 2.4 -> 2.1 today" },
        { id: "uopVolume", label: "Urine Output & Volume Status", placeholder: "e.g. UOP 650 mL/24h; JVP 10 cm, +1 LE edema" },
        { id: "urineData", label: "UA / Urine Chemistries / Renal US", placeholder: "e.g. UA 1+ protein, no RBC/WBC; UNa 18, FENa 0.6%; US no hydro" },
      ],
    },
    id: {
      id: "id",
      name: "Infectious Disease (ID) Consult",
      isHandoff: false,
      defaultQuestion: "Antimicrobial guidance / source control / restricted antibiotic approval...",
      prerequisites: [
        { id: "cultures", label: "Blood, urine, sputum/wound cultures sent PRIOR to abx (with dates)", critical: true },
        { id: "abxHistory", label: "Current & recent antimicrobials with exact start dates/doses", critical: true },
        { id: "allergies", label: "Drug allergies AND specific reaction type verified", critical: true },
        { id: "sourceImaging", label: "Source imaging / hardware / prosthetic material status noted", critical: false },
      ],
      fields: [
        { id: "allergies", label: "Allergies & Reaction", placeholder: "e.g. Penicillin (childhood rash, no anaphylaxis)" },
        { id: "abxTimeline", label: "Antimicrobial Timeline", placeholder: "e.g. Ceftriaxone 1g IV (Day 2, started 05/11); Vancomycin stopped 05/12" },
        { id: "microSummary", label: "Cultures & Susceptibilities", placeholder: "e.g. Blood cx x2 NGTD 24h; Sputum: S. pneumo (CTX S)" },
      ],
    },
    surgery: {
      id: "surgery",
      name: "General Surgery Consult",
      isHandoff: false,
      defaultQuestion: "Surgical evaluation for acute abdomen / source control / operative candidacy...",
      prerequisites: [
        { id: "npoSurg", label: "Patient made strictly NPO & time documented", critical: true },
        { id: "labsSurg", label: "CBC, BMP, Lactate, Coags (INR/PTT), Type & Screen", critical: true },
        { id: "imagingSurg", label: "CT / US imaging completed and reviewed", critical: true },
        { id: "anticoagSurg", label: "Anticoagulation / antiplatelet last dose noted", critical: true },
        { id: "codeStatus", label: "Code status & surgical goals of care verified", critical: false },
      ],
      fields: [
        { id: "examFindings", label: "Focused Abdominal / Physical Exam", placeholder: "e.g. Focal RUQ tenderness, +Murphy sign, no rebound/guarding" },
        { id: "npoCoags", label: "NPO / Coags / Anticoagulation", placeholder: "e.g. NPO since 10:00; INR 1.0, Plt 240, Type & Screen active" },
        { id: "imagingSurg", label: "Key Imaging Findings", placeholder: "e.g. RUQ US: cholelithiasis, wall thickening 5mm, +sonographic Murphy" },
      ],
    },
    ipass: {
      id: "ipass",
      name: "I-PASS Night Sign-Out",
      isHandoff: true,
      defaultQuestion: "",
      prerequisites: [
        { id: "illness", label: "Illness severity assigned (Stable / Watcher / Unstable)", critical: true },
        { id: "actions", label: "Time-bound Action List with clear [ ] checkboxes", critical: true },
        { id: "contingency", label: "If/Then contingency plan written for overnight team", critical: true },
        { id: "codeAccess", label: "Code status, IV access, and allergies verified", critical: true },
      ],
      fields: [
        { id: "severity", label: "Illness Severity (I)", placeholder: "Watcher (e.g. tenuous oxygenation / rising Cr)" },
        { id: "summary", label: "Patient Summary (P)", placeholder: "68M admitted 05/11 w/ RLL CAP + HFrEF (EF 35%), AKI Cr 1.9" },
        { id: "actions", label: "Action List (A)", placeholder: "[ ] Follow 18:00 BMP (K 4.9 -> replete if <4.0)\n[ ] Check evening blood cx prelim" },
        { id: "contingency", label: "Situation Awareness & Contingency (S)", placeholder: "If SpO2 <90% on 2L -> escalate O2, obtain CXR/ABG, call senior.\nIf SBP <90 -> hold evening metoprolol, gentle 250 mL bolus & assess." },
        { id: "synthesis", label: "Code Status / Access / Allergies", placeholder: "Full Code | 20G R AC PIV | NKDA" },
      ],
    },
  };

  function validatePrerequisites(specialtyId, checkedMap) {
    var spec = SPECIALTIES[specialtyId] || SPECIALTIES.cardiology;
    var checked = checkedMap || {};
    var missingCritical = [];
    var missingOptional = [];

    spec.prerequisites.forEach(function (p) {
      if (!checked[p.id]) {
        if (p.critical) missingCritical.push(p);
        else missingOptional.push(p);
      }
    });

    return {
      specialty: spec,
      missingCritical: missingCritical,
      missingOptional: missingOptional,
      allCriticalMet: missingCritical.length === 0,
    };
  }

  function formatConsultOutput(state) {
    var spec = SPECIALTIES[state.specialtyId] || SPECIALTIES.cardiology;
    var validation = validatePrerequisites(spec.id, state.checked);
    var values = state.fieldValues || {};
    var out = [];

    if (spec.isHandoff) {
      out.push("=== I-PASS NIGHT SIGN-OUT ===");
      out.push("I - Illness Severity: " + (values.severity || "[Stable / Watcher / Unstable]"));
      if (values.synthesis) out.push("    Code / Access / Allergies: " + values.synthesis);
      out.push("");
      out.push("P - Patient Summary:");
      out.push("  " + (values.summary || "[Age/Sex, Admission Date, Primary Problem, Key PMH]"));
      if (state.vitalsLabs && state.vitalsLabs.trim()) {
        out.push("");
        out.push("Recent Vitals & Key Labs:");
        state.vitalsLabs
          .trim()
          .split("\n")
          .forEach(function (line) {
            out.push("  " + line);
          });
      }
      out.push("");
      out.push("A - Action List:");
      var actLines = (values.actions || "[ ] No scheduled overnight tasks").trim().split("\n");
      actLines.forEach(function (line) {
        out.push("  " + line);
      });
      out.push("");
      out.push("S - Situation Awareness & Contingency Plan:");
      var contLines = (values.contingency || "If clinical decompensation -> evaluate at bedside and notify senior/attending.").trim().split("\n");
      contLines.forEach(function (line) {
        out.push("  " + line);
      });
      return out.join("\n").trim();
    }

    out.push(spec.name.toUpperCase());
    out.push("----------------------------------------");
    out.push("CONSULT QUESTION: " + (state.question || spec.defaultQuestion));
    if (state.urgency) out.push("URGENCY / CALLBACK: " + state.urgency);
    out.push("");
    out.push("BRIEF CLINICAL SUMMARY:");
    out.push("  " + (state.clinicalContext || "[Age/Sex, relevant PMH, hospital day & brief course]"));

    var filledFields = spec.fields.filter(function (f) {
      return values[f.id] && values[f.id].trim();
    });
    if (filledFields.length) {
      out.push("");
      out.push("SPECIALTY-RELEVANT DATA:");
      filledFields.forEach(function (f) {
        out.push("  " + f.label + ": " + values[f.id].trim());
      });
    }

    if (state.vitalsLabs && state.vitalsLabs.trim()) {
      out.push("");
      out.push("PERTINENT VITALS / LABS / IMAGING:");
      state.vitalsLabs
        .trim()
        .split("\n")
        .forEach(function (line) {
          out.push("  " + line);
        });
    }

    var metList = spec.prerequisites.filter(function (p) {
      return state.checked && state.checked[p.id];
    });
    if (metList.length) {
      out.push("");
      out.push("PREREQUISITES VERIFIED:");
      metList.forEach(function (p) {
        out.push("  [x] " + p.label);
      });
    }

    if (validation.missingCritical.length) {
      out.push("");
      out.push("PENDING PREREQUISITES (CHECK BEFORE PLACING):");
      validation.missingCritical.forEach(function (p) {
        out.push("  [ ] " + p.label);
      });
    }

    return out.join("\n").trim();
  }

  var Consult = {
    SPECIALTIES: SPECIALTIES,
    validatePrerequisites: validatePrerequisites,
    formatConsultOutput: formatConsultOutput,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Consult;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Consult = Consult;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

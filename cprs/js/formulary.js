/* CPRS Workbench — Tool 4: VA Formulary & CPRS Order-Set Quick Lookup
 * Editable local JSON dataset of high-yield VA formulary tiers, CFU/PADR criteria,
 * baseline labs, and customizable CPRS order menu paths.
 */
(function (root) {
  "use strict";

  var DEFAULT_ENTRIES = [
    {
      id: "sacubitril-valsartan",
      generic: "Sacubitril / Valsartan",
      brand: "Entresto",
      category: "Cardiology / GDMT",
      tier: "Prior Auth / CFU",
      indication: "HFrEF (LVEF <=40%) NYHA II-IV; selected HFpEF per local CFU",
      criteria: "Confirm LVEF <=40%, SBP >=95-100 mmHg, K <5.2 mEq/L, and >=36h washout from ACE inhibitor before first dose.",
      baselineLabs: "BMP (Cr, K) at baseline and 1-2 weeks after initiation/titration; BP log.",
      cprsPath: "Orders > Medicine > Cardiology > Heart Failure GDMT > Sacubitril/Valsartan (CFU)",
      justification: "Requesting sacubitril/valsartan (Entresto) for symptomatic HFrEF (LVEF [XX]%). Patient has tolerated ACEi/ARB without angioedema, K+ is [X.X], SBP [XXX/XX]. ACEi held >=36h prior to initiation. Meets VA Criteria for Use for GDMT optimization to reduce HF hospitalization and mortality.",
    },
    {
      id: "empagliflozin",
      generic: "Empagliflozin",
      brand: "Jardiance",
      category: "Cardiology / GDMT",
      tier: "Formulary",
      indication: "HFrEF / HFmrEF / HFpEF, CKD with albuminuria, Type 2 DM with ASCVD/cardiorenal risk",
      criteria: "Verify eGFR >=20 mL/min/1.73m2 for HF/CKD initiation (glycemic efficacy reduced if eGFR <30). Caution in history of DKA or recurrent mycotic/UTI.",
      baselineLabs: "BMP (eGFR, Cr) prior to start; expect small hemodynamic eGFR dip (up to 15-30%).",
      cprsPath: "Orders > Outpatient/Inpatient Meds > Endocrine/Cardio > Empagliflozin 10 mg Daily",
      justification: "Empagliflozin 10 mg daily indicated for [HFrEF / HFpEF / CKD / T2DM]. Baseline eGFR is [XX], patient counseled on genital hygiene, hydration, and sick-day rules.",
    },
    {
      id: "dapagliflozin",
      generic: "Dapagliflozin",
      brand: "Farxiga",
      category: "Cardiology / GDMT",
      tier: "Prior Auth / CFU",
      indication: "HFrEF, CKD, or T2DM when preferred SGLT2i (empagliflozin) not tolerated or specific indication",
      criteria: "Many VISNs prefer empagliflozin as first-line VANF SGLT2i; document if empagliflozin intolerance or specific facility CFU.",
      baselineLabs: "BMP (Cr, eGFR) at baseline.",
      cprsPath: "Orders > Non-Formulary / CFU Consult > Dapagliflozin",
      justification: "Requesting dapagliflozin for [indication] due to [intolerance/failure of preferred formulary SGLT2i empagliflozin / specific indication]. Baseline eGFR [XX].",
    },
    {
      id: "spironolactone",
      generic: "Spironolactone",
      brand: "Aldactone",
      category: "Cardiology / GDMT",
      tier: "Formulary",
      indication: "HFrEF (LVEF <=35-40%), resistant HTN, cirrhotic ascites, primary aldosteronism",
      criteria: "Requires baseline K <=5.0 mEq/L and eGFR >=30 mL/min/1.73m2.",
      baselineLabs: "BMP (K, Cr) at baseline, 1 week, 4 weeks, then q3-6 months.",
      cprsPath: "Orders > Meds > Cardiology/Diuretics > Spironolactone 12.5-25 mg Daily",
      justification: "",
    },
    {
      id: "eplerenone",
      generic: "Eplerenone",
      brand: "Inspra",
      category: "Cardiology / GDMT",
      tier: "Prior Auth / CFU",
      indication: "HFrEF / post-MI LV dysfunction in patients with spironolactone-induced gynecomastia/mastalgia",
      criteria: "Requires documented trial/intolerance (gynecomastia or breast tenderness) to spironolactone, K <=5.0, eGFR >=30.",
      baselineLabs: "BMP (K, Cr) at baseline and 1 week after start.",
      cprsPath: "Orders > Pharmacy > Restricted/CFU > Eplerenone",
      justification: "Requesting eplerenone for HFrEF (LVEF [XX]%). Patient previously trialed spironolactone and developed [gynecomastia/breast pain]. Current K+ [X.X], Cr [X.X].",
    },
    {
      id: "ivabradine",
      generic: "Ivabradine",
      brand: "Corlanor",
      category: "Cardiology / GDMT",
      tier: "Non-Formulary (PADR)",
      indication: "Symptomatic HFrEF (LVEF <=35%) in sinus rhythm with resting HR >=70 bpm on maximally tolerated beta-blocker",
      criteria: "Must be in sinus rhythm (ineffective in AFib) and already on max tolerated evidence-based beta-blocker (carvedilol, metoprolol succinate, or bisoprolol).",
      baselineLabs: "ECG confirming sinus rhythm, resting HR >=70 bpm, LVEF <=35%.",
      cprsPath: "Orders > Non-Formulary Request (PADR) > Cardiology > Ivabradine",
      justification: "PADR request for ivabradine: Veteran has HFrEF (LVEF [XX]%), remains in sinus rhythm with resting HR [XX] bpm despite maximally tolerated [beta-blocker & dose] (limited by [hypotension/fatigue]).",
    },
    {
      id: "apixaban",
      generic: "Apixaban",
      brand: "Eliquis",
      category: "Anticoagulation",
      tier: "Formulary",
      indication: "Non-valvular AFib stroke prevention; DVT/PE acute treatment and secondary prevention",
      criteria: "Verify NVAF (no mechanical valve or moderate-severe mitral stenosis). Reduce to 2.5 mg BID in NVAF if >=2 of: Age >=80, Weight <=60 kg, SCr >=1.5 mg/dL.",
      baselineLabs: "CBC, BMP (SCr/CrCl), LFTs at baseline; repeat renal function q6-12mo.",
      cprsPath: "Orders > Anticoagulation / Meds > Apixaban (AFib or VTE Menu)",
      justification: "",
    },
    {
      id: "rivaroxaban",
      generic: "Rivaroxaban",
      brand: "Xarelto",
      category: "Anticoagulation",
      tier: "Prior Auth / CFU",
      indication: "NVAF, DVT/PE, or CAD/PAD vascular dose (2.5 mg BID + ASA) per local VISN CFU",
      criteria: "Check facility DOAC preference (apixaban is VANF preferred at many sites; rivaroxaban often CFU for once-daily adherence or 2.5 mg BID vascular pathway). Take >=15 mg doses with food.",
      baselineLabs: "CBC, BMP (CrCl), LFTs. Avoid in CrCl <15 (NVAF) or <30 (VTE).",
      cprsPath: "Orders > Anticoagulation Consult / DOAC Menu > Rivaroxaban",
      justification: "Requesting rivaroxaban for [NVAF / VTE / stable CAD+PAD vascular protection]. Formulary apixaban [not feasible due to BID adherence barrier / vascular dose 2.5 mg BID not available with apixaban]. Baseline CrCl [XX] mL/min.",
    },
    {
      id: "enoxaparin",
      generic: "Enoxaparin",
      brand: "Lovenox",
      category: "Anticoagulation",
      tier: "Formulary",
      indication: "Inpatient VTE prophylaxis, therapeutic anticoagulation / bridge, ACS",
      criteria: "Adjust if CrCl <30 mL/min (1 mg/kg q24h treatment; 30 mg q24h prophylaxis). Check anti-Xa if severe obesity (>150 kg) or pregnancy.",
      baselineLabs: "CBC (Plt baseline & q2-3d if HIT risk), BMP (CrCl).",
      cprsPath: "Orders > Inpatient Meds > Anticoagulation > Enoxaparin",
      justification: "",
    },
    {
      id: "patiromer-lokelma",
      generic: "Sodium Zirconium Cyclosilicate / Patiromer",
      brand: "Lokelma / Veltassa",
      category: "Nephrology / Electrolytes",
      tier: "Prior Auth / CFU",
      indication: "Chronic hyperkalemia preventing optimal RAAS/MRA GDMT in HFrEF or CKD",
      criteria: "Often requires documented hyperkalemia (K >5.1-5.5) despite dietary counseling and diuretic optimization, to enable continuation of ACEi/ARB/ARNI or MRA.",
      baselineLabs: "BMP (K+, Mg2+), ECG if acute hyperkalemia. Separate other oral meds by >=2-3 hours (Veltassa).",
      cprsPath: "Orders > Pharmacy > CFU / Restricted > Potassium Binder",
      justification: "Requesting [SZC/Patiromer] for persistent hyperkalemia (K [X.X]) limiting continuation of mortality-reducing GDMT ([RAASi/MRA]) in [HFrEF/CKD]. Dietary K+ counseling completed and loop diuretic/acidosis addressed.",
    },
    {
      id: "semaglutide",
      generic: "Semaglutide (SubQ)",
      brand: "Ozempic / Wegovy",
      category: "Endocrine / Inpatient",
      tier: "Prior Auth / CFU",
      indication: "Type 2 Diabetes (ASCVD/CKD) or Obesity with established CVD per VA MOVE! / CFU",
      criteria: "Requires VA Pharmacy CFU: T2DM typically requires metformin/SGLT2i trial or contraindication; weight-management indication requires active MOVE! enrollment + BMI criteria.",
      baselineLabs: "HbA1c, BMP, lipids; screen for personal/family history of MTC/MEN2 or pancreatitis.",
      cprsPath: "Orders > Pharmacy > Prior Auth / CFU > GLP-1 Receptor Agonist",
      justification: "Requesting semaglutide per VA CFU for [T2DM with ASCVD/CKD / obesity with established CVD]. Patient has [prior metformin/SGLT2i trial or intolerance / MOVE! participation] and no history of MTC/MEN2.",
    },
    {
      id: "insulin-glargine",
      generic: "Insulin Glargine U-100",
      brand: "Lantus / Semglee",
      category: "Endocrine / Inpatient",
      tier: "Formulary",
      indication: "Basal insulin for inpatient hyperglycemia, T1DM, T2DM",
      criteria: "Note preferred VANF biosimilar glargine product on discharge order. Reduce dose 20-50% if NPO or acute AKI.",
      baselineLabs: "Fingerstick BG, HbA1c, BMP.",
      cprsPath: "Orders > Inpatient/Outpatient Meds > Insulin > Basal Insulin Glargine",
      justification: "",
    },
    {
      id: "tiotropium-olodaterol",
      generic: "Tiotropium / Olodaterol (LAMA/LABA)",
      brand: "Stiolto Respimat",
      category: "Pulmonary",
      tier: "Formulary",
      indication: "COPD GOLD B/E maintenance dual bronchodilation",
      criteria: "Preferred VANF LAMA/LABA combination in many VA facilities (verify tiotropium HandiHaler vs Respimat vs umeclidinium/vilanterol local preference).",
      baselineLabs: "Spirometry (FEV1/FVC <0.70), eosinophil count (add ICS if >=300 or frequent exacerbations).",
      cprsPath: "Orders > Pulmonary > Inhalers > COPD LAMA/LABA (Stiolto)",
      justification: "",
    },
    {
      id: "budesonide-formoterol",
      generic: "Budesonide / Formoterol (ICS/LABA)",
      brand: "Symbicort",
      category: "Pulmonary",
      tier: "Formulary",
      indication: "Asthma (MART/SMART anti-inflammatory reliever) or COPD with eos >=300 / asthma overlap",
      criteria: "Confirm inhaler technique & spacer availability.",
      baselineLabs: "CBC with differential (eosinophils), PFTs.",
      cprsPath: "Orders > Pulmonary > Inhalers > Budesonide/Formoterol",
      justification: "",
    },
    {
      id: "daptomycin",
      generic: "Daptomycin",
      brand: "Cubicin",
      category: "Infectious Disease",
      tier: "Prior Auth / CFU",
      indication: "VRE bacteremia/UTI, MRSA bacteremia with vancomycin failure/MIC >=2 or nephrotoxicity",
      criteria: "ID approval required at most VAs. NEVER use for pneumonia (inactivated by pulmonary surfactant).",
      baselineLabs: "Baseline and weekly CPK; BMP (q48h dosing if CrCl <30); Blood cultures to clearance.",
      cprsPath: "Orders > Infectious Disease > Restricted Antimicrobials > Daptomycin",
      justification: "Requesting ID approval for daptomycin [X] mg/kg IV for [MRSA bacteremia w/ AKI on vancomycin / VRE]. Pulmonary source excluded. Baseline CPK [XX] ordered.",
    },
    {
      id: "linezolid",
      generic: "Linezolid",
      brand: "Zyvox",
      category: "Infectious Disease",
      tier: "Prior Auth / CFU",
      indication: "MRSA pneumonia (oral step-down or vancomycin intolerance), VRE infections",
      criteria: "ID / ASP approval typically required. Check serotonergic meds (SSRI/SNRI) for serotonin syndrome risk; monitor CBC for thrombocytopenia if >7-10 days.",
      baselineLabs: "Weekly CBC; med interaction screen (SSRIs/MAOIs).",
      cprsPath: "Orders > Infectious Disease > Restricted Antimicrobials > Linezolid",
      justification: "Requesting linezolid 600 mg [IV/PO] q12h for [MRSA pneumonia / VRE / PO step-down]. Medication reconciliation checked for serotonergic interactions; weekly CBC planned.",
    },
    {
      id: "ertapenem",
      generic: "Ertapenem",
      brand: "Invanz",
      category: "Infectious Disease",
      tier: "Prior Auth / CFU",
      indication: "ESBL Enterobacterales (no Pseudomonas/Acinetobacter coverage), OPAT once-daily therapy",
      criteria: "ID approval required. Adjust to 500 mg IV q24h if CrCl <=30 mL/min. Lowers seizure threshold (esp. CKD/valproate).",
      baselineLabs: "Cultures confirming ESBL / non-Pseudomonal susceptibility; BMP; check valproic acid interaction.",
      cprsPath: "Orders > Infectious Disease > Restricted Antimicrobials > Ertapenem",
      justification: "Requesting ertapenem for [ESBL E. coli/Klebsiella] confirmed on [urine/blood] culture, enabling once-daily OPAT. CrCl is [XX], no valproate co-administration.",
    },
    {
      id: "rifaximin",
      generic: "Rifaximin",
      brand: "Xifaxan",
      category: "GI / Hepatology",
      tier: "Prior Auth / CFU",
      indication: "Secondary prophylaxis of overt hepatic encephalopathy (with lactulose)",
      criteria: "VA CFU typically requires documented recurrent overt HE or intolerance/breakthrough on titrated lactulose (goal 2-3 soft stools/day).",
      baselineLabs: "LFTs, BMP, ammonia not needed for routine titration; document lactulose trial.",
      cprsPath: "Orders > GI/Hepatology > CFU > Rifaximin 550 mg BID",
      justification: "Requesting rifaximin 550 mg PO BID for recurrent overt hepatic encephalopathy despite maximally tolerated lactulose titrated to 2-3 bowel movements/day.",
    },
    {
      id: "carvedilol-cirrhosis",
      generic: "Carvedilol (Portal HTN)",
      brand: "Coreg",
      category: "GI / Hepatology",
      tier: "Formulary",
      indication: "Primary/secondary variceal bleeding prophylaxis in compensated/early decompensated cirrhosis (CSPH)",
      criteria: "Start 3.125 mg BID -> target 6.25 mg BID. Hold if SBP <90 mmHg, refractory ascites with AKI, or severe bradycardia.",
      baselineLabs: "HR/BP log, BMP, screening EGD if indicated.",
      cprsPath: "Orders > Meds > GI/Cardiology > Carvedilol",
      justification: "",
    },
    {
      id: "midodrine",
      generic: "Midodrine",
      brand: "ProAmatine",
      category: "GI / Hepatology",
      tier: "Formulary",
      indication: "Refractory orthostatic hypotension, hepatorenal/cirrhotic hypotension",
      criteria: "Avoid last dose within 4 hours of bedtime due to supine hypertension.",
      baselineLabs: "Orthostatic vitals, BMP.",
      cprsPath: "Orders > Meds > Cardiovascular > Midodrine (TID daytime)",
      justification: "",
    },
    {
      id: "ct-pe-protocol",
      generic: "CT Pulmonary Angiography (CTPA)",
      brand: "CT Chest PE Protocol",
      category: "Imaging & Diagnostics",
      tier: "Formulary",
      indication: "Suspected acute pulmonary embolism (Wells / D-dimer positive)",
      criteria: "Verify eGFR (follow VA iodinated contrast protocol; hydrate if high risk), contrast allergy prep if prior severe reaction, and 18-20G antecubital IV.",
      baselineLabs: "Recent BMP (Cr/eGFR), pregnancy test if applicable, D-dimer if low/intermediate pre-test prob.",
      cprsPath: "Orders > Radiology > CT > CT Chest Angiogram (PE Protocol)",
      justification: "",
    },
    {
      id: "tte-echo",
      generic: "Transthoracic Echocardiogram (TTE)",
      brand: "Cardiology Echo Order",
      category: "Imaging & Diagnostics",
      tier: "Formulary",
      indication: "New/decompensated HF, murmur evaluation, suspected endocarditis, chemo cardiotoxicity",
      criteria: "Include focused clinical question, prior echo date, and whether agitated saline ('bubble study') or contrast (Definity) needed.",
      baselineLabs: "Recent ECG, BNP/Troponin if acute.",
      cprsPath: "Orders > Cardiology > Non-Invasive > Transthoracic Echocardiogram",
      justification: "",
    },
    {
      id: "lexiscan-mpi",
      generic: "Regadenoson Myocardial Perfusion (SPECT/PET)",
      brand: "Lexiscan Stress Test",
      category: "Imaging & Diagnostics",
      tier: "Formulary",
      indication: "Ischemia evaluation in patients unable to exercise or with LBBB / paced rhythm",
      criteria: "Hold caffeine/theophylline 12-24h prior, hold dipyridamole 48h prior. Caution in severe reactive airway disease / high-degree AV block.",
      baselineLabs: "Baseline 12-lead ECG, verify no acute ACS/troponin elevation before outpatient stress.",
      cprsPath: "Orders > Cardiology / Nuclear Med > Pharmacologic Stress MPI",
      justification: "",
    },
    {
      id: "dexa-scan",
      generic: "DEXA Bone Density Scan",
      brand: "Osteoporosis Screening",
      category: "Imaging & Diagnostics",
      tier: "Formulary",
      indication: "Women >=65, men >=70 (or younger with fragility fracture, chronic steroids >=5 mg/d x 3mo, ADT)",
      criteria: "Avoid within 1-2 weeks of oral barium or nuclear contrast studies.",
      baselineLabs: "Calcium, Vitamin D 25-OH, Cr, TSH/PTH if secondary osteoporosis suspected.",
      cprsPath: "Orders > Radiology > Bone Densitometry (DEXA)",
      justification: "",
    },
  ];

  var STORAGE_KEY = "cprs_custom_formulary_v1";

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_ENTRIES));
  }

  function validateEntries(arr) {
    if (!Array.isArray(arr)) throw new Error("Dataset must be a JSON array.");
    return arr.map(function (item, idx) {
      if (!item || typeof item !== "object") {
        throw new Error("Entry at index " + idx + " must be an object.");
      }
      if (!item.generic || !item.tier) {
        throw new Error(
          "Entry at index " + idx + " requires 'generic' and 'tier' fields."
        );
      }
      return {
        id: String(item.id || "custom-" + idx),
        generic: String(item.generic),
        brand: String(item.brand || ""),
        category: String(item.category || "Custom"),
        tier: String(item.tier),
        indication: String(item.indication || ""),
        criteria: String(item.criteria || ""),
        baselineLabs: String(item.baselineLabs || ""),
        cprsPath: String(item.cprsPath || ""),
        justification: String(item.justification || ""),
      };
    });
  }

  function loadEntries(storage) {
    var store =
      storage ||
      (typeof root.localStorage !== "undefined" ? root.localStorage : null);
    if (!store) return cloneDefaults();
    try {
      var raw = store.getItem(STORAGE_KEY);
      if (!raw) return cloneDefaults();
      return validateEntries(JSON.parse(raw));
    } catch (_e) {
      return cloneDefaults();
    }
  }

  function saveEntries(entries, storage) {
    var validated = validateEntries(entries);
    var store =
      storage ||
      (typeof root.localStorage !== "undefined" ? root.localStorage : null);
    if (store) {
      store.setItem(STORAGE_KEY, JSON.stringify(validated));
    }
    return validated;
  }

  function resetEntries(storage) {
    var store =
      storage ||
      (typeof root.localStorage !== "undefined" ? root.localStorage : null);
    if (store) {
      store.removeItem(STORAGE_KEY);
    }
    return cloneDefaults();
  }

  function searchEntries(entries, query, category, tier) {
    var q = String(query || "")
      .trim()
      .toLowerCase();
    var terms = q ? q.split(/\s+/) : [];

    return entries.filter(function (item) {
      if (category && category !== "ALL" && item.category !== category) {
        return false;
      }
      if (tier && tier !== "ALL" && item.tier !== tier) {
        return false;
      }
      if (!terms.length) return true;
      var haystack = [
        item.generic,
        item.brand,
        item.category,
        item.tier,
        item.indication,
        item.criteria,
        item.baselineLabs,
        item.cprsPath,
      ]
        .join(" ")
        .toLowerCase();

      return terms.every(function (t) {
        return haystack.indexOf(t) !== -1;
      });
    });
  }

  function formatCardCopy(entry) {
    var lines = [
      entry.generic + (entry.brand ? " (" + entry.brand + ")" : "") + " [" + entry.tier + "]",
      "Indication: " + entry.indication,
    ];
    if (entry.criteria) lines.push("Criteria / Notes: " + entry.criteria);
    if (entry.baselineLabs) lines.push("Baseline / Monitoring: " + entry.baselineLabs);
    if (entry.cprsPath) lines.push("CPRS Order Path: " + entry.cprsPath);
    if (entry.justification) {
      lines.push("");
      lines.push("PADR / CFU Justification Template:");
      lines.push(entry.justification);
    }
    return lines.join("\n");
  }

  var Formulary = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_ENTRIES: DEFAULT_ENTRIES,
    cloneDefaults: cloneDefaults,
    validateEntries: validateEntries,
    loadEntries: loadEntries,
    saveEntries: saveEntries,
    resetEntries: resetEntries,
    searchEntries: searchEntries,
    formatCardCopy: formatCardCopy,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Formulary;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Formulary = Formulary;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

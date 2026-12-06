/* CPRS Workbench — Synthetic (100% Fictional) Sample Datasets
 * Contains ZERO real patient data or PHI. All names/dates/values are fabricated for demo/testing.
 */
(function (root) {
  "use strict";

  var SAMPLES = {
    parserInpatient: [
      "=== SYNTHETIC INPATIENT CASE (FICTIONAL DATA) ===",
      "Vitals (last 24h):",
      "05/12/2026 06:15   T: 100.8 F (38.2 C)   P: 104   R: 22   BP: 108/64   SpO2: 92% on 2L NC   WT: 188 lb [85.3 kg]",
      "05/12/2026 02:00   T: 101.4 F (38.6 C)   P: 112   R: 24   BP: 102/58   SpO2: 91% on 3L NC",
      "05/11/2026 20:00   T: 99.6 F (37.6 C)    P: 96    R: 20   BP: 118/72   SpO2: 94% on 2L NC",
      "05/11/2026 14:00   T: 98.7 F (37.1 C)    P: 88    R: 18   BP: 126/76   SpO2: 95% on RA",
      "",
      "Recent Lab Results:",
      "05/12/2026 05:30  WBC             15.8 H    K/uL       (4.5 - 11.0)",
      "05/12/2026 05:30  HEMOGLOBIN      10.4 L    g/dL       (13.5 - 17.5)",
      "05/12/2026 05:30  HEMATOCRIT      31.6 L    %          (40.0 - 52.0)",
      "05/12/2026 05:30  PLATELETS       242       K/uL       (150 - 400)",
      "05/12/2026 05:30  SODIUM          131  L    mmol/L     (136 - 145)",
      "05/12/2026 05:30  POTASSIUM       4.9       mmol/L     (3.5 - 5.1)",
      "05/12/2026 05:30  CHLORIDE        97   L    mmol/L     (98 - 107)",
      "05/12/2026 05:30  CO2             21   L    mmol/L     (22 - 29)",
      "05/12/2026 05:30  BUN             36   H    mg/dL      (7 - 20)",
      "05/12/2026 05:30  CREATININE      1.9  H*   mg/dL      (0.7 - 1.3)",
      "05/12/2026 05:30  GLUCOSE         154  H    mg/dL      (70 - 99)",
      "05/12/2026 05:30  MAGNESIUM       1.7       mg/dL      (1.7 - 2.4)",
      "05/12/2026 05:30  LACTATE         2.4  H    mmol/L     (0.5 - 2.0)",
      "05/12/2026 05:30  PROCALCITONIN   1.85 H    ng/mL      (<0.25)",
      "05/12/2026 05:30  NT-PROBNP       4280 H    pg/mL      (<300)",
      "05/11/2026 16:00  CREATININE      1.5  H    mg/dL      (0.7 - 1.3)",
      "05/11/2026 16:00  SODIUM          134  L    mmol/L     (136 - 145)",
      "05/11/2026 16:00  WBC             12.4 H    K/uL       (4.5 - 11.0)",
      "",
      "CXR PA/LAT 05/12/2026:",
      "FINDINGS: Cardiomegaly with mild interstitial pulmonary edema and new right lower lobe patchy airspace opacity.",
      "IMPRESSION:",
      "1. Right lower lobe infiltrate concerning for pneumonia.",
      "2. Mild pulmonary venous congestion with small bilateral pleural effusions.",
      "",
      "TRANSTHORACIC ECHOCARDIOGRAM (05/11/2026):",
      "Left ventricular ejection fraction (LVEF) is visually estimated at 35-40% with mild global hypokinesis.",
      "Moderate mitral regurgitation. Mild tricuspid regurgitation. Estimated RVSP is 46 mmHg.",
      "No pericardial effusion.",
      "",
      "MICROBIOLOGY:",
      "Blood Culture x2 (05/11/2026): No growth to date at 24h.",
      "Sputum Culture (05/11/2026): Streptococcus pneumoniae (Final)",
      "  Penicillin         <=0.06  S",
      "  Ceftriaxone        <=0.5   S",
      "  Levofloxacin       1       S",
      "  Azithromycin       >=8     R",
      "",
      "Active Inpatient Medications:",
      "CEFTRIAXONE 1GM IV Q24H [ACTIVE]",
      "FUROSEMIDE 40MG IV BID [ACTIVE]",
      "METOPROLOL SUCCINATE 50MG PO DAILY [ACTIVE]",
      "ENOXAPARIN 40MG SQ DAILY [ACTIVE]",
    ].join("\n"),

    medRecPrior: [
      "LISINOPRIL 20MG TAB   TAKE ONE TABLET BY MOUTH DAILY   [ACTIVE]",
      "METOPROLOL SUCCINATE 50MG SA TAB   TAKE 1 TABLET BY MOUTH DAILY   [ACTIVE]",
      "FUROSEMIDE 20MG TAB   TAKE ONE TABLET BY MOUTH DAILY   [ACTIVE]",
      "METFORMIN HCL 1000MG TAB   TAKE ONE TABLET BY MOUTH TWICE DAILY   [ACTIVE]",
      "APIXABAN 5MG TAB   TAKE ONE TABLET BY MOUTH TWICE DAILY   [ACTIVE]",
      "ATORVASTATIN 40MG TAB   TAKE ONE TABLET BY MOUTH AT BEDTIME   [ACTIVE]",
      "OMEPRAZOLE 20MG CAP   TAKE ONE CAPSULE BY MOUTH DAILY   [ACTIVE]",
    ].join("\n"),

    medRecCurrent: [
      "LISINOPRIL 20MG TAB   TAKE ONE TABLET BY MOUTH DAILY   [HOLD]",
      "LOSARTAN 50MG TAB   TAKE ONE TABLET BY MOUTH DAILY   [ACTIVE]",
      "METOPROLOL SUCCINATE 25MG SA TAB   TAKE 1 TABLET BY MOUTH DAILY   [ACTIVE]",
      "CARVEDILOL 6.25MG TAB   TAKE ONE TABLET BY MOUTH TWICE DAILY   [PENDING]",
      "FUROSEMIDE 40MG TAB   TAKE ONE TABLET BY MOUTH TWICE DAILY   [ACTIVE]",
      "METFORMIN HCL 1000MG TAB   TAKE ONE TABLET BY MOUTH TWICE DAILY   [ACTIVE]",
      "APIXABAN 5MG TAB   TAKE ONE TABLET BY MOUTH TWICE DAILY   [ACTIVE]",
      "ENOXAPARIN 40MG/0.4ML SYR   INJECT 40MG SUBCUTANEOUSLY DAILY   [ACTIVE]",
      "GABAPENTIN 600MG CAP   TAKE ONE CAPSULE BY MOUTH THREE TIMES DAILY   [ACTIVE]",
      "ATORVASTATIN 40MG TAB   TAKE ONE TABLET BY MOUTH AT BEDTIME   [ACTIVE]",
    ].join("\n"),

    extractorNotes: [
      {
        name: "synthetic_case_01.txt",
        text: "Assessment: 68yo M with HFrEF, TTE 04/2026 showed LVEF 30-35%, severe MR. Started sacubitril/valsartan 24/26 mg BID on 04/18/2026. Discharged home with home health.",
      },
      {
        name: "synthetic_case_02.txt",
        text: "Oncology consult note: Lung adenocarcinoma, staging cT2aN1M0 (Stage IIB). Former smoker 35 pack-years, quit 2019. EF 60% on pre-op echo.",
      },
      {
        name: "synthetic_case_03.txt",
        text: "Hospital course: NSTEMI, cath showed 80% LAD stenosis s/p DES. Post-cath TTE with LVEF 45%. Discharged to acute rehab facility on aspirin 81 mg and ticagrelor 90 mg BID.",
      },
      {
        name: "synthetic_case_04.txt",
        text: "Admitted for community acquired pneumonia. No prior echo on file; bedside POCUS normal LV function. Discharged home on oral doxycycline.",
      },
    ],

    dischargeCourse: [
      "Admitted for acute decompensated heart failure and right lower lobe community-acquired pneumonia. Treated with IV ceftriaxone transitioned to oral amoxicillin-clavulanate (day 3 of 5, finish on 05/14/2026) and IV furosemide diuresis down to dry weight 83.2 kg. AKI (Cr peaked at 1.9, improved to 1.2 mg/dL at discharge) resolved with cautious diuresis and holding NSAIDs.",
      "",
      "Medication Changes:",
      "- Increased furosemide from 20 mg PO daily to 40 mg PO daily",
      "- Started empagliflozin 10 mg PO daily for HFrEF",
      "- Held ibuprofen PRN (avoid NSAIDs due to kidney/heart failure)",
      "",
      "Follow-up:",
      "- VA Primary Care in 7 days with repeat BMP (check K and Cr)",
      "- Cardiology Heart Failure Clinic in 2 weeks",
    ].join("\n"),
  };

  if (typeof module === "object" && module.exports) {
    module.exports = SAMPLES;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Samples = SAMPLES;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

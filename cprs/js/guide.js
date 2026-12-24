/* CPRS Workbench — Setup checklist, shortcut finder, and "where is it" list.
 * Menu paths and keys come from VA's CPRS User Guide: GUI Version (September
 * 2026). Entries marked local come from residency tip sheets and vary by site.
 * No patient data is involved. Ticked boxes are remembered as item ids only.
 */
(function (root) {
  "use strict";

  var DONE_KEY = "cprs_setup_done_v1";

  var SETUP = [
    {
      id: "templates",
      title: "Load your note templates",
      why: "Stops you from retyping or copying forward the same note.",
      steps: [
        "Open Note templates here, tick what you want, and download the file.",
        "In CPRS, open the Notes tab, then Options > Edit Templates.",
        "Click My Templates on the right, then Tools > Import Template and pick the file.",
        "Click OK. They now sit in the Templates drawer on the Notes tab.",
      ],
      module: "templates",
    },
    {
      id: "font",
      title: "Make the text bigger",
      why: "Small type is the quickest thing to fix.",
      steps: [
        "Edit > Preferences > Fonts, then choose 10, 12, or 14 pt.",
        "Sizes above 18 pt make CPRS hard to use. Use Windows Magnifier instead.",
      ],
    },
    {
      id: "tab",
      title: "Stay on the same tab when you change patients",
      why: "Saves a click on every patient when you are rounding through labs or notes.",
      steps: [
        "Tools > Options > General > Other Parameters.",
        "Choose the tab CPRS should open on, and tick the box to stay on the last selected tab.",
        "Close CPRS and sign back in for it to take effect.",
      ],
    },
    {
      id: "list",
      title: "Open straight to your patient list",
      why: "No more searching for each patient by name.",
      steps: [
        "Tools > Options > Lists/Teams > Patient Selection Defaults.",
        "Pick the source: ward, team, provider, specialty, or clinic (one per weekday).",
        "For a list you control, use Personal Lists > New List and choose Myself only.",
      ],
    },
    {
      id: "alerts",
      title: "Turn off alerts you do not act on",
      why: "Makes the ones that matter easier to see.",
      steps: [
        "Tools > Options > Notifications. Untick what you do not need.",
        'Anything marked "Mandatory" cannot be turned off.',
        "Set Display Sort to Urgency if you want urgent ones first.",
      ],
      caution:
        "Leave Remove Pending Notifications alone. It permanently deletes every alert, including ones you hold as someone's surrogate.",
    },
    {
      id: "notes",
      title: "Set your cosigner and autosave",
      why: "You stop picking the attending on every note, and lose less if CPRS times out.",
      steps: [
        "Tools > Options > Notes > Notes.",
        "Choose your default cosigner. Change it when your attending changes.",
        "Lower the number of seconds between autosaves.",
      ],
    },
    {
      id: "titles",
      title: "Make a short list of note titles",
      why: "You stop scrolling through hundreds of titles.",
      steps: [
        "Tools > Options > Notes > Document Titles.",
        "Pick the document class, add the few titles you use, and Save Changes.",
        "Highlight your most common one and click Set as Default.",
      ],
    },
    {
      id: "view",
      title: "Fix the Notes tab view",
      why: "Group by title and consultant notes stop hiding among nursing notes.",
      steps: [
        "On the Notes tab, View > Custom View.",
        "Set Group By to Title, and set Max Number to Return. 250 to 500 stays quick.",
        "View > Save as Default View.",
      ],
    },
    {
      id: "labs",
      title: "Build lab groups for trends",
      why: "The Worksheet shows trends side by side, unlike Most Recent.",
      steps: [
        "Labs tab > Worksheet. Add up to 7 tests, for example Na, K, CO2, BUN, Cr, glucose, Mg.",
        "Click New to save the group. Make as many groups as you like.",
        'To copy a colleague\'s groups, choose their name under "Persons with defined test groups", select one, and click New.',
      ],
    },
    {
      id: "quick",
      title: "Save quick orders",
      why: "Your usual orders move to the top of the list, already filled in.",
      steps: [
        "Fill in an order but do not click Accept Order.",
        "In the main CPRS window, Options > Save as Quick Order, and name it.",
        "Rename, reorder, or delete them with Options > Edit Common List.",
      ],
      caution: "Check the dose and duration each time. A quick order remembers the last version you saved.",
    },
    {
      id: "dates",
      title: "Use relative dates",
      why: "Lists stop filling with old data, and the setting never goes stale.",
      steps: [
        "Tools > Options > General > Date Range Defaults sets the Cover Sheet.",
        "Other Parameters on the same tab sets the Meds tab range.",
        "Type T for today and T-120 for 120 days ago instead of a fixed date.",
      ],
    },
    {
      id: "surrogate",
      title: "Set a surrogate before time off",
      why: "Alerts go to whoever is covering, not to an unread inbox.",
      steps: ["Tools > Options > Surrogates. Add the person and the start and stop dates."],
    },
  ];

  // [what, keys, where]
  var KEYS = [
    ["Cover Sheet", "Ctrl+S", "Any tab"],
    ["Problems", "Ctrl+P", "Any tab"],
    ["Meds", "Ctrl+M", "Any tab"],
    ["Orders", "Ctrl+O", "Any tab"],
    ["Notes", "Ctrl+N", "Any tab"],
    ["Consults", "Ctrl+T", "Any tab"],
    ["D/C Summ", "Ctrl+D", "Any tab"],
    ["Labs", "Ctrl+L", "Any tab"],
    ["Reports", "Ctrl+R", "Any tab"],
    ["Select another patient", "Alt, F, N", "Any tab"],
    ["Next notification", "Alt, F, F", "Any tab"],
    ["Review / sign changes", "Alt, F, R", "Any tab"],
    ["Refresh patient information", "Alt, F, I", "Any tab"],
    ["Change provider or location", "Alt, F, U", "Any tab"],
    ["New note", "Shift+Ctrl+N", "Notes"],
    ["Edit note", "Shift+Ctrl+E", "Notes"],
    ["Save note without signing", "Shift+Ctrl+A", "Notes"],
    ["Sign note now", "Shift+Ctrl+G", "Notes"],
    ["Addendum", "Shift+Ctrl+M", "Notes"],
    ["Add additional signers", "Alt, A, I", "Notes"],
    ["Change note title", "Alt, A, C", "Notes"],
    ["Reformat a pasted paragraph", "Shift+Ctrl+R", "Notes"],
    ["Insert the selected template", "Ctrl+Insert", "Notes"],
    ["Preview the selected template", "Ctrl+W", "Notes"],
    ["Leave the note box", "Ctrl+Tab", "Notes"],
    ["Edit templates", "Alt, O, T", "Notes"],
    ["Custom view", "Alt, V, M", "Notes"],
    ["Sign selected orders", "Alt, A, S", "Orders"],
    ["Renew order", "Alt, A, W", "Orders"],
    ["Copy to new order", "Alt, A, N", "Orders"],
    ["Discontinue order", "Alt, A, D", "Orders"],
    ["Alert me when this results", "Alt, A, A", "Orders"],
    ["See the results of an order", "Alt, V, L", "Orders"],
    ["Expiring orders", "Alt, V, E", "Orders"],
    ["Unsigned orders", "Alt, V, U", "Orders"],
    ["Save as quick order", "Alt, O, S", "Orders"],
    ["New consult", "Alt, A, N, C", "Consults"],
    ["Consult: add comment", "Alt, A, C, A", "Consults"],
    ["Consult: edit and resubmit", "Alt, A, C, E", "Consults"],
    ["Insert patient data into a template", "Ctrl+I", "Template Editor"],
    ["Check template for errors", "Ctrl+E", "Template Editor"],
    ["Import template", "Alt, T, I", "Template Editor"],
  ];

  // [question, answer, local?]
  var WHERE = [
    ["Search the text of every note", "Notes tab > View > Search for Text (Within Current View). Raise Max Number to Return first to reach older notes."],
    ["Find a word, or the next @@@ blank, in one note", "Right-click in the note > Find in Selected Note."],
    ["Find out when a lab comes back", "Orders tab > select the order > Action > Alert when Results."],
    ["Turn text I just typed into a template", "Select it, right-click > Copy into New Template."],
    ["Definitions and options for almost anything", "Right-click it. On the Cover Sheet, double-click for details."],
    ["Lab trends as a graph", "Labs tab > Worksheet, or Tools > Graphing."],
    ["Discharge summaries", "D/C Summ tab. They do not appear under Notes."],
    ["Consult results", "Consults tab, with the original request."],
    ["Radiology reports", "Reports tab > Imaging.", true],
    ["ECG tracings, scanned outside records, PFTs, images", "Tools > VistA Imaging Display.", true],
    ["Old outpatient prescriptions that fell off the Meds tab", "Reports tab > Clinical Reports > Pharmacy > Outpatient Medications.", true],
    ["Records from other VA sites, DoD, and some outside hospitals", "JLV button at the top right of the chart.", true],
    ["Microbiology, pathology, blood bank", "Labs tab, separate entries in the list on the left.", true],
    ["Keyboard macros for signing", "Some sites offer CPRS Booster. Ask your clinical applications coordinator, and ask before storing your signature code in it.", true],
  ];

  function search(query) {
    var terms = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
    function hit(parts) {
      var hay = parts.join(" ").toLowerCase();
      return terms.every(function (t) {
        return hay.indexOf(t) !== -1;
      });
    }
    return {
      keys: KEYS.filter(function (k) { return hit(k); }),
      where: WHERE.filter(function (w) { return hit([w[0], w[1]]); }),
    };
  }

  function loadDone(storage) {
    try {
      var v = JSON.parse(storage.getItem(DONE_KEY) || "[]");
      return Array.isArray(v)
        ? v.filter(function (id) {
            return SETUP.some(function (s) { return s.id === id; });
          })
        : [];
    } catch (_e) {
      return [];
    }
  }

  function saveDone(storage, ids) {
    try {
      storage.setItem(DONE_KEY, JSON.stringify(ids));
    } catch (_e) {}
  }

  var Guide = {
    DONE_KEY: DONE_KEY,
    SETUP: SETUP,
    KEYS: KEYS,
    WHERE: WHERE,
    search: search,
    loadDone: loadDone,
    saveDone: saveDone,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Guide;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Guide = Guide;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

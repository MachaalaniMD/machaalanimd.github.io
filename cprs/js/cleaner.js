/* CPRS Workbench — Paste Cleaner
 * CPRS stores plain ASCII. Curly quotes, long dashes, bullets, and symbols such
 * as "greater than or equal" come out as "?" or vanish, which can change what a
 * note says. This rewrites them as plain text and wraps to the note width.
 */
(function (root) {
  "use strict";

  // Note, consult, and discharge editors stop at 80 columns; consult and
  // procedure dialogs stop at 74 (MAX_ENTRY_WIDTH in the CPRS source).
  var NOTE_WIDTH = 80;
  var CONSULT_WIDTH = 74;

  var SUPERSCRIPT = {
    "\u2070": "0", "\u00b9": "1", "\u00b2": "2", "\u00b3": "3", "\u2074": "4",
    "\u2075": "5", "\u2076": "6", "\u2077": "7", "\u2078": "8", "\u2079": "9",
    "\u207a": "+", "\u207b": "-",
  };
  var SUBSCRIPT = {
    "\u2080": "0", "\u2081": "1", "\u2082": "2", "\u2083": "3", "\u2084": "4",
    "\u2085": "5", "\u2086": "6", "\u2087": "7", "\u2088": "8", "\u2089": "9",
  };
  var FRACTIONS = {
    "\u00bd": "1/2", "\u00bc": "1/4", "\u00be": "3/4", "\u2153": "1/3",
    "\u2154": "2/3", "\u215b": "1/8", "\u215c": "3/8", "\u215d": "5/8", "\u215e": "7/8",
  };
  var GREEK = {
    "\u03b1": "alpha", "\u03b2": "beta", "\u03b3": "gamma", "\u03b4": "delta",
    "\u0394": "delta", "\u2206": "delta", "\u03b5": "epsilon", "\u03ba": "kappa",
    "\u03bb": "lambda", "\u03c0": "pi", "\u03c3": "sigma", "\u03c9": "omega",
    "\u03b8": "theta",
  };
  var SIMPLE = {
    "\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'", "\u2032": "'", "\u02bc": "'",
    "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u2033": '"', "\u00ab": '"', "\u00bb": '"',
    "\u2026": "...",
    "\u2265": ">=", "\u2267": ">=", "\u2a7e": ">=",
    "\u2264": "<=", "\u2266": "<=", "\u2a7d": "<=",
    "\u2260": "!=", "\u2248": "~", "\u223c": "~", "\u00b1": "+/-",
    "\u00d7": "x", "\u00f7": "/", "\u2044": "/", "\u2215": "/", "\u221e": "infinity",
    "\u2212": "-", "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-",
    "\u2192": "->", "\u21d2": "->", "\u27a1": "->", "\u27f6": "->", "\u2794": "->",
    "\u2190": "<-", "\u2194": "<->",
    "\u2610": "[ ]", "\u25a1": "[ ]", "\u2611": "[x]", "\u2612": "[x]",
    "\u2713": "[x]", "\u2714": "[x]", "\u2705": "[x]", "\u2717": "[ ]",
    "\u00a9": "(c)", "\u00ae": "", "\u2122": "", "\u2020": "+", "\u2021": "++",
    "\u00a7": "Sec.", "\u00b7": "-", "\u00df": "ss", "\u00e6": "ae", "\u00c6": "AE",
    "\u0153": "oe", "\u0152": "OE", "\u00f8": "o", "\u00d8": "O", "\u20ac": "EUR ", "\u00a3": "GBP ",
  };
  var BULLETS = /^(\s*)[\u2022\u25cf\u25cb\u25aa\u25ab\u25e6\u2023\u2043\u25a0\u25b8\u25ba\uf0b7\u00b7\u2219]\s*/;

  function toAscii(text) {
    var replaced = 0;
    var unknown = {};
    var src = String(text == null ? "" : text).replace(/\r\n?/g, "\n");
    var original = src;

    src = src
      .split("\n")
      .map(function (line) {
        return line.replace(BULLETS, "$1- ");
      })
      .join("\n");

    src = src
      // Order matters below: each of these protects a number.
      // "10<sup>9</sup>/L" must become 10^9, never 109.
      .replace(/(\d)([\u2070\u00b9\u00b2\u00b3\u2074-\u207b]+)/g, function (_m, d, sup) {
        return d + "^" + sup.split("").map(function (c) { return SUPERSCRIPT[c] || ""; }).join("");
      })
      .replace(/[\u2070\u00b9\u00b2\u00b3\u2074-\u207b]/g, function (c) { return SUPERSCRIPT[c] || ""; })
      .replace(/[\u2080-\u2089]/g, function (c) { return SUBSCRIPT[c]; })
      // "1½ tablets" must become "1 1/2", never "11/2".
      .replace(/(\d)?([\u00bd\u00bc\u00be\u2153\u2154\u215b-\u215e])/g, function (_m, d, f) {
        return (d ? d + " " : "") + FRACTIONS[f];
      })
      // Both the micro sign and Greek mu are used for micrograms.
      .replace(/[\u00b5\u03bc]g\b/g, "mcg")
      .replace(/[\u00b5\u03bc]/g, "u")
      // Arrows used as words: "↑Cr" reads "increased Cr".
      .replace(/\u2191\u2191|\u21d1/g, "\u2191")
      .replace(/\u2193\u2193|\u21d3/g, "\u2193")
      .replace(/\u2191\s*/g, "increased ")
      .replace(/\u2193\s*/g, "decreased ")
      // Degrees: "98.6 °F" -> "98.6 F", "45°" -> "45 deg"
      .replace(/\s*[\u00b0\u00ba]\s*([CF])\b/g, " $1")
      .replace(/\s*\u2103/g, " C")
      .replace(/\s*\u2109/g, " F")
      .replace(/\u00b0/g, " deg")
      // Em dashes need spaces or two words run together.
      .replace(/\s*[\u2014\u2015]\s*/g, " - ")
      // Spaces that are not spaces, and characters with no width.
      .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, " ")
      .replace(/[\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060\ufeff\u00ad\ufe0e\ufe0f]/g, "")
      .replace(/[\u03b1-\u03c9\u0394\u2206]/g, function (c) { return GREEK[c] || c; });

    var out = "";
    for (var i = 0; i < src.length; i++) {
      var ch = src.charAt(i);
      var code = src.charCodeAt(i);
      if (ch === "\n" || ch === "\t" || (code >= 32 && code < 127)) {
        out += ch;
        continue;
      }
      if (SIMPLE[ch] != null) {
        out += SIMPLE[ch];
        continue;
      }
      if (code < 32 || code === 127) continue;
      // Accented letters: keep the base letter.
      var base = ch.normalize ? ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : ch;
      if (base.length && /^[\x20-\x7e]+$/.test(base)) {
        out += base;
        continue;
      }
      if (code >= 0x0300 && code <= 0x036f) continue;
      // Second half of an emoji pair was already reported with the first.
      if (code >= 0xdc00 && code <= 0xdfff) continue;
      var shown = code >= 0xd800 && code <= 0xdbff ? src.slice(i, i + 2) : ch;
      unknown[shown] = (unknown[shown] || 0) + 1;
      out += "?";
    }

    for (var k = 0; k < original.length; k++) {
      var c = original.charCodeAt(k);
      if (c > 126 && !(c >= 0xdc00 && c <= 0xdfff)) replaced++;
    }

    return { text: out, replaced: replaced, unknown: unknown };
  }

  function stripMarkdown(text) {
    return text
      .split("\n")
      .filter(function (line) {
        return !/^\s*(?:```.*|\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{0,}:?\s*)$/.test(line);
      })
      .map(function (line) {
        return line
          .replace(/^\s{0,3}#{1,6}\s+(.*?)\s*#*$/, "$1")
          .replace(/^(\s*)\*\s+/, "$1- ")
          .replace(/\*\*([^*\n]+)\*\*/g, "$1")
          .replace(/__([^_\n]+)__/g, "$1")
          .replace(/`([^`\n]+)`/g, "$1");
      })
      .join("\n");
  }

  /** Tab-separated blocks (Word and Excel tables) become aligned columns. */
  function alignTabs(text, width) {
    var lines = text.split("\n");
    var out = [];
    var i = 0;
    while (i < lines.length) {
      if (lines[i].indexOf("\t") === -1) {
        out.push(lines[i]);
        i++;
        continue;
      }
      var block = [];
      while (i < lines.length && lines[i].indexOf("\t") !== -1) {
        block.push(lines[i].split("\t").map(function (c) { return c.trim(); }));
        i++;
      }
      var widths = [];
      block.forEach(function (cells) {
        cells.forEach(function (c, idx) {
          widths[idx] = Math.max(widths[idx] || 0, c.length);
        });
      });
      var total = widths.reduce(function (a, b) { return a + b + 2; }, -2);
      var isTable = block.length > 1 && total <= width;
      block.forEach(function (cells) {
        if (isTable) {
          out.push(
            cells
              .map(function (c, idx) {
                return c + " ".repeat(widths[idx] - c.length);
              })
              .join("  ")
              .replace(/\s+$/, "")
          );
        } else {
          out.push(cells.filter(Boolean).join("  "));
        }
      });
    }
    return out.join("\n");
  }

  var UNIT =
    /^(?:mg|mcg|g|gm|kg|lb|lbs|ml|l|dl|meq|mmol|mmhg|units?|u|tabs?|tablets?|caps?|capsules?|puffs?|drops?|hours?|hrs?|days?|weeks?|months?|years?|%|cm|mm|bpm)(?:\/\S+)?[.,;:)]*$/i;

  function wrapLine(line, width) {
    if (line.length <= width) return [line];
    var lead = line.match(/^\s*(?:(?:[-*+]|\[[ xX]?\]|\d{1,2}[.)]|[a-zA-Z][.)])\s+)?/)[0];
    var body = line.slice(lead.length);
    // Three or more spaces inside a line means columns; leave those alone.
    if (/\S\s{3,}\S/.test(body)) return [line];
    var hang = " ".repeat(Math.min(lead.length, 12));

    // Keep a number and its unit on the same line.
    var words = [];
    body.split(/ +/).forEach(function (w) {
      var prev = words[words.length - 1];
      if (prev && UNIT.test(w) && /(?:^|\s|[(<>=~])\d[\d.,/-]*$/.test(prev)) {
        words[words.length - 1] = prev + " " + w;
      } else {
        words.push(w);
      }
    });

    var out = [];
    var cur = lead;
    var empty = true;
    words.forEach(function (w) {
      var candidate = empty ? cur + w : cur + " " + w;
      if (candidate.length > width && !empty) {
        out.push(cur.replace(/\s+$/, ""));
        cur = hang + w;
      } else {
        cur = candidate;
      }
      empty = false;
    });
    out.push(cur.replace(/\s+$/, ""));
    return out;
  }

  function wrap(text, width) {
    return text
      .split("\n")
      .map(function (l) {
        return wrapLine(l, width).join("\n");
      })
      .join("\n");
  }

  /**
   * @param {string} text
   * @param {{wrap?:boolean,width?:number,collapse?:boolean,markdown?:boolean}} opts
   */
  function clean(text, opts) {
    var o = Object.assign(
      { wrap: true, width: NOTE_WIDTH, collapse: true, markdown: true },
      opts || {}
    );
    var res = toAscii(text);
    var t = res.text;
    if (o.markdown) t = stripMarkdown(t);
    t = alignTabs(t, o.width);
    t = t
      .split("\n")
      .map(function (l) {
        return l.replace(/\s+$/, "");
      })
      .join("\n");
    if (o.collapse) t = t.replace(/\n{3,}/g, "\n\n");
    if (o.wrap) t = wrap(t, o.width);
    t = t.replace(/^\n+/, "").replace(/\n+$/, "");
    var longest = t.split("\n").reduce(function (m, l) {
      return Math.max(m, l.length);
    }, 0);
    return {
      text: t,
      replaced: res.replaced,
      unknown: res.unknown,
      lines: t ? t.split("\n").length : 0,
      longest: longest,
    };
  }

  var Cleaner = {
    NOTE_WIDTH: NOTE_WIDTH,
    CONSULT_WIDTH: CONSULT_WIDTH,
    toAscii: toAscii,
    wrap: wrap,
    clean: clean,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Cleaner;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Cleaner = Cleaner;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

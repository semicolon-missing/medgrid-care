import type { RedFlagId, RedFlagResult } from "./types";

/**
 * Red flags are decided by these plain rules only. No AI, no diagnosis.
 * A match means "treat as an emergency", nothing more.
 */
export const RED_FLAG_RULES: { flag: RedFlagId; label: string; patterns: RegExp[] }[] = [
  {
    flag: "chest_pain",
    label: "Chest pain",
    patterns: [/\bchest\s+(pain|tightness|pressure|hurts?)\b/i, /\bpain\s+in\s+(my\s+)?chest\b/i],
  },
  {
    flag: "stroke_signs",
    label: "Stroke signs",
    patterns: [
      /\bstroke\b/i,
      /\bface\s+(droop|drooping|numb)/i,
      /\bslurred\s+speech\b/i,
      /\b(arm|leg)\s+(weakness|numb)/i,
      /\bcan'?t\s+(speak|talk)\b/i,
    ],
  },
  {
    flag: "severe_bleeding",
    label: "Severe bleeding",
    patterns: [/\bsevere\s+bleeding\b/i, /\bbleeding\s+(heavily|a lot|won'?t stop)\b/i, /\bheavy\s+bleeding\b/i],
  },
  {
    flag: "breathing_trouble",
    label: "Breathing trouble",
    patterns: [
      /\bcan'?t\s+breathe\b/i,
      /\bshort(ness)?\s+of\s+breath\b/i,
      /\b(trouble|difficulty)\s+breathing\b/i,
      /\bbreathing\s+(trouble|difficulty|problems?)\b/i,
      /\bchoking\b/i,
    ],
  },
];

/** Quick-tap symptom chips map directly to a rule's flag. */
export const RED_FLAG_CHIPS = RED_FLAG_RULES.map((r) => ({ flag: r.flag, label: r.label }));

export function evaluateRedFlags(texts: string[]): RedFlagResult {
  const matches: RedFlagResult["matches"] = [];
  for (const rule of RED_FLAG_RULES) {
    for (const text of texts) {
      const m = rule.patterns.map((p) => text.match(p)).find(Boolean);
      if (m) {
        matches.push({ flag: rule.flag, label: rule.label, matchedText: m[0] });
        break;
      }
    }
  }
  const flags = [...new Set(matches.map((m) => m.flag))];
  return { isRedFlag: flags.length > 0, flags, matches, source: "rules" };
}

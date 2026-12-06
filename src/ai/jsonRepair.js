// Fixes the JavaScript-isms models put in JSON: bare keys (`notoriety: 1` → `"notoriety": 1`) and
// thousands separators in numbers (`-50,000` → `-50000`), and stray `*` bullets. String-aware: text inside "..." is never
// touched, so narration like "Note: 1,000 men" stays intact. A bare quote inside a string (`'The "Man with
// the Burn Scar"—'`) is escaped: a quote only ends a string when JSON could follow it.
const VALUE_START = /^\s*(?:["{[\d-]|true|false|null)/;
const endsString = (text, i) => {
  const rest = text.slice(i + 1);
  const next = /^\s*(.)/s.exec(rest)?.[1];
  if (next === undefined || next === "}" || next === "]") return true;
  if (next === ":") return VALUE_START.test(rest.replace(/^\s*:/, ""));
  if (next === ",") return VALUE_START.test(rest.replace(/^\s*,/, "")) || /^\s*,\s*(?:[}\]]|[A-Za-z_$][\w$]*\s*:)/.test(rest); // a value, an end, or a bare key
  return false;
};
export function repairLooseJson(text) {
  let out = "";
  let inString = false;
  let escaped = false;
  let lastSignificant = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') {
        if (endsString(text, i)) { inString = false; lastSignificant = '"'; } else out = `${out.slice(0, -1)}\\"`;
      }
      continue;
    }
    if (ch === '"') { inString = true; out += ch; continue; }
    // Stray markdown bullets ("* ", "• ", "- "): never valid JSON outside strings. A negative number has no space after its dash.
    if (ch === "*" || ch === "•" || (ch === "-" && /^-\s/.test(text.slice(i, i + 2)))) continue;
    if ((lastSignificant === "{" || lastSignificant === ",") && /[A-Za-z_$]/.test(ch)) {
      const m = /^([A-Za-z_$][\w$]*)(\s*:)/.exec(text.slice(i));
      if (m) {
        out += `"${m[1]}"${m[2]}`;
        i += m[0].length - 1;
        lastSignificant = ":";
        continue;
      }
    }
    // Only right after a key's colon: in an array, [1,234] is two valid numbers.
    if (lastSignificant === ":" && /[-\d]/.test(ch)) {
      const m = /^-?\d{1,3}(?:,\d{3})+(?=\s*[,}\]])/.exec(text.slice(i));
      if (m) {
        out += m[0].replace(/,/g, "");
        i += m[0].length - 1;
        lastSignificant = "0";
        continue;
      }
    }
    out += ch;
    if (!/\s/.test(ch)) lastSignificant = ch;
  }
  return out;
}

// A reply cut off by the token limit (or broken late on) never closes its
// object. Close it at the end, else at each earlier comma outside strings,
// dropping the broken tail, so the turn keeps every field that came through.
export const salvageCutJson = (text, parse) => {
  const start = text.indexOf("{");
  if (start === -1) return null;
  const stack = [];
  const cuts = [];
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if (ch === "}" || ch === "]") stack.pop();
    else if (ch === "," && stack.length) cuts.push(text.slice(start, i) + [...stack].reverse().join(""));
  }
  if (!stack.length) return null;
  const attempts = [text.slice(start).replace(/\\$/, "") + (inString ? '"' : "") + [...stack].reverse().join(""), ...cuts.reverse()];
  for (const attempt of attempts.slice(0, 80)) {
    const parsed = parse(attempt);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  }
  return null;
};

const maybeJsonParse = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

// Pulls the JSON object out of a model reply (think blocks, code fences, chatter around it, cut-off ends).
const lenientJsonParse = (value) => {
  const direct = maybeJsonParse(value);
  if (direct) return direct;
  const repaired = value
    .replace(/[“”]/g, '"')
    .replace(/,\s*([}\]])/g, "$1");
  // Last resort: models sometimes write JS-isms (bare keys, `-50,000`).
  return maybeJsonParse(repaired) || maybeJsonParse(repairLooseJson(repaired));
};

// Every balanced top-level {...} or [...] block in the text, string-aware, in
// order of appearance. A greedy first-{-to-last-} regex dies when the model
// writes prose containing a brace after its JSON, or emits two objects; walking
// candidates and parsing each one survives both.
const balancedJsonCandidates = (text) => {
  const candidates = [];
  let start = -1;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (start === -1) {
      if (ch === "{" || ch === "[") {
        start = i;
        depth = 1;
        inString = false;
        escaped = false;
      }
      continue;
    }
    if (escaped) {
      escaped = false;
    } else if (ch === "\\") {
      escaped = inString;
    } else if (ch === '"') {
      inString = !inString;
    } else if (!inString) {
      if (ch === "{" || ch === "[") depth += 1;
      else if (ch === "}" || ch === "]") {
        depth -= 1;
        if (depth === 0) {
          candidates.push(text.slice(start, i + 1));
          start = -1;
        }
      }
    }
  }
  // Objects first: the payload is an object, and a stray inline array (e.g. in
  // the model's commentary) must not shadow it.
  return candidates.sort((a, b) => (a[0] === "{" ? 0 : 1) - (b[0] === "{" ? 0 : 1));
};

export const extractJsonPayload = (rawText) => {
  // Reasoning models (and several Ollama chat templates) prepend a think block
  // the strict parser chokes on; the answer follows it.
  const text = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^[\s\S]*?<\/think>/i, "")
    .trim();

  const direct = lenientJsonParse(text);
  if (direct) return direct;

  // Any fenced block, not just ```json — small models label fences ```JSON,
  // ```javascript, or not at all.
  for (const fence of text.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)) {
    const parsed = fence[1] ? lenientJsonParse(fence[1].trim()) : null;
    if (parsed && typeof parsed === "object") return parsed;
  }

  for (const candidate of balancedJsonCandidates(text)) {
    const parsed = lenientJsonParse(candidate);
    if (parsed && typeof parsed === "object") return parsed;
  }

  return salvageCutJson(text, lenientJsonParse);
};

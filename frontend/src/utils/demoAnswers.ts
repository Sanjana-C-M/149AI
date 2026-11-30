import { ALL_DEMO_QUESTIONS, type DefaultBusQuestion } from "../data/stops";

function normalise(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// A sentence must hit at least this many keywords to count as a demo question.
// One word alone is not enough, so "Marina Beach" by itself still goes to the backend
// for a bus time instead of getting a route answer.
const MIN_KEYWORD_HITS = 2;

/**
 * Returns the demo question the rider is asking (spoken or typed), or null.
 * Full question text matches first. Otherwise it needs MIN_KEYWORD_HITS keywords,
 * and two questions tying on hits means no answer (never guess).
 */
export function findDemoAnswer(input: string): DefaultBusQuestion | null {
  const text = normalise(input);
  if (!text) return null;

  for (const q of ALL_DEMO_QUESTIONS) {
    if (text === normalise(q.questionEn) || text === normalise(q.questionTa)) {
      return q;
    }
  }

  let best: DefaultBusQuestion | null = null;
  let bestHits = 0;
  let tie = false;
  for (const q of ALL_DEMO_QUESTIONS) {
    const hits = q.keywords.filter((k) => text.includes(normalise(k))).length;
    if (hits > bestHits) {
      best = q;
      bestHits = hits;
      tie = false;
    } else if (hits === bestHits && hits > 0) {
      tie = true;
    }
  }

  if (!best || bestHits < MIN_KEYWORD_HITS || tie) return null;
  return best;
}

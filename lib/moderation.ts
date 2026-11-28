/** Screens post text with the OpenAI moderation endpoint. */

export type Verdict = "allow" | "hold" | "reject" | "crisis";

const TIMEOUT_MS = 2500;

// Scores at or above these are treated as clear violations.
const REJECT_AT: Record<string, number> = {
  "sexual/minors": 0.5,
  "harassment/threatening": 0.8,
  "hate/threatening": 0.8,
  "self-harm/instructions": 0.8,
  "illicit/violent": 0.85,
  hate: 0.9,
};

// Anything else this high waits for a person. Minors are held much sooner.
const HOLD_AT = 0.5;
const HOLD_MINORS_AT = 0.2;

export function judge(flagged: boolean, scores: Record<string, number>): Verdict {
  const score = (name: string) => scores[name] ?? 0;

  if (Object.entries(REJECT_AT).some(([name, limit]) => score(name) >= limit)) return "reject";
  if (score("self-harm") >= HOLD_AT || score("self-harm/intent") >= HOLD_AT) return "crisis";

  const borderline =
    flagged ||
    score("sexual/minors") >= HOLD_MINORS_AT ||
    Object.values(scores).some((value) => value >= HOLD_AT);
  return borderline ? "hold" : "allow";
}

/** Fails closed: any problem returns "hold", never "allow". */
export async function moderate(content: string): Promise<Verdict> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("[GhostBoard] OPENAI_API_KEY is not set; holding post for review.");
    return "hold";
  }

  try {
    const res = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "omni-moderation-latest", input: content }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Moderation request returned ${res.status}`);

    const data = (await res.json()) as {
      results?: { flagged?: boolean; category_scores?: Record<string, number> }[];
    };
    const result = data.results?.[0];
    if (!result?.category_scores) throw new Error("Moderation response had no scores");
    return judge(Boolean(result.flagged), result.category_scores);
  } catch (e) {
    console.warn("[GhostBoard] Moderation failed; holding post for review:", e);
    return "hold";
  }
}

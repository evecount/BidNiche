import { AI_LIMITS, aiBaseUrl, aiModel } from "./config";
import { parseBrief, type Brief } from "./brief";
import type { Intake } from "./intake";

export type AiCaller = (intake: Intake) => Promise<Brief>;

let aiOverride: AiCaller | null = null;

export function setAiCaller(caller: AiCaller | null): void {
  aiOverride = caller;
}

function clipIntake(intake: Intake): Intake {
  const packed = JSON.stringify(intake);
  if (packed.length <= AI_LIMITS.maxInputChars) return intake;
  return {
    ...intake,
    scope: intake.scope.slice(0, Math.max(200, AI_LIMITS.maxInputChars - 1500)),
    constraints: intake.constraints.slice(0, 400),
    goal: intake.goal.slice(0, 300),
  };
}

export async function generateBrief(intake: Intake): Promise<Brief> {
  if (aiOverride) return aiOverride(intake);

  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("AI_API_KEY is not set");
  }

  const safe = clipIntake(intake);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_LIMITS.timeoutMs);

  try {
    const response = await fetch(`${aiBaseUrl()}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: aiModel(),
        temperature: 0.3,
        max_tokens: AI_LIMITS.maxOutputTokens,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You write bidder-ready RFP briefs from a buyer's intake. Return JSON only with keys: background, scope, deliverables (string array), timeline, budgetGuidance, evaluationCriteria (array of {criterion, weight, whatGoodLooksLike}), risks (array of {risk, mitigation}), questionsForBidders (string array). Stay faithful to the intake. Do not invent vendors, marketplaces, auctions, matching services, or scores. Do not claim a roster or network exists. Write for the buyer to send to vendors they choose themselves.",
          },
          {
            role: "user",
            content: JSON.stringify(safe),
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`AI request failed with status ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("AI response was empty");
    const parsed = JSON.parse(content) as unknown;
    return parseBrief(parsed);
  } finally {
    clearTimeout(timer);
  }
}

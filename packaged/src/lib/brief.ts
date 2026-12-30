import { z } from "zod";
import { AI_LIMITS } from "./config";
import type { Intake } from "./intake";

const clipped = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\u0000/g, "").trim().slice(0, max))
    .pipe(z.string().min(1));

export const BriefSchema = z.object({
  background: clipped(AI_LIMITS.maxFieldChars),
  scope: clipped(AI_LIMITS.maxFieldChars),
  deliverables: z
    .array(clipped(AI_LIMITS.maxListItemChars))
    .min(1)
    .transform((items) => items.slice(0, AI_LIMITS.maxListItems)),
  timeline: clipped(AI_LIMITS.maxFieldChars),
  budgetGuidance: clipped(AI_LIMITS.maxFieldChars),
  evaluationCriteria: z
    .array(
      z.object({
        criterion: clipped(160),
        weight: clipped(40),
        whatGoodLooksLike: clipped(AI_LIMITS.maxListItemChars),
      }),
    )
    .min(1)
    .transform((items) => items.slice(0, AI_LIMITS.maxListItems)),
  risks: z
    .array(
      z.object({
        risk: clipped(AI_LIMITS.maxListItemChars),
        mitigation: clipped(AI_LIMITS.maxListItemChars),
      }),
    )
    .min(1)
    .transform((items) => items.slice(0, AI_LIMITS.maxListItems)),
  questionsForBidders: z
    .array(clipped(AI_LIMITS.maxListItemChars))
    .min(1)
    .transform((items) => items.slice(0, AI_LIMITS.maxListItems)),
});

export type Brief = z.infer<typeof BriefSchema>;

export function briefToMarkdown(intake: Intake, brief: Brief): string {
  const lines = [
    `# RFP Brief: ${intake.title}`,
    "",
    "This brief was prepared from the buyer's intake so vendors can respond with comparable proposals. It does not recommend or introduce any vendor.",
    "",
    "## Background",
    "",
    brief.background,
    "",
    "## Scope",
    "",
    brief.scope,
    "",
    "## Deliverables",
    "",
    ...brief.deliverables.map((item) => `- ${item}`),
    "",
    "## Timeline",
    "",
    brief.timeline,
    "",
    "## Budget guidance",
    "",
    brief.budgetGuidance,
    "",
    `Buyer-stated budget range: ${intake.budgetRange}`,
    `Buyer-stated deadline: ${intake.deadline}`,
    "",
    "## Evaluation criteria",
    "",
    ...brief.evaluationCriteria.flatMap((item) => [
      `### ${item.criterion} (${item.weight})`,
      "",
      item.whatGoodLooksLike,
      "",
    ]),
    "## Risks",
    "",
    ...brief.risks.flatMap((item) => [`- **${item.risk}** — ${item.mitigation}`]),
    "",
    "## Questions for bidders",
    "",
    ...brief.questionsForBidders.map((item, index) => `${index + 1}. ${item}`),
    "",
    "## Constraints from intake",
    "",
    intake.constraints,
    "",
  ];
  return lines.join("\n");
}

export function parseBrief(raw: unknown): Brief {
  return BriefSchema.parse(raw);
}

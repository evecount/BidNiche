import { z } from "zod";
import { INTAKE_LIMITS } from "./config";

const trimmed = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\u0000/g, "").trim())
    .pipe(z.string().min(1).max(max));

export const IntakeSchema = z.object({
  title: trimmed(INTAKE_LIMITS.title),
  goal: trimmed(INTAKE_LIMITS.goal),
  scope: trimmed(INTAKE_LIMITS.scope),
  budgetRange: trimmed(INTAKE_LIMITS.budgetRange),
  deadline: trimmed(INTAKE_LIMITS.deadline),
  constraints: trimmed(INTAKE_LIMITS.constraints),
});

export type Intake = z.infer<typeof IntakeSchema>;

export type FreePreview = {
  title: string;
  overview: string;
  goal: string;
  scope: string;
  budgetRange: string;
  deadline: string;
  constraints: string;
  markdown: string;
};

export function parseIntake(input: unknown): Intake {
  return IntakeSchema.parse(input);
}

export function buildFreePreview(intake: Intake): FreePreview {
  const overview = [
    `${intake.title} is a scoped project with a stated goal of ${sentence(intake.goal)}.`,
    `The buyer has set a budget range of ${intake.budgetRange} and a target deadline of ${intake.deadline}.`,
    "The Scope & Overview below is taken directly from the intake. It is a formatted restatement, not an AI analysis.",
  ].join(" ");

  const markdown = [
    `# ${intake.title}`,
    "",
    "## Scope & Overview",
    "",
    overview,
    "",
    "### Goal",
    "",
    intake.goal,
    "",
    "### Requirements",
    "",
    intake.scope,
    "",
    "### Budget range",
    "",
    intake.budgetRange,
    "",
    "### Target deadline",
    "",
    intake.deadline,
    "",
    "### Constraints",
    "",
    intake.constraints,
    "",
  ].join("\n");

  return {
    title: intake.title,
    overview,
    goal: intake.goal,
    scope: intake.scope,
    budgetRange: intake.budgetRange,
    deadline: intake.deadline,
    constraints: intake.constraints,
    markdown,
  };
}

function sentence(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1).replace(/[.]+$/, "");
}

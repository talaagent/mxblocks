import { LIMITS, isObj } from "./common.ts";

export interface ChoiceOption {
  id: string;
  label: string;
  detail?: string;
}

export interface ChoiceBlock {
  type: "choice";
  id: string;
  question: string;
  options: ChoiceOption[];
  mode: "single" | "multi";
  max_selections: number;
  fallback: string;
}

function validText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    !!value.trim() &&
    Array.from(value).length <= max &&
    !/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(value)
  );
}

function validId(value: unknown, max: number): value is string {
  return (
    typeof value === "string" && value.length > 0 && value.length <= max && !/[^\w-]/.test(value)
  );
}

export function parseChoice(value: Record<string, unknown>): ChoiceBlock | null {
  const { id, question, options, mode, max_selections, fallback } = value;
  if (
    !validId(id, 64) ||
    !validText(question, 256) ||
    !validText(fallback, LIMITS.fallbackChars) ||
    !Array.isArray(options) ||
    options.length < 2 ||
    options.length > 20 ||
    (mode !== "single" && mode !== "multi") ||
    typeof max_selections !== "number" ||
    !Number.isInteger(max_selections) ||
    (mode === "single"
      ? max_selections !== 1
      : max_selections < 2 || max_selections > options.length)
  ) {
    return null;
  }

  const parsed: ChoiceOption[] = [];
  const seen = new Set<string>();
  for (const option of options) {
    if (!isObj(option)) return null;
    const { id: optionId, label, detail } = option;
    if (
      !validId(optionId, 32) ||
      seen.has(optionId) ||
      !validText(label, LIMITS.labelChars) ||
      (detail !== undefined && detail !== null && !validText(detail, 256))
    ) {
      return null;
    }
    seen.add(optionId);
    parsed.push({ id: optionId, label, ...(typeof detail === "string" ? { detail } : {}) });
  }
  return { type: "choice", id, question, options: parsed, mode, max_selections, fallback };
}

import { describe, expect, it } from "vitest";
import { TERMINATION_STAGES, type TerminationStage } from "./types";

function canAdvance(
  stage: TerminationStage,
): TerminationStage | null {
  const idx = TERMINATION_STAGES.indexOf(stage);
  return idx >= 0 && idx < TERMINATION_STAGES.length - 1
    ? TERMINATION_STAGES[idx + 1]
    : null;
}

function canGoBack(stage: TerminationStage): TerminationStage | null {
  const idx = TERMINATION_STAGES.indexOf(stage);
  return idx > 0 ? TERMINATION_STAGES[idx - 1] : null;
}

describe("termination board stages", () => {
  it("orders stages from request through completed", () => {
    expect(TERMINATION_STAGES).toEqual([
      "requested",
      "notice",
      "clearance",
      "exit_interview",
      "completed",
    ]);
  });

  it("advances through the board pipeline", () => {
    expect(canAdvance("requested")).toBe("notice");
    expect(canAdvance("notice")).toBe("clearance");
    expect(canAdvance("clearance")).toBe("exit_interview");
    expect(canAdvance("exit_interview")).toBe("completed");
    expect(canAdvance("completed")).toBeNull();
  });

  it("moves back one stage", () => {
    expect(canGoBack("requested")).toBeNull();
    expect(canGoBack("clearance")).toBe("notice");
    expect(canGoBack("completed")).toBe("exit_interview");
  });
});

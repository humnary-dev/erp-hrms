import { describe, expect, it } from "vitest";
import {
  applyEmployeeUpdates,
  buildAuditTrailFromChanges,
  detectFieldChanges,
  verifyAuditTrail,
} from "./detectFieldChanges";
import type { Employee } from "./types";

const sample: Employee = {
  id: "emp_001",
  employeeCode: "HR-1001",
  firstName: "Aisha",
  lastName: "Rahman",
  email: "aisha.rahman@humnary.dev",
  phone: "+62 812-1000-1001",
  department: "People Operations",
  jobTitle: "HR Business Partner",
  employmentType: "full_time",
  status: "active",
  managerName: "Nadia Putri",
  workLocation: "Jakarta HQ",
  hireDate: "2022-03-14",
  updatedAt: "2026-01-10T08:00:00.000Z",
};

describe("detectFieldChanges", () => {
  it("returns empty when nothing changed", () => {
    expect(detectFieldChanges(sample, sample)).toEqual([]);
  });

  it("detects only modified fields", () => {
    const changes = detectFieldChanges(sample, {
      department: "Talent",
      jobTitle: "Senior HRBP",
      email: sample.email,
    });

    expect(changes).toHaveLength(2);
    expect(changes.map((c) => c.field).sort()).toEqual([
      "department",
      "jobTitle",
    ]);
    expect(changes.find((c) => c.field === "department")).toMatchObject({
      oldValue: "People Operations",
      newValue: "Talent",
    });
  });

  it("trims whitespace before comparing", () => {
    const changes = detectFieldChanges(sample, {
      firstName: "  Aisha  ",
    });
    expect(changes).toEqual([]);
  });
});

describe("audit trail auto-fill verification", () => {
  it("auto-fills audit trail from detected changes and verifies", () => {
    const updates = {
      department: "Talent",
      phone: "+62 812-9999-0000",
    };
    const detected = detectFieldChanges(sample, updates);
    const after = applyEmployeeUpdates(sample, updates);
    const draft = buildAuditTrailFromChanges({
      employeeId: sample.id,
      changes: detected,
      changedBy: "tester@humnary.dev",
    });
    const verification = verifyAuditTrail(draft, sample, after);

    expect(draft.autoFilled).toBe(true);
    expect(draft.changes).toHaveLength(2);
    expect(verification.status).toBe("verified");
    expect(verification.matchedFieldCount).toBe(2);
    expect(verification.detectedFieldCount).toBe(2);
  });

  it("flags mismatch when audit changes diverge from detection", () => {
    const after = applyEmployeeUpdates(sample, { department: "Talent" });
    const draft = buildAuditTrailFromChanges({
      employeeId: sample.id,
      changes: [
        {
          field: "jobTitle",
          label: "Job title",
          oldValue: "HR Business Partner",
          newValue: "Director",
        },
      ],
      changedBy: "tester@humnary.dev",
    });
    const verification = verifyAuditTrail(draft, sample, after);
    expect(verification.status).toBe("mismatch");
  });
});

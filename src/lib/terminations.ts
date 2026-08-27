import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { getEmployee, listEmployees } from "./store";
import type {
  MoveTerminationResult,
  TerminationBoardItem,
  TerminationCase,
  TerminationStage,
} from "./types";
import { TERMINATION_STAGES } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const TERMINATIONS_FILE = path.join(DATA_DIR, "terminations.json");

const SEED_TERMINATIONS: TerminationCase[] = [
  {
    id: "term_001",
    employeeId: "emp_003",
    stage: "requested",
    reason: "resignation",
    requestedBy: "Nadia Putri",
    lastWorkingDay: "2026-09-30",
    notes: "Employee submitted resignation letter.",
    createdAt: "2026-08-20T09:00:00.000Z",
    updatedAt: "2026-08-20T09:00:00.000Z",
  },
  {
    id: "term_002",
    employeeId: "emp_002",
    stage: "notice",
    reason: "end_of_contract",
    requestedBy: "Mei Chen",
    lastWorkingDay: "2026-09-15",
    notes: "Contract ends; notice period in progress.",
    createdAt: "2026-08-10T08:00:00.000Z",
    updatedAt: "2026-08-18T10:00:00.000Z",
  },
  {
    id: "term_003",
    employeeId: "emp_001",
    stage: "clearance",
    reason: "mutual_agreement",
    requestedBy: "hr.admin@humnary.dev",
    lastWorkingDay: "2026-08-29",
    notes: "Asset and access clearance outstanding.",
    createdAt: "2026-07-28T08:00:00.000Z",
    updatedAt: "2026-08-22T14:00:00.000Z",
  },
];

async function ensureTerminationsFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(TERMINATIONS_FILE);
  } catch {
    await fs.writeFile(
      TERMINATIONS_FILE,
      JSON.stringify(SEED_TERMINATIONS, null, 2),
      "utf8",
    );
  }
}

async function readTerminations(): Promise<TerminationCase[]> {
  await ensureTerminationsFile();
  const raw = await fs.readFile(TERMINATIONS_FILE, "utf8");
  return JSON.parse(raw) as TerminationCase[];
}

async function writeTerminations(cases: TerminationCase[]): Promise<void> {
  await ensureTerminationsFile();
  await fs.writeFile(
    TERMINATIONS_FILE,
    JSON.stringify(cases, null, 2),
    "utf8",
  );
}

function isTerminationStage(value: string): value is TerminationStage {
  return (TERMINATION_STAGES as string[]).includes(value);
}

async function toBoardItem(
  term: TerminationCase,
): Promise<TerminationBoardItem | null> {
  const employee = await getEmployee(term.employeeId);
  if (!employee) return null;
  return {
    ...term,
    employeeCode: employee.employeeCode,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    department: employee.department,
    jobTitle: employee.jobTitle,
  };
}

export async function listTerminationBoard(): Promise<TerminationBoardItem[]> {
  const [cases, employees] = await Promise.all([
    readTerminations(),
    listEmployees(),
  ]);
  const byId = new Map(employees.map((e) => [e.id, e]));

  return cases
    .map((term) => {
      const employee = byId.get(term.employeeId);
      if (!employee) return null;
      return {
        ...term,
        employeeCode: employee.employeeCode,
        employeeName: `${employee.firstName} ${employee.lastName}`,
        department: employee.department,
        jobTitle: employee.jobTitle,
      } satisfies TerminationBoardItem;
    })
    .filter((item): item is TerminationBoardItem => item !== null)
    .sort((a, b) => a.lastWorkingDay.localeCompare(b.lastWorkingDay));
}

export async function getTermination(
  id: string,
): Promise<TerminationBoardItem | null> {
  const cases = await readTerminations();
  const term = cases.find((c) => c.id === id);
  if (!term) return null;
  return toBoardItem(term);
}

export async function moveTerminationStage(
  id: string,
  stage: TerminationStage,
): Promise<MoveTerminationResult | null> {
  if (!isTerminationStage(stage)) return null;

  const cases = await readTerminations();
  const index = cases.findIndex((c) => c.id === id);
  if (index < 0) return null;

  const previousStage = cases[index].stage;
  const updated: TerminationCase = {
    ...cases[index],
    stage,
    updatedAt: new Date().toISOString(),
  };
  cases[index] = updated;
  await writeTerminations(cases);

  // Sync employee status when termination completes.
  if (stage === "completed" && previousStage !== "completed") {
    const { updateEmployee } = await import("./store");
    await updateEmployee(updated.employeeId, { status: "inactive" });
  }

  const item = await toBoardItem(updated);
  if (!item) return null;
  return { item, previousStage };
}

export async function createTermination(input: {
  employeeId: string;
  reason: TerminationCase["reason"];
  requestedBy: string;
  lastWorkingDay: string;
  notes?: string;
  stage?: TerminationStage;
}): Promise<TerminationBoardItem | null> {
  const employee = await getEmployee(input.employeeId);
  if (!employee) return null;

  const now = new Date().toISOString();
  const term: TerminationCase = {
    id: randomUUID(),
    employeeId: input.employeeId,
    stage: input.stage ?? "requested",
    reason: input.reason,
    requestedBy: input.requestedBy,
    lastWorkingDay: input.lastWorkingDay,
    notes: input.notes ?? "",
    createdAt: now,
    updatedAt: now,
  };

  const cases = await readTerminations();
  cases.push(term);
  await writeTerminations(cases);
  return toBoardItem(term);
}

export { isTerminationStage };

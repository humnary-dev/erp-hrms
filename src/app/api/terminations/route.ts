import { NextResponse } from "next/server";
import {
  createTermination,
  listTerminationBoard,
} from "@/lib/terminations";
import type { TerminationReason, TerminationStage } from "@/lib/types";

export async function GET() {
  const items = await listTerminationBoard();
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    employeeId?: string;
    reason?: TerminationReason;
    requestedBy?: string;
    lastWorkingDay?: string;
    notes?: string;
    stage?: TerminationStage;
  };

  if (
    !body.employeeId ||
    !body.reason ||
    !body.requestedBy ||
    !body.lastWorkingDay
  ) {
    return NextResponse.json(
      {
        error:
          "employeeId, reason, requestedBy, and lastWorkingDay are required",
      },
      { status: 400 },
    );
  }

  const item = await createTermination({
    employeeId: body.employeeId,
    reason: body.reason,
    requestedBy: body.requestedBy,
    lastWorkingDay: body.lastWorkingDay,
    notes: body.notes,
    stage: body.stage,
  });

  if (!item) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  return NextResponse.json({ item }, { status: 201 });
}

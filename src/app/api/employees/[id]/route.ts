import { NextResponse } from "next/server";
import { getEmployee, listAuditTrail, updateEmployee } from "@/lib/store";
import type { AuditableEmployeeField, EmployeeUpdateInput } from "@/lib/types";
import { AUDITABLE_FIELDS } from "@/lib/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const employee = await getEmployee(id);
  if (!employee) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }
  const auditTrail = await listAuditTrail(id);
  return NextResponse.json({ employee, auditTrail });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = (await request.json()) as {
    updates?: EmployeeUpdateInput;
    changedBy?: string;
  };

  if (!body.updates || typeof body.updates !== "object") {
    return NextResponse.json(
      { error: "updates object is required" },
      { status: 400 },
    );
  }

  const updates: EmployeeUpdateInput = {};
  for (const field of AUDITABLE_FIELDS) {
    if (field in body.updates) {
      const value = body.updates[field as AuditableEmployeeField];
      if (value !== undefined) {
        updates[field] = String(value);
      }
    }
  }

  const result = await updateEmployee(
    id,
    updates,
    body.changedBy ?? "hr.admin@humnary.dev",
  );

  if (!result) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  return NextResponse.json(result);
}

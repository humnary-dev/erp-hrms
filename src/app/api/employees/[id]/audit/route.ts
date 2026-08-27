import { NextResponse } from "next/server";
import { getEmployee, listAuditTrail } from "@/lib/store";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const employee = await getEmployee(id);
  if (!employee) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }
  const auditTrail = await listAuditTrail(id);
  return NextResponse.json({ employeeId: id, auditTrail });
}

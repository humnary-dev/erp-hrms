import Link from "next/link";
import { notFound } from "next/navigation";
import { EditEmployeeForm } from "@/components/EditEmployeeForm";
import { getEmployee, listAuditTrail } from "@/lib/store";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditEmployeePage({ params }: PageProps) {
  const { id } = await params;
  const employee = await getEmployee(id);
  if (!employee) notFound();

  const auditTrail = await listAuditTrail(id);

  return (
    <main className="page shell">
      <nav className="crumb">
        <Link href="/employees">Employees</Link>
        <span aria-hidden="true">/</span>
        <span>
          Edit {employee.firstName} {employee.lastName}
        </span>
      </nav>
      <EditEmployeeForm employee={employee} initialAuditTrail={auditTrail} />
    </main>
  );
}

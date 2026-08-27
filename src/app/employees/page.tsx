import Link from "next/link";
import { listEmployees } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const employees = await listEmployees();

  return (
    <main className="page shell">
      <header className="directory-hero">
        <p className="brand">Humnary HRMS</p>
        <h1>Employee directory</h1>
        <p className="lede">
          Open an employee to edit profile fields. Changes are detected and
          auto-fill a verified audit trail.
        </p>
        <p className="directory-nav">
          <Link className="table-link" href="/terminations">
            Open termination board
          </Link>
        </p>
      </header>

      <div className="directory-table-wrap">
        <table className="directory-table" data-testid="employee-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Department</th>
              <th>Title</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {employees.map((employee) => (
              <tr key={employee.id}>
                <td>{employee.employeeCode}</td>
                <td>
                  {employee.firstName} {employee.lastName}
                </td>
                <td>{employee.department}</td>
                <td>{employee.jobTitle}</td>
                <td>
                  <span className={`status-pill status-${employee.status}`}>
                    {employee.status.replace("_", " ")}
                  </span>
                </td>
                <td>
                  <Link
                    className="table-link"
                    href={`/employees/${employee.id}/edit`}
                    data-testid={`edit-${employee.id}`}
                  >
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

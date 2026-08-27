import Link from "next/link";

export default function HomePage() {
  return (
    <main className="page shell">
      <section className="home-hero">
        <div>
          <p className="brand">Humnary</p>
          <h1>HRMS employee edits with verified audit trails.</h1>
          <p className="lede">
            Detect field changes on edit, auto-fill the audit trail, and verify
            every update against detection.
          </p>
          <div className="home-actions">
            <Link className="btn-primary" href="/employees">
              Open employee directory
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

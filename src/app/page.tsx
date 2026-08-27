import Link from "next/link";

export default function HomePage() {
  return (
    <main className="page shell">
      <section className="home-hero">
        <div>
          <p className="brand">Humnary</p>
          <h1>HRMS for edits, audit trails, and offboarding.</h1>
          <p className="lede">
            Manage employee changes with verified audit trails, and track
            terminations across the offboarding board.
          </p>
          <div className="home-actions">
            <Link className="btn-primary" href="/employees">
              Employee directory
            </Link>
            <Link className="btn-ghost" href="/terminations">
              Termination board
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

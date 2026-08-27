import Link from "next/link";
import { TerminationBoard } from "@/components/TerminationBoard";
import { listTerminationBoard } from "@/lib/terminations";

export const dynamic = "force-dynamic";

export default async function TerminationsPage() {
  const items = await listTerminationBoard();

  return (
    <main className="page shell shell-wide">
      <nav className="crumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>Termination board</span>
      </nav>

      <header className="board-hero">
        <p className="brand">Humnary</p>
        <h1>Termination board</h1>
        <p className="lede">
          Move each case through notice, clearance, and exit interview until
          offboarding is complete.
        </p>
      </header>

      <TerminationBoard initialItems={items} />
    </main>
  );
}

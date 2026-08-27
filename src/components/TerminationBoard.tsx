"use client";

import {
  startTransition,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import {
  TERMINATION_REASON_LABELS,
  TERMINATION_STAGE_LABELS,
  TERMINATION_STAGES,
  type TerminationBoardItem,
  type TerminationStage,
} from "@/lib/types";

type Props = {
  initialItems: TerminationBoardItem[];
};

function stageIndex(stage: TerminationStage): number {
  return TERMINATION_STAGES.indexOf(stage);
}

export function TerminationBoard({ initialItems }: Props) {
  const [items, setItems] = useState(initialItems);
  const [optimisticItems, addOptimistic] = useOptimistic(
    items,
    (_current: TerminationBoardItem[], next: TerminationBoardItem[]) => next,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startSave] = useTransition();
  const [draggingId, setDraggingId] = useState<string | null>(null);

  function moveCase(id: string, stage: TerminationStage) {
    const current = items.find((item) => item.id === id);
    if (!current || current.stage === stage) return;

    setError(null);
    const optimisticNext = items.map((item) =>
      item.id === id ? { ...item, stage } : item,
    );

    startSave(async () => {
      startTransition(() => {
        addOptimistic(optimisticNext);
      });

      const response = await fetch(`/api/terminations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(payload?.error ?? "Failed to move termination case");
        return;
      }

      const result = (await response.json()) as {
        item: TerminationBoardItem;
        previousStage: TerminationStage;
      };
      setItems((prev) =>
        prev.map((item) => (item.id === result.item.id ? result.item : item)),
      );
    });
  }

  function onDragStart(id: string) {
    setDraggingId(id);
  }

  function onDragEnd() {
    setDraggingId(null);
  }

  function onDrop(stage: TerminationStage) {
    if (!draggingId) return;
    moveCase(draggingId, stage);
    setDraggingId(null);
  }

  const displayItems = optimisticItems;

  return (
    <div className="termination-board" data-testid="termination-board">
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {isPending ? (
        <p className="board-status" aria-live="polite">
          Updating board…
        </p>
      ) : null}

      <div className="board-columns" role="list">
        {TERMINATION_STAGES.map((stage) => {
          const columnItems = displayItems.filter(
            (item) => item.stage === stage,
          );
          return (
            <section
              key={stage}
              className="board-column"
              data-testid={`column-${stage}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => onDrop(stage)}
              aria-label={TERMINATION_STAGE_LABELS[stage]}
            >
              <header className="column-header">
                <h2>{TERMINATION_STAGE_LABELS[stage]}</h2>
                <span className="column-count">{columnItems.length}</span>
              </header>

              <ul className="column-list" role="list">
                {columnItems.map((item) => {
                  const idx = stageIndex(item.stage);
                  const prevStage =
                    idx > 0 ? TERMINATION_STAGES[idx - 1] : null;
                  const nextStage =
                    idx < TERMINATION_STAGES.length - 1
                      ? TERMINATION_STAGES[idx + 1]
                      : null;

                  return (
                    <li key={item.id}>
                      <article
                        className={`term-card ${draggingId === item.id ? "is-dragging" : ""}`}
                        draggable
                        onDragStart={() => onDragStart(item.id)}
                        onDragEnd={onDragEnd}
                        data-testid={`term-card-${item.id}`}
                      >
                        <p className="term-code">{item.employeeCode}</p>
                        <h3>{item.employeeName}</h3>
                        <p className="term-meta">
                          {item.department} · {item.jobTitle}
                        </p>
                        <p className="term-reason">
                          {TERMINATION_REASON_LABELS[item.reason]}
                        </p>
                        <p className="term-day">
                          Last day{" "}
                          <time dateTime={item.lastWorkingDay}>
                            {item.lastWorkingDay}
                          </time>
                        </p>
                        {item.notes ? (
                          <p className="term-notes">{item.notes}</p>
                        ) : null}

                        <div className="term-actions">
                          <button
                            type="button"
                            className="btn-ghost term-move"
                            disabled={!prevStage || isPending}
                            onClick={() => prevStage && moveCase(item.id, prevStage)}
                            data-testid={`move-back-${item.id}`}
                          >
                            ← Back
                          </button>
                          <button
                            type="button"
                            className="btn-primary term-move"
                            disabled={!nextStage || isPending}
                            onClick={() => nextStage && moveCase(item.id, nextStage)}
                            data-testid={`move-forward-${item.id}`}
                          >
                            Advance →
                          </button>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

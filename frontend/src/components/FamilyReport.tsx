import type { ReactNode } from "react";
import type { Destination, FeasibilityResult, RehearsalTask } from "../types";
import { categoryLabels } from "../utils/labels";

function groupByStatus(results: FeasibilityResult[], status: FeasibilityResult["status"]) {
  return results.filter((item) => item.status === status);
}

function ReportList({ items }: { items: FeasibilityResult[] }) {
  if (!items.length) return <p className="muted">該当なし</p>;
  return (
    <ul className="report-list">
      {items.map((item) => (
        <li key={item.destination_id}>
          <strong>{item.destination_name}</strong>
          <span>{categoryLabels[item.category]}</span>
        </li>
      ))}
    </ul>
  );
}

function ReportGroup({ title, items }: { title: string; items: FeasibilityResult[] }) {
  return <div className="family-status-group">
    <h3>{title}</h3>
    <ReportList items={items} />
  </div>;
}

export function FamilyReport({
  results,
  nextTasks,
  hasRecords,
  children
}: {
  home?: Destination | null;
  results: FeasibilityResult[];
  nextTasks: RehearsalTask[];
  hasRecords: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="report-panel" aria-labelledby="family-report-title">
      <h2 id="family-report-title" tabIndex={-1}>家族向けレポート</h2>
      {hasRecords && children}
      <div className="report-columns">
        <div className="family-status-column">
          <ReportGroup title="支援が必要な場所" items={groupByStatus(results, "support_needed")} />
          <ReportGroup title="データ不足" items={groupByStatus(results, "unknown")} />
        </div>
        <div className="family-status-column">
          <ReportGroup title="条件付きの場所" items={groupByStatus(results, "caution")} />
          <ReportGroup title="希望条件内の行き先" items={groupByStatus(results, "ok")} />
        </div>
      </div>
      {!hasRecords && children}
      <h3>次のリハーサル候補</h3>
      {nextTasks.length ? (
        <ul className="report-list">
          {nextTasks.map((task) => (
            <li key={task.id}>
              <strong>{task.destination_name}</strong>
              <span>{task.title_ja}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">診断後に表示されます。</p>
      )}
    </section>
  );
}

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useNavigationType } from "react-router-dom";
import { PilotNotice } from "../components/PilotNotice";

import { AsyncErrorState } from "../components/AsyncErrorState";
import { FamilyReport } from "../components/FamilyReport";
import { HomeReturnLink } from "../components/HomeReturnLink";
import { MapLibreStatusMap } from "../components/MapLibreStatusMap";
import { useAppState } from "../state/AppState";
import "../styles/family-report.css";

export function MapPage() {
  const navigationType = useNavigationType();
  const { fixture, diagnosis, rehearsalTasks, ensureRehearsals, rehearsalRecords } = useAppState();
  const [loading, setLoading] = useState(!diagnosis);
  const [loadError, setLoadError] = useState(false);
  const pilot = fixture?.data_profile === "hakusan";
  const recordedTasks = rehearsalTasks.filter(task => rehearsalRecords[task.id]);
  const hasRecords = recordedTasks.length > 0;

  useLayoutEffect(() => {
    if (navigationType === "PUSH") document.scrollingElement?.scrollTo(0, 0);
  }, [navigationType]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      await ensureRehearsals();
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [ensureRehearsals]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const geography = (
    <section className="family-geography" aria-labelledby="family-places">
      <h2 id="family-places">目的地の位置</h2>
      {pilot && <p>この図は地点の位置関係のみです。道路・経路案内ではありません。</p>}
      <a className="family-skip-map" href="#family-report-title">地図を飛ばしてレポートへ</a>
      <MapLibreStatusMap fixture={fixture} results={diagnosis?.item_results ?? []} />
      {pilot && <PilotNotice fixture={fixture} />}
    </section>
  );

  return (
    <main className="family-shell">
      <div className="family-page">
        <HomeReturnLink />
        <header className="family-header">
          <div>
            <h1>家族・支援者向け</h1>
            <p>地図とレポートは、家族や支援者が一緒に確認するための画面です。</p>
          </div>
          {pilot && <nav className="family-actions" aria-label="練習と診断">
            <Link className="family-primary" to="/rehearsal">練習と記録へ戻る<ArrowRight aria-hidden="true" size={18} /></Link>
            <Link to="/onboarding">日時・条件を変更して再診断</Link>
          </nav>}
        </header>
        {loading ? <p className="loading-text" role="status">地図とレポートを準備しています</p> : null}
        {loadError ? <AsyncErrorState onRetry={() => void loadReport()} /> : null}
        <div className="family-layout" data-has-records={hasRecords}>
          {!hasRecords && geography}
          <FamilyReport results={diagnosis?.item_results ?? []} nextTasks={rehearsalTasks} hasRecords={hasRecords}>
            {pilot && <section className="family-records" aria-label="練習の記録">
              <h3>今回の練習記録</h3>
              <p>このページを開いている間だけ保存。条件変更・再読み込みで消えます。自己申告であり、安全性の保証ではありません。</p>
              {recordedTasks.length === 0 && <p className="muted">まだ記録はありません。</p>}
              {recordedTasks.map(task => <article key={task.id}>
                <h4>{task.destination_name}</h4>
                <p>{rehearsalRecords[task.id].outcome === "completed" ? "練習完了（自己申告）" : "支援が必要"}</p>
                {rehearsalRecords[task.id].note && <p className="family-note">{rehearsalRecords[task.id].note}</p>}
              </article>)}
            </section>}
          </FamilyReport>
          {hasRecords && geography}
        </div>
      </div>
    </main>
  );
}

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { MobileAppShell } from "../components/MobileAppShell";
import { DeveloperContact } from "../components/DeveloperContact";
import { ResultCards } from "../components/ResultCards";
import { useAppState } from "../state/AppState";
import { elderlyNextAction } from "../utils/labels";
import { isHakusanPilot } from "../services/api";
import { DiagnosisPage } from "./DiagnosisPage";

export function ResultPage() {
  return isHakusanPilot() ? <DiagnosisPage /> : <DemoResultPage />;
}

function DemoResultPage() {
  const { diagnosis, ensureDiagnosis } = useAppState();
  const [loading, setLoading] = useState(!diagnosis);

  useEffect(() => {
    if (diagnosis) return;
    void ensureDiagnosis().finally(() => setLoading(false));
  }, [diagnosis, ensureDiagnosis]);

  return (
    <MobileAppShell title="診断結果" className="result-screen" showHomeReturn>
      <section className="result-summary">
        {loading ? <p className="loading-text">結果を読み込んでいます</p> : null}
        {diagnosis ? (
          <>
            <p className="plain-summary">{diagnosis.summary_ja}</p>
            {diagnosis.item_results.some(item => item.status !== "unknown") &&
              <p className="score-text">判定できた行き先の参考スコア：{Math.round(diagnosis.life_score)}点</p>}
            {diagnosis.data_source === "fixture" ? (
              <p className="warning-text" role="status">
                現在はデモデータによる判定です。
              </p>
            ) : null}
            <p className="next-action">{elderlyNextAction(diagnosis.item_results)}</p>
            <ResultCards results={diagnosis.item_results} />
            <Link className="large-button primary compact" to="/rehearsal">
              リハーサルを見る
            </Link>
          </>
        ) : null}
      </section>
      <DeveloperContact />
    </MobileAppShell>
  );
}

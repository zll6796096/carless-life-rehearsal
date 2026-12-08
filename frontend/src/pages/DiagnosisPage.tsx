import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EditorialShell } from "../components/EditorialShell";
import { AsyncErrorState } from "../components/AsyncErrorState";
import { DeveloperContact } from "../components/DeveloperContact";
import { AppleDiagnosisSummary } from "../components/AppleDiagnosisSummary";
import { useAppState } from "../state/AppState";
import "../styles/apple-web.css";

export function DiagnosisPage() {
  const { diagnosis, ensureDiagnosis, fixture, outboundDeparture, returnDeparture } = useAppState();
  const [loading, setLoading] = useState(!diagnosis);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (diagnosis) return;
    setLoading(true);
    setError(null);
    let active = true;
    void ensureDiagnosis()
      .catch(() => { if (active) setError("診断できませんでした。目的地と出発日時を確認してください。設定が正しい場合は経路サービスが利用できない可能性があります。"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [diagnosis, ensureDiagnosis, attempt]);

  return (
    <EditorialShell diagnosis>
      <h1 className="editorial-page-label">診断結果</h1>
      {loading && !diagnosis ? <p className="loading-text" role="status">診断しています</p> : null}
      {error && !diagnosis ? <AsyncErrorState message={error} onRetry={() => setAttempt(value => value + 1)} /> : null}
      {!diagnosis && <Link to="/onboarding">条件・出発日時を設定し直す</Link>}
      {diagnosis && <AppleDiagnosisSummary diagnosis={diagnosis} fixture={fixture}
        outboundDeparture={outboundDeparture} returnDeparture={returnDeparture} />}
      <DeveloperContact />
    </EditorialShell>
  );
}

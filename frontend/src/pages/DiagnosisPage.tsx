import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EditorialShell } from "../components/EditorialShell";
import { AsyncErrorState } from "../components/AsyncErrorState";
import { DeveloperContact } from "../components/DeveloperContact";
import { AppleDiagnosisSummary } from "../components/AppleDiagnosisSummary";
import { useAppState } from "../state/AppState";
import { ApiTimeoutError } from "../services/api";
import "../styles/apple-web.css";

export function DiagnosisPage() {
  const { diagnosis, ensureDiagnosis, fixture, outboundDeparture, returnDeparture } = useAppState();
  const [loading, setLoading] = useState(!diagnosis);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (diagnosis) return;
    setLoading(true);
    setError(null);
    setSlow(false);
    let active = true;
    const slowTimer = window.setTimeout(() => setSlow(true), 8_000);
    void ensureDiagnosis()
      .catch(cause => {
        if (!active) return;
        setError(cause instanceof ApiTimeoutError
          ? "経路サービスからの応答が間に合いませんでした。少し待ってから、同じ条件でもう一度試せます。"
          : "診断できませんでした。目的地と出発日時を確認してください。設定が正しい場合は経路サービスが利用できない可能性があります。");
      })
      .finally(() => {
        window.clearTimeout(slowTimer);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(slowTimer);
    };
  }, [diagnosis, ensureDiagnosis, attempt]);

  return (
    <EditorialShell diagnosis>
      <h1 className="editorial-page-label">診断結果</h1>
      {loading && !diagnosis ? <p className="loading-text" role="status">
        {slow ? "往復の経路を確認しています。経路サービスの起動に時間がかかることがあります。3分以内に応答がなければ、もう一度試せます。" : "診断しています"}
      </p> : null}
      {error && !diagnosis ? <AsyncErrorState message={error} onRetry={() => setAttempt(value => value + 1)} /> : null}
      {!diagnosis && <Link to="/onboarding">条件・出発日時を設定し直す</Link>}
      {diagnosis && <AppleDiagnosisSummary diagnosis={diagnosis} fixture={fixture}
        outboundDeparture={outboundDeparture} returnDeparture={returnDeparture} />}
      <DeveloperContact />
    </EditorialShell>
  );
}

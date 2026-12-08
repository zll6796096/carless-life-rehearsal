import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AsyncErrorState } from "../components/AsyncErrorState";
import { MobileAppShell } from "../components/MobileAppShell";
import { useAppState } from "../state/AppState";

export function HakusanExamplePage() {
  const { ensureFixture, applyHakusanExample } = useAppState();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setFailed(false);
    void ensureFixture(true).then(loaded => {
      if (!active) return;
      applyHakusanExample(loaded);
      void navigate("/diagnosis", { replace: true });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [ensureFixture, applyHakusanExample, navigate, attempt]);

  return <MobileAppShell title="白山市の例" showHomeReturn>
    {failed
      ? <AsyncErrorState message="白山市の例を読み込めませんでした。" onRetry={() => setAttempt(value => value + 1)} />
      : <p role="status">白山市の試用データを読み込んでいます。</p>}
  </MobileAppShell>;
}

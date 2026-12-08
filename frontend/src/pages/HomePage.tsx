import { ChevronRight, ClipboardList, Info, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { EditorialShell } from "../components/EditorialShell";
import { DeveloperContact } from "../components/DeveloperContact";
import { isHakusanPilot } from "../services/api";
import "../styles/apple-web.css";

export function HomePage() {
  const pilot = isHakusanPilot();
  return <EditorialShell>
    <section className="editorial-home-grid" aria-label="はじめる">
      <div className="editorial-home-copy">
        <h2 className="apple-hero-title">車がなくても、<br />いつもの暮らしを。</h2>
        <p className="apple-lead">免許を返す前に。<br />お買い物や通院の往復を、<br />ひとつずつ確かめてみましょう。</p>
      </div>
      <figure className="editorial-photo">
        <img src="/images/editorial-bus-stop.webp" width="1402" height="1122"
          fetchPriority="high" alt="住宅街のバス停に停まる小さなバスのイメージ。実際の試用地域の写真ではありません。" />
        <figcaption>イメージ</figcaption>
      </figure>
      <div className="editorial-home-action">
        <Link className="large-button primary editorial-primary" to="/onboarding">
          <ClipboardList aria-hidden="true" size={24} />車なし生活を確認する
          <ChevronRight aria-hidden="true" size={20} />
        </Link>
        {pilot && <>
          <Link className="editorial-example-action" to="/hakusan-example">
            白山市の例を試す<ChevronRight aria-hidden="true" size={20} />
          </Link>
          <p className="editorial-example-note">2026年9月8日の時刻表で、公開テスト地点から6か所への往復を確認します。</p>
        </>}
      </div>
      <div className="editorial-home-context">
        <aside className="editorial-location" aria-label="試用地域">
          <Info aria-hidden="true" size={25} />
          <div><h3>{pilot ? "白山市の公開テスト地点" : "デモデータで試す"}</h3>
            <p>{pilot ? <>ご自宅からの診断ではありません。<br />日時を指定して、静的時刻表で確認します。</>
              : <>架空の地域・経路を使った体験です。<br />実際の外出には利用できません。</>}</p></div>
        </aside>
        <Link className="editorial-daily-row editorial-row" to="/daily">
          <span>今日はどこかに行きたい</span><ChevronRight aria-hidden="true" size={20} />
        </Link>
        <section className="editorial-family" aria-label="家族・支援者の方へ">
          <Users aria-hidden="true" size={28} />
          <div><h3>家族・支援者の方へ</h3>
            <p>一緒に条件や未確認事項を確かめ、<br />外出に向けた準備をしましょう。</p>
            <Link className="editorial-row" to="/map"><span>家族向けレポート</span><ChevronRight aria-hidden="true" size={20} /></Link>
          </div>
        </section>
      </div>
    </section>
    <footer className="editorial-home-footer"><Link to="/data-quality">データ確認</Link><DeveloperContact /></footer>
  </EditorialShell>;
}

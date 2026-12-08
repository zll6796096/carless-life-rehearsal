import { useRef, useState, type ReactNode } from "react";
import { BusFront, ChevronLeft, Menu, X } from "lucide-react";
import { Link } from "react-router-dom";

/** A wide, responsive shell scoped to the two editorial pages. */
export function EditorialShell({ children, diagnosis = false }: { children: ReactNode; diagnosis?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  return <div className={`editorial-shell ${diagnosis ? "editorial-diagnosis" : "editorial-home"}`}>
    <a className="editorial-skip" href="#editorial-main">本文へ移動</a>
    {diagnosis ? <header className="editorial-result-header">
      <Link to="/"><ChevronLeft size={20} aria-hidden="true" />ホームへ戻る</Link>
    </header> : <header className="editorial-header" onKeyDown={event => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }}>
      <div className="editorial-header-inner">
        <h1 className="editorial-brand"><span className="transit-mark" aria-hidden="true"><BusFront size={23} /></span>車なし生活リハーサル</h1>
        <nav className="editorial-desktop-nav" aria-label="メインナビゲーション">
          <Link to="/daily">今日のお出かけ</Link>
          <Link to="/map">家族・支援者の方へ</Link>
        </nav>
        <button ref={menuButton} className="editorial-menu-button" type="button"
          aria-label="メニュー" aria-expanded={menuOpen} aria-controls="editorial-menu"
          onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
          <span>メニュー</span>
        </button>
      </div>
      <nav id="editorial-menu" className="editorial-menu" aria-label="ページメニュー" hidden={!menuOpen}>
        <Link to="/daily" onClick={() => setMenuOpen(false)}>今日のお出かけ</Link>
        <Link to="/map" onClick={() => setMenuOpen(false)}>家族・支援者の方へ</Link>
        <Link to="/data-quality" onClick={() => setMenuOpen(false)}>データの出典と注意点</Link>
      </nav>
    </header>}
    <main id="editorial-main" className="editorial-main" tabIndex={-1}>{children}</main>
  </div>;
}

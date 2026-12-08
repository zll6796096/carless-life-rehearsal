import type { ReactNode } from "react";

import { HomeReturnLink } from "./HomeReturnLink";

type MobileAppShellProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  bottom?: ReactNode;
  className?: string;
  showHomeReturn?: boolean;
};

export function MobileAppShell({
  title,
  subtitle,
  children,
  bottom,
  className = "",
  showHomeReturn = false
}: MobileAppShellProps) {
  return (
    <div className={`mobile-shell ${bottom ? "has-bottom-actions" : ""} ${className}`.trim()}>
      <a className="editorial-skip" href="#flow-content">本文へ移動</a>
      <header className="app-header">
        {showHomeReturn ? <HomeReturnLink /> : null}
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </header>
      <main id="flow-content" className="app-content" tabIndex={-1}>{children}</main>
      {bottom ? <nav className="bottom-actions">{bottom}</nav> : null}
    </div>
  );
}

import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { isDemo } from '../lib/backend';

export function AppShell({ children, headerRight }: { children: ReactNode; headerRight?: ReactNode }) {
  return (
    <>
      <header className="app-header">
        <div className="container app-header__inner">
          <p className="app-title">Énektár</p>
          <nav className="app-nav" aria-label="Fő navigáció">
            <NavLink to="/" end>
              Énekek
            </NavLink>
            <NavLink to="/listak">Próbalisták</NavLink>
          </nav>
          <div className="app-header__right">{headerRight}</div>
        </div>
        {isDemo && <p className="demo-strip">Bemutató mód – az adatok csak ebben a böngészőben tárolódnak.</p>}
      </header>
      <main className="container app-main">{children}</main>
    </>
  );
}

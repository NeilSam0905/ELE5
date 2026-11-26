import { useMemo, useState } from 'react';
import './App.css';
import { useTheme } from './lib/useTheme';
import { light, dark } from './lib/palette';
import { ALL_ROWS, applyFilters, type Filters } from './lib/metrics';
import { buildKpiContext } from './lib/kpi';
import { YEARS } from './lib/types';
import FilterBar from './components/FilterBar';
import KpiRow from './components/KpiRow';
import OverviewSummary from './components/OverviewSummary';
import RiskSection from './components/RiskSection';
import RecommendationList from './components/RecommendationList';
import DataNotesPanel from './components/DataNotesPanel';

function App() {
  const { isDark, toggle } = useTheme();
  const scheme = isDark ? dark : light;
  const [filters, setFilters] = useState<Filters>({ years: [...YEARS], region: 'All' });
  // Which KPI detail modal is open; recommendations can open one as evidence.
  const [openKpi, setOpenKpi] = useState<string | null>(null);

  const filtered = useMemo(() => applyFilters(ALL_ROWS, filters), [filters]);
  // Per-year / per-region figures shared by the KPI cards, risks and recommendations.
  const ctx = useMemo(() => buildKpiContext(ALL_ROWS, filters), [filters]);

  return (
    <>
      <nav className="navbar" aria-label="Dashboard navigation and filters">
        <div className="navbar-inner">
          <div className="navbar-brand">
            <div className="navbar-eyebrow">
              Board of Trustees &amp; Corporate Partner Council Briefing
            </div>
            <h1 className="navbar-title">Luntian Reforestation Trust</h1>
          </div>
          <div className="navbar-controls">
            <FilterBar filters={filters} setFilters={setFilters} />
            <button className="theme-toggle" onClick={toggle}>
              {isDark ? '☀ Light mode' : '☾ Dark mode'}
            </button>
          </div>
        </div>
      </nav>

      <main className="dashboard">
        <section className="section">
          <span className="section-tag tag-overview">Big picture</span>
          <div className="section-title">Planting Overview</div>
          <OverviewSummary ctx={ctx} />
          <KpiRow
            ctx={ctx}
            setFilters={setFilters}
            scheme={scheme}
            openId={openKpi}
            onOpenChange={setOpenKpi}
          />
        </section>

        <section className="section">
          <span className="section-tag tag-risk">What's at risk</span>
          <RiskSection rows={ALL_ROWS} ctx={ctx} />
        </section>

        <section className="section">
          <span className="section-tag tag-action">What to do next</span>
          <div className="section-title">Recommended Actions</div>
          <RecommendationList rows={ALL_ROWS} ctx={ctx} onOpenKpi={setOpenKpi} />
        </section>

        <section className="section">
          <span className="section-tag tag-notes">Data notes</span>
          <div className="section-title">Data Quality</div>
          <DataNotesPanel />
        </section>

        <footer className="footer">
          <span>Luntian Reforestation Trust · Case 05 · Descriptive Analytics</span>
          <span>{filtered.length.toLocaleString()} rows in current view</span>
        </footer>
      </main>
    </>
  );
}

export default App;

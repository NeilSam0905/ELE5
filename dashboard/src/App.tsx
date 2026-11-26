import { useMemo, useState } from 'react';
import './App.css';
import { light } from './lib/palette';
import { ALL_ROWS, type Filters } from './lib/metrics';
import { buildKpiContext } from './lib/kpi';
import { fmtInt } from './lib/format';
import { YEARS } from './lib/types';
import Icon from './components/Icon';
import FilterBar from './components/FilterBar';
import Modal from './components/Modal';
import SurvivalCard from './components/overview/SurvivalCard';
import KpiTile from './components/overview/KpiTile';
import MainRisks from './components/risks/MainRisks';
import CausesCard from './components/risks/CausesCard';
import CostCard from './components/CostCard';
import RecommendationList from './components/RecommendationList';
import DataNotesPanel from './components/DataNotesPanel';
import KpiModal from './components/kpi/KpiModal';
import { KPI_GROUPS } from './components/kpi/groups';

const group = (id: string) => KPI_GROUPS.find((g) => g.id === id)!;

function App() {
  const [filters, setFilters] = useState<Filters>({ years: [...YEARS], region: 'All' });
  // Which KPI detail modal is open; cards and recommendations can both open one.
  const [openKpi, setOpenKpi] = useState<string | null>(null);

  // Per-year / per-region figures shared by every card on the page.
  const ctx = useMemo(() => buildKpiContext(ALL_ROWS, filters), [filters]);

  const openGroup = KPI_GROUPS.find((g) => g.id === openKpi) ?? null;
  const closeModal = () => setOpenKpi(null);

  return (
    <div className="page">
      <div className="page-inner">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">
              <Icon name="chart" size={20} />
            </span>
            <div>
              <h1 className="brand-title">Luntian Reforestation Trust</h1>
              <p className="brand-sub">Board of Trustees &amp; Corporate Partner Council Briefing</p>
            </div>
          </div>
          <div className="topbar-controls">
            <FilterBar filters={filters} setFilters={setFilters} />
          </div>
        </header>

        <main className="layout">
          <section className="page-section" aria-labelledby="sec-overview">
            <h2 className="section-label" id="sec-overview">
              Overview
            </h2>
            <div className="row row-kpis">
              <SurvivalCard ctx={ctx} onOpen={() => setOpenKpi('survival')} />
              <KpiTile
                group={group('scale')}
                ctx={ctx}
                icon="sprout"
                caption={<>seedlings planted · {fmtInt(ctx.m.hectaresCovered)} ha</>}
                onOpen={() => setOpenKpi('scale')}
              />
              <KpiTile
                group={group('cost')}
                ctx={ctx}
                icon="coins"
                caption="per surviving tree"
                onOpen={() => setOpenKpi('cost')}
              />
              <KpiTile
                group={group('practices')}
                ctx={ctx}
                icon="sun"
                caption="planted in the dry season (Mar–May)"
                onOpen={() => setOpenKpi('practices')}
              />
            </div>
          </section>

          <section className="page-section" aria-labelledby="sec-risks">
            <h2 className="section-label" id="sec-risks">
              Risks
            </h2>
            <div className="row row-risks">
              <MainRisks rows={ALL_ROWS} ctx={ctx} />
              <CausesCard rows={ALL_ROWS} ctx={ctx} />
            </div>
          </section>

          <section className="page-section" aria-labelledby="sec-next">
            <h2 className="section-label" id="sec-next">
              Costs &amp; Recommendations
            </h2>
            <div className="row row-actions">
              <CostCard ctx={ctx} />
              <RecommendationList rows={ALL_ROWS} ctx={ctx} onOpenKpi={setOpenKpi} />
            </div>
          </section>

          <DataNotesPanel />
        </main>
      </div>

      <Modal
        open={openGroup !== null}
        onClose={closeModal}
        labelledBy={openGroup ? `kpi-modal-${openGroup.id}` : undefined}
      >
        {openGroup && (
          <KpiModal
            group={openGroup}
            ctx={ctx}
            scheme={light}
            onFiltersChange={setFilters}
            onClose={closeModal}
          />
        )}
      </Modal>
    </div>
  );
}

export default App;

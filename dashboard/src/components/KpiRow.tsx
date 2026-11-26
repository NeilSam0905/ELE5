import type { Filters } from '../lib/metrics';
import type { Scheme } from '../lib/palette';
import type { KpiContext } from '../lib/kpi';
import { KPI_GROUPS } from './kpi/groups';
import KpiCard from './kpi/KpiCard';
import KpiModal from './kpi/KpiModal';
import Modal from './Modal';

/**
 * The four KPI cards and their detail modal. Which modal is open lives in App, so other
 * parts of the page (e.g. a recommendation's "Based on" link) can open one too.
 */
export default function KpiRow({
  ctx,
  setFilters,
  scheme,
  openId,
  onOpenChange,
}: {
  ctx: KpiContext;
  setFilters: (f: Filters) => void;
  scheme: Scheme;
  openId: string | null;
  onOpenChange: (id: string | null) => void;
}) {
  const openGroup = KPI_GROUPS.find((g) => g.id === openId) ?? null;
  const close = () => onOpenChange(null);

  return (
    <>
      <div className="kpi-grid">
        {KPI_GROUPS.map((g) => (
          <KpiCard key={g.id} group={g} ctx={ctx} onOpen={() => onOpenChange(g.id)} />
        ))}
      </div>

      <Modal
        open={openGroup !== null}
        onClose={close}
        labelledBy={openGroup ? `kpi-modal-${openGroup.id}` : undefined}
      >
        {openGroup && (
          <KpiModal
            group={openGroup}
            ctx={ctx}
            scheme={scheme}
            onFiltersChange={setFilters}
            onClose={close}
          />
        )}
      </Modal>
    </>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { CatalogBrowser } from '../../components/media/CatalogBrowser';
import { SeriesDetailPanel } from './SeriesDetailPanel';
import type { SeriesSummary } from '../../types/models';
interface SeriesPageProps { connectionId: string; onDetailViewChange?: (visible: boolean) => void; }
export function SeriesPage({ connectionId, onDetailViewChange }: SeriesPageProps) {
  const [selected, setSelected] = useState<SeriesSummary | null>(null);
  const handleSelectSeries = useCallback((series: SeriesSummary) => setSelected(series), []);
  const handleBack = useCallback(() => setSelected(null), []);
  useEffect(() => { onDetailViewChange?.(selected !== null); }, [selected, onDetailViewChange]);
  if (selected !== null) return <SeriesDetailPanel key={selected.id} summary={selected} onBack={handleBack} />;
  return <CatalogBrowser type="series" variant="poster" connectionId={connectionId} onSelectSeries={handleSelectSeries} />;
}

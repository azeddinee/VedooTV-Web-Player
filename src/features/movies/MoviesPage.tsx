import { useState } from 'react';
import { CatalogBrowser } from '../../components/media/CatalogBrowser';
import { MovieDetailPanel } from './MovieDetailPanel';
import type { Movie } from '../../types/models';
interface MoviesPageProps { connectionId: string; onDetailViewChange?: (visible: boolean) => void; }
export function MoviesPage({ connectionId, onDetailViewChange }: MoviesPageProps) {
  const [selected, setSelected] = useState<Movie | null>(null);
  if (selected) return <MovieDetailPanel key={selected.id} summary={selected} connectionId={connectionId} onBack={() => { setSelected(null); onDetailViewChange?.(false); }} />;
  return <CatalogBrowser type="movies" variant="poster" connectionId={connectionId} onSelectMovie={(movie) => { setSelected(movie); onDetailViewChange?.(true); }} />;
}

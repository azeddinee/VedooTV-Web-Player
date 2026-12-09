import { useConnectionStore } from '../../stores/connection-store';
import { StatusPill } from './StatusPill';
import { LanguageSwitcher } from '../navigation/LanguageSwitcher';
export function ConnectionBar() {
  const status = useConnectionStore((state) => state.status);
  return <header className="sticky top-0 z-40 border-b border-line bg-app/90 backdrop-blur-2xl"><div className="mx-auto flex max-w-[1480px] items-center gap-3 px-4 py-2.5 sm:px-6 lg:px-10"><img src="/logovedootv.png" alt="VedooTV" className="h-[30px] w-auto max-w-[126px] shrink-0 object-contain" /><div className="ml-auto flex items-center gap-2.5"><LanguageSwitcher /><span className="hidden sm:inline-flex"><StatusPill status={status} /></span></div></div></header>;
}



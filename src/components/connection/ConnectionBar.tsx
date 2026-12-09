import { useState } from 'react';
import { ChevronDown, CircleUserRound, ExternalLink, HelpCircle, Loader2, LogOut, PlugZap } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import { useConnectionStore } from '../../stores/connection-store';
import { StatusPill } from './StatusPill';
import { LanguageSwitcher } from '../navigation/LanguageSwitcher';

const DASH = 'https://dash.vedootv.com';
export function ConnectionBar() {
  const { t } = useI18n();
  const status = useConnectionStore((state) => state.status);
  const errorCode = useConnectionStore((state) => state.errorCode);
  const errorMessage = useConnectionStore((state) => state.errorMessage);
  const subscriber = useConnectionStore((state) => state.subscriber);
  const connectVedooTV = useConnectionStore((state) => state.connectVedooTV);
  const disconnect = useConnectionStore((state) => state.disconnect);
  const [menuOpen, setMenuOpen] = useState(false);
  const isBusy = status === 'connecting';
  const isConnected = status === 'connected';
  const subscriberName = subscriber?.name?.trim() || subscriber?.email?.trim() || 'Subscriber';

  async function handleSignIn(): Promise<void> {
    const connected = await connectVedooTV();
    if (!connected && useConnectionStore.getState().errorCode === 'AUTH_FAILED') window.location.assign(import.meta.env.VITE_VEDOOTV_LOGIN_URL || 'https://dash.vedootv.com/player-login');
  }
  async function handleSignOut(): Promise<void> {
    setMenuOpen(false);
    try { await fetch(`${DASH}/api/auth/sign-out`, { method: 'POST', credentials: 'include' }); } catch { /* Continue to dashboard sign-in. */ }
    await disconnect();
    window.location.assign(`${DASH}/login`);
  }
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-app/90 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-[1480px] items-center gap-3 px-4 py-2.5 sm:px-6 lg:px-10">
        <img src="/logovedootv.png" alt="VedooTV" className="h-[30px] w-auto max-w-[126px] shrink-0 object-contain" />
        <div className="ml-auto flex items-center gap-2.5">
          <LanguageSwitcher />
          <span className="hidden sm:inline-flex"><StatusPill status={status} /></span>
          {isConnected ? (
            <div className="relative">
              <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[12px] font-semibold text-white/85 transition hover:border-accent/35 hover:text-white">
                <CircleUserRound className="h-4 w-4 text-accent" aria-hidden />
                <span className="max-w-[150px] truncate">{subscriberName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-white/45" aria-hidden />
              </button>
              {menuOpen && <>
                <button aria-label="Close menu" className="fixed inset-0 z-40 cursor-default" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 overflow-hidden rounded-xl border border-line bg-[#171b23] p-1.5 shadow-2xl">
                  <a href={`${DASH}/dashboard/subscription`} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] text-white/85 hover:bg-white/[0.07]"><CircleUserRound className="h-4 w-4 text-accent" />My Subscription<ExternalLink className="ml-auto h-3 w-3 text-white/30" /></a>
                  <a href={`${DASH}/dashboard/support`} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] text-white/85 hover:bg-white/[0.07]"><HelpCircle className="h-4 w-4 text-accent" />Help &amp; Support<ExternalLink className="ml-auto h-3 w-3 text-white/30" /></a>
                  <div className="my-1 border-t border-white/10" />
                  <button type="button" onClick={() => void handleSignOut()} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] text-red-300 hover:bg-red-500/10"><LogOut className="h-4 w-4" />Sign out</button>
                </div>
              </>}
            </div>
          ) : (
            <button type="button" onClick={() => void handleSignIn()} disabled={isBusy} className="inline-flex h-9 items-center gap-2 rounded-xl bg-accent px-4 text-[12px] font-bold text-accent-fg shadow-[0_4px_18px_rgba(97,229,255,0.14)] transition hover:bg-accent/90 disabled:cursor-wait disabled:opacity-70">
              {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <PlugZap className="h-3.5 w-3.5" aria-hidden />}
              {isBusy ? 'Connecting…' : 'Sign in'}
            </button>
          )}
        </div>
      </div>
      {status === 'error' && errorCode !== null && <div role="alert" className="mx-auto max-w-[1480px] px-4 pb-3 text-[12px] text-amber-300 sm:px-6 lg:px-10">{errorMessage ?? t.errors[errorCode] ?? t.errors.UNKNOWN}</div>}
    </header>
  );
}

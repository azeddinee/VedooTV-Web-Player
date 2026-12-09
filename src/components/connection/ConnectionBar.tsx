import { Loader2, LogOut, MonitorPlay, PlugZap } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import { useConnectionStore } from '../../stores/connection-store';
import { StatusPill } from './StatusPill';
import { LanguageSwitcher } from '../navigation/LanguageSwitcher';

export function ConnectionBar() {
  const { t } = useI18n();
  const status = useConnectionStore((state) => state.status);
  const errorCode = useConnectionStore((state) => state.errorCode);
  const errorMessage = useConnectionStore((state) => state.errorMessage);
  const connectVedooTV = useConnectionStore((state) => state.connectVedooTV);
  const disconnect = useConnectionStore((state) => state.disconnect);
  const isBusy = status === 'connecting';
  const isConnected = status === 'connected';

  async function handleSignIn(): Promise<void> {
    const connected = await connectVedooTV();
    if (!connected && useConnectionStore.getState().errorCode === 'AUTH_FAILED') {
      window.location.assign(
        import.meta.env.VITE_VEDOOTV_LOGIN_URL || 'https://dash.vedootv.com/player-login',
      );
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-app/90 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-[1480px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-10">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-fg shadow-[0_0_26px_rgba(97,229,255,0.18)]">
          <MonitorPlay className="h-[18px] w-[18px]" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold leading-tight tracking-tight text-white">VedooTV</p>
          <p className="mt-0.5 hidden text-[9px] font-semibold tracking-[0.2em] text-accent/70 sm:block">ENTERTAINMENT WITHOUT LIMITS</p>
        </div>

        <div className="ml-auto flex items-center gap-2.5">
          <LanguageSwitcher />
          <span className="hidden sm:inline-flex"><StatusPill status={status} /></span>
          {isConnected ? (
            <button
              type="button"
              onClick={() => void disconnect()}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[12px] font-semibold text-white/75 transition hover:border-white/20 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              disabled={isBusy}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-accent px-4 text-[12px] font-bold text-accent-fg shadow-[0_4px_18px_rgba(97,229,255,0.14)] transition hover:bg-accent/90 disabled:cursor-wait disabled:opacity-70"
            >
              {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <PlugZap className="h-3.5 w-3.5" aria-hidden />}
              {isBusy ? 'Connecting…' : 'Sign in'}
            </button>
          )}
        </div>
      </div>
      {status === 'error' && errorCode !== null && (
        <div role="alert" className="mx-auto max-w-[1480px] px-4 pb-3 text-[12px] text-amber-300 sm:px-6 lg:px-10">
          {errorMessage ?? t.errors[errorCode] ?? t.errors.UNKNOWN}
        </div>
      )}
    </header>
  );
}

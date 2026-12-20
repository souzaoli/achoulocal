import { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
  isDay?: boolean;
}

export function PWAInstallButton({ compact = false, isDay = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="Instalar Achou Local"
        title="Instalar Achou Local no dispositivo"
        className={
          compact
            ? isDay
              ? 'h-[34px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm'
              : 'h-[34px] px-2.5 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 border border-emerald-400/35 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm'
            : 'min-h-[34px] px-2.5 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : 'hidden sm:inline'}>Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Instalar Achou Local no iOS"
          title="Instalar Achou Local no iPhone ou iPad"
          className={
            compact
              ? isDay
                ? 'h-[34px] px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
                : 'h-[34px] px-2.5 rounded-lg border border-emerald-400/35 bg-slate-900/90 hover:bg-slate-800 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
              : 'min-h-[34px] px-2.5 py-1.5 rounded-lg border border-white/15 bg-slate-900/80 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
          }
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : 'hidden sm:inline'}>Instalar App</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Como instalar no iPhone ou iPad"
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-slate-950 border border-white/15 p-5 shadow-2xl text-slate-100"
            >
              <h3 className="text-base font-bold text-white">Instalar Achou Local no iOS</h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                <br />
                2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[1100] flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xl border border-amber-400/40">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Modo offline — exibindo dados salvos</span>
    </div>
  );
}

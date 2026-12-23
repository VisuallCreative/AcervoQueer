import { ReactNode, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Clock, Eye } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import {
  formatLaunchShort,
  getCountdownParts,
  padTwo,
} from '../utils/launchCountdown';
import { LaunchCountdownScreen } from './LaunchCountdownScreen';

interface LaunchGateProps {
  children: ReactNode;
}

const PUBLIC_BEFORE_LAUNCH_PATHS = new Set(['/privacidade', '/cookies']);

export function LaunchGate({ children }: LaunchGateProps) {
  const { pathname } = useLocation();
  const { isAdmin } = useCatalog();
  const isLegalPath = PUBLIC_BEFORE_LAUNCH_PATHS.has(pathname);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const parts = getCountdownParts(nowMs);
  const [previewingCountdown, setPreviewingCountdown] = useState(false);

  // Tick while waiting for launch
  useEffect(() => {
    if (parts.isLaunched) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [parts.isLaunched]);

  // Políticas legais sempre acessíveis sem bloqueio
  if (isLegalPath || parts.isLaunched) {
    return <>{children}</>;
  }

  // Admins podem acessar e gerenciar o site antes da abertura
  if (isAdmin && !previewingCountdown) {
    return (
      <>
        <div className="bg-[#0b1f44]/95 border-b border-sky-300/25 px-3 sm:px-6 py-2 text-xs text-[#dbeafe]">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" aria-hidden="true" />
              <span>
                Prévia de admin · abertura automática em{' '}
                <strong className="text-white">{formatLaunchShort()}</strong> (faltam{' '}
                {parts.days > 0 ? `${parts.days}d ` : ''}
                {padTwo(parts.hours)}:{padTwo(parts.minutes)}:{padTwo(parts.seconds)})
              </span>
            </p>
            <button
              type="button"
              onClick={() => setPreviewingCountdown(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium transition-colors"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Ver contagem
            </button>
          </div>
        </div>
        {children}
      </>
    );
  }

  return (
    <LaunchCountdownScreen
      parts={parts}
      onExitPreview={isAdmin ? () => setPreviewingCountdown(false) : undefined}
    />
  );
}

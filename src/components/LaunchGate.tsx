import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Clock, Eye, Sparkles } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import {
  formatLaunchShort,
  getCountdownParts,
  padTwo,
} from '../utils/launchCountdown';
import {
  hasSeenLaunchCutscene,
  markLaunchCutsceneSeen,
  shouldPlayCutsceneOnLaunch,
} from '../utils/launchCutscene';
import { LaunchCountdownScreen } from './LaunchCountdownScreen';
import { LaunchCutscene } from './LaunchCutscene';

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

  const wasWaitingRef = useRef(!parts.isLaunched);
  const [cutsceneMode, setCutsceneMode] = useState<'none' | 'launch' | 'preview'>(() => {
    const initialParts = getCountdownParts(Date.now());
    const shouldPlay = shouldPlayCutsceneOnLaunch({
      isLaunched: initialParts.isLaunched,
      isLegalPath: PUBLIC_BEFORE_LAUNCH_PATHS.has(
        typeof window !== 'undefined' ? window.location.pathname : '/'
      ),
      hasSeen: hasSeenLaunchCutscene(),
    });
    return shouldPlay ? 'launch' : 'none';
  });
  const [previewingCountdown, setPreviewingCountdown] = useState(false);

  // Tick while waiting for launch
  useEffect(() => {
    if (parts.isLaunched) return;
    wasWaitingRef.current = true;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [parts.isLaunched]);

  // Trigger launch cutscene automatically the exact moment countdown hits zero
  useEffect(() => {
    if (!parts.isLaunched || isLegalPath) return;
    if (wasWaitingRef.current) {
      wasWaitingRef.current = false;
      setPreviewingCountdown(false);
      setCutsceneMode('launch');
    }
  }, [parts.isLaunched, isLegalPath]);

  const handleCutsceneComplete = useCallback(() => {
    setCutsceneMode((prev) => {
      if (prev === 'launch') {
        markLaunchCutsceneSeen();
      }
      return 'none';
    });
  }, []);

  // Políticas legais sempre acessíveis sem bloqueio
  if (isLegalPath) {
    return <>{children}</>;
  }

  // Cutscene ativa (ao zerar a contagem, primeira visita pós-abertura ou prévia)
  if (cutsceneMode !== 'none') {
    return (
      <>
        {parts.isLaunched && children}
        <LaunchCutscene
          isPreview={cutsceneMode === 'preview'}
          onComplete={handleCutsceneComplete}
        />
      </>
    );
  }

  // Já chegou no horário oficial: site 100% liberado
  if (parts.isLaunched) {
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
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCutsceneMode('preview')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 text-[#e0f2fe] font-medium transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Testar abertura
              </button>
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
        </div>
        {children}
      </>
    );
  }

  return (
    <LaunchCountdownScreen
      parts={parts}
      onExitPreview={isAdmin ? () => setPreviewingCountdown(false) : undefined}
      onPreviewCutscene={isAdmin ? () => setCutsceneMode('preview') : undefined}
    />
  );
}

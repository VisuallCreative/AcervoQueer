import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Folder,
  LayoutGrid,
  List,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldAlert,
  Subtitles,
  Volume2,
} from 'lucide-react';
import { checkDriveLinkPermission } from '../services/catalogService';
import { ClipItem, DriveCheckResult } from '../types';
import { AudioVariant, getClipAudioOptions } from '../utils/audioOptions';
import { parseVideoLink } from '../utils/videoParser';

interface VideoPlayerProps {
  clip: ClipItem;
}

export function VideoPlayer({ clip }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [driveStatus, setDriveStatus] = useState<DriveCheckResult | null>(null);
  const [checkingDrive, setCheckingDrive] = useState(false);
  const [folderView, setFolderView] = useState<'list' | 'grid'>('list');

  const audioOptions = useMemo(() => getClipAudioOptions(clip), [clip]);
  const [selectedAudio, setSelectedAudio] = useState<AudioVariant | null>(
    audioOptions[0]?.id ?? null
  );

  useEffect(() => {
    setSelectedAudio(audioOptions[0]?.id ?? null);
  }, [clip.id, audioOptions]);

  const activeOption = useMemo(() => {
    if (audioOptions.length === 0) return null;
    return audioOptions.find((opt) => opt.id === selectedAudio) ?? audioOptions[0];
  }, [audioOptions, selectedAudio]);

  const activeUrl = activeOption?.url || clip.videoUrl;
  const parsed = useMemo(() => parseVideoLink(activeUrl), [activeUrl]);

  useEffect(() => {
    setIframeLoaded(false);
    setDriveStatus(null);

    if (!parsed.isValid || parsed.source !== 'gdrive') {
      return;
    }

    let cancelled = false;
    setCheckingDrive(true);
    checkDriveLinkPermission(activeUrl)
      .then((result) => {
        if (!cancelled) {
          setDriveStatus(result);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDriveStatus(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingDrive(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeUrl, parsed.isValid, parsed.source, reloadKey]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted by browser iframe policy
    }
  };

  const audioSwitcher =
    audioOptions.length > 1 ? (
      <div
        role="tablist"
        aria-label="Opções de áudio e legenda"
        className="glass-panel rounded-2xl p-1.5 inline-flex items-center gap-1"
      >
        {audioOptions.map((opt) => {
          const active = activeOption?.id === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (!active) {
                  setIframeLoaded(false);
                  setSelectedAudio(opt.id);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-xl transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#3b82f6] text-white shadow-[0_8px_20px_-8px_rgba(56,189,248,0.65)]'
                  : 'text-[#9db0cb] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {opt.id === 'subtitled' ? (
                <Subtitles className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
              {opt.label}
            </button>
          );
        })}
      </div>
    ) : null;

  if (!parsed.isValid) {
    return (
      <div className="space-y-3">
        {audioSwitcher}
        <div className="glass-panel rounded-3xl p-8 sm:p-12 text-center">
          <AlertTriangle className="w-10 h-10 text-[#e879a9] mx-auto mb-4" aria-hidden="true" />
          <h2 className="font-serif text-2xl text-[#f4f7fb]">Link de vídeo inválido</h2>
          <p className="mt-2 text-sm text-[#9db0cb] max-w-md mx-auto leading-relaxed">
            {parsed.errorMessage || 'O endereço configurado para este filme ou episódio não pôde ser reproduzido.'}
          </p>
        </div>
      </div>
    );
  }

  const driveBlocked =
    driveStatus &&
    (driveStatus.status === 'permission_required' ||
      driveStatus.status === 'not_found' ||
      driveStatus.status === 'quota_exceeded' ||
      driveStatus.status === 'unsupported_format');

  if (!parsed.embeddable || !parsed.embedUrl) {
    return (
      <div className="space-y-3">
        {audioSwitcher}
        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="aspect-video w-full relative flex flex-col items-center justify-center p-8 text-center">
            <ExternalLink className="w-10 h-10 text-[#60a5fa] mb-4" aria-hidden="true" />
            <h2 className="font-serif text-2xl sm:text-3xl text-[#f4f7fb]">
              Reprodução externa disponível
            </h2>
            <p className="mt-2 text-sm text-[#9db0cb] max-w-md leading-relaxed">
              O serviço onde este filme ou episódio está hospedado não permite incorporação direta. Use o botão abaixo para assistir com segurança em nova aba.
            </p>
            <a
              href={parsed.normalizedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_10px_28px_-10px_rgba(56,189,248,0.5)] hover:bg-white transition-all"
            >
              Assistir{activeOption ? ` (${activeOption.label})` : ''} no link externo
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (parsed.isFolder && parsed.driveFileId) {
    const folderEmbedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(
      parsed.driveFileId
    )}#${folderView}`;

    return (
      <div className="space-y-3">
        {audioSwitcher}

        {driveBlocked && (
          <div
            role="alert"
            className="rounded-2xl border border-[#e879a9]/35 bg-[#1e121c]/80 backdrop-blur-xl px-5 py-4 flex items-start gap-3 shadow-lg"
          >
            <ShieldAlert className="w-5 h-5 text-[#e879a9] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-medium text-[#f4f7fb]">Aviso de acesso à pasta no Google Drive</p>
              <p className="text-[#cddbed] mt-0.5 leading-relaxed">{driveStatus.message}</p>
            </div>
          </div>
        )}

        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="bg-white/[0.04] border-b border-white/10 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#f4f7fb] min-w-0">
              <Folder className="w-4 h-4 text-[#38bdf8] shrink-0" aria-hidden="true" />
              <span className="truncate">
                Pasta da temporada{activeOption ? ` · ${activeOption.label}` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#061024]/70 border border-sky-200/15">
                <button
                  type="button"
                  onClick={() => setFolderView('list')}
                  aria-label="Visualizar em lista"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    folderView === 'list' ? 'bg-[#3b82f6] text-white' : 'text-[#9db0cb] hover:text-white'
                  }`}
                >
                  <List className="w-3.5 h-3.5" aria-hidden="true" />
                  Lista
                </button>
                <button
                  type="button"
                  onClick={() => setFolderView('grid')}
                  aria-label="Visualizar em grade"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    folderView === 'grid' ? 'bg-[#3b82f6] text-white' : 'text-[#9db0cb] hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  Grade
                </button>
              </div>
              <a
                href={parsed.normalizedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-sky-200/20 bg-white/[0.06] text-[#cbd9ec] hover:text-white hover:bg-white/[0.12] transition-colors whitespace-nowrap"
              >
                Abrir pasta no Drive
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="relative h-[460px] sm:h-[520px] w-full bg-white">
            {!iframeLoaded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#081226] z-10 text-sm text-[#9db0cb]">
                <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-[#60a5fa] animate-spin mb-3" />
                <span>
                  {checkingDrive ? 'Verificando permissão da pasta...' : 'Carregando episódios da pasta...'}
                </span>
              </div>
            )}
            <iframe
              key={`${clip.id}-${activeOption?.id ?? 'default'}-folder-${folderView}-${reloadKey}`}
              src={folderEmbedUrl}
              title={`Pasta de episódios: ${clip.title}${activeOption ? ` (${activeOption.label})` : ''}`}
              sandbox="allow-scripts allow-same-origin allow-popups"
              onLoad={() => setIframeLoaded(true)}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        </div>

        <p className="text-xs text-[#7e92b0] leading-relaxed px-1">
          Clique em qualquer episódio dentro da pasta acima para assistir ou{' '}
          <a
            href={parsed.normalizedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#cddbed] underline underline-offset-4 hover:text-white"
          >
            abra a pasta completa no Google Drive
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {audioSwitcher}

      {driveBlocked && (
        <div
          role="alert"
          className="rounded-2xl border border-[#e879a9]/35 bg-[#1e121c]/80 backdrop-blur-xl px-5 py-4 flex items-start gap-3 shadow-lg"
        >
          <ShieldAlert className="w-5 h-5 text-[#e879a9] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-medium text-[#f4f7fb]">Aviso de acesso ao Google Drive</p>
            <p className="text-[#cddbed] mt-0.5 leading-relaxed">{driveStatus.message}</p>
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className="glass-panel rounded-3xl overflow-hidden bg-black/90"
      >
        <div className="relative aspect-video w-full bg-black">
          {!iframeLoaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#081226] z-10 text-sm text-[#9db0cb]">
              <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-[#60a5fa] animate-spin mb-3" />
              <span>
                {checkingDrive ? 'Verificando permissão no Google Drive...' : 'Carregando player...'}
              </span>
            </div>
          )}

          <iframe
            key={`${clip.id}-${activeOption?.id ?? 'default'}-${reloadKey}`}
            src={parsed.embedUrl}
            title={`Player de vídeo: ${clip.title}${activeOption ? ` (${activeOption.label})` : ''}`}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            onLoad={() => setIframeLoaded(true)}
            className="w-full h-full border-0"
          />
        </div>

        <div className="bg-white/[0.03] border-t border-white/10 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9db0cb]">
          <span className="truncate">
            {activeOption ? `${activeOption.label} · ` : ''}
            {parsed.source === 'gdrive'
              ? 'Player incorporado via Google Drive · Use os controles internos para play, pausa e volume'
              : `Player incorporado (${parsed.source})`}
          </span>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIframeLoaded(false);
                setReloadKey((k) => k + 1);
              }}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Recarregar
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Sair da tela cheia
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Tela cheia
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {parsed.source === 'gdrive' && (
        <p className="text-xs text-[#7e92b0] leading-relaxed px-1">
          Caso o vídeo não inicie por limite temporário de tráfego ou restrição de rede, aguarde alguns minutos ou{' '}
          <a
            href={parsed.normalizedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#cddbed] underline underline-offset-4 hover:text-white"
          >
            abra diretamente no Google Drive
          </a>
          .
        </p>
      )}
    </div>
  );
}

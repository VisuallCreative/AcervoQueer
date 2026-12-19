import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Folder,
  LayoutGrid,
  List,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  ShieldAlert,
  Subtitles,
  Volume2,
} from 'lucide-react';
import { checkDriveLinkPermission, fetchDriveFolderItems } from '../services/catalogService';
import { ClipItem, DriveCheckResult, DriveFolderItemsResult } from '../types';
import { AudioVariant, getClipAudioOptions } from '../utils/audioOptions';
import {
  filterDriveVideosByGroup,
  findMatchingEpisodeInGroup,
  getDriveFolderGroups,
} from '../utils/driveFolderApi';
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
  const [folderLoading, setFolderLoading] = useState(false);
  const [folderData, setFolderData] = useState<DriveFolderItemsResult | null>(null);
  const [activeFolderGroup, setActiveFolderGroup] = useState<string | null>(null);
  const [activeFolderVideoId, setActiveFolderVideoId] = useState<string | null>(null);
  const [showRawFolder, setShowRawFolder] = useState(false);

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
    setFolderData(null);
    setActiveFolderGroup(null);
    setActiveFolderVideoId(null);
    setShowRawFolder(false);

    if (!parsed.isValid || parsed.source !== 'gdrive') {
      setFolderLoading(false);
      setCheckingDrive(false);
      return;
    }

    let cancelled = false;

    if (parsed.isFolder && parsed.driveFileId) {
      setFolderLoading(true);
      setCheckingDrive(false);
      fetchDriveFolderItems(parsed.driveFileId, { bypassCache: reloadKey > 0 })
        .then((result) => {
          if (cancelled) return;
          setFolderData(result);
          if (result.videos.length > 0) {
            const groups = getDriveFolderGroups(result.videos);
            if (groups.length > 1) {
              const firstGroup = groups[0].key;
              const firstGroupVideos = filterDriveVideosByGroup(result.videos, firstGroup);
              setActiveFolderGroup(firstGroup);
              setActiveFolderVideoId(firstGroupVideos[0]?.id ?? result.videos[0].id);
            } else {
              setActiveFolderGroup(null);
              setActiveFolderVideoId(result.videos[0].id);
            }
          }
          if (result.status === 'permission_required' || result.status === 'not_found') {
            setDriveStatus({
              status: result.status,
              fileId: parsed.driveFileId,
              embedUrl: parsed.embedUrl,
              contentType: null,
              message: result.message,
            });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setFolderData(null);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setFolderLoading(false);
          }
        });

      return () => {
        cancelled = true;
      };
    }

    setFolderLoading(false);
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
  }, [activeUrl, parsed.isValid, parsed.source, parsed.isFolder, parsed.driveFileId, parsed.embedUrl, reloadKey]);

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

  const folderVideos = folderData?.videos ?? [];
  const folderGroups = useMemo(() => getDriveFolderGroups(folderVideos), [folderVideos]);
  const hasMultipleFolderGroups = folderGroups.length > 1;
  const effectiveFolderGroup =
    hasMultipleFolderGroups
      ? folderGroups.some((g) => g.key === activeFolderGroup)
        ? activeFolderGroup
        : folderGroups[0].key
      : null;
  const visibleFolderVideos = useMemo(
    () => filterDriveVideosByGroup(folderVideos, effectiveFolderGroup),
    [folderVideos, effectiveFolderGroup]
  );
  const activeFolderVideo =
    parsed.isFolder && folderVideos.length > 0
      ? folderVideos.find((v) => v.id === activeFolderVideoId) ??
        visibleFolderVideos[0] ??
        folderVideos[0]
      : null;

  const folderGroupSwitcher =
    hasMultipleFolderGroups && activeFolderVideo && !showRawFolder ? (
      <div
        role="tablist"
        aria-label="Pastas de áudio e player"
        className="glass-panel rounded-2xl p-1.5 inline-flex flex-wrap items-center gap-1"
      >
        {folderGroups.map((group) => {
          const active = effectiveFolderGroup === group.key;
          return (
            <button
              key={group.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (!active) {
                  const targetVideos = filterDriveVideosByGroup(folderVideos, group.key);
                  const nextVideo = findMatchingEpisodeInGroup(activeFolderVideo, targetVideos);
                  setIframeLoaded(false);
                  setActiveFolderGroup(group.key);
                  if (nextVideo) {
                    setActiveFolderVideoId(nextVideo.id);
                  }
                }
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-xl transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#3b82f6] text-white shadow-[0_8px_20px_-8px_rgba(56,189,248,0.65)]'
                  : 'text-[#9db0cb] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {group.kind === 'subtitled' ? (
                <Subtitles className="w-4 h-4" aria-hidden="true" />
              ) : group.kind === 'dubbed' ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Folder className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{group.label}</span>
              {group.count > 1 && (
                <span className={active ? 'text-white/80 text-[11px]' : 'text-[#7e92b0] text-[11px]'}>
                  ({group.count})
                </span>
              )}
            </button>
          );
        })}
      </div>
    ) : null;

  if (parsed.isFolder && parsed.driveFileId && folderLoading) {
    return (
      <div className="space-y-3">
        {audioSwitcher}
        <div className="glass-panel rounded-3xl overflow-hidden bg-black/90">
          <div className="aspect-video w-full flex flex-col items-center justify-center bg-[#081226] text-sm text-[#9db0cb]">
            <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-[#60a5fa] animate-spin mb-3" />
            <span>Buscando arquivo de vídeo na pasta...</span>
          </div>
        </div>
      </div>
    );
  }

  if (parsed.isFolder && parsed.driveFileId && (!activeFolderVideo || showRawFolder)) {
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
                Pasta no Drive{activeOption ? ` · ${activeOption.label}` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeFolderVideo && (
                <button
                  type="button"
                  onClick={() => {
                    setIframeLoaded(false);
                    setShowRawFolder(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#3b82f6] text-white hover:bg-[#2563eb] transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Voltar ao player
                </button>
              )}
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
                <span>Carregando pasta...</span>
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
          Clique em qualquer vídeo dentro da pasta acima para assistir ou{' '}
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

  const effectiveEmbedUrl = activeFolderVideo ? activeFolderVideo.embedUrl : parsed.embedUrl;
  const effectiveViewUrl = activeFolderVideo ? activeFolderVideo.viewUrl : parsed.normalizedUrl;

  return (
    <div className="space-y-3">
      {(audioSwitcher || folderGroupSwitcher) && (
        <div className="flex flex-wrap items-center gap-2.5">
          {audioSwitcher}
          {folderGroupSwitcher}
        </div>
      )}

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
            key={`${clip.id}-${activeOption?.id ?? 'default'}-${activeFolderVideo?.id ?? 'direct'}-${reloadKey}`}
            src={effectiveEmbedUrl}
            title={`Player de vídeo: ${clip.title}${activeOption ? ` (${activeOption.label})` : ''}${activeFolderVideo ? ` — ${activeFolderVideo.displayName}` : ''}`}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            onLoad={() => setIframeLoaded(true)}
            className="w-full h-full border-0"
          />
        </div>

        <div className="bg-white/[0.03] border-t border-white/10 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9db0cb]">
          <span className="truncate min-w-0">
            {activeOption ? `${activeOption.label} · ` : ''}
            {activeFolderVideo
              ? visibleFolderVideos.length > 1
                ? hasMultipleFolderGroups && activeFolderVideo.folderName
                  ? `${activeFolderVideo.folderName} · ${activeFolderVideo.displayName}`
                  : activeFolderVideo.displayName
                : hasMultipleFolderGroups && activeFolderVideo.folderName
                  ? `${activeFolderVideo.folderName} · Player incorporado via Google Drive`
                  : 'Player incorporado via Google Drive'
              : parsed.source === 'gdrive'
                ? 'Player incorporado via Google Drive · Use os controles internos para play, pausa e volume'
                : `Player incorporado (${parsed.source})`}
          </span>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
            {activeFolderVideo && (
              <button
                type="button"
                onClick={() => {
                  setIframeLoaded(false);
                  setShowRawFolder(true);
                }}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
              >
                <Folder className="w-3.5 h-3.5" aria-hidden="true" />
                Ver pasta
              </button>
            )}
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

        {activeFolderVideo && visibleFolderVideos.length > 1 && (
          <div className="bg-[#061024]/70 border-t border-white/10 p-4 sm:p-5 space-y-3">
            <p className="text-xs font-medium text-[#cbd9ec]">
              {hasMultipleFolderGroups && activeFolderVideo.folderName
                ? `${activeFolderVideo.folderName} · ${visibleFolderVideos.length} episódios`
                : `Vídeos encontrados na pasta (${visibleFolderVideos.length})`}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {visibleFolderVideos.map((video, index) => {
                const isSelected = activeFolderVideo.id === video.id;
                return (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => {
                      if (!isSelected) {
                        setIframeLoaded(false);
                        setActiveFolderVideoId(video.id);
                      }
                    }}
                    className={`text-left rounded-xl p-2.5 flex items-center gap-2.5 border transition-all min-w-0 overflow-hidden ${
                      isSelected
                        ? 'bg-[#3b82f6]/20 border-[#38bdf8]/55 shadow-[0_8px_24px_-12px_rgba(56,189,248,0.45)]'
                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-sky-200/25'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[11px] font-mono tabular-nums ${
                        isSelected ? 'bg-[#3b82f6] text-white' : 'bg-white/[0.06] text-[#7dd3fc]'
                      }`}
                    >
                      {isSelected ? (
                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      ) : (
                        String(index + 1).padStart(2, '0')
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      {!hasMultipleFolderGroups && video.folderName && (
                        <span className="block text-[10px] text-[#7dd3fc] truncate">
                          {video.folderName}
                        </span>
                      )}
                      <span className="block text-xs font-medium text-[#f4f7fb] truncate">
                        {video.displayName}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {parsed.source === 'gdrive' && (
        <p className="text-xs text-[#7e92b0] leading-relaxed px-1">
          Caso o vídeo não inicie por limite temporário de tráfego ou restrição de rede, aguarde alguns minutos ou{' '}
          <a
            href={effectiveViewUrl}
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

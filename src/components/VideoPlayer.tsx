import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Folder,
  HelpCircle,
  Layers,
  LayoutGrid,
  List,
  Maximize2,
  Minimize2,
  Play,
  RectangleHorizontal,
  RefreshCw,
  ShieldAlert,
  Shrink,
  Subtitles,
  Volume2,
  X,
} from 'lucide-react';
import { checkDriveLinkPermission, fetchDriveFolderItems } from '../services/catalogService';
import { ClipItem, DriveCheckResult, DriveFolderItemsResult } from '../types';
import { AudioVariant, getClipAudioOptions } from '../utils/audioOptions';
import { buildPlaybackOptions } from '../utils/backupLinks';
import { hasContentWarning } from '../utils/contentWarning';
import {
  filterDriveVideosByGroup,
  findMatchingEpisodeInGroup,
  getDriveFolderGroups,
} from '../utils/driveFolderApi';
import {
  buildPlayerIframeConfig,
  formatEpisodeCounter,
  getAdjacentVideoId,
  isLikelyMobileDevice,
  shouldAutoOpenStageOnBlur,
  shouldHandlePlayerShortcut,
} from '../utils/playerHelpers';
import { resolvePosterSrc } from '../utils/posterCache';
import { parseVideoLink } from '../utils/videoParser';

export interface VideoPlayerEpisodeNav {
  label: string;
  currentIndex: number;
  total: number;
  prevLabel?: string;
  nextLabel?: string;
  onPrev?: () => void;
  onNext?: () => void;
}

interface VideoPlayerProps {
  clip: ClipItem;
  episodeNav?: VideoPlayerEpisodeNav | null;
}

export function VideoPlayer({ clip, episodeNav = null }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const hasAutoExpandedRef = useRef(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [directVideoError, setDirectVideoError] = useState(false);
  const [loadSlow, setLoadSlow] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [stageOpen, setStageOpen] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [driveStatus, setDriveStatus] = useState<DriveCheckResult | null>(null);
  const [checkingDrive, setCheckingDrive] = useState(false);
  const isExpanded = isFullscreen || mobileExpanded;

  const [folderView, setFolderView] = useState<'list' | 'grid'>('list');
  const [folderEpisodesLayout, setFolderEpisodesLayout] = useState<'grid' | 'list'>('grid');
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

  const baseActiveUrl = activeOption?.url || clip.videoUrl;
  const effectiveAudioFilter = audioOptions.length > 1 ? activeOption?.id ?? null : null;
  const playbackOptions = useMemo(
    () => buildPlaybackOptions(baseActiveUrl, clip.backupLinks, effectiveAudioFilter),
    [baseActiveUrl, clip.backupLinks, effectiveAudioFilter]
  );
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    playbackOptions[0]?.id ?? 'primary'
  );
  const playbackContextKey = `${clip.id}|${activeOption?.id ?? ''}|${baseActiveUrl}`;
  const defaultOptionId = playbackOptions[0]?.id ?? 'primary';

  useEffect(() => {
    setSelectedOptionId(defaultOptionId);
  }, [playbackContextKey, defaultOptionId]);

  const activePlaybackOption = useMemo(() => {
    if (playbackOptions.length === 0) return null;
    return playbackOptions.find((opt) => opt.id === selectedOptionId) ?? playbackOptions[0];
  }, [playbackOptions, selectedOptionId]);

  const nextPlaybackOption = useMemo(() => {
    if (playbackOptions.length <= 1 || !activePlaybackOption) return null;
    const idx = playbackOptions.findIndex((o) => o.id === activePlaybackOption.id);
    if (idx === -1) return null;
    return playbackOptions[(idx + 1) % playbackOptions.length];
  }, [playbackOptions, activePlaybackOption]);

  const activeUrl = activePlaybackOption?.url || baseActiveUrl;
  const parsed = useMemo(() => parseVideoLink(activeUrl), [activeUrl]);
  const iframeConfig = useMemo(() => buildPlayerIframeConfig(parsed.source), [parsed.source]);

  // All derived folder state hooks stay unconditionally above early returns
  const folderVideos = useMemo(() => folderData?.videos ?? [], [folderData]);
  const folderGroups = useMemo(() => getDriveFolderGroups(folderVideos), [folderVideos]);
  const hasMultipleFolderGroups = folderGroups.length > 1;
  const effectiveFolderGroup = hasMultipleFolderGroups
    ? folderGroups.some((g) => g.key === activeFolderGroup)
      ? activeFolderGroup
      : folderGroups[0].key
    : null;
  const visibleFolderVideos = useMemo(
    () => filterDriveVideosByGroup(folderVideos, effectiveFolderGroup),
    [folderVideos, effectiveFolderGroup]
  );
  const singleSharedFolderName = useMemo(() => {
    if (hasMultipleFolderGroups || visibleFolderVideos.length === 0) return null;
    const first = visibleFolderVideos[0].folderName?.trim() || '';
    if (!first) return null;
    const allSame = visibleFolderVideos.every((v) => (v.folderName?.trim() || '') === first);
    return allSame ? first : null;
  }, [hasMultipleFolderGroups, visibleFolderVideos]);
  const activeFolderVideo =
    parsed.isFolder && folderVideos.length > 0
      ? folderVideos.find((v) => v.id === activeFolderVideoId) ??
        visibleFolderVideos[0] ??
        folderVideos[0]
      : null;

  const activeFolderVideoIndex = activeFolderVideo
    ? visibleFolderVideos.findIndex((v) => v.id === activeFolderVideo.id)
    : -1;

  const hasFolderEpisodeList = Boolean(activeFolderVideo && visibleFolderVideos.length > 1);
  const prevFolderVideoId = hasFolderEpisodeList
    ? getAdjacentVideoId(activeFolderVideo?.id ?? null, visibleFolderVideos, -1)
    : null;
  const nextFolderVideoId = hasFolderEpisodeList
    ? getAdjacentVideoId(activeFolderVideo?.id ?? null, visibleFolderVideos, 1)
    : null;

  const canGoPrev = hasFolderEpisodeList ? Boolean(prevFolderVideoId) : Boolean(episodeNav?.onPrev);
  const canGoNext = hasFolderEpisodeList ? Boolean(nextFolderVideoId) : Boolean(episodeNav?.onNext);
  const showEpisodeNavButtons = hasFolderEpisodeList || Boolean(episodeNav && episodeNav.total > 1);

  const counterText = hasFolderEpisodeList
    ? formatEpisodeCounter(activeFolderVideoIndex, visibleFolderVideos.length)
    : episodeNav && episodeNav.total > 1
    ? formatEpisodeCounter(episodeNav.currentIndex, episodeNav.total)
    : '';

  const handleGoPrev = useCallback(() => {
    if (hasFolderEpisodeList && prevFolderVideoId) {
      setIframeLoaded(false);
      setLoadSlow(false);
      setActiveFolderVideoId(prevFolderVideoId);
      return;
    }
    if (episodeNav?.onPrev) {
      episodeNav.onPrev();
    }
  }, [hasFolderEpisodeList, prevFolderVideoId, episodeNav]);

  const handleGoNext = useCallback(() => {
    if (hasFolderEpisodeList && nextFolderVideoId) {
      setIframeLoaded(false);
      setLoadSlow(false);
      setActiveFolderVideoId(nextFolderVideoId);
      return;
    }
    if (episodeNav?.onNext) {
      episodeNav.onNext();
    }
  }, [hasFolderEpisodeList, nextFolderVideoId, episodeNav]);

  const handleReload = useCallback(() => {
    setIframeLoaded(false);
    setDirectVideoError(false);
    setLoadSlow(false);
    setReloadKey((k) => k + 1);
  }, []);

  const lockLandscapeIfMobile = useCallback(async () => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    if (
      !isLikelyMobileDevice({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints,
        viewportWidth: window.innerWidth,
      })
    ) {
      return;
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Some browsers / iOS Safari disallow programmatic orientation locks.
    }
  }, []);

  const unlockOrientationSafe = useCallback(() => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      if (orientation && typeof orientation.unlock === 'function') {
        orientation.unlock();
      }
    } catch {
      // Ignore unsupported unlock calls.
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (mobileExpanded) {
      setMobileExpanded(false);
      unlockOrientationSafe();
      return;
    }

    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const el = containerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (!el) return;

    const currentlyFullscreen = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
    if (currentlyFullscreen) {
      try {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ignore exit failure.
      }
      unlockOrientationSafe();
      return;
    }

    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
        void lockLandscapeIfMobile();
        return;
      }
      if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        void lockLandscapeIfMobile();
        return;
      }
    } catch {
      // Native fullscreen unavailable (e.g. iOS Safari or restricted WebView); use expanded fallback below.
    }

    setMobileExpanded(true);
    void lockLandscapeIfMobile();
  }, [mobileExpanded, lockLandscapeIfMobile, unlockOrientationSafe]);

  useEffect(() => {
    setIframeLoaded(false);
    setDirectVideoError(false);
    setLoadSlow(false);
    setStageOpen(false);
    hasAutoExpandedRef.current = false;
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
  }, [
    activeUrl,
    parsed.isValid,
    parsed.source,
    parsed.isFolder,
    parsed.driveFileId,
    parsed.embedUrl,
    reloadKey,
  ]);

  // Reveal gentle recovery buttons if iframe takes too long to respond on mobile
  useEffect(() => {
    if (iframeLoaded || folderLoading) {
      setLoadSlow(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setLoadSlow(true);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [iframeLoaded, folderLoading, activeUrl, activeFolderVideoId, reloadKey]);

  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const onFullscreenChange = () => {
      const next = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreen(next);
      if (!next) {
        unlockOrientationSafe();
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, [unlockOrientationSafe]);

  useEffect(() => {
    if (!mobileExpanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileExpanded]);

  // Smoothly open horizontal black stage the instant user starts interacting with the video iframe
  useEffect(() => {
    const onWindowBlur = () => {
      window.setTimeout(() => {
        const isIframeFocused = Boolean(
          iframeRef.current && document.activeElement === iframeRef.current
        );
        if (
          shouldAutoOpenStageOnBlur({
            isIframeFocused,
            stageOpen,
            isExpanded,
            hasAutoExpanded: hasAutoExpandedRef.current,
          })
        ) {
          hasAutoExpandedRef.current = true;
          setStageOpen(true);
          window.setTimeout(() => {
            containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 140);
        }
      }, 0);
    };
    window.addEventListener('blur', onWindowBlur);
    return () => window.removeEventListener('blur', onWindowBlur);
  }, [stageOpen, isExpanded]);

  // Reset auto-expand flag when switching episodes inside a Drive folder
  useEffect(() => {
    hasAutoExpandedRef.current = false;
    setStageOpen(false);
  }, [activeFolderVideoId]);

  // Lock page scroll subtly in theater mode and support Escape / C / F / [ / ]
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileExpanded) {
        setMobileExpanded(false);
        unlockOrientationSafe();
        return;
      }
      if (e.key === 'Escape' && theaterMode) {
        setTheaterMode(false);
        return;
      }
      if (e.key === 'Escape' && stageOpen) {
        setStageOpen(false);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!shouldHandlePlayerShortcut(e.target as HTMLElement | null)) return;

      const lower = e.key.toLowerCase();
      if (lower === 'c') {
        setTheaterMode((prev) => !prev);
      } else if (lower === 'f') {
        void toggleFullscreen();
      } else if (e.key === '[') {
        if (canGoPrev) handleGoPrev();
      } else if (e.key === ']') {
        if (canGoNext) handleGoNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [theaterMode, mobileExpanded, stageOpen, unlockOrientationSafe, toggleFullscreen, canGoPrev, canGoNext, handleGoPrev, handleGoNext]);

  const warningBlur = hasContentWarning(clip.contentWarning);
  const posterUrl = useMemo(() => resolvePosterSrc(clip.posterUrl?.trim()) || '', [clip.posterUrl]);

  const audioSwitcher =
    audioOptions.length > 1 ? (
      <div
        role="tablist"
        aria-label="Opções de áudio e legenda"
        className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#061024]/80 border border-sky-200/15"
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
                  setLoadSlow(false);
                  setSelectedAudio(opt.id);
                }
              }}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                active
                  ? 'bg-[#3b82f6] text-white shadow-[0_6px_18px_-8px_rgba(56,189,248,0.75)]'
                  : 'text-[#9db0cb] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {opt.id === 'subtitled' ? (
                <Subtitles className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              {opt.label}
            </button>
          );
        })}
      </div>
    ) : null;

  const handleSelectOption = (optionId: string) => {
    if (activePlaybackOption?.id === optionId) return;
    setIframeLoaded(false);
    setDirectVideoError(false);
    setLoadSlow(false);
    setDriveStatus(null);
    setActiveFolderVideoId(null);
    setShowRawFolder(false);
    setSelectedOptionId(optionId);
  };

  const optionSwitcher =
    playbackOptions.length > 1 ? (
      <div
        role="tablist"
        aria-label="Opções de reprodução"
        className="w-full rounded-2xl border border-[#f5c451]/40 bg-gradient-to-r from-[#241b08]/85 via-[#0d1930]/92 to-[#071124]/92 px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-[0_12px_32px_-16px_rgba(245,196,81,0.4)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#f5c451]/20 border border-[#f5c451]/40 text-[#fde68a] shrink-0">
            <Layers className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#fef3c7] leading-tight">
              Não abriu ou bateu limite?
            </p>
            <p className="text-[11px] text-[#e6d5a3]/85 leading-tight mt-0.5">
              Troque para outra opção de vídeo ao lado:
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end shrink-0">
          {playbackOptions.map((opt) => {
            const active = activePlaybackOption?.id === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectOption(opt.id)}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xl border transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] ${
                  active
                    ? 'bg-[#f5c451] border-[#fde68a] text-[#050811] shadow-[0_6px_18px_-6px_rgba(245,196,81,0.8)]'
                    : 'bg-white/[0.07] border-[#f5c451]/35 text-[#fef3c7] hover:bg-[#f5c451]/20 hover:border-[#fde68a]/65 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  const folderGroupSwitcher =
    hasMultipleFolderGroups && activeFolderVideo && !showRawFolder ? (
      <div
        role="tablist"
        aria-label="Pastas de áudio e player"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#061024]/80 border border-sky-200/15"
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
                  setLoadSlow(false);
                  setActiveFolderGroup(group.key);
                  if (nextVideo) {
                    setActiveFolderVideoId(nextVideo.id);
                  }
                }
              }}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                active
                  ? 'bg-[#3b82f6] text-white shadow-[0_6px_18px_-8px_rgba(56,189,248,0.75)]'
                  : 'text-[#9db0cb] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {group.kind === 'subtitled' ? (
                <Subtitles className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : group.kind === 'dubbed' ? (
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Folder className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{group.label}</span>
              {group.count > 1 && (
                <span
                  className={
                    active
                      ? 'text-white/80 text-[11px] tabular-nums'
                      : 'text-[#7e92b0] text-[11px] tabular-nums'
                  }
                >
                  {group.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    ) : null;

  const loadingBackdrop = (label: string) => (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center overflow-hidden bg-[#060f20] px-6 text-center">
      {posterUrl && (
        <img
          src={posterUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full object-cover scale-105 opacity-20 transition-opacity duration-300 ${
            warningBlur ? 'blur-lg' : 'blur-md'
          }`}
        />
      )}
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#050b18]/95 via-[#071226]/75 to-[#050b18]/85"
        aria-hidden="true"
      />
      <div className="relative flex flex-col items-center gap-3.5 max-w-sm">
        <div className="w-12 h-12 rounded-2xl bg-white/[0.07] border border-sky-200/20 backdrop-blur-md flex items-center justify-center shadow-[0_12px_32px_-8px_rgba(56,189,248,0.35)]">
          <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-[#38bdf8] animate-spin" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-[#f4f7fb]">{label}</p>
          <p className="text-xs text-[#9db0cb]">Preparando reprodução incorporada</p>
        </div>
        {loadSlow && (
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleReload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/10 border border-white/20 text-[#f4f7fb] hover:bg-white/20 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Recarregar
            </button>
            <button
              type="button"
              onClick={() => setIframeLoaded(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#3b82f6]/25 border border-[#38bdf8]/40 text-[#e0f2fe] hover:bg-[#3b82f6]/40 transition-colors"
            >
              Mostrar player
            </button>
            {nextPlaybackOption && (
              <button
                type="button"
                onClick={() => handleSelectOption(nextPlaybackOption.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#f5c451]/20 border border-[#f5c451]/45 text-[#fde68a] hover:bg-[#f5c451]/30 transition-colors"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Tentar {nextPlaybackOption.label}
              </button>
            )}
            {parsed.source === 'gdrive' && (
              <a
                href={activeFolderVideo ? activeFolderVideo.viewUrl : parsed.normalizedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/[0.06] border border-white/15 text-[#cbd9ec] hover:bg-white/[0.14] hover:text-white transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Abrir no Drive
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (!parsed.isValid) {
    return (
      <div className="space-y-3">
        {audioSwitcher && <div className="flex flex-wrap items-center gap-2">{audioSwitcher}</div>}
        {optionSwitcher}
        <div className="glass-panel rounded-3xl p-8 sm:p-12 text-center">
          <AlertTriangle className="w-10 h-10 text-[#e879a9] mx-auto mb-4" aria-hidden="true" />
          <h2 className="font-serif text-2xl text-[#f4f7fb]">Link de vídeo inválido</h2>
          <p className="mt-2 text-sm text-[#9db0cb] max-w-md mx-auto leading-relaxed">
            {parsed.errorMessage ||
              'O endereço configurado para este filme ou episódio não pôde ser reproduzido.'}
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
    const isGooglePhotosShare = parsed.provider === 'google_photos';
    return (
      <div className="space-y-3">
        {audioSwitcher && <div className="flex flex-wrap items-center gap-2">{audioSwitcher}</div>}
        {optionSwitcher}
        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="aspect-video w-full relative flex flex-col items-center justify-center p-8 text-center">
            <ExternalLink className="w-10 h-10 text-[#60a5fa] mb-4" aria-hidden="true" />
            <h2 className="font-serif text-2xl sm:text-3xl text-[#f4f7fb]">
              {isGooglePhotosShare ? 'Vídeo no Google Fotos' : 'Reprodução externa disponível'}
            </h2>
            <p className="mt-2 text-sm text-[#9db0cb] max-w-md leading-relaxed">
              {isGooglePhotosShare
                ? 'O Google Fotos não permite incorporar links de compartilhamento dentro de outros sites. Toque abaixo para abrir o vídeo direto no Google Fotos — ou troque para outra opção acima.'
                : 'O serviço onde este filme ou episódio está hospedado não permite incorporação direta. Use o botão abaixo para assistir com segurança em nova aba.'}
            </p>
            <a
              href={parsed.normalizedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_10px_28px_-10px_rgba(56,189,248,0.5)] hover:bg-white transition-all"
            >
              {isGooglePhotosShare ? 'Abrir no Google Fotos' : 'Assistir'}
              {activePlaybackOption && playbackOptions.length > 1
                ? ` (${activePlaybackOption.label})`
                : activeOption
                ? ` (${activeOption.label})`
                : ''}
              {!isGooglePhotosShare ? ' no link externo' : ''}
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (parsed.isFolder && parsed.driveFileId && folderLoading) {
    return (
      <div className="space-y-3">
        {audioSwitcher && <div className="flex flex-wrap items-center gap-2">{audioSwitcher}</div>}
        {optionSwitcher}
        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="relative aspect-video w-full">
            {loadingBackdrop('Buscando episódios...')}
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
        {audioSwitcher && <div className="flex flex-wrap items-center gap-2">{audioSwitcher}</div>}
        {optionSwitcher}

        {driveBlocked && (
          <div
            role="alert"
            className="rounded-2xl border border-[#e879a9]/35 bg-[#1e121c]/80 backdrop-blur-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#e879a9] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-medium text-[#f4f7fb]">Aviso de reprodução</p>
                <p className="text-[#cddbed] mt-0.5 leading-relaxed">{driveStatus.message}</p>
              </div>
            </div>
            {nextPlaybackOption && (
              <button
                type="button"
                onClick={() => handleSelectOption(nextPlaybackOption.id)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#f5c451] text-[#050811] hover:bg-[#fde68a] transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Ir para {nextPlaybackOption.label}
              </button>
            )}
          </div>
        )}

        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="bg-[#09152b]/90 border-b border-sky-200/15 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#f4f7fb] min-w-0">
              <Folder className="w-4 h-4 text-[#38bdf8] shrink-0" aria-hidden="true" />
              <span className="truncate">
                Episódios disponíveis{activeOption ? ` · ${activeOption.label}` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeFolderVideo && (
                <button
                  type="button"
                  onClick={() => {
                    setIframeLoaded(false);
                    setLoadSlow(false);
                    setShowRawFolder(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#3b82f6] text-white hover:bg-[#2563eb] transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Voltar ao player
                </button>
              )}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#061024]/80 border border-sky-200/15">
                <button
                  type="button"
                  onClick={() => setFolderView('list')}
                  aria-label="Visualizar em lista"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    folderView === 'list'
                      ? 'bg-[#3b82f6] text-white'
                      : 'text-[#9db0cb] hover:text-white'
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
                    folderView === 'grid'
                      ? 'bg-[#3b82f6] text-white'
                      : 'text-[#9db0cb] hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  Grade
                </button>
              </div>
            </div>
          </div>

          <div className="relative h-[460px] sm:h-[520px] w-full bg-white">
            {!iframeLoaded && loadingBackdrop('Carregando episódios...')}
            <iframe
              key={`${clip.id}-${activeOption?.id ?? 'default'}-folder-${folderView}-${reloadKey}`}
              src={folderEmbedUrl}
              title={`Lista de episódios: ${clip.title}${activeOption ? ` (${activeOption.label})` : ''}`}
              sandbox="allow-scripts allow-same-origin"
              onLoad={() => setIframeLoaded(true)}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        </div>

        <p className="text-xs text-[#9db0cb] leading-relaxed px-1">
          Toque em um episódio acima para assistir.
        </p>
      </div>
    );
  }

  const effectiveEmbedUrl = activeFolderVideo ? activeFolderVideo.embedUrl : parsed.embedUrl;

  const nowPlayingLabel = activeFolderVideo
    ? activeFolderVideo.displayName
    : episodeNav?.label || clip.title;

  const nowPlayingSource = activeFolderVideo
    ? activeFolderVideo.folderName?.trim() || activeOption?.label || 'Player'
    : activeOption?.label || (parsed.source === 'gdrive' ? 'Player' : parsed.source);

  const hasTopDeckTabs = Boolean(audioSwitcher || optionSwitcher || folderGroupSwitcher);

  const playerCore = (
    <div className="space-y-3">
      {/* Unified top control deck (only when audio/option/player tabs exist) */}
      {hasTopDeckTabs && (
        <div className="space-y-2.5">
          {(audioSwitcher || folderGroupSwitcher || counterText) && (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {audioSwitcher}
                {folderGroupSwitcher}
              </div>
              {counterText && (
                <div className="flex items-center gap-2 text-xs text-[#9db0cb] tabular-nums px-1">
                  <span className="truncate max-w-[180px] sm:max-w-[260px] text-[#cbd9ec] font-medium">
                    {nowPlayingLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">{counterText}</span>
                </div>
              )}
            </div>
          )}
          {optionSwitcher}
        </div>
      )}

      {driveBlocked && (
        <div
          role="alert"
          className="rounded-2xl border border-[#e879a9]/35 bg-[#1e121c]/85 backdrop-blur-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#e879a9] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-medium text-[#f4f7fb]">Aviso de reprodução</p>
              <p className="text-[#cddbed] mt-0.5 leading-relaxed">{driveStatus.message}</p>
            </div>
          </div>
          {nextPlaybackOption && (
            <button
              type="button"
              onClick={() => handleSelectOption(nextPlaybackOption.id)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#f5c451] text-[#050811] hover:bg-[#fde68a] transition-colors whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              Ir para {nextPlaybackOption.label}
            </button>
          )}
        </div>
      )}

      {/* Cinema stage wrapper with subtle poster halo */}
      <div className={isExpanded ? 'relative' : 'relative z-[35]'}>
        {posterUrl && !isExpanded && (
          <div
            aria-hidden="true"
            className={`hidden sm:block [@media(orientation:landscape)_and_(max-height:560px)]:hidden pointer-events-none absolute inset-x-0 -inset-y-6 rounded-[40px] overflow-hidden -z-10 transition-opacity duration-500 ${
              theaterMode ? 'opacity-55' : 'opacity-30'
            }`}
          >
            <img
              src={posterUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover blur-[56px] scale-110"
            />
          </div>
        )}

        <div
          ref={containerRef}
          className={
            mobileExpanded
              ? 'fixed inset-0 z-[70] flex flex-col w-screen h-[100dvh] bg-black overflow-hidden'
              : isFullscreen
              ? 'relative flex flex-col w-full h-full bg-black overflow-hidden'
              : stageOpen
              ? 'player-stage-shell player-stage-open relative -mx-3 sm:mx-0 [@media(orientation:landscape)_and_(max-height:560px)]:-mx-3 sm:[@media(orientation:landscape)_and_(max-height:560px)]:-mx-6 scroll-mt-4 rounded-none sm:rounded-2xl [@media(orientation:landscape)_and_(max-height:560px)]:rounded-none overflow-hidden border-y sm:border [@media(orientation:landscape)_and_(max-height:560px)]:border-x-0 border-white/15 bg-black shadow-[0_36px_110px_-14px_rgba(0,0,0,0.98)]'
              : `player-stage-shell relative -mx-3 sm:mx-0 [@media(orientation:landscape)_and_(max-height:560px)]:-mx-3 sm:[@media(orientation:landscape)_and_(max-height:560px)]:-mx-6 scroll-mt-2 rounded-none sm:rounded-2xl [@media(orientation:landscape)_and_(max-height:560px)]:rounded-none overflow-hidden border-y sm:border [@media(orientation:landscape)_and_(max-height:560px)]:border-x-0 ${
                  theaterMode
                    ? 'border-sky-300/35 bg-black shadow-[0_32px_90px_-16px_rgba(2,6,23,0.95)]'
                    : 'border-sky-200/20 bg-black shadow-[0_28px_72px_-20px_rgba(2,6,23,0.9)]'
                }`
          }
        >
          {/* Video canvas (smoothly opens into a roomy horizontal black stage on play — not fullscreen, just tall enough so every control fits inside) */}
          <div
            className={
              isExpanded
                ? 'relative flex-1 min-h-0 w-full h-full bg-black'
                : stageOpen
                ? 'player-stage-canvas relative w-full bg-black py-2 sm:py-4 sm:px-6 md:px-10 [@media(orientation:landscape)_and_(max-height:560px)]:py-0 [@media(orientation:landscape)_and_(max-height:560px)]:px-0'
                : 'player-stage-canvas relative w-full bg-black'
            }
          >
            <div
              className={
                isExpanded
                  ? 'relative w-full h-full bg-black'
                  : stageOpen
                  ? 'relative w-full h-[clamp(345px,82vw,470px)] sm:h-auto sm:aspect-video sm:max-w-[1220px] sm:mx-auto sm:min-h-[420px] sm:max-h-[80vh] [@media(orientation:landscape)_and_(max-height:560px)]:aspect-auto [@media(orientation:landscape)_and_(max-height:560px)]:h-[calc(100dvh-46px)] [@media(orientation:landscape)_and_(max-height:560px)]:min-h-[280px] [@media(orientation:landscape)_and_(max-height:560px)]:max-h-[calc(100dvh-46px)] [@media(orientation:landscape)_and_(max-height:560px)]:max-w-none bg-black overflow-hidden'
                  : 'relative aspect-video min-h-[248px] sm:min-h-0 [@media(orientation:landscape)_and_(max-height:560px)]:aspect-auto [@media(orientation:landscape)_and_(max-height:560px)]:h-[calc(100dvh-48px)] [@media(orientation:landscape)_and_(max-height:560px)]:min-h-[220px] [@media(orientation:landscape)_and_(max-height:560px)]:max-h-[calc(100dvh-48px)] w-full bg-black'
              }
            >
              {!iframeLoaded && !directVideoError &&
                loadingBackdrop(
                  checkingDrive
                    ? 'Preparando vídeo...'
                    : activeFolderVideo
                    ? `Carregando ${activeFolderVideo.displayName}...`
                    : 'Carregando player...'
                )}

              {parsed.isDirectVideo ? (
                directVideoError ? (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#060f20] px-6 text-center gap-3">
                    <AlertTriangle className="w-9 h-9 text-[#e879a9]" aria-hidden="true" />
                    <p className="text-sm font-medium text-[#f4f7fb]">
                      Não foi possível reproduzir este link direto
                    </p>
                    <p className="text-xs text-[#9db0cb] max-w-md leading-relaxed">
                      {parsed.provider === 'google_photos'
                        ? 'Links diretos do Google Fotos podem expirar após algumas horas. Tente outra opção ou abra o link externo.'
                        : 'O arquivo de vídeo não pôde ser carregado agora. Tente recarregar ou trocar para outra opção.'}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleReload}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/10 border border-white/20 text-[#f4f7fb] hover:bg-white/20 transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        Recarregar
                      </button>
                      {nextPlaybackOption && (
                        <button
                          type="button"
                          onClick={() => handleSelectOption(nextPlaybackOption.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#f5c451] text-[#050811] hover:bg-[#fde68a] transition-colors"
                        >
                          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                          Ir para {nextPlaybackOption.label}
                        </button>
                      )}
                      <a
                        href={parsed.normalizedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/[0.06] border border-white/15 text-[#cbd9ec] hover:bg-white/[0.14] hover:text-white transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Abrir link
                      </a>
                    </div>
                  </div>
                ) : (
                  <video
                    key={`${clip.id}-${activeOption?.id ?? 'default'}-${activePlaybackOption?.id ?? 'primary'}-video-${reloadKey}`}
                    src={effectiveEmbedUrl}
                    controls
                    playsInline
                    preload="metadata"
                    poster={posterUrl && !warningBlur ? posterUrl : undefined}
                    onLoadedMetadata={() => setIframeLoaded(true)}
                    onCanPlay={() => setIframeLoaded(true)}
                    onError={() => {
                      setIframeLoaded(true);
                      setDirectVideoError(true);
                    }}
                    className="w-full h-full bg-black object-contain"
                  />
                )
              ) : (
                <iframe
                  ref={iframeRef}
                  key={`${clip.id}-${activeOption?.id ?? 'default'}-${activePlaybackOption?.id ?? 'primary'}-${activeFolderVideo?.id ?? 'direct'}-${reloadKey}`}
                  src={effectiveEmbedUrl}
                  title={`Player de vídeo: ${clip.title}${activeOption ? ` (${activeOption.label})` : ''}${activePlaybackOption && playbackOptions.length > 1 ? ` — ${activePlaybackOption.label}` : ''}${activeFolderVideo ? ` — ${activeFolderVideo.displayName}` : ''}`}
                  allow={iframeConfig.allow}
                  {...(iframeConfig.sandbox ? { sandbox: iframeConfig.sandbox } : {})}
                  referrerPolicy={iframeConfig.referrerPolicy}
                  onLoad={() => setIframeLoaded(true)}
                  className="w-full h-full border-0"
                />
              )}
            </div>
          </div>

          {/* Non-overlapping exit strip only when using CSS mobileExpanded fallback (native fullscreen has zero buttons over the movie) */}
          {mobileExpanded && !isFullscreen && (
            <div className="shrink-0 bg-black border-t border-white/10 px-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 min-w-0">
                {showEpisodeNavButtons && (
                  <>
                    <button
                      type="button"
                      onClick={handleGoPrev}
                      disabled={!canGoPrev}
                      aria-label="Episódio anterior"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-[#cbd9ec] hover:bg-white/10 disabled:opacity-35 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleGoNext}
                      disabled={!canGoNext}
                      aria-label="Próximo episódio"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-[#cbd9ec] hover:bg-white/10 disabled:opacity-35 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleReload}
                  aria-label="Recarregar player"
                  className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-[#cbd9ec] hover:bg-white/10 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label="Sair da tela cheia"
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-medium text-[#cbd9ec] hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          )}

          {/* Subtle spectrum hairline below video canvas (hidden when expanded) */}
          {!isExpanded && (
            <div className="h-[2px] w-full spectrum-rule opacity-65" aria-hidden="true" />
          )}

          {/* Overflow-proof integrated control bar (hidden in true fullscreen; wraps safely on narrow screens so no button ever leaves the box) */}
          {!isExpanded && (
            <div className="bg-[#081226]/95 w-full max-w-full min-h-[44px] flex flex-wrap sm:flex-nowrap [@media(orientation:landscape)_and_(max-height:560px)]:flex-nowrap items-center justify-between gap-x-2 gap-y-1.5 px-3 sm:px-5 py-2 [@media(orientation:landscape)_and_(max-height:560px)]:py-1.5">
              {/* Left: Now playing metadata (unboxed, safely truncated) */}
              <div className="min-w-0 flex-1 overflow-hidden flex items-center gap-2 text-xs text-[#9db0cb]">
                <Play
                  className="w-3.5 h-3.5 text-[#38bdf8] fill-[#38bdf8] shrink-0"
                  aria-hidden="true"
                />
                <span className="text-[#f4f7fb] font-medium truncate">{nowPlayingLabel}</span>
                <span aria-hidden="true" className="text-white/25 shrink-0 hidden xs:inline sm:inline">
                  ·
                </span>
                <span className="whitespace-nowrap shrink-0 text-[#9db0cb] hidden xs:inline sm:inline">
                  {nowPlayingSource}
                </span>
                {!hasTopDeckTabs && counterText && (
                  <>
                    <span aria-hidden="true" className="text-white/25 shrink-0 hidden md:inline">
                      ·
                    </span>
                    <span className="whitespace-nowrap shrink-0 tabular-nums text-[#7e92b0] hidden md:inline">
                      {counterText}
                    </span>
                  </>
                )}
              </div>

              {/* Right: Real working controls (guaranteed inside container bounds) */}
              <div className="flex items-center justify-end gap-1 sm:gap-1.5 shrink-0 max-w-full">
                {nextPlaybackOption && (
                  <button
                    type="button"
                    onClick={() => handleSelectOption(nextPlaybackOption.id)}
                    title={`Trocar para ${nextPlaybackOption.label}`}
                    aria-label={`Trocar para ${nextPlaybackOption.label}`}
                    className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold bg-[#f5c451]/20 border border-[#f5c451]/45 text-[#fde68a] hover:bg-[#f5c451] hover:text-[#050811] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a]"
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Trocar · {nextPlaybackOption.label}</span>
                  </button>
                )}
                {showEpisodeNavButtons && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleGoPrev}
                      disabled={!canGoPrev}
                      title={
                        episodeNav?.prevLabel
                          ? `Anterior: ${episodeNav.prevLabel} ([)`
                          : 'Episódio anterior ([)'
                      }
                      aria-label="Episódio anterior"
                      className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg text-xs font-medium border border-white/12 bg-white/[0.04] text-[#e2ebf7] hover:bg-white/[0.1] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="hidden sm:inline">Anterior</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleGoNext}
                      disabled={!canGoNext}
                      title={
                        episodeNav?.nextLabel
                          ? `Próximo: ${episodeNav.nextLabel} (])`
                          : 'Próximo episódio (])'
                      }
                      aria-label="Próximo episódio"
                      className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg text-xs font-semibold border border-[#38bdf8]/40 bg-[#3b82f6]/20 text-white hover:bg-[#3b82f6]/35 disabled:opacity-35 disabled:border-white/12 disabled:bg-white/[0.04] disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                    >
                      <span>Próximo</span>
                      <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {activeFolderVideo && (
                  <button
                    type="button"
                    onClick={() => {
                      setIframeLoaded(false);
                      setLoadSlow(false);
                      setShowRawFolder(true);
                    }}
                    title="Abrir lista de episódios"
                    aria-label="Abrir lista de episódios"
                    className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-[#9db0cb] hover:text-white hover:bg-white/[0.08] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                  >
                    <Folder className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleReload}
                  title="Recarregar player"
                  aria-label="Recarregar player"
                  className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-[#9db0cb] hover:text-white hover:bg-white/[0.08] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                </button>

                {stageOpen && (
                  <button
                    type="button"
                    onClick={() => setStageOpen(false)}
                    title="Recolher palco"
                    aria-label="Recolher palco"
                    className="inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg text-[11px] font-medium text-[#cbd9ec] bg-white/[0.08] hover:bg-white/[0.14] hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                  >
                    <Shrink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Recolher</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTheaterMode((prev) => !prev)}
                  aria-pressed={theaterMode}
                  title={theaterMode ? 'Sair do modo cinema (C)' : 'Modo cinema (C)'}
                  aria-label={theaterMode ? 'Sair do modo cinema' : 'Modo cinema'}
                  className={`hidden sm:inline-flex [@media(orientation:landscape)_and_(max-height:560px)]:hidden items-center justify-center h-8 w-8 rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                    theaterMode
                      ? 'bg-[#3b82f6]/25 text-[#7dd3fc] hover:bg-[#3b82f6]/35'
                      : 'text-[#9db0cb] hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <RectangleHorizontal className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title="Tela cheia (F)"
                  aria-label="Tela cheia"
                  className="inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg text-[#cbd9ec] hover:text-white hover:bg-white/[0.1] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                >
                  <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[11px] font-medium">Expandir</span>
                </button>
              </div>
            </div>
          )}

          {/* Drive folder episodes selector (hidden in fullscreen so video fills 100% of screen) */}
          {!isExpanded && activeFolderVideo && visibleFolderVideos.length > 1 && (
            <div className="bg-[#060f22]/90 border-t border-sky-200/12 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#9db0cb]">
                  <span className="font-medium text-[#f4f7fb]">
                    {hasMultipleFolderGroups && activeFolderVideo.folderName
                      ? `Episódios · ${activeFolderVideo.folderName}`
                      : singleSharedFolderName
                      ? `Episódios · ${singleSharedFolderName}`
                      : 'Episódios disponíveis'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{visibleFolderVideos.length}</span>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#050b18] border border-sky-200/12">
                  <button
                    type="button"
                    onClick={() => setFolderEpisodesLayout('grid')}
                    aria-label="Grade de episódios"
                    className={`p-1.5 rounded-md transition-colors ${
                      folderEpisodesLayout === 'grid'
                        ? 'bg-[#3b82f6] text-white'
                        : 'text-[#9db0cb] hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFolderEpisodesLayout('list')}
                    aria-label="Lista de episódios"
                    className={`p-1.5 rounded-md transition-colors ${
                      folderEpisodesLayout === 'list'
                        ? 'bg-[#3b82f6] text-white'
                        : 'text-[#9db0cb] hover:text-white'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                className={
                  folderEpisodesLayout === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2'
                    : 'flex flex-col gap-1.5'
                }
              >
                {visibleFolderVideos.map((video, index) => {
                  const isSelected = activeFolderVideo.id === video.id;
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => {
                        if (!isSelected) {
                          setIframeLoaded(false);
                          setLoadSlow(false);
                          setActiveFolderVideoId(video.id);
                        }
                      }}
                      className={`text-left rounded-xl p-2.5 sm:p-3 flex items-center gap-3 border transition-all min-w-0 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                        isSelected
                          ? 'bg-[#3b82f6]/18 border-[#38bdf8]/55 shadow-[0_8px_24px_-14px_rgba(56,189,248,0.6)]'
                          : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.07] hover:border-sky-200/25'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs font-mono tabular-nums transition-colors ${
                          isSelected
                            ? 'bg-[#3b82f6] text-white'
                            : 'bg-white/[0.06] text-[#7dd3fc]'
                        }`}
                      >
                        {isSelected ? (
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        ) : (
                          String(index + 1).padStart(2, '0')
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        {!hasMultipleFolderGroups && !singleSharedFolderName && video.folderName && (
                          <span className="block text-[11px] text-[#7dd3fc] truncate">
                            {video.folderName}
                          </span>
                        )}
                        <span className="block text-sm font-medium text-[#f4f7fb] truncate">
                          {video.displayName}
                        </span>
                      </span>
                      {isSelected && (
                        <span className="text-[11px] font-medium text-[#7dd3fc] shrink-0">
                          Agora
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quiet contextual footer with optional collapsible tips */}
      {parsed.source === 'gdrive' && (
        <div className="px-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[#8fa4c2]">
            <p className="leading-relaxed">
              Não abriu ou travou?{' '}
              <button
                type="button"
                onClick={handleReload}
                className="text-[#cbd9ec] underline underline-offset-4 hover:text-white transition-colors"
              >
                Recarregar player
              </button>
              {' · '}
              <a
                href={activeFolderVideo ? activeFolderVideo.viewUrl : parsed.normalizedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#cbd9ec] underline underline-offset-4 hover:text-white transition-colors inline-flex items-center gap-1"
              >
                Abrir no Drive
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </p>

            <button
              type="button"
              onClick={() => setShowTips((prev) => !prev)}
              aria-expanded={showTips}
              className="inline-flex items-center gap-1 text-[#9db0cb] hover:text-white transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              {showTips ? 'Ocultar dicas' : 'Dicas'}
            </button>
          </div>

          {showTips && (
            <div className="rounded-2xl border border-sky-200/15 bg-[#081326]/80 px-4 py-3 text-xs text-[#cbd9ec] grid grid-cols-1 sm:grid-cols-3 gap-3 leading-relaxed">
              <div>
                <p className="font-medium text-[#f4f7fb] mb-0.5">No celular</p>
                <p className="text-[#9db0cb]">
                  Se a tela cheia do player travar ou não girar, use o botão <strong className="text-[#cbd9ec]">Expandir</strong> na barra logo abaixo do vídeo.
                </p>
              </div>
              <div>
                <p className="font-medium text-[#f4f7fb] mb-0.5">Se demorar a carregar</p>
                <p className="text-[#9db0cb]">
                  Caso trave na bolinha de carregamento, toque em <strong className="text-[#cbd9ec]">Mostrar player</strong> ou <strong className="text-[#cbd9ec]">Recarregar</strong>.
                </p>
              </div>
              <div>
                <p className="font-medium text-[#f4f7fb] mb-0.5">Qualidade e legendas</p>
                <p className="text-[#9db0cb]">
                  Ajuste resolução, volume e velocidade direto na engrenagem dentro do vídeo.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (theaterMode) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Modo cinema: ${clip.title}`}
        className="fixed inset-0 z-50 bg-[#02050c]/96 backdrop-blur-md overflow-y-auto px-3 sm:px-6 py-4 sm:py-6"
      >
        <div className="w-full max-w-[1220px] mx-auto space-y-3 pb-6">
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="min-w-0">
              <p className="font-serif text-lg sm:text-xl text-[#f4f7fb] truncate">{clip.title}</p>
            </div>
            <button
              type="button"
              onClick={() => setTheaterMode(false)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-medium border border-white/15 bg-white/[0.06] text-[#f4f7fb] hover:bg-white/[0.14] transition-colors shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              Sair do modo cinema
            </button>
          </div>
          {playerCore}
        </div>
      </div>
    );
  }

  return playerCore;
}

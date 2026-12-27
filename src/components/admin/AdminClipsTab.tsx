import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FolderSync,
  Languages,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { getClipPath } from '../../utils/clipSlug';
import {
  checkDriveLinkPermission,
  ClipInput,
  createClip,
  deleteClip,
  extractDriveFolderViaServer,
  fetchClipById,
  formatFirestoreWriteError,
  resetStaticDriveFolderCache,
  syncOriginalTitlesToFirestore,
  updateClip,
} from '../../services/catalogService';
import { ClipItem, DriveCheckResult, DriveFolderEntry, EndingType, ProductionType } from '../../types';
import { ENDING_TYPE_LABELS } from '../../utils/advancedFilters';
import { resolvePrimaryVideoUrl } from '../../utils/audioOptions';
import {
  CONTENT_WARNING_OPTIONS,
  ContentWarningType,
  getContentWarningBadge,
  hasContentWarning,
} from '../../utils/contentWarning';
import {
  buildConvertedClipInput,
  clipHasDriveFolders,
  collectClipFolderIds,
} from '../../utils/driveToEpisodes';
import {
  fetchOriginalTitleOnline,
  shouldShowSeparateOriginalTitle,
} from '../../utils/originalTitles';
import { hasStaleTopLevelSingleLink } from '../../utils/seriesSeasons';
import { parseVideoLink } from '../../utils/videoParser';
import { BackupLinksEditor } from './BackupLinksEditor';
import { PosterUploadField } from './PosterUploadField';
import { SeriesEpisodesEditor } from './SeriesEpisodesEditor';

const EMPTY_FORM: ClipInput = {
  title: '',
  originalTitle: '',
  productionType: 'filme',
  seasonEpisode: '',
  videoUrl: '',
  videoUrlSubtitled: '',
  videoUrlDubbed: '',
  backupLinks: [],
  episodes: [],
  posterUrl: '',
  description: '',
  characters: '',
  categoryIds: ['filmes-lgbtqiapn'],
  representation: '',
  year: '',
  duration: '',
  curatorNote: '',
  country: '',
  endingType: 'none',
  isUpcoming: false,
  releaseDate: '',
  isFeatured: false,
  isDemo: false,
  contentWarning: 'none',
  contentWarningNote: '',
};

interface AdminClipsTabProps {
  initialEditId?: string | null;
}

export function AdminClipsTab({ initialEditId }: AdminClipsTabProps = {}) {
  const { clips, categories, user, refreshCatalog } = useCatalog();
  const [form, setForm] = useState<ClipInput>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [checkingSlot, setCheckingSlot] = useState<'subtitled' | 'dubbed' | null>(null);
  const [driveChecks, setDriveChecks] = useState<{
    subtitled: DriveCheckResult | null;
    dubbed: DriveCheckResult | null;
  }>({ subtitled: null, dubbed: null });
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pullingFormFolders, setPullingFormFolders] = useState(false);
  const [batchConverting, setBatchConverting] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [batchFeedback, setBatchFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [fetchingOriginalTitle, setFetchingOriginalTitle] = useState(false);
  const [originalTitleFeedback, setOriginalTitleFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [syncingOriginalTitles, setSyncingOriginalTitles] = useState(false);
  const [syncOriginalProgress, setSyncOriginalProgress] = useState<string | null>(null);
  const [syncOriginalFeedback, setSyncOriginalFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const loadedEditRef = useRef<string | null>(null);

  const subUrl = form.videoUrlSubtitled || '';
  const dubUrl = form.videoUrlDubbed || '';
  const parsedSub = useMemo(() => (subUrl.trim() ? parseVideoLink(subUrl) : null), [subUrl]);
  const parsedDub = useMemo(() => (dubUrl.trim() ? parseVideoLink(dubUrl) : null), [dubUrl]);
  const formHasFolders = useMemo(() => clipHasDriveFolders(form), [form]);
  const folderClips = useMemo(() => clips.filter((clip) => clipHasDriveFolders(clip)), [clips]);

  const toggleCategory = (slug: string) => {
    setForm((prev) => {
      const exists = prev.categoryIds.includes(slug);
      if (exists) {
        return { ...prev, categoryIds: prev.categoryIds.filter((s) => s !== slug) };
      }
      if (prev.categoryIds.length >= 10) return prev;
      return { ...prev, categoryIds: [...prev.categoryIds, slug] };
    });
  };

  const handleCheckDrive = async (slot: 'subtitled' | 'dubbed') => {
    const targetUrl = slot === 'subtitled' ? subUrl : dubUrl;
    setFeedback(null);
    setDriveChecks((prev) => ({ ...prev, [slot]: null }));
    if (!targetUrl.trim()) {
      setFeedback({ type: 'error', text: 'Cole o link do Google Drive antes de verificar.' });
      return;
    }
    setCheckingSlot(slot);
    try {
      const result = await checkDriveLinkPermission(targetUrl);
      setDriveChecks((prev) => ({ ...prev, [slot]: result }));
    } catch {
      setFeedback({ type: 'error', text: 'Não foi possível verificar o link do Google Drive.' });
    } finally {
      setCheckingSlot(null);
    }
  };

  const handleEdit = (clip: ClipItem) => {
    setEditingId(clip.id);
    setDriveChecks({ subtitled: null, dubbed: null });
    setFeedback(null);
    setOriginalTitleFeedback(null);
    const hasSplitLinks = Boolean(clip.videoUrlSubtitled?.trim() || clip.videoUrlDubbed?.trim());
    setForm({
      title: clip.title,
      originalTitle: clip.originalTitle || '',
      productionType: clip.productionType,
      seasonEpisode: clip.seasonEpisode,
      videoUrl: clip.videoUrl,
      videoUrlSubtitled: hasSplitLinks ? clip.videoUrlSubtitled || '' : clip.videoUrl,
      videoUrlDubbed: hasSplitLinks ? clip.videoUrlDubbed || '' : '',
      backupLinks: Array.isArray(clip.backupLinks) ? clip.backupLinks : [],
      episodes: Array.isArray(clip.episodes) ? clip.episodes : [],
      posterUrl: clip.posterUrl,
      description: clip.description,
      characters: clip.characters,
      categoryIds: clip.categoryIds,
      representation: clip.representation,
      year: clip.year,
      duration: clip.duration,
      curatorNote: clip.curatorNote,
      country: clip.country || '',
      endingType: clip.endingType || 'none',
      isUpcoming: Boolean(clip.isUpcoming),
      releaseDate: clip.releaseDate || '',
      isFeatured: clip.isFeatured,
      isDemo: clip.isDemo,
      contentWarning: clip.contentWarning || 'none',
      contentWarningNote: clip.contentWarningNote || '',
    });
    if (!clip.posterUrl) {
      fetchClipById(clip.id).then((fresh) => {
        if (fresh?.posterUrl) {
          setForm((prev) => (prev.posterUrl ? prev : { ...prev, posterUrl: fresh.posterUrl }));
        }
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!initialEditId || loadedEditRef.current === initialEditId) return;
    const match = clips.find((c) => c.id === initialEditId);
    if (match) {
      loadedEditRef.current = initialEditId;
      handleEdit(match);
    }
  }, [initialEditId, clips]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDriveChecks({ subtitled: null, dubbed: null });
    setOriginalTitleFeedback(null);
  };

  const handleFetchOriginalTitle = async () => {
    setOriginalTitleFeedback(null);
    setFetchingOriginalTitle(true);
    try {
      const res = await fetchOriginalTitleOnline({
        title: form.title,
        year: form.year,
        productionType: form.productionType,
        id: editingId || undefined,
      });
      if (res.status === 'found' && res.originalTitle) {
        setForm((prev) => ({ ...prev, originalTitle: res.originalTitle }));
        setOriginalTitleFeedback({ type: 'success', text: res.message });
      } else {
        setOriginalTitleFeedback({ type: 'error', text: res.message });
      }
    } catch {
      setOriginalTitleFeedback({
        type: 'error',
        text: 'Não foi possível buscar o título original agora. Você pode digitar manualmente.',
      });
    } finally {
      setFetchingOriginalTitle(false);
    }
  };

  const handleSyncOriginalTitles = async () => {
    if (clips.length === 0 || syncingOriginalTitles) return;
    setSyncingOriginalTitles(true);
    setSyncOriginalFeedback(null);
    setSyncOriginalProgress('Preparando títulos originais...');
    try {
      const res = await syncOriginalTitlesToFirestore(clips, (current, total, title) => {
        setSyncOriginalProgress(`Salvando ${current}/${total}: ${title}`);
      });
      await refreshCatalog();
      if (res.failed === 0) {
        setSyncOriginalFeedback({
          type: 'success',
          text: `${res.updated} título(s) original(is) salvo(s) no banco de dados.`,
        });
      } else {
        setSyncOriginalFeedback({
          type: res.updated > 0 ? 'success' : 'error',
          text: `${res.updated} salvo(s) · ${res.failed} falha(s). ${res.errorSample || 'Confira se as regras atualizadas já foram publicadas no Firebase Console.'}`,
        });
      }
    } catch {
      setSyncOriginalFeedback({
        type: 'error',
        text: 'Não foi possível salvar os títulos originais no banco agora.',
      });
    } finally {
      setSyncingOriginalTitles(false);
      setSyncOriginalProgress(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!user) {
      setFeedback({ type: 'error', text: 'Faça login como administrador para salvar.' });
      return;
    }
    if (!form.title.trim()) {
      setFeedback({ type: 'error', text: 'Informe o título do filme ou série.' });
      return;
    }
    const validEpisodes = (form.episodes || []).filter((ep) =>
      Boolean(ep.videoUrlSubtitled?.trim() || ep.videoUrlDubbed?.trim())
    );
    if (!subUrl.trim() && !dubUrl.trim() && validEpisodes.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Preencha pelo menos um link (Legendado, Dublado, pasta do Drive ou um episódio abaixo).',
      });
      return;
    }
    if (parsedSub && !parsedSub.isValid) {
      setFeedback({
        type: 'error',
        text: `Link Legendado inválido: ${parsedSub.errorMessage || 'verifique o endereço.'}`,
      });
      return;
    }
    if (parsedDub && !parsedDub.isValid) {
      setFeedback({
        type: 'error',
        text: `Link Dublado inválido: ${parsedDub.errorMessage || 'verifique o endereço.'}`,
      });
      return;
    }
    for (const ep of validEpisodes) {
      if (ep.videoUrlSubtitled?.trim() && !parseVideoLink(ep.videoUrlSubtitled).isValid) {
        setFeedback({
          type: 'error',
          text: `Link Legendado inválido em ${ep.season || 'episódio'} ${ep.episode || ''}.`,
        });
        return;
      }
      if (ep.videoUrlDubbed?.trim() && !parseVideoLink(ep.videoUrlDubbed).isValid) {
        setFeedback({
          type: 'error',
          text: `Link Dublado inválido em ${ep.season || 'episódio'} ${ep.episode || ''}.`,
        });
        return;
      }
    }
    const validBackups = (form.backupLinks || []).filter((item) => item.url.trim());
    for (let i = 0; i < validBackups.length; i += 1) {
      if (!parseVideoLink(validBackups[i].url).isValid) {
        setFeedback({
          type: 'error',
          text: `Confira o link da Opção ${i + 2}: use uma URL válida começando com https://`,
        });
        return;
      }
    }
    for (const ep of validEpisodes) {
      const epBackups = (ep.backupLinks || []).filter((item) => item.url.trim());
      for (const b of epBackups) {
        if (!parseVideoLink(b.url).isValid) {
          setFeedback({
            type: 'error',
            text: `Confira o link alternativo de ${ep.season || 'episódio'} ${ep.episode || ''}.`,
          });
          return;
        }
      }
    }
    if (!form.description.trim()) {
      setFeedback({ type: 'error', text: 'Escreva uma sinopse ou descrição para o título.' });
      return;
    }

    const isStaleTop =
      form.productionType === 'serie' &&
      validEpisodes.length > 0 &&
      hasStaleTopLevelSingleLink(validEpisodes, subUrl, dubUrl);
    const finalSubUrl = isStaleTop ? validEpisodes[0].videoUrlSubtitled?.trim() || '' : subUrl.trim();
    const finalDubUrl = isStaleTop ? validEpisodes[0].videoUrlDubbed?.trim() || '' : dubUrl.trim();
    const firstEpUrl =
      validEpisodes[0]?.videoUrlSubtitled?.trim() || validEpisodes[0]?.videoUrlDubbed?.trim() || '';
    const primaryUrl = resolvePrimaryVideoUrl(finalSubUrl, finalDubUrl, firstEpUrl);

    setSaving(true);
    try {
      const payload: ClipInput = {
        ...form,
        videoUrl: primaryUrl,
        videoUrlSubtitled: finalSubUrl,
        videoUrlDubbed: finalDubUrl,
        backupLinks: validBackups,
        episodes: form.productionType === 'serie' ? validEpisodes : [],
        isDemo: false,
      };
      if (editingId) {
        const existingClip = clips.find((c) => c.id === editingId) || null;
        await updateClip(editingId, payload, existingClip);
        setFeedback({ type: 'success', text: 'Título atualizado com sucesso.' });
      } else {
        await createClip(payload, user.uid);
        setFeedback({ type: 'success', text: 'Novo filme ou série publicado no Acervo Queer.' });
      }
      resetForm();
      await refreshCatalog();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatFirestoreWriteError(
          err,
          'Erro ao salvar no banco de dados. Confira as permissões e os campos preenchidos.'
        ),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (clipId: string) => {
    setFeedback(null);
    try {
      await deleteClip(clipId);
      setPendingDeleteId(null);
      setFeedback({ type: 'success', text: 'Título excluído com sucesso.' });
      await refreshCatalog();
    } catch {
      setFeedback({ type: 'error', text: 'Não foi possível excluir este título.' });
    }
  };

  const handlePullFormFolders = async () => {
    setFeedback(null);
    const folderIds = collectClipFolderIds(form);
    if (folderIds.length === 0) return;

    setPullingFormFolders(true);
    resetStaticDriveFolderCache();
    try {
      const folderMap = new Map<string, DriveFolderEntry[]>();
      for (const folderId of folderIds) {
        const outcome = await extractDriveFolderViaServer(folderId);
        if (outcome.status === 'unavailable') {
          setFeedback({
            type: 'error',
            text: 'Esta pasta nova ainda não foi indexada no site. Para o player escuro abrir imediatamente, cole o link direto do vídeo (ou adicione os episódios separados logo abaixo).',
          });
          return;
        }
        folderMap.set(folderId, outcome.result.videos || []);
      }

      const syntheticClip: ClipItem = {
        id: editingId || 'temp',
        title: form.title,
        productionType: form.productionType,
        seasonEpisode: form.seasonEpisode,
        videoUrl: form.videoUrl,
        videoSource: 'gdrive',
        videoUrlSubtitled: form.videoUrlSubtitled || '',
        videoUrlDubbed: form.videoUrlDubbed || '',
        episodes: form.episodes || [],
        driveFileId: '',
        posterUrl: form.posterUrl,
        description: form.description,
        characters: form.characters,
        categoryIds: form.categoryIds,
        representation: form.representation,
        year: form.year,
        duration: form.duration,
        curatorNote: form.curatorNote,
        embeddable: true,
        isFeatured: form.isFeatured,
        isDemo: form.isDemo,
        contentWarning: form.contentWarning || 'none',
        contentWarningNote: form.contentWarningNote || '',
        authorId: user?.uid || '',
        createdAtMs: 0,
        updatedAtMs: 0,
      };

      const conversion = buildConvertedClipInput(syntheticClip, folderMap);
      if (!conversion.changed) {
        const detail =
          conversion.warnings[0] ||
          'Nenhum vídeo pôde ser puxado automaticamente desta pasta. Confira se ela está pública (“Qualquer pessoa com o link”).';
        setFeedback({ type: 'error', text: detail });
        return;
      }

      setForm((prev) => ({
        ...prev,
        videoUrl: conversion.input.videoUrl,
        videoUrlSubtitled: conversion.input.videoUrlSubtitled,
        videoUrlDubbed: conversion.input.videoUrlDubbed,
        episodes: conversion.input.episodes,
      }));
      setDriveChecks({ subtitled: null, dubbed: null });

      const countLabel =
        form.productionType === 'serie'
          ? `${conversion.input.episodes.length} episódio(s)`
          : `${conversion.extractedCount} link(s) direto(s)`;
      const extraWarning = conversion.warnings[0] ? ` ${conversion.warnings[0]}` : '';
      setFeedback({
        type: 'success',
        text: `${countLabel} puxado(s) da pasta! Revise e clique em "${editingId ? 'Salvar alterações' : 'Publicar título'}".${extraWarning}`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Não foi possível ler os vídeos desta pasta agora. Cole os links diretos dos episódios logo abaixo.',
      });
    } finally {
      setPullingFormFolders(false);
    }
  };

  const handleBatchConvertFolders = async () => {
    if (folderClips.length === 0 || batchConverting) return;
    setBatchFeedback(null);
    setBatchConverting(true);
    setBatchProgress(`Preparando ${folderClips.length} título(s)...`);

    let convertedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;
    const skippedTitles: string[] = [];
    let errorSample: string | null = null;
    const sharedFolderCache = new Map<string, DriveFolderEntry[]>();

    resetStaticDriveFolderCache();

    try {
      for (let i = 0; i < folderClips.length; i += 1) {
        const clip = folderClips[i];
        setBatchProgress(`Convertendo ${i + 1}/${folderClips.length}: ${clip.title}`);

        const folderIds = collectClipFolderIds(clip);
        for (const folderId of folderIds) {
          if (sharedFolderCache.has(folderId)) continue;
          const outcome = await extractDriveFolderViaServer(folderId);
          if (outcome.status === 'unavailable') {
            sharedFolderCache.set(folderId, []);
            continue;
          }
          sharedFolderCache.set(folderId, outcome.result.videos || []);
        }

        const conversion = buildConvertedClipInput(clip, sharedFolderCache);
        if (!conversion.changed) {
          skippedCount += 1;
          skippedTitles.push(clip.title);
          continue;
        }

        try {
          if (!conversion.input.posterUrl) {
            const fresh = await fetchClipById(clip.id);
            if (fresh?.posterUrl) {
              conversion.input.posterUrl = fresh.posterUrl;
            }
          }
          await updateClip(clip.id, conversion.input, clip);
          convertedCount += 1;
        } catch (err) {
          failedCount += 1;
          if (!errorSample) {
            errorSample = `${clip.title}: ${formatFirestoreWriteError(
              err,
              'erro ao salvar no banco de dados.'
            )}`;
          }
        }
      }

      await refreshCatalog();

      const parts: string[] = [];
      if (convertedCount > 0) parts.push(`${convertedCount} título(s) convertido(s) para links diretos`);
      if (skippedCount > 0) {
        const names = skippedTitles.slice(0, 4).join(', ');
        parts.push(
          `${skippedCount} pasta(s) mantida(s)${names ? ` (${names}${skippedTitles.length > 4 ? '...' : ''})` : ''}`
        );
      }
      if (failedCount > 0) parts.push(`${failedCount} erro(s) ao salvar`);
      if (errorSample) parts.push(errorSample);

      setBatchFeedback({
        type: convertedCount > 0 && failedCount === 0 ? 'success' : 'error',
        text:
          parts.join(' · ') ||
          'Nenhum título precisou ser convertido.',
      });
    } catch (err) {
      setBatchFeedback({
        type: 'error',
        text: formatFirestoreWriteError(
          err,
          'Ocorreu um erro durante a conversão das pastas. Tente novamente.'
        ),
      });
    } finally {
      setBatchConverting(false);
      setBatchProgress(null);
    }
  };

  return (
    <div className="space-y-12">
      {/* Formulário */}
      <form
        onSubmit={handleSubmit}
        className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f0f5fc]">
              {editingId ? 'Editar filme ou série' : 'Adicionar filme ou série'}
            </h2>
            <p className="text-xs text-[#8fa4c2] mt-1">
              Cole o link compartilhável do Google Drive (configurado como “Qualquer pessoa com o link”).
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#8fa4c2] hover:text-white underline underline-offset-4"
            >
              Cancelar edição
            </button>
          )}
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-md border px-4 py-3 text-sm flex items-start gap-2.5 ${
              feedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
                : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="clip-title" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              1. Título do filme ou série *
            </label>
            <input
              id="clip-title"
              type="text"
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Ex.: Retrato de Uma Jovem em Chamas"
              className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
            />

            <div className="mt-3">
              <label
                htmlFor="clip-original-title"
                className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
              >
                Título original (opcional)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="clip-original-title"
                  type="text"
                  maxLength={160}
                  value={form.originalTitle || ''}
                  onChange={(e) => {
                    setForm({ ...form, originalTitle: e.target.value });
                    if (originalTitleFeedback) setOriginalTitleFeedback(null);
                  }}
                  placeholder="Ex.: Portrait de la jeune fille en feu"
                  className="flex-1 h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
                />
                <button
                  type="button"
                  onClick={handleFetchOriginalTitle}
                  disabled={fetchingOriginalTitle || !form.title.trim()}
                  className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-md border border-white/15 bg-white/[0.06] text-xs font-semibold text-[#e2ebf7] hover:bg-white/[0.12] hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {fetchingOriginalTitle ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Languages className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {fetchingOriginalTitle ? 'Buscando...' : 'Buscar original'}
                </button>
              </div>
              {originalTitleFeedback && (
                <p
                  role="status"
                  className={`mt-1.5 text-xs ${
                    originalTitleFeedback.type === 'success'
                      ? 'text-emerald-300'
                      : 'text-[#f5d0de]'
                  }`}
                >
                  {originalTitleFeedback.text}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="clip-type" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
                Tipo
              </label>
              <select
                id="clip-type"
                value={form.productionType}
                onChange={(e) =>
                  setForm({ ...form, productionType: e.target.value as ProductionType })
                }
                className="w-full h-11 px-3 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
              >
                <option value="filme">Filme</option>
                <option value="serie">Série</option>
              </select>
            </div>

            <div>
              <label htmlFor="clip-season" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
                7. Temporada / episódio
              </label>
              <input
                id="clip-season"
                type="text"
                maxLength={40}
                value={form.seasonEpisode}
                onChange={(e) => setForm({ ...form, seasonEpisode: e.target.value })}
                placeholder="Ex.: T01 · E04"
                className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
              />
            </div>
          </div>
        </div>

        {/* Links do Google Drive (Legendado e/ou Dublado) */}
        <div className="space-y-4">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-[#c5d4e8]">
              2. Links de vídeo, Google Drive ou Google Fotos (Legendado, Dublado ou os dois)
            </p>
            <p className="text-[11px] text-[#8fa4c2]">
              Aceita vídeo/pasta do Drive, Google Fotos, OK.ru, VK, YouTube, Vimeo ou link direto .mp4. Para séries, você também pode cadastrar episódios ou temporadas separadas logo abaixo.
            </p>
          </div>

          {(
            [
              {
                slot: 'subtitled' as const,
                id: 'clip-url-sub',
                label: 'Link Legendado (arquivo ou pasta — opcional se tiver Dublado)',
                value: subUrl,
                parsed: parsedSub,
                check: driveChecks.subtitled,
                placeholder: 'https://drive.google.com/... ou photos.app.goo.gl/...',
              },
              {
                slot: 'dubbed' as const,
                id: 'clip-url-dub',
                label: 'Link Dublado (arquivo ou pasta — opcional se tiver Legendado)',
                value: dubUrl,
                parsed: parsedDub,
                check: driveChecks.dubbed,
                placeholder: 'https://drive.google.com/... ou photos.app.goo.gl/...',
              },
            ]
          ).map((field) => (
            <div key={field.slot} className="space-y-1.5">
              <label htmlFor={field.id} className="block text-[11px] font-medium text-[#9db0cb]">
                {field.label}
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id={field.id}
                  type="url"
                  maxLength={600}
                  value={field.value}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setForm((prev) =>
                      field.slot === 'subtitled'
                        ? { ...prev, videoUrlSubtitled: nextVal }
                        : { ...prev, videoUrlDubbed: nextVal }
                    );
                    setDriveChecks((prev) => ({ ...prev, [field.slot]: null }));
                  }}
                  placeholder={field.placeholder}
                  className="flex-1 h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc] font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleCheckDrive(field.slot)}
                  disabled={
                    checkingSlot === field.slot ||
                    !field.parsed ||
                    field.parsed.source !== 'gdrive' ||
                    !field.parsed.isValid
                  }
                  className="h-11 px-4 inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-xl border border-white/20 text-[#f0f5fc] hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  <ShieldCheck className="w-4 h-4 text-[#60a5fa]" aria-hidden="true" />
                  {checkingSlot === field.slot ? 'Verificando...' : 'Verificar'}
                </button>
              </div>

              {field.value.trim() && field.parsed && (
                <div className="text-xs leading-relaxed">
                  {!field.parsed.isValid ? (
                    <p className="text-[#e879a9]">{field.parsed.errorMessage}</p>
                  ) : field.parsed.source === 'gdrive' && field.parsed.isFolder ? (
                    <p className="text-[#c5d4e8]">
                      Pasta do Google Drive · ID:{' '}
                      <span className="font-mono text-[#60a5fa]">{field.parsed.driveFileId}</span> · Exibirá os arquivos da temporada.
                    </p>
                  ) : field.parsed.source === 'gdrive' ? (
                    <p className="text-[#c5d4e8]">
                      Google Drive · ID:{' '}
                      <span className="font-mono text-[#60a5fa]">{field.parsed.driveFileId}</span>
                    </p>
                  ) : field.parsed.provider === 'google_photos' && field.parsed.isDirectVideo ? (
                    <p className="text-[#c5d4e8]">
                      Link direto do Google Fotos detectado (reproduz no player do site; links diretos podem expirar).
                    </p>
                  ) : field.parsed.provider === 'google_photos' ? (
                    <p className="text-[#9db0cb]">
                      Google Fotos detectado: o Google bloqueia incorporação, então o player mostrará o botão <strong className="text-[#cbd9ec]">Abrir no Google Fotos</strong> em nova aba.
                    </p>
                  ) : field.parsed.isDirectVideo ? (
                    <p className="text-[#c5d4e8]">Vídeo direto detectado (reproduz no player do site).</p>
                  ) : field.parsed.embeddable ? (
                    <p className="text-[#c5d4e8]">Fonte incorporável ({field.parsed.source}).</p>
                  ) : (
                    <p className="text-[#8fa4c2]">Link externo: abrirá em nova aba.</p>
                  )}
                </div>
              )}

              {field.check && (
                <div
                  className={`rounded-xl border px-3.5 py-2 text-xs ${
                    field.check.status === 'accessible'
                      ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
                      : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
                  }`}
                >
                  {field.check.message}
                </div>
              )}
            </div>
          ))}

          <BackupLinksEditor
            links={form.backupLinks || []}
            onChange={(nextLinks) => setForm((prev) => ({ ...prev, backupLinks: nextLinks }))}
            showAudioSelect={Boolean(subUrl.trim() && dubUrl.trim())}
          />
          {form.productionType === 'serie' && (form.episodes || []).length > 0 && (
            <p className="text-[11px] text-[#8fa4c2] leading-relaxed -mt-1 px-1">
              Em séries com episódios cadastrados, as opções acima servem como reserva caso o episódio não tenha opções extras próprias abaixo.
            </p>
          )}

          {formHasFolders && (
            <div className="rounded-xl border border-sky-300/25 bg-[#0b1b33]/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#cbd9ec] leading-relaxed">
                Detectamos pasta do Google Drive neste título. Puxe os links diretos para abrir no player escuro em <span className="font-medium text-white">acervoqueer.site</span>.
              </p>
              <button
                type="button"
                onClick={handlePullFormFolders}
                disabled={pullingFormFolders}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#3b82f6] text-white hover:bg-[#2563eb] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {pullingFormFolders ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <FolderSync className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {pullingFormFolders ? 'Puxando vídeos...' : 'Puxar vídeos da pasta'}
              </button>
            </div>
          )}

          {form.productionType === 'serie' && (
            <SeriesEpisodesEditor
              episodes={form.episodes || []}
              hasTopLevelLink={Boolean(subUrl.trim() || dubUrl.trim())}
              onChange={(nextEpisodes) => setForm((prev) => ({ ...prev, episodes: nextEpisodes }))}
            />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <PosterUploadField
            id="clip-poster"
            label="3. Pôster ou capa (URL ou galeria)"
            value={form.posterUrl}
            onChange={(nextUrl) => setForm({ ...form, posterUrl: nextUrl })}
          />

          <div>
            <label htmlFor="clip-characters" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              5. Personagens envolvidos
            </label>
            <input
              id="clip-characters"
              type="text"
              maxLength={300}
              value={form.characters}
              onChange={(e) => setForm({ ...form, characters: e.target.value })}
              placeholder="Ex.: Marianne e Héloïse"
              className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="clip-description" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
            4. Sinopse / descrição *
          </label>
          <textarea
            id="clip-description"
            required
            rows={3}
            maxLength={1200}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Conte um resumo do filme ou episódio."
            className="w-full p-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label htmlFor="clip-rep" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Representatividade
            </label>
            <input
              id="clip-rep"
              type="text"
              maxLength={120}
              value={form.representation}
              onChange={(e) => setForm({ ...form, representation: e.target.value })}
              placeholder="Ex.: Casal sáfico"
              className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
            />
          </div>

          <div>
            <label htmlFor="clip-year" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Ano
            </label>
            <input
              id="clip-year"
              type="text"
              maxLength={10}
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
              placeholder="2024"
              className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] tabular-nums focus:outline-none focus:border-[#3b82f6]"
            />
          </div>

          <div>
            <label htmlFor="clip-duration" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Duração
            </label>
            <input
              id="clip-duration"
              type="text"
              maxLength={20}
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              placeholder="02:45"
              className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] font-mono tabular-nums focus:outline-none focus:border-[#3b82f6]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <label htmlFor="clip-country" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              País de origem (opcional)
            </label>
            <input
              id="clip-country"
              type="text"
              maxLength={80}
              value={form.country || ''}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              placeholder="Ex.: Brasil, França"
              className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
            />
          </div>

          <div>
            <label htmlFor="clip-ending" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Tipo de final (opcional)
            </label>
            <select
              id="clip-ending"
              value={form.endingType || 'none'}
              onChange={(e) => setForm({ ...form, endingType: e.target.value as EndingType })}
              className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
            >
              {(Object.keys(ENDING_TYPE_LABELS) as EndingType[]).map((key) => (
                <option key={key} value={key}>
                  {ENDING_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <label className="inline-flex items-center gap-2.5 h-11 px-3.5 rounded-md bg-[#060d1c] border border-white/15 text-xs font-medium text-[#c5d4e8] cursor-pointer w-full">
              <input
                type="checkbox"
                checked={Boolean(form.isUpcoming)}
                onChange={(e) => setForm({ ...form, isUpcoming: e.target.checked })}
                className="w-4 h-4 accent-[#38bdf8]"
              />
              Próxima estreia
            </label>
          </div>

          <div>
            <label htmlFor="clip-release-date" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Data de estreia (opcional)
            </label>
            <input
              id="clip-release-date"
              type="text"
              maxLength={40}
              value={form.releaseDate || ''}
              onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
              placeholder="Ex.: Março/2027"
              className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="clip-note" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
            Nota da curadoria (opcional)
          </label>
          <input
            id="clip-note"
            type="text"
            maxLength={400}
            value={form.curatorNote}
            onChange={(e) => setForm({ ...form, curatorNote: e.target.value })}
            placeholder="Comentário pessoal sobre direção, atuação ou trilha sonora."
            className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#c5d4e8] mb-2">
            6. Categorias (máximo 10)
          </span>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const active = form.categoryIds.includes(cat.slug);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.slug)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                    active
                      ? 'bg-[#3b82f6]/20 border-[#3b82f6] text-white'
                      : 'bg-[#060d1c] border-white/15 text-[#8fa4c2] hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
          <div>
            <label htmlFor="clip-warning" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Aviso de conteúdo (aplica blur leve no pôster)
            </label>
            <select
              id="clip-warning"
              value={form.contentWarning || 'none'}
              onChange={(e) =>
                setForm({
                  ...form,
                  contentWarning: e.target.value as ContentWarningType,
                  contentWarningNote:
                    e.target.value === 'none' ? '' : form.contentWarningNote || '',
                })
              }
              className="w-full h-11 px-3 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
            >
              {CONTENT_WARNING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {hasContentWarning(form.contentWarning) && (
            <div>
              <label htmlFor="clip-warning-note" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
                Detalhe do aviso (opcional)
              </label>
              <input
                id="clip-warning-note"
                type="text"
                maxLength={160}
                value={form.contentWarningNote || ''}
                onChange={(e) => setForm({ ...form, contentWarningNote: e.target.value })}
                placeholder="Ex.: Contém nudez e cenas de violência"
                className="w-full h-11 px-3.5 bg-[#060d1c] border border-white/15 rounded-md text-sm text-[#f0f5fc] focus:outline-none focus:border-[#3b82f6]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-2">
          <label className="inline-flex items-center gap-2 text-sm text-[#cbd9ec] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
              className="accent-[#3b82f6] w-4 h-4"
            />
            Destacar na página inicial
          </label>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_12px_28px_-10px_rgba(56,189,248,0.5)] hover:bg-white disabled:opacity-50 transition-all"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {saving
              ? 'Salvando...'
              : editingId
              ? 'Salvar alterações'
              : 'Publicar título'}
          </button>
        </div>
      </form>

      {/* Lista */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif text-2xl text-[#f4f7fb]">
            Filmes e séries cadastrados ({clips.length})
          </h3>
          {clips.length > 0 && (
            <button
              type="button"
              onClick={handleSyncOriginalTitles}
              disabled={syncingOriginalTitles}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-white/15 bg-white/[0.06] text-[#e2ebf7] hover:bg-white/[0.12] hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {syncingOriginalTitles ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Languages className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {syncingOriginalTitles
                ? syncOriginalProgress || 'Salvando...'
                : 'Salvar títulos originais no banco'}
            </button>
          )}
        </div>

        {syncOriginalFeedback && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              syncOriginalFeedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
                : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
            }`}
          >
            {syncOriginalFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{syncOriginalFeedback.text}</span>
          </div>
        )}

        {(folderClips.length > 0 || batchFeedback) && (
          <div className="rounded-2xl border border-sky-300/25 bg-[#0b1b33]/70 p-4 space-y-3">
            {folderClips.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-medium text-[#f4f7fb]">
                    {folderClips.length} título(s) ainda usam pasta do Google Drive
                  </p>
                  <p className="text-xs text-[#9db0cb] leading-relaxed">
                    Converta os títulos com pasta já indexada para links diretos aqui mesmo no painel para exibir o player escuro em acervoqueer.site.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBatchConvertFolders}
                  disabled={batchConverting}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#f4f7fb] text-[#050811] hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {batchConverting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <FolderSync className="w-4 h-4" aria-hidden="true" />
                  )}
                  {batchConverting
                    ? 'Convertendo...'
                    : 'Converter títulos com pasta em links diretos'}
                </button>
              </div>
            )}

            {batchProgress && (
              <p className="text-xs text-[#7dd3fc] font-mono truncate">{batchProgress}</p>
            )}

            {batchFeedback && (
              <div
                role="status"
                className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                  batchFeedback.type === 'success'
                    ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
                    : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
                }`}
              >
                {batchFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{batchFeedback.text}</span>
              </div>
            )}
          </div>
        )}

        {clips.length === 0 ? (
          <p className="text-sm text-[#9db0cb] py-4">
            Nenhum filme ou série cadastrado ainda. Use o formulário acima para publicar seu primeiro vídeo do Google Drive.
          </p>
        ) : (
        <div className="divide-y divide-white/10">
          {clips.map((clip) => (
            <div
              key={clip.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1">
                <p className="font-serif text-xl text-[#f4f7fb] truncate">
                  {clip.title}
                </p>
                {shouldShowSeparateOriginalTitle(clip.title, clip.originalTitle) && (
                  <p className="text-xs italic text-[#8fa4c2] truncate">
                    Original: {clip.originalTitle}
                  </p>
                )}
                <p className="text-xs text-[#9db0cb] mt-0.5 break-words sm:truncate">
                  {clip.productionType === 'serie' ? 'Série' : 'Filme'}
                  {clip.seasonEpisode ? ` · ${clip.seasonEpisode}` : ''}
                  {clip.representation ? ` · ${clip.representation}` : ''}
                  {clip.isFeatured ? ' · Em destaque' : ''}
                  {getContentWarningBadge(clip.contentWarning)
                    ? ` · ${getContentWarningBadge(clip.contentWarning)}`
                    : ''}
                  {clipHasDriveFolders(clip) ? ' · Pasta do Drive' : ''}
                  {clip.videoSource === 'gdrive' && clip.driveFileId
                    ? ` · Drive ID: ${clip.driveFileId}`
                    : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={getClipPath(clip, clips)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir ${clip.title}`}
                  className="p-2 rounded-xl border border-white/15 text-[#cbd9ec] hover:text-white hover:bg-white/10 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => handleEdit(clip)}
                  aria-label={`Editar ${clip.title}`}
                  className="p-2 rounded-xl border border-white/15 text-[#cbd9ec] hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                {pendingDeleteId === clip.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(clip.id)}
                      className="px-3 py-1.5 text-xs font-medium bg-[#db2777] text-white rounded-xl hover:bg-[#be185d]"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      className="px-2 py-1.5 text-xs text-[#9db0cb] hover:text-white"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(clip.id)}
                    aria-label={`Excluir ${clip.title}`}
                    className="p-2 rounded-xl border border-white/15 text-[#e879a9] hover:bg-[#db2777]/20 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}

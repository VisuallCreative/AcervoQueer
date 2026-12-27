import { useState } from 'react';
import { Folder, Layers, Plus, Trash2, Video } from 'lucide-react';
import { SeriesEpisodeItem } from '../../types';
import { formatBackupCountLabel } from '../../utils/backupLinks';
import { getCurrentOrDefaultSeasonLabel, getNextSeasonLabel } from '../../utils/seriesSeasons';
import { parseVideoLink } from '../../utils/videoParser';
import { BackupLinksEditor } from './BackupLinksEditor';

interface SeriesEpisodesEditorProps {
  episodes: SeriesEpisodeItem[];
  onChange: (next: SeriesEpisodeItem[]) => void;
  hasTopLevelLink?: boolean;
}

function makeEpId(): string {
  return `ep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function SeriesEpisodesEditor({
  episodes,
  onChange,
  hasTopLevelLink = false,
}: SeriesEpisodesEditorProps) {
  const [expandedBackupIds, setExpandedBackupIds] = useState<Record<string, boolean>>({});

  const toggleBackupRow = (id: string) => {
    setExpandedBackupIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const addEntry = (mode: 'episode' | 'season_folder') => {
    const nextSeason =
      mode === 'season_folder'
        ? getNextSeasonLabel(episodes, hasTopLevelLink)
        : getCurrentOrDefaultSeasonLabel(episodes);
    const nextEpisode =
      mode === 'season_folder'
        ? ''
        : `E${String(episodes.filter((e) => e.season === nextSeason && e.episode).length + 1).padStart(2, '0')}`;

    onChange([
      ...episodes,
      {
        id: makeEpId(),
        season: nextSeason,
        episode: nextEpisode,
        title: mode === 'season_folder' ? 'Temporada completa (pasta)' : '',
        videoUrlSubtitled: '',
        videoUrlDubbed: '',
      },
    ]);
  };

  const updateEntry = (id: string, patch: Partial<SeriesEpisodeItem>) => {
    onChange(episodes.map((ep) => (ep.id === id ? { ...ep, ...patch } : ep)));
  };

  const removeEntry = (id: string) => {
    onChange(episodes.filter((ep) => ep.id !== id));
  };

  return (
    <div className="rounded-2xl border border-sky-200/15 bg-[#060f22]/60 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#f0f5fc]">
            Mais temporadas ou episódios (links extras do Drive)
          </p>
          <p className="text-[11px] text-[#8fa4c2] mt-0.5">
            Para séries com mais de uma temporada, adicione quantos links do Google Drive quiser — uma pasta inteira por temporada ou episódio por episódio (Legendado, Dublado ou os dois).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => addEntry('season_folder')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/35 text-[#dbeafe] hover:text-white hover:bg-[#3b82f6]/28 transition-colors whitespace-nowrap"
          >
            <Folder className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
            + Temporada
          </button>
          <button
            type="button"
            onClick={() => addEntry('episode')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-white/[0.06] border border-sky-200/20 text-[#cbd9ec] hover:text-white hover:bg-white/[0.12] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
            + Episódio
          </button>
        </div>
      </div>

      {episodes.length === 0 ? (
        <p className="text-xs text-[#7e92b0]">
          {hasTopLevelLink
            ? 'O link acima será exibido como Temporada 1. Clique em "+ Temporada" para adicionar a Temporada 2, 3 e assim por diante.'
            : 'Nenhuma temporada ou episódio extra adicionado ainda. Clique em "+ Temporada" ou "+ Episódio" para incluir vários links do Google Drive.'}
        </p>
      ) : (
        <div className="space-y-3">
          {episodes.map((ep) => {
            const subParsed = ep.videoUrlSubtitled?.trim()
              ? parseVideoLink(ep.videoUrlSubtitled)
              : null;
            const dubParsed = ep.videoUrlDubbed?.trim()
              ? parseVideoLink(ep.videoUrlDubbed)
              : null;
            const isFolderRow = Boolean(subParsed?.isFolder || dubParsed?.isFolder);

            return (
              <div
                key={ep.id}
                className="rounded-xl border border-white/10 bg-[#050b18]/80 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7dd3fc]">
                    {isFolderRow ? (
                      <Folder className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Video className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {isFolderRow ? `${ep.season || 'Temporada'} · Pasta do Drive` : `${ep.season || 'Episódio'} · Vídeo`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeEntry(ep.id)}
                    aria-label="Remover item"
                    className="p-1.5 rounded-lg text-[#e879a9] hover:bg-[#db2777]/20 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    maxLength={40}
                    value={ep.season}
                    onChange={(e) => updateEntry(ep.id, { season: e.target.value })}
                    placeholder="Temporada (ex.: Temporada 2)"
                    className="h-9 px-3 glass-input rounded-lg text-xs text-[#f0f5fc]"
                  />
                  <input
                    type="text"
                    maxLength={24}
                    value={ep.episode}
                    onChange={(e) => updateEntry(ep.id, { episode: e.target.value })}
                    placeholder="Episódio (vazio se for pasta)"
                    className="h-9 px-3 glass-input rounded-lg text-xs text-[#f0f5fc]"
                  />
                  <input
                    type="text"
                    maxLength={120}
                    value={ep.title}
                    onChange={(e) => updateEntry(ep.id, { title: e.target.value })}
                    placeholder="Título (opcional)"
                    className="h-9 px-3 glass-input rounded-lg text-xs text-[#f0f5fc]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <input
                      type="url"
                      maxLength={600}
                      value={ep.videoUrlSubtitled || ''}
                      onChange={(e) => updateEntry(ep.id, { videoUrlSubtitled: e.target.value })}
                      placeholder="Link Legendado (arquivo ou pasta do Drive)"
                      className="w-full h-9 px-3 glass-input rounded-lg text-xs font-mono text-[#f0f5fc]"
                    />
                    {subParsed && !subParsed.isValid && (
                      <p className="text-[11px] text-[#e879a9]">{subParsed.errorMessage}</p>
                    )}
                    {subParsed && subParsed.isValid && subParsed.source === 'gdrive' && (
                      <p className="text-[10px] text-[#8fa4c2]">
                        {subParsed.isFolder ? 'Pasta do Drive detectada' : 'Vídeo do Drive detectado'}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <input
                      type="url"
                      maxLength={600}
                      value={ep.videoUrlDubbed || ''}
                      onChange={(e) => updateEntry(ep.id, { videoUrlDubbed: e.target.value })}
                      placeholder="Link Dublado (arquivo ou pasta do Drive)"
                      className="w-full h-9 px-3 glass-input rounded-lg text-xs font-mono text-[#f0f5fc]"
                    />
                    {dubParsed && !dubParsed.isValid && (
                      <p className="text-[11px] text-[#e879a9]">{dubParsed.errorMessage}</p>
                    )}
                    {dubParsed && dubParsed.isValid && dubParsed.source === 'gdrive' && (
                      <p className="text-[10px] text-[#8fa4c2]">
                        {dubParsed.isFolder ? 'Pasta do Drive detectada' : 'Vídeo do Drive detectado'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    onClick={() => toggleBackupRow(ep.id)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7dd3fc] hover:text-white transition-colors"
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {formatBackupCountLabel((ep.backupLinks || []).length)}
                    {expandedBackupIds[ep.id] ? ' (ocultar)' : ' (adicionar/editar)'}
                  </button>

                  {expandedBackupIds[ep.id] && (
                    <BackupLinksEditor
                      links={ep.backupLinks || []}
                      onChange={(nextLinks) => updateEntry(ep.id, { backupLinks: nextLinks })}
                      showAudioSelect={Boolean(ep.videoUrlSubtitled?.trim() && ep.videoUrlDubbed?.trim())}
                      compact
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

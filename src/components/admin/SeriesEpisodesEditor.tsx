import { Folder, Plus, Trash2, Video } from 'lucide-react';
import { SeriesEpisodeItem } from '../../types';
import { parseVideoLink } from '../../utils/videoParser';

interface SeriesEpisodesEditorProps {
  episodes: SeriesEpisodeItem[];
  onChange: (next: SeriesEpisodeItem[]) => void;
}

function makeEpId(): string {
  return `ep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function SeriesEpisodesEditor({ episodes, onChange }: SeriesEpisodesEditorProps) {
  const addEntry = (mode: 'episode' | 'season_folder') => {
    const last = episodes[episodes.length - 1];
    const nextSeason = last?.season || 'Temporada 1';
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
            Episódios ou temporadas (opcional)
          </p>
          <p className="text-[11px] text-[#8fa4c2] mt-0.5">
            Adicione um episódio por vez ou uma pasta inteira do Google Drive por temporada. Cada item aceita link Legendado, Dublado ou os dois.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => addEntry('episode')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/35 text-[#cbd9ec] hover:text-white hover:bg-[#3b82f6]/28 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
            Episódio
          </button>
          <button
            type="button"
            onClick={() => addEntry('season_folder')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-white/[0.06] border border-sky-200/20 text-[#cbd9ec] hover:text-white hover:bg-white/[0.12] transition-colors whitespace-nowrap"
          >
            <Folder className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
            Pasta da temporada
          </button>
        </div>
      </div>

      {episodes.length === 0 ? (
        <p className="text-xs text-[#7e92b0]">
          Nenhum episódio separado cadastrado. Você pode usar apenas os links acima (vídeo único ou pasta completa da temporada).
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
                    {isFolderRow ? 'Pasta do Google Drive' : 'Episódio / vídeo'}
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
                    placeholder="Temporada (ex.: Temporada 1)"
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
                      placeholder="Link Legendado (arquivo ou pasta)"
                      className="w-full h-9 px-3 glass-input rounded-lg text-xs font-mono text-[#f0f5fc]"
                    />
                    {subParsed && !subParsed.isValid && (
                      <p className="text-[11px] text-[#e879a9]">{subParsed.errorMessage}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <input
                      type="url"
                      maxLength={600}
                      value={ep.videoUrlDubbed || ''}
                      onChange={(e) => updateEntry(ep.id, { videoUrlDubbed: e.target.value })}
                      placeholder="Link Dublado (arquivo ou pasta)"
                      className="w-full h-9 px-3 glass-input rounded-lg text-xs font-mono text-[#f0f5fc]"
                    />
                    {dubParsed && !dubParsed.isValid && (
                      <p className="text-[11px] text-[#e879a9]">{dubParsed.errorMessage}</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

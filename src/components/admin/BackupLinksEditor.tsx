import { Layers, Plus, Trash2 } from 'lucide-react';
import { BackupLinkAudio, VideoBackupLink } from '../../types';
import { MAX_BACKUP_LINKS, makeBackupLinkId } from '../../utils/backupLinks';
import { parseVideoLink } from '../../utils/videoParser';

interface BackupLinksEditorProps {
  links: VideoBackupLink[];
  onChange: (next: VideoBackupLink[]) => void;
  showAudioSelect?: boolean;
  compact?: boolean;
}

export function BackupLinksEditor({
  links,
  onChange,
  showAudioSelect = false,
  compact = false,
}: BackupLinksEditorProps) {
  const canAdd = links.length < MAX_BACKUP_LINKS;

  const handleAdd = () => {
    if (!canAdd) return;
    onChange([
      ...links,
      {
        id: makeBackupLinkId(),
        label: '',
        url: '',
        audio: 'all',
      },
    ]);
  };

  const handleUpdate = (id: string, patch: Partial<VideoBackupLink>) => {
    onChange(links.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleRemove = (id: string) => {
    onChange(links.filter((item) => item.id !== id));
  };

  return (
    <div
      className={
        compact
          ? 'rounded-xl border border-white/10 bg-[#040914]/70 p-3 space-y-2.5'
          : 'rounded-2xl border border-sky-200/15 bg-[#060f22]/60 p-4 space-y-3'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f0f5fc]">
            <Layers className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" aria-hidden="true" />
            Opções extras de reprodução (links alternativos)
          </p>
          {!compact && (
            <p className="text-[11px] text-[#8fa4c2] mt-0.5 leading-relaxed">
              Adicione cópias ou outros players (Drive, Google Fotos, OK.ru, VK, YouTube, etc.). No player eles aparecem como Opção 2, Opção 3... para a pessoa trocar se der limite.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={!canAdd}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-white/[0.06] border border-sky-200/20 text-[#cbd9ec] hover:text-white hover:bg-white/[0.12] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
          Adicionar opção
        </button>
      </div>

      {links.length === 0 ? (
        <p className="text-[11px] text-[#7e92b0]">
          Nenhum link alternativo ainda. O link principal aparecerá como Opção 1.
        </p>
      ) : (
        <div className="space-y-2.5">
          {links.map((item, idx) => {
            const parsed = item.url.trim() ? parseVideoLink(item.url) : null;
            const optionNumber = idx + 2;

            return (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-[#050b18]/85 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#7dd3fc]">
                    Opção {optionNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    aria-label={`Remover Opção ${optionNumber}`}
                    className="p-1 rounded-lg text-[#e879a9] hover:bg-[#db2777]/20 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={item.label || ''}
                    onChange={(e) => handleUpdate(item.id, { label: e.target.value })}
                    placeholder={`Nome (ex.: Opção ${optionNumber})`}
                    className={`${
                      showAudioSelect ? 'sm:col-span-3' : 'sm:col-span-4'
                    } h-9 px-3 glass-input rounded-lg text-xs text-[#f0f5fc]`}
                  />

                  {showAudioSelect && (
                    <select
                      aria-label={`Áudio da Opção ${optionNumber}`}
                      value={item.audio || 'all'}
                      onChange={(e) =>
                        handleUpdate(item.id, { audio: e.target.value as BackupLinkAudio })
                      }
                      className="sm:col-span-2 h-9 px-2.5 glass-input rounded-lg text-xs text-[#f0f5fc] bg-[#060d1c]"
                    >
                      <option value="all">Todos</option>
                      <option value="subtitled">Legendado</option>
                      <option value="dubbed">Dublado</option>
                    </select>
                  )}

                  <input
                    type="url"
                    maxLength={600}
                    value={item.url}
                    onChange={(e) => handleUpdate(item.id, { url: e.target.value })}
                    placeholder="https://... (Drive, Google Fotos, OK.ru, VK...)"
                    className={`${
                      showAudioSelect ? 'sm:col-span-7' : 'sm:col-span-8'
                    } h-9 px-3 glass-input rounded-lg text-xs font-mono text-[#f0f5fc]`}
                  />
                </div>

                {parsed && !parsed.isValid && (
                  <p className="text-[11px] text-[#e879a9]">{parsed.errorMessage}</p>
                )}
                {parsed && parsed.isValid && (
                  <p className="text-[10px] text-[#8fa4c2]">
                    {parsed.source === 'gdrive'
                      ? parsed.isFolder
                        ? 'Pasta do Google Drive detectada'
                        : 'Cópia do Google Drive detectada'
                      : parsed.provider === 'google_photos'
                      ? parsed.isDirectVideo
                        ? 'Link direto do Google Fotos detectado (reproduz no player; links diretos podem expirar).'
                        : 'Link do Google Fotos detectado (abre em nova aba, pois o Google bloqueia incorporação).'
                      : parsed.isDirectVideo
                      ? 'Vídeo direto detectado (reproduz no player do site).'
                      : parsed.embeddable
                      ? `Player incorporável (${parsed.source}).`
                      : 'Link externo: abrirá em nova aba.'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

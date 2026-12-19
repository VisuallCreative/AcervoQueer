import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, Save } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { importCatalogFromLegacyDb, saveSiteSettings } from '../../services/catalogService';
import { SiteSettings } from '../../types';

export function AdminSettingsTab() {
  const { settings, clips, user, refreshCatalog } = useCatalog();
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [migrating, setMigrating] = useState(false);
  const [migrationFeedback, setMigrationFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await saveSiteSettings(form);
      setFeedback({ type: 'success', text: 'Destaques e canais oficiais atualizados.' });
      await refreshCatalog();
    } catch {
      setFeedback({ type: 'error', text: 'Não foi possível salvar as configurações.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
    <form
      onSubmit={handleSubmit}
      className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6"
    >
      <div className="pb-4 border-b border-white/10">
        <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f0f5fc]">
          Destaques da página inicial e canais
        </h2>
        <p className="text-xs text-[#8fa4c2] mt-1">
          Personalize o filme ou série principal e os links exibidos no rodapé.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
              : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div>
        <label htmlFor="set-hero-clip" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
          Título em destaque
        </label>
        <select
          id="set-hero-clip"
          value={form.heroClipId}
          onChange={(e) => setForm({ ...form, heroClipId: e.target.value })}
          className="w-full h-11 px-3 glass-input rounded-xl text-sm text-[#f0f5fc]"
        >
          {clips.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title} ({c.productionType === 'serie' ? 'Série' : 'Filme'})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="set-tagline" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
          Frase de destaque do banner principal
        </label>
        <input
          id="set-tagline"
          type="text"
          maxLength={240}
          value={form.heroTagline}
          onChange={(e) => setForm({ ...form, heroTagline: e.target.value })}
          className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
        />
      </div>

      <div>
        <label htmlFor="set-desc" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
          Subtítulo do banner
        </label>
        <textarea
          id="set-desc"
          rows={2}
          maxLength={400}
          value={form.heroDescription}
          onChange={(e) => setForm({ ...form, heroDescription: e.target.value })}
          className="w-full p-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
        <div>
          <label htmlFor="set-wa" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
            Canal oficial do WhatsApp
          </label>
          <input
            id="set-wa"
            type="url"
            maxLength={300}
            value={form.whatsappUrl}
            onChange={(e) => setForm({ ...form, whatsappUrl: e.target.value })}
            className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
          />
        </div>
        <div>
          <label htmlFor="set-ig" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
            Instagram (opcional)
          </label>
          <input
            id="set-ig"
            type="url"
            maxLength={300}
            value={form.instagramUrl}
            onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
            placeholder="https://instagram.com/..."
            className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
          />
        </div>
        <div>
          <label htmlFor="set-x" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
            X / Twitter (opcional)
          </label>
          <input
            id="set-x"
            type="url"
            maxLength={300}
            value={form.xUrl}
            onChange={(e) => setForm({ ...form, xUrl: e.target.value })}
            placeholder="https://x.com/..."
            className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
          />
        </div>
        <div>
          <label htmlFor="set-tt" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
            TikTok (opcional)
          </label>
          <input
            id="set-tt"
            type="url"
            maxLength={300}
            value={form.tiktokUrl}
            onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })}
            placeholder="https://tiktok.com/@..."
            className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#060d1c] bg-[#f0f5fc] rounded-xl shadow-[0_12px_28px_-10px_rgba(56,189,248,0.5)] hover:bg-white disabled:opacity-50 transition-all"
      >
        <Save className="w-4 h-4" aria-hidden="true" />
        {saving ? 'Salvando...' : 'Salvar configurações'}
      </button>
    </form>

    <div className="mt-6 glass-panel rounded-3xl p-6 sm:p-8 space-y-4">
      <div className="pb-3 border-b border-white/10">
        <h3 className="font-serif text-xl sm:text-2xl font-medium text-[#f0f5fc] inline-flex items-center gap-2">
          <Database className="w-5 h-5 text-[#60a5fa]" aria-hidden="true" />
          Migrar catálogo do banco anterior
        </h3>
        <p className="text-xs text-[#8fa4c2] mt-1 leading-relaxed">
          Copia automaticamente os filmes, séries, categorias, recomendações e configurações já cadastrados para o novo banco <span className="text-[#c5d4e8]">acervo-queer</span> sem sobrescrever itens que já existem.
        </p>
      </div>

      {migrationFeedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
            migrationFeedback.type === 'success'
              ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
              : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
          }`}
        >
          {migrationFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{migrationFeedback.text}</span>
        </div>
      )}

      <button
        type="button"
        disabled={migrating || !user}
        onClick={async () => {
          if (!user) return;
          setMigrating(true);
          setMigrationFeedback(null);
          try {
            const res = await importCatalogFromLegacyDb(user.uid);
            setMigrationFeedback({
              type: 'success',
              text: `Importação concluída: ${res.clipsImported} filmes/séries, ${res.categoriesImported} categorias, ${res.recsImported} recomendações${res.settingsImported ? ' e configurações do site' : ''}${res.skippedExisting > 0 ? ` (${res.skippedExisting} já existiam)` : ''}.`,
            });
            await refreshCatalog();
          } catch (err) {
            console.error('Legacy migration error:', err);
            setMigrationFeedback({
              type: 'error',
              text: 'Falha ao importar. Confirme se você já publicou as regras de segurança no Firestore do projeto acervo-queer.',
            });
          } finally {
            setMigrating(false);
          }
        }}
        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-[#60a5fa]/40 bg-[#3b82f6]/15 text-[#dbeafe] rounded-xl hover:bg-[#3b82f6]/25 disabled:opacity-50 transition-all"
      >
        <Database className="w-4 h-4" aria-hidden="true" />
        {migrating ? 'Importando catálogo...' : 'Importar dados anteriores'}
      </button>
    </div>
    </div>
  );
}

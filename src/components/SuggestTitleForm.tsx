import { FormEvent, useEffect, useId, useState } from 'react';
import { CheckCircle2, MessageCircle, Send } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { createTitleSuggestion } from '../services/catalogService';
import { ProductionType } from '../types';

interface SuggestTitleFormProps {
  initialTitle?: string;
  compact?: boolean;
  onSubmitted?: (title: string) => void;
  onCancel?: () => void;
}

function buildWhatsappSuggestionUrl(baseUrl: string, title: string, type: ProductionType, note: string): string | null {
  const clean = baseUrl.trim();
  if (!clean || (!clean.startsWith('https://') && !clean.startsWith('http://'))) {
    return null;
  }
  const typeLabel = type === 'serie' ? 'série' : 'filme';
  const text = `Olá! Gostaria de sugerir ${typeLabel === 'série' ? 'a série' : 'o filme'} "${title}" para o Acervo Queer.${note ? ` Obs.: ${note}` : ''}`;
  if (clean.includes('wa.me/') || clean.includes('api.whatsapp.com')) {
    const sep = clean.includes('?') ? '&' : '?';
    return `${clean}${sep}text=${encodeURIComponent(text)}`;
  }
  return clean;
}

export function SuggestTitleForm({
  initialTitle = '',
  compact = false,
  onSubmitted,
  onCancel,
}: SuggestTitleFormProps) {
  const { settings } = useCatalog();
  const formId = useId();
  const titleId = `${formId}-title`;
  const noteId = `${formId}-note`;
  const contactId = `${formId}-contact`;
  const [title, setTitle] = useState(initialTitle);
  const [productionType, setProductionType] = useState<ProductionType>('filme');
  const [note, setNote] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);

  useEffect(() => {
    setTitle(initialTitle);
    setSubmittedTitle(null);
    setError(null);
    setPermissionBlocked(false);
  }, [initialTitle]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError('Digite pelo menos 2 caracteres para o nome do filme ou série.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setPermissionBlocked(false);

    try {
      await createTitleSuggestion({
        title: cleanTitle,
        productionType,
        note: note.trim() || undefined,
        contact: contact.trim() || undefined,
      });
      setSubmittedTitle(cleanTitle);
      setNote('');
      setContact('');
      onSubmitted?.(cleanTitle);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setPermissionBlocked(true);
        setError('O envio direto ainda não foi liberado no banco de dados.');
      } else {
        setError('Não foi possível enviar sua sugestão agora. Tente novamente em instantes.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedTitle) {
    return (
      <div className={`rounded-2xl border border-[#38bdf8]/30 bg-[#0b1f3f]/75 text-center ${compact ? 'p-5' : 'p-6 sm:p-7'}`}>
        <CheckCircle2 className="w-8 h-8 text-[#38bdf8] mx-auto mb-2.5" aria-hidden="true" />
        <h3 className="font-serif text-xl sm:text-2xl text-[#f4f7fb]">
          Sugestão enviada!
        </h3>
        <p className="mt-1.5 text-xs sm:text-sm text-[#cbd9ec] max-w-md mx-auto leading-relaxed">
          Recebemos <strong className="text-white">{submittedTitle}</strong>. A curadoria vai analisar para adicionar ao Acervo Queer.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSubmittedTitle(null);
              setTitle('');
            }}
            className="px-4 py-2 text-xs font-medium rounded-xl bg-white/[0.08] border border-white/15 text-[#f4f7fb] hover:bg-white/[0.14] transition-colors"
          >
            Sugerir outro título
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#f4f7fb] text-[#050811] hover:bg-white transition-colors"
            >
              Fechar
            </button>
          )}
        </div>
      </div>
    );
  }

  const whatsappFallbackUrl =
    permissionBlocked && settings.whatsappUrl
      ? buildWhatsappSuggestionUrl(settings.whatsappUrl, title.trim(), productionType, note.trim())
      : null;

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-sky-200/15 bg-[#061229]/80 text-left space-y-3.5 ${compact ? 'p-4' : 'p-5 sm:p-6'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className={`font-serif text-[#f4f7fb] ${compact ? 'text-xl' : 'text-2xl'}`}>
            Sugerir um filme ou série
          </h3>
          <p className="text-xs text-[#9db0cb] mt-0.5 leading-relaxed">
            Envie o nome do título que você quer ver no acervo.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8">
          <label htmlFor={titleId} className="block text-[11px] font-medium text-[#cbd9ec] mb-1">
            Nome do filme ou série *
          </label>
          <input
            id={titleId}
            type="text"
            required
            minLength={2}
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Heartstopper, Me Chame Pelo Seu Nome..."
            className="w-full h-10 px-3.5 glass-input rounded-xl text-sm text-[#f4f7fb] placeholder:text-[#7e92b0]"
          />
        </div>

        <div className="sm:col-span-4">
          <span className="block text-[11px] font-medium text-[#cbd9ec] mb-1">Tipo</span>
          <div className="grid grid-cols-2 gap-1 p-1 h-10 rounded-xl bg-black/35 border border-white/10">
            {(
              [
                { value: 'filme', label: 'Filme' },
                { value: 'serie', label: 'Série' },
              ] as const
            ).map((opt) => {
              const active = productionType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setProductionType(opt.value)}
                  className={`text-xs font-medium rounded-lg transition-colors ${
                    active ? 'bg-[#3b82f6] text-white' : 'text-[#9db0cb] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={noteId} className="block text-[11px] font-medium text-[#cbd9ec] mb-1">
            Observação (opcional)
          </label>
          <input
            id={noteId}
            type="text"
            maxLength={400}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ano, país ou se prefere legendado/dublado"
            className="w-full h-10 px-3.5 glass-input rounded-xl text-xs sm:text-sm text-[#f4f7fb] placeholder:text-[#7e92b0]"
          />
        </div>

        <div>
          <label htmlFor={contactId} className="block text-[11px] font-medium text-[#cbd9ec] mb-1">
            Seu @ ou contato (opcional · privado)
          </label>
          <input
            id={contactId}
            type="text"
            maxLength={120}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Visível apenas para a curadoria"
            className="w-full h-10 px-3.5 glass-input rounded-xl text-xs sm:text-sm text-[#f4f7fb] placeholder:text-[#7e92b0]"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-[#e879a9] leading-relaxed">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        {whatsappFallbackUrl && (
          <a
            href={whatsappFallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-white/[0.08] border border-white/20 text-[#f4f7fb] hover:bg-white/[0.15] transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
            Enviar pelo canal oficial
          </a>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium rounded-xl text-[#9db0cb] hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[#f4f7fb] text-[#050811] shadow-[0_8px_22px_-8px_rgba(56,189,248,0.45)] hover:bg-white disabled:opacity-60 transition-all"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          {submitting ? 'Enviando...' : 'Enviar sugestão'}
        </button>
      </div>
    </form>
  );
}

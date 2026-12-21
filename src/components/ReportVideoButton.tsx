import { FormEvent, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Flag, MessageCircle, Send, X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { createVideoReport } from '../services/catalogService';
import { ProductionType, VideoReportReason } from '../types';
import {
  VIDEO_REPORT_REASON_OPTIONS,
  buildWhatsappReportUrl,
  validateVideoReportInput,
} from '../utils/videoReports';

interface ReportVideoButtonProps {
  clipId: string;
  clipTitle: string;
  productionType: ProductionType;
  episodeLabel?: string;
}

export function ReportVideoButton({
  clipId,
  clipTitle,
  productionType,
  episodeLabel = '',
}: ReportVideoButtonProps) {
  const { settings } = useCatalog();
  const formId = useId();
  const detailsId = `${formId}-details`;
  const contactId = `${formId}-contact`;

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<VideoReportReason>('wrong_video');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const openModal = () => {
    setSubmitted(false);
    setError(null);
    setPermissionBlocked(false);
    setOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateVideoReportInput({
      clipId,
      clipTitle,
      productionType,
      episodeLabel,
      reason,
      details,
      contact,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setSubmitting(true);
    setError(null);
    setPermissionBlocked(false);

    try {
      await createVideoReport(check.data);
      setSubmitted(true);
      setDetails('');
      setContact('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setPermissionBlocked(true);
        setError('O envio direto de avisos ainda não foi liberado no banco de dados.');
      } else {
        setError('Não foi possível enviar o aviso agora. Tente novamente em instantes.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappFallbackUrl =
    permissionBlocked && settings.whatsappUrl
      ? buildWhatsappReportUrl({
          baseUrl: settings.whatsappUrl,
          clipTitle,
          episodeLabel,
          reason,
          details,
        })
      : null;

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-medium border border-rose-300/20 bg-rose-500/[0.08] text-rose-100/90 hover:bg-rose-500/[0.18] hover:border-rose-300/40 hover:text-white transition-all whitespace-nowrap"
      >
        <Flag className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
        Reportar problema
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020617]/75 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={`Reportar problema em ${clipTitle}`}
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-[#08152e]/95 backdrop-blur-2xl border border-sky-200/25 shadow-[0_28px_70px_-14px_rgba(2,6,23,0.95)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6" aria-hidden="true">
                <div className="h-[2px] w-full spectrum-rule opacity-90 rounded-full" />
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs tracking-[0.12em] text-rose-300 mb-1">
                      Reportar problema no vídeo
                    </p>
                    <h2 className="font-serif text-2xl text-[#f4f7fb] break-words leading-snug">
                      {clipTitle}
                    </h2>
                    {episodeLabel && (
                      <p className="text-xs text-[#7dd3fc] mt-0.5 truncate">{episodeLabel}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Fechar aviso de problema"
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {submitted ? (
                  <div className="rounded-2xl border border-[#38bdf8]/30 bg-[#0b1f3f]/75 p-6 text-center space-y-3">
                    <CheckCircle2 className="w-9 h-9 text-[#38bdf8] mx-auto" aria-hidden="true" />
                    <h3 className="font-serif text-2xl text-[#f4f7fb]">Aviso enviado!</h3>
                    <p className="text-xs sm:text-sm text-[#cbd9ec] leading-relaxed max-w-sm mx-auto">
                      Obrigado por avisar sobre <strong className="text-white">{clipTitle}</strong>. A curadoria vai conferir e corrigir o quanto antes.
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="px-5 py-2 text-xs font-semibold rounded-xl bg-[#f4f7fb] text-[#050811] hover:bg-white transition-colors"
                      >
                        Voltar ao título
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <fieldset className="space-y-2">
                      <legend className="text-xs font-medium text-[#cbd9ec] mb-2">
                        O que está acontecendo? *
                      </legend>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {VIDEO_REPORT_REASON_OPTIONS.map((opt) => {
                          const selected = reason === opt.id;
                          return (
                            <label
                              key={opt.id}
                              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                                selected
                                  ? 'bg-[#3b82f6]/20 border-[#38bdf8]/55 text-white'
                                  : 'bg-white/[0.04] border-white/10 text-[#cbd9ec] hover:bg-white/[0.08]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`${formId}-reason`}
                                value={opt.id}
                                checked={selected}
                                onChange={() => setReason(opt.id)}
                                className="mt-0.5 accent-[#38bdf8] shrink-0"
                              />
                              <span className="min-w-0">
                                <span className="block text-xs font-semibold leading-snug">
                                  {opt.label}
                                </span>
                                <span className="block text-[11px] text-[#9db0cb] mt-0.5 leading-snug">
                                  {opt.description}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>

                    <div>
                      <label htmlFor={detailsId} className="block text-xs font-medium text-[#cbd9ec] mb-1">
                        Detalhes {reason === 'other' ? '*' : '(opcional)'}
                      </label>
                      <textarea
                        id={detailsId}
                        rows={3}
                        maxLength={500}
                        required={reason === 'other'}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        placeholder="Ex.: está passando outro filme, aos 15 min fica sem som, ou falta legenda na versão legendada..."
                        className="w-full px-3.5 py-2.5 glass-input rounded-xl text-xs sm:text-sm text-[#f4f7fb] placeholder:text-[#7e92b0] resize-none"
                      />
                    </div>

                    <div>
                      <label htmlFor={contactId} className="block text-xs font-medium text-[#cbd9ec] mb-1">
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
                          Avisar no canal oficial
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="px-4 py-2 text-xs font-medium rounded-xl text-[#9db0cb] hover:text-white hover:bg-white/[0.06] transition-colors"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[#f4f7fb] text-[#050811] shadow-[0_8px_22px_-8px_rgba(56,189,248,0.45)] hover:bg-white disabled:opacity-60 transition-all"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        {submitting ? 'Enviando...' : 'Enviar aviso'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Heart,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { formatFirestoreWriteError } from '../../services/catalogService';
import {
  createDonation,
  deleteDonation,
  fetchSupportData,
  saveSupportConfig,
  updateDonation,
} from '../../services/supportService';
import { DonationEntry, PixKeyType, SupportConfig } from '../../types';
import {
  DEFAULT_SUPPORT_CONFIG,
  formatBrlExact,
  formatDonationDatePtBr,
  getBrasiliaDateKey,
  PIX_KEY_TYPES,
} from '../../utils/support';

interface DonationFormState {
  donorName: string;
  amountBrl: string;
  message: string;
  donatedAt: string;
  isAnonymous: boolean;
}

function emptyDonationForm(): DonationFormState {
  return {
    donorName: '',
    amountBrl: '',
    message: '',
    donatedAt: getBrasiliaDateKey(),
    isAnonymous: false,
  };
}

export function AdminSupportTab() {
  const [config, setConfig] = useState<SupportConfig>(DEFAULT_SUPPORT_CONFIG);
  const [goalInput, setGoalInput] = useState('0');
  const [donations, setDonations] = useState<DonationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [donationForm, setDonationForm] = useState<DonationFormState>(emptyDonationForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savingDonation, setSavingDonation] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [donationFeedback, setDonationFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const data = await fetchSupportData({ forceRefresh: true });
      if (!active) return;
      setConfig(data.config);
      setGoalInput(String(data.config.monthlyGoalBrl || 0));
      setDonations(data.donations);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigFeedback(null);
    try {
      const parsedGoal = Number(String(goalInput).replace(',', '.'));
      const saved = await saveSupportConfig({
        ...config,
        monthlyGoalBrl: Number.isFinite(parsedGoal) && parsedGoal >= 0 ? parsedGoal : 0,
      });
      setConfig(saved);
      setGoalInput(String(saved.monthlyGoalBrl || 0));
      setConfigFeedback({
        type: 'success',
        text: 'Configurações da página /apoiar salvas com sucesso.',
      });
    } catch (err) {
      setConfigFeedback({
        type: 'error',
        text: formatFirestoreWriteError(
          err,
          'Não foi possível salvar as configurações de apoio.'
        ),
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveDonation = async (e: FormEvent) => {
    e.preventDefault();
    setSavingDonation(true);
    setDonationFeedback(null);
    try {
      if (editingId) {
        const updated = await updateDonation(editingId, donationForm);
        setDonations((prev) =>
          prev
            .map((item) => (item.id === editingId ? updated : item))
            .sort((a, b) =>
              b.donatedAt !== a.donatedAt
                ? b.donatedAt.localeCompare(a.donatedAt)
                : b.createdAtMs - a.createdAtMs
            )
        );
        setDonationFeedback({ type: 'success', text: 'Apoio atualizado.' });
        setEditingId(null);
      } else {
        const created = await createDonation(donationForm);
        setDonations((prev) =>
          [created, ...prev].sort((a, b) =>
            b.donatedAt !== a.donatedAt
              ? b.donatedAt.localeCompare(a.donatedAt)
              : b.createdAtMs - a.createdAtMs
          )
        );
        setDonationFeedback({
          type: 'success',
          text: 'Apoio registrado e adicionado ao ranking.',
        });
      }
      setDonationForm(emptyDonationForm());
    } catch (err) {
      const msg =
        err instanceof Error && !err.message.trim().startsWith('{')
          ? err.message
          : formatFirestoreWriteError(err, 'Não foi possível salvar o apoio.');
      setDonationFeedback({ type: 'error', text: msg });
    } finally {
      setSavingDonation(false);
    }
  };

  const startEdit = (entry: DonationEntry) => {
    setEditingId(entry.id);
    setDonationFeedback(null);
    setDonationForm({
      donorName: entry.isAnonymous ? '' : entry.donorName,
      amountBrl: String(entry.amountBrl).replace('.', ','),
      message: entry.message,
      donatedAt: entry.donatedAt || getBrasiliaDateKey(),
      isAnonymous: entry.isAnonymous,
    });
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setDonationFeedback(null);
    try {
      await deleteDonation(id);
      setDonations((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setDonationForm(emptyDonationForm());
      }
      setDonationFeedback({ type: 'success', text: 'Registro removido.' });
    } catch (err) {
      setDonationFeedback({
        type: 'error',
        text: formatFirestoreWriteError(err, 'Não foi possível remover o registro.'),
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center text-sm text-[#9db0cb]">
        Carregando configurações de apoio...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Config Form */}
      <form
        onSubmit={handleSaveConfig}
        className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6"
      >
        <div className="pb-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f0f5fc] inline-flex items-center gap-2">
              <Heart className="w-5 h-5 text-[#fde68a]" aria-hidden="true" />
              Configuração da página de apoio
            </h2>
            <p className="text-xs text-[#8fa4c2] mt-1">
              Defina chave Pix, link externo e meta mensal exibidos para o público em{' '}
              <span className="text-[#c5d4e8]">/apoiar</span>.
            </p>
          </div>
          <Link
            to="/apoiar"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-white/15 bg-white/[0.05] text-[#cbd9ec] hover:text-white hover:bg-white/[0.1] transition-colors w-fit"
          >
            Ver página
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {configFeedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
              configFeedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
                : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
            }`}
          >
            {configFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{configFeedback.text}</span>
          </div>
        )}

        <label className="flex items-center gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            className="w-4 h-4 rounded accent-[#38bdf8]"
          />
          <span className="text-sm font-medium text-[#f0f5fc]">
            Exibir chave Pix e botão de apoio publicamente em /apoiar
          </span>
        </label>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="sup-pix-type"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Tipo de chave Pix
            </label>
            <select
              id="sup-pix-type"
              value={config.pixKeyType}
              onChange={(e) =>
                setConfig({ ...config, pixKeyType: e.target.value as PixKeyType })
              }
              className="w-full h-11 px-3 glass-input rounded-xl text-sm text-[#f0f5fc]"
            >
              {PIX_KEY_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="sup-pix-key"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Chave Pix (ou código Copia e Cola completo)
            </label>
            <input
              id="sup-pix-key"
              type="text"
              maxLength={500}
              value={config.pixKey}
              onChange={(e) => setConfig({ ...config, pixKey: e.target.value })}
              placeholder="Cole sua chave Pix aqui"
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc] font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="sup-holder"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Nome do titular (opcional)
            </label>
            <input
              id="sup-holder"
              type="text"
              maxLength={120}
              value={config.pixHolderName}
              onChange={(e) => setConfig({ ...config, pixHolderName: e.target.value })}
              placeholder="Ex.: Nome que aparece no banco"
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
          <div>
            <label
              htmlFor="sup-city"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Cidade / Estado (opcional)
            </label>
            <input
              id="sup-city"
              type="text"
              maxLength={80}
              value={config.pixCity}
              onChange={(e) => setConfig({ ...config, pixCity: e.target.value })}
              placeholder="Ex.: Fortaleza, CE"
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-white/10">
          <div className="md:col-span-2">
            <label
              htmlFor="sup-ext-url"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Link externo de apoio (opcional — LivePix, Apoia.se, Ko-fi, PicPay)
            </label>
            <input
              id="sup-ext-url"
              type="url"
              maxLength={300}
              value={config.externalUrl}
              onChange={(e) => setConfig({ ...config, externalUrl: e.target.value })}
              placeholder="https://livepix.gg/..."
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
          <div>
            <label
              htmlFor="sup-ext-label"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Texto do botão externo
            </label>
            <input
              id="sup-ext-label"
              type="text"
              maxLength={40}
              value={config.externalLabel}
              onChange={(e) => setConfig({ ...config, externalLabel: e.target.value })}
              placeholder="Apoiar no LivePix"
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-white/10">
          <div>
            <label
              htmlFor="sup-goal"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Meta mensal em R$ (0 oculta barra)
            </label>
            <input
              id="sup-goal"
              type="text"
              inputMode="decimal"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="Ex.: 150"
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc] tabular-nums"
            />
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="sup-goal-label"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Título da meta mensal
            </label>
            <input
              id="sup-goal-label"
              type="text"
              maxLength={120}
              value={config.goalLabel}
              onChange={(e) => setConfig({ ...config, goalLabel: e.target.value })}
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="sup-intro"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Mensagem de apresentação
            </label>
            <textarea
              id="sup-intro"
              rows={3}
              maxLength={500}
              value={config.introMessage}
              onChange={(e) => setConfig({ ...config, introMessage: e.target.value })}
              className="w-full p-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
          <div>
            <label
              htmlFor="sup-instructions"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Instrução para aparecer no Top Apoiadores
            </label>
            <textarea
              id="sup-instructions"
              rows={3}
              maxLength={400}
              value={config.instructions}
              onChange={(e) => setConfig({ ...config, instructions: e.target.value })}
              className="w-full p-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingConfig}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#060d1c] bg-[#f0f5fc] rounded-xl shadow-[0_12px_28px_-10px_rgba(56,189,248,0.5)] hover:bg-white disabled:opacity-50 transition-all"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          {savingConfig ? 'Salvando...' : 'Salvar configurações de apoio'}
        </button>
      </form>

      {/* Donations CRUD */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="pb-4 border-b border-white/10">
          <h3 className="font-serif text-2xl font-medium text-[#f0f5fc]">
            Registrar e gerenciar apoios
          </h3>
          <p className="text-xs text-[#8fa4c2] mt-1">
            Registre doações confirmadas para alimentar a meta mensal e o ranking de Top Apoiadores. Apoios com o mesmo nome são somados automaticamente.
          </p>
        </div>

        {donationFeedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
              donationFeedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
                : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
            }`}
          >
            {donationFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{donationFeedback.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveDonation} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label
                htmlFor="don-name"
                className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
              >
                Nome ou @arroba do apoiador
              </label>
              <input
                id="don-name"
                type="text"
                maxLength={80}
                disabled={donationForm.isAnonymous}
                value={donationForm.donorName}
                onChange={(e) =>
                  setDonationForm({ ...donationForm, donorName: e.target.value })
                }
                placeholder={
                  donationForm.isAnonymous ? 'Apoiador anônimo' : 'Ex.: Mariana ou @mariana'
                }
                className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc] disabled:opacity-50"
              />
            </div>
            <div className="md:col-span-3">
              <label
                htmlFor="don-amount"
                className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
              >
                Valor (R$)
              </label>
              <input
                id="don-amount"
                type="text"
                inputMode="decimal"
                maxLength={16}
                value={donationForm.amountBrl}
                onChange={(e) =>
                  setDonationForm({ ...donationForm, amountBrl: e.target.value })
                }
                placeholder="Ex.: 25,00"
                className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc] tabular-nums"
              />
            </div>
            <div className="md:col-span-4">
              <label
                htmlFor="don-date"
                className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
              >
                Data do apoio
              </label>
              <input
                id="don-date"
                type="date"
                value={donationForm.donatedAt}
                onChange={(e) =>
                  setDonationForm({ ...donationForm, donatedAt: e.target.value })
                }
                className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="don-msg"
              className="block text-xs font-medium text-[#c5d4e8] mb-1.5"
            >
              Recado público (opcional)
            </label>
            <input
              id="don-msg"
              type="text"
              maxLength={240}
              value={donationForm.message}
              onChange={(e) =>
                setDonationForm({ ...donationForm, message: e.target.value })
              }
              placeholder="Ex.: Obrigado por manter esse acervo incrível!"
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={donationForm.isAnonymous}
                onChange={(e) =>
                  setDonationForm({ ...donationForm, isAnonymous: e.target.checked })
                }
                className="w-4 h-4 rounded accent-[#38bdf8]"
              />
              <span className="text-xs sm:text-sm text-[#cbd9ec]">
                Registrar como anônimo (conta na meta, não aparece no pódio nominal)
              </span>
            </label>

            <div className="flex items-center gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setDonationForm(emptyDonationForm());
                    setDonationFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border border-white/20 bg-white/[0.05] text-[#cbd9ec] rounded-xl hover:bg-white/[0.1] transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={savingDonation}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#060d1c] bg-[#f0f5fc] rounded-xl hover:bg-white disabled:opacity-50 transition-all"
              >
                {editingId ? (
                  <Save className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4" aria-hidden="true" />
                )}
                {savingDonation
                  ? 'Salvando...'
                  : editingId
                  ? 'Salvar edição'
                  : 'Adicionar apoio'}
              </button>
            </div>
          </div>
        </form>

        <div className="pt-4 border-t border-white/10">
          {donations.length === 0 ? (
            <p className="text-sm text-[#8fa4c2] py-6 text-center">
              Nenhum apoio registrado ainda.
            </p>
          ) : (
            <ul className="divide-y divide-white/[0.08]">
              {donations.map((entry) => (
                <li
                  key={entry.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#f4f7fb]">
                      {entry.isAnonymous ? 'Apoiador anônimo' : entry.donorName}{' '}
                      <span className="text-[#7dd3fc] font-semibold tabular-nums ml-2">
                        {formatBrlExact(entry.amountBrl)}
                      </span>
                    </p>
                    <p className="text-xs text-[#8fa4c2] mt-0.5 tabular-nums">
                      {formatDonationDatePtBr(entry.donatedAt)}
                      {entry.message ? ` · “${entry.message}”` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 bg-white/[0.05] text-[#cbd9ec] hover:text-white hover:bg-white/[0.1] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === entry.id}
                      onClick={() => void handleDelete(entry.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-400/25 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {deletingId === entry.id ? 'Removendo...' : 'Excluir'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

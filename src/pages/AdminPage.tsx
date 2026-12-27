import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { AdminAnalyticsTab } from '../components/admin/AdminAnalyticsTab';
import { AdminCategoriesTab } from '../components/admin/AdminCategoriesTab';
import { AdminClipsTab } from '../components/admin/AdminClipsTab';
import { AdminNotificationsTab } from '../components/admin/AdminNotificationsTab';
import { AdminRecsTab } from '../components/admin/AdminRecsTab';
import { AdminReportsTab } from '../components/admin/AdminReportsTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { AdminSuggestionsTab } from '../components/admin/AdminSuggestionsTab';
import { AdminSupportTab } from '../components/admin/AdminSupportTab';
import { useCatalog } from '../context/CatalogContext';
import { formatAuthErrorMessage } from '../utils/authErrors';

type AdminTab = 'analytics' | 'clips' | 'recs' | 'categories' | 'suggestions' | 'reports' | 'notifications' | 'support' | 'settings';

export function AdminPage() {
  const [searchParams] = useSearchParams();
  const editClipId = searchParams.get('editar');
  const requestedTab = searchParams.get('aba');
  const { authReady, user, isAdmin, signInWithGoogle, signOutUser } = useCatalog();
  const [activeTab, setActiveTab] = useState<AdminTab>('clips');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (editClipId) {
      setActiveTab('clips');
      return;
    }
    if (requestedTab === 'acessos') setActiveTab('analytics');
    else if (requestedTab === 'categorias') setActiveTab('categories');
    else if (requestedTab === 'recomendacoes') setActiveTab('recs');
    else if (requestedTab === 'sugestoes') setActiveTab('suggestions');
    else if (requestedTab === 'reportes') setActiveTab('reports');
    else if (requestedTab === 'notificacoes') setActiveTab('notifications');
    else if (requestedTab === 'apoios' || requestedTab === 'doacoes') setActiveTab('support');
    else if (requestedTab === 'configuracoes') setActiveTab('settings');
    else if (requestedTab === 'titulos') setActiveTab('clips');
  }, [editClipId, requestedTab]);

  const handleLogin = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const host = typeof window !== 'undefined' ? window.location.hostname : undefined;
      setAuthError(formatAuthErrorMessage(err, host));
    } finally {
      setSigningIn(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center text-sm text-[#9db0cb]">
        Verificando sessão...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <div className="glass-panel rounded-3xl p-8 sm:p-11 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#3b82f6]/15 border border-[#3b82f6]/30 flex items-center justify-center mx-auto mb-5">
            <Lock className="w-6 h-6 text-[#60a5fa]" aria-hidden="true" />
          </div>
          <p className="text-xs tracking-[0.14em] text-[#38bdf8] mb-2">Área restrita</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#f4f7fb]">
            Painel Administrativo
          </h1>
          <p className="mt-3 text-sm text-[#9db0cb] leading-relaxed">
            Apenas a conta administradora autorizada pode cadastrar filmes e séries do Google Drive, recomendações, categorias e destaques do Acervo Queer.
          </p>

          {authError && (
            <p className="mt-4 text-xs text-[#e879a9]">{authError}</p>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleLogin}
            className="mt-7 w-full h-12 px-6 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_12px_28px_-10px_rgba(56,189,248,0.5)] hover:bg-white disabled:opacity-60 transition-all"
          >
            {signingIn ? 'Entrando...' : 'Entrar com Google'}
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <div className="glass-panel rounded-3xl border-[#38bdf8]/30 p-8 sm:p-11 text-center">
          <Lock className="w-9 h-9 text-[#38bdf8] mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-medium text-[#f4f7fb]">
            Acesso não autorizado
          </h1>
          <p className="mt-3 text-sm text-[#cddbed] leading-relaxed">
            Você entrou como <span className="text-white font-medium">{user.email}</span>, mas esta conta não possui permissão de administração do Acervo Queer.
          </p>
          <button
            type="button"
            onClick={signOutUser}
            className="mt-7 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-white/20 bg-white/[0.06] text-[#f4f7fb] rounded-xl hover:bg-white/[0.12] transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Sair desta conta
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14">
      <div className="pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.14em] text-[#60a5fa] mb-2 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Curadoria protegida · {user.email}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#f4f7fb]">
            Painel Administrativo
          </h1>
        </div>

        <button
          type="button"
          onClick={signOutUser}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium glass-panel rounded-xl text-[#cbd9ec] hover:text-white transition-colors w-fit"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sair
        </button>
      </div>

      {/* Tabs */}
      <div
        className="mt-4 glass-panel rounded-2xl p-1.5 inline-flex items-center gap-1 overflow-x-auto max-w-full"
        role="tablist"
        aria-label="Seções do painel administrativo"
      >
        {(
          [
            { id: 'analytics', label: 'Acessos' },
            { id: 'clips', label: 'Filmes e séries' },
            { id: 'recs', label: 'Recomendações' },
            { id: 'categories', label: 'Categorias' },
            { id: 'suggestions', label: 'Sugestões' },
            { id: 'reports', label: 'Reportes' },
            { id: 'notifications', label: 'Notificações' },
            { id: 'support', label: 'Apoios' },
            { id: 'settings', label: 'Destaques e canais' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium rounded-xl whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'bg-[#f4f7fb] text-[#050811] shadow-sm'
                : 'text-[#9db0cb] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {activeTab === 'analytics' && <AdminAnalyticsTab />}
        {activeTab === 'clips' && <AdminClipsTab initialEditId={editClipId} />}
        {activeTab === 'recs' && <AdminRecsTab />}
        {activeTab === 'categories' && <AdminCategoriesTab />}
        {activeTab === 'suggestions' && <AdminSuggestionsTab />}
        {activeTab === 'reports' && <AdminReportsTab />}
        {activeTab === 'notifications' && <AdminNotificationsTab />}
        {activeTab === 'support' && <AdminSupportTab />}
        {activeTab === 'settings' && <AdminSettingsTab />}
      </div>
    </div>
  );
}

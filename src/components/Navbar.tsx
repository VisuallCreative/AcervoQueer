import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Clock, Heart, LogIn, LogOut, Menu, Search, ShieldCheck, Sparkles, User as UserIcon, X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useLibrary } from '../context/LibraryContext';
import { formatAuthErrorMessage } from '../utils/authErrors';
import { NewYearLightsBar, NewYearSparkleAccent } from './NewYearThemeOverlay';
import { GlobalSearchModal } from './GlobalSearchModal';
import { NotificationsDrawer } from './NotificationsDrawer';

const NAV_LINKS = [
  { to: '/', label: 'Início' },
  { to: '/catalogo', label: 'Catálogo' },
  { to: '/novidades', label: 'Novidades' },
  { to: '/ranking', label: 'Ranking' },
  { to: '/minha-lista', label: 'Minha lista' },
  { to: '/apoiar', label: 'Apoiar' },
];

export function Navbar() {
  const location = useLocation();
  const { user, isAdmin, authReady, signInWithGoogle, signOutUser } = useCatalog();
  const { unreadCount } = useLibrary();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
      setAuthModalOpen(false);
      setMobileOpen(false);
    } catch (err) {
      const host = typeof window !== 'undefined' ? window.location.hostname : undefined;
      setAuthError(formatAuthErrorMessage(err, host));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await signOutUser();
  };

  const displayName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Conta';

  return (
    <>
      <header className="sticky top-0 [@media(orientation:landscape)_and_(max-height:560px)]:static z-40 px-3 sm:px-6 pt-3 [@media(orientation:landscape)_and_(max-height:560px)]:pt-2">
        <div className="relative max-w-7xl mx-auto rounded-2xl bg-[#061024]/78 backdrop-blur-2xl border border-amber-100/[0.16] shadow-[0_14px_40px_-14px_rgba(2,6,23,0.9),0_6px_26px_-14px_rgba(244,63,94,0.20)] overflow-visible">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#f4f7fb] whitespace-nowrap shrink-0 hover:text-white transition-colors inline-flex items-center"
            >
              <span className="relative inline-flex items-center mr-2 shrink-0" aria-hidden="true">
                <NewYearSparkleAccent className="w-5 h-5 absolute -top-2 -right-2 drop-shadow-[0_0_6px_rgba(253,224,71,0.65)] pointer-events-none z-10" />
                <img
                  src="/logo-transparent.png"
                  alt=""
                  width={34}
                  height={34}
                  className="w-[34px] h-[34px] object-contain"
                />
              </span>
              Acervo Queer
            </Link>

            <nav className="hidden md:flex items-center gap-7" aria-label="Navegação principal">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
                    isActive(link.to)
                      ? 'text-white border-[#38bdf8]'
                      : 'text-[#9db0cb] border-transparent hover:text-white'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setNotifOpen(false);
                  setSearchOpen(true);
                }}
                aria-label="Buscar filme ou série"
                className="inline-flex items-center justify-center gap-2 h-10 px-2.5 lg:px-3.5 rounded-xl border border-sky-200/20 bg-white/[0.06] text-[#dbeafe] hover:text-white hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
              >
                <Search className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
                <span className="hidden lg:inline text-xs font-medium">Buscar</span>
              </button>

              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setMenuOpen(false);
                    setNotifOpen((prev) => !prev);
                  }}
                  aria-label={
                    unreadCount > 0
                      ? `Notificações (${unreadCount} não lidas)`
                      : 'Notificações'
                  }
                  aria-expanded={notifOpen}
                  className="relative inline-flex items-center justify-center w-10 h-10 rounded-xl border border-sky-200/20 bg-white/[0.06] text-[#dbeafe] hover:text-white hover:bg-white/[0.12] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                >
                  <Bell className="w-4 h-4 text-[#7dd3fc]" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span
                      className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#38bdf8] text-[#050811] text-[10px] font-mono font-bold leading-[18px] text-center tabular-nums ring-2 ring-[#061024] shadow-sm"
                      aria-hidden="true"
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
                <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
              </div>

              {authReady && !user && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAuthModalOpen(true);
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 justify-center px-4 py-2 text-xs font-semibold tracking-wide text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_8px_22px_-8px_rgba(56,189,248,0.45)] hover:bg-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  Entrar
                </button>
              )}

              {authReady && user && (
                <div className="hidden sm:block relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    className="inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-white/[0.07] border border-sky-200/20 hover:bg-white/[0.12] transition-colors text-xs font-medium text-[#f4f7fb]"
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-[#3b82f6]/30 flex items-center justify-center">
                        <UserIcon className="w-3.5 h-3.5 text-[#7dd3fc]" aria-hidden="true" />
                      </span>
                    )}
                    <span className="max-w-[110px] truncate">{displayName}</span>
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#08152e]/95 backdrop-blur-2xl border border-sky-200/20 shadow-[0_20px_50px_-14px_rgba(2,6,23,0.92)] p-2 z-50"
                    >
                      <div className="px-3 py-2 border-b border-white/10 mb-1">
                        <p className="text-xs font-semibold text-[#f4f7fb] truncate">
                          {user.displayName || displayName}
                        </p>
                        <p className="text-[11px] text-[#9db0cb] truncate">{user.email}</p>
                      </div>

                      <Link
                        to="/minha-lista"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#cbd9ec] rounded-xl hover:bg-white/10 hover:text-white transition-colors"
                      >
                        <Heart className="w-4 h-4 text-rose-300" aria-hidden="true" />
                        Favoritos e listas
                      </Link>
                      <Link
                        to="/historico"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#cbd9ec] rounded-xl hover:bg-white/10 hover:text-white transition-colors"
                      >
                        <Clock className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
                        Histórico
                      </Link>
                      <Link
                        to="/recomendacoes"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#cbd9ec] rounded-xl hover:bg-white/10 hover:text-white transition-colors"
                      >
                        <Sparkles className="w-4 h-4 text-violet-300" aria-hidden="true" />
                        Recomendações
                      </Link>
                      <Link
                        to="/notificacoes"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#cbd9ec] rounded-xl hover:bg-white/10 hover:text-white transition-colors"
                      >
                        <Bell className="w-4 h-4 text-[#7dd3fc]" aria-hidden="true" />
                        Notificações
                      </Link>

                      {isAdmin && (
                        <Link
                          to="/admin"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#7dd3fc] rounded-xl hover:bg-white/10 transition-colors"
                        >
                          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                          Painel Admin
                        </Link>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#cbd9ec] rounded-xl hover:bg-white/10 hover:text-white transition-colors"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        Sair da conta
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
                aria-expanded={mobileOpen}
                className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-white/15 bg-white/[0.04] text-[#f4f7fb] hover:bg-white/10 transition-colors"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="px-5" aria-hidden="true">
            <div className="h-[2px] w-full spectrum-rule opacity-85 rounded-full" />
          </div>
          <div className="absolute -bottom-2.5 left-0 right-0 pointer-events-none" aria-hidden="true">
            <NewYearLightsBar count={24} />
          </div>

          {mobileOpen && (
            <div className="md:hidden bg-[#0a1529]/95 backdrop-blur-xl px-4 py-4 border-t border-white/10 rounded-b-2xl">
              <nav className="flex flex-col gap-1" aria-label="Menu móvel">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className={`px-3.5 py-3 text-base font-medium rounded-xl transition-colors ${
                      isActive(link.to)
                        ? 'text-white bg-white/10'
                        : 'text-[#9db0cb] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  to="/historico"
                  onClick={() => setMobileOpen(false)}
                  className="px-3.5 py-2.5 text-sm font-medium text-[#9db0cb] hover:text-white hover:bg-white/5 rounded-xl transition-colors"
                >
                  Histórico
                </Link>
                <Link
                  to="/recomendacoes"
                  onClick={() => setMobileOpen(false)}
                  className="px-3.5 py-2.5 text-sm font-medium text-[#9db0cb] hover:text-white hover:bg-white/5 rounded-xl transition-colors"
                >
                  Recomendações
                </Link>
                <Link
                  to="/categorias"
                  onClick={() => setMobileOpen(false)}
                  className="px-3.5 py-2.5 text-sm font-medium text-[#9db0cb] hover:text-white hover:bg-white/5 rounded-xl transition-colors"
                >
                  Categorias
                </Link>
                <Link
                  to="/notificacoes"
                  onClick={() => setMobileOpen(false)}
                  className="px-3.5 py-2.5 text-sm font-medium text-[#9db0cb] hover:text-white hover:bg-white/5 rounded-xl transition-colors"
                >
                  Notificações {unreadCount > 0 ? `(${unreadCount})` : ''}
                </Link>

                {user ? (
                  <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
                    <p className="px-3.5 py-1 text-xs text-[#9db0cb] truncate">
                      Conectado como <span className="text-white">{user.email}</span>
                    </p>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-[#7dd3fc] rounded-xl bg-[#3b82f6]/15 border border-[#38bdf8]/25"
                      >
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        Painel Admin
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-[#cbd9ec] rounded-xl hover:bg-white/10"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      Sair da conta
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setAuthError(null);
                      setAuthModalOpen(true);
                    }}
                    className="mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl hover:bg-white transition-colors"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    Entrar
                  </button>
                )}
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* Modal de Login */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020617]/75 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-modal-title"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="w-full max-w-md glass-panel rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-7" aria-hidden="true">
              <div className="h-[2px] w-full spectrum-rule opacity-90 rounded-full" />
            </div>
            <div className="p-7 sm:p-8 text-center relative">
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Fechar janela de login"
                className="absolute top-4 right-4 w-8 h-8 rounded-xl flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>

              <p className="font-serif text-3xl text-[#f4f7fb] mb-2">
                <span className="text-[#38bdf8] mr-1.5" aria-hidden="true">𖤐</span>
                Entrar no Acervo
              </p>
              <h2 id="login-modal-title" className="sr-only">
                Entrar no Acervo Queer
              </h2>
              <p className="text-sm text-[#9db0cb] leading-relaxed">
                Entre com sua conta Google para salvar seu <strong className="text-[#cbd9ec]">Continuar assistindo</strong> e guardar exatamente onde você parou em qualquer dispositivo.
              </p>

              {authError && (
                <p role="alert" className="mt-4 text-xs text-[#e879a9]">
                  {authError}
                </p>
              )}

              <button
                type="button"
                disabled={signingIn}
                onClick={handleSignIn}
                className="mt-6 w-full h-12 px-6 inline-flex items-center justify-center gap-2.5 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_12px_28px_-10px_rgba(56,189,248,0.5)] hover:bg-white disabled:opacity-60 transition-all"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                {signingIn ? 'Entrando...' : 'Continuar com Google'}
              </button>
            </div>
          </div>
        </div>
      )}

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}

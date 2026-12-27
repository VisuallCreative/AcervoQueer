/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AnalyticsTracker } from './components/AnalyticsTracker';
import { NewYearCelebrationOverlay } from './components/NewYearThemeOverlay';
import { CookieBanner } from './components/CookieBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { LaunchGate } from './components/LaunchGate';
import { Navbar } from './components/Navbar';
import { NotificationPopup } from './components/NotificationPopup';
import { SeoManager } from './components/SeoManager';
import { CatalogProvider } from './context/CatalogContext';
import { LibraryProvider } from './context/LibraryContext';
import { HomePage } from './pages/HomePage';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const CatalogPage = lazy(() =>
  import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const CategoriesPage = lazy(() =>
  import('./pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage }))
);
const ClipDetailPage = lazy(() =>
  import('./pages/ClipDetailPage').then((m) => ({ default: m.ClipDetailPage }))
);
const CookiesPolicyPage = lazy(() =>
  import('./pages/CookiesPolicyPage').then((m) => ({ default: m.CookiesPolicyPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const RecommendationsPage = lazy(() =>
  import('./pages/RecommendationsPage').then((m) => ({ default: m.RecommendationsPage }))
);
const LibraryPage = lazy(() =>
  import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage }))
);
const RankingPage = lazy(() =>
  import('./pages/RankingPage').then((m) => ({ default: m.RankingPage }))
);
const ReleasesPage = lazy(() =>
  import('./pages/ReleasesPage').then((m) => ({ default: m.ReleasesPage }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const InstallAppPage = lazy(() =>
  import('./pages/InstallAppPage').then((m) => ({ default: m.InstallAppPage }))
);
const SupportPage = lazy(() =>
  import('./pages/SupportPage').then((m) => ({ default: m.SupportPage }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center px-6">
      <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-[#60a5fa] animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CatalogProvider>
        <LibraryProvider>
          <BrowserRouter>
            <ScrollToTop />
            <SeoManager />
            <AnalyticsTracker />
            <LaunchGate>
              <div className="min-h-screen flex flex-col ambient-backdrop text-[#f4f7fb]">
                <NewYearCelebrationOverlay />
                <Navbar />
                <main className="flex-1">
                  <Suspense fallback={<RouteFallback />}>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/catalogo" element={<CatalogPage />} />
                      <Route path="/trecho/:id" element={<ClipDetailPage />} />
                      <Route path="/minha-lista" element={<LibraryPage />} />
                      <Route path="/ranking" element={<RankingPage />} />
                      <Route path="/novidades" element={<ReleasesPage />} />
                      <Route path="/historico" element={<HistoryPage />} />
                      <Route path="/notificacoes" element={<NotificationsPage />} />
                      <Route path="/app" element={<InstallAppPage />} />
                      <Route path="/baixar-app" element={<InstallAppPage />} />
                      <Route path="/recomendacoes" element={<RecommendationsPage />} />
                      <Route path="/categorias" element={<CategoriesPage />} />
                      <Route path="/privacidade" element={<PrivacyPolicyPage />} />
                      <Route path="/cookies" element={<CookiesPolicyPage />} />
                      <Route path="/apoiar" element={<SupportPage />} />
                      <Route path="/admin" element={<AdminPage />} />
                      <Route path="/:slug" element={<ClipDetailPage />} />
                      <Route path="*" element={<HomePage />} />
                    </Routes>
                  </Suspense>
                </main>
                <Footer />
                <NotificationPopup />
                <CookieBanner />
              </div>
            </LaunchGate>
          </BrowserRouter>
        </LibraryProvider>
      </CatalogProvider>
    </ErrorBoundary>
  );
}

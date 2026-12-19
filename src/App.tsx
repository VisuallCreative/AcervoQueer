/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CookieBanner } from './components/CookieBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { CatalogProvider } from './context/CatalogContext';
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
        <BrowserRouter>
          <ScrollToTop />
          <div className="min-h-screen flex flex-col ambient-backdrop text-[#f4f7fb]">
            <Navbar />
            <main className="flex-1">
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/catalogo" element={<CatalogPage />} />
                  <Route path="/trecho/:id" element={<ClipDetailPage />} />
                  <Route path="/recomendacoes" element={<RecommendationsPage />} />
                  <Route path="/categorias" element={<CategoriesPage />} />
                  <Route path="/privacidade" element={<PrivacyPolicyPage />} />
                  <Route path="/cookies" element={<CookiesPolicyPage />} />
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="*" element={<HomePage />} />
                </Routes>
              </Suspense>
            </main>
            <Footer />
            <CookieBanner />
          </div>
        </BrowserRouter>
      </CatalogProvider>
    </ErrorBoundary>
  );
}

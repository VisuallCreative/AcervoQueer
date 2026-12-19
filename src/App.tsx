/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CookieBanner } from './components/CookieBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { CatalogProvider } from './context/CatalogContext';
import { AdminPage } from './pages/AdminPage';
import { CatalogPage } from './pages/CatalogPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ClipDetailPage } from './pages/ClipDetailPage';
import { CookiesPolicyPage } from './pages/CookiesPolicyPage';
import { HomePage } from './pages/HomePage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { RecommendationsPage } from './pages/RecommendationsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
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
            </main>
            <Footer />
            <CookieBanner />
          </div>
        </BrowserRouter>
      </CatalogProvider>
    </ErrorBoundary>
  );
}

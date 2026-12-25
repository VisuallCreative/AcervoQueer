import { useEffect } from 'react';
import { useCatalog } from '../context/CatalogContext';
import {
  recordSignedInSessionIfNeeded,
  recordSiteVisitIfNeeded,
} from '../services/analyticsService';

export function AnalyticsTracker() {
  const { authReady, user, isAdmin } = useCatalog();

  useEffect(() => {
    if (!authReady) return;
    void recordSiteVisitIfNeeded(Boolean(user), isAdmin);
    if (user && !isAdmin) {
      void recordSignedInSessionIfNeeded(isAdmin);
    }
  }, [authReady, user, isAdmin]);

  return null;
}

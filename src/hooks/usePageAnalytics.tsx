import { useEffect, useRef, useState } from 'react';
import {
  trackPageView,
  trackInteraction,
  updateActiveSession,
  removeActiveSession,
  getPageAnalytics,
} from '../lib/analytics';
import { getPageSlug } from '../lib/analytics-utils';

/**
 * Hook to automatically track page views, interactions, and active sessions
 */
export function usePageAnalytics(pageTitle: string) {
  const [pageId, setPageId] = useState<string | null>(null);
  const [activeUsers, setActiveUsers] = useState<number>(0);
  const [analytics, setAnalytics] = useState<any>(null);

  const startTime = useRef<number>(Date.now());
  const maxScroll = useRef<number>(0);
  const heartbeatInterval = useRef<number | null>(null);

  useEffect(() => {
    let view: Awaited<ReturnType<typeof trackPageView>> = null;

    // Track page view on mount
    const initTracking = async () => {
      const result = await trackPageView(pageTitle);

      if (result) {
        view = result;
        setPageId(result.pageId);

        // Start heartbeat for active session
        if (result.pageId) {
          setActiveUsers(await updateActiveSession(result.pageId));

          heartbeatInterval.current = setInterval(async () => {
            setActiveUsers(await updateActiveSession(result.pageId));
          }, 30000); // Update every 30 seconds

          // Get page analytics
          const slug = getPageSlug();
          const analyticsData = await getPageAnalytics(slug);
          setAnalytics(analyticsData);
        }
      }
    };

    initTracking();

    // Track scroll depth
    const handleScroll = () => {
      const windowHeight = window.innerHeight;
      const documentHeight = document.documentElement.scrollHeight;
      const scrollTop = window.scrollY;
      const scrollPercent = (scrollTop / (documentHeight - windowHeight)) * 100;

      maxScroll.current = Math.max(maxScroll.current, scrollPercent);
    };

    window.addEventListener('scroll', handleScroll);

    // Track interaction on unmount
    return () => {
      window.removeEventListener('scroll', handleScroll);

      if (heartbeatInterval.current) {
        clearInterval(heartbeatInterval.current);
      }

      if (view) {
        const duration = (Date.now() - startTime.current) / 1000;
        trackInteraction(view.pageViewId, view.pageId, duration, maxScroll.current);
      }

      // Remove active session
      removeActiveSession();
    };
  }, [pageTitle]); // Only run once on mount

  return {
    pageId,
    activeUsers,
    analytics,
  };
}

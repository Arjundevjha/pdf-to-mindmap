import { useState, useEffect, useCallback } from 'react';
import App from './App';
import { ResearchPage } from './components/research/ResearchPage';

function isResearchPath(pathname: string): boolean {
  return pathname === '/research' || pathname.startsWith('/research/');
}

export function AppRouter() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
  }, []);

  if (isResearchPath(pathname)) {
    return <ResearchPage onNavigateHome={() => navigate('/')} />;
  }

  return <App onNavigateResearch={() => navigate('/research')} />;
}

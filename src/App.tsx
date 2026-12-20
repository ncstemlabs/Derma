import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { CelebrationHost } from './components/layout/CelebrationHost';
import { ToastProvider } from './components/ui/Toast';
import { Dashboard } from './pages/Dashboard';
import { Journal } from './pages/Journal';
import { Onboarding } from './pages/Onboarding';
import { Products } from './pages/Products';
import { Progress } from './pages/Progress';
import { Routine } from './pages/Routine';
import { Settings } from './pages/Settings';
import { DermaProvider, useDerma } from './state/DermaContext';

function ScrollManager() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1));
      const timer = window.setTimeout(() => {
        const target = document.getElementById(id);
        if (target) {
          const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          target.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'start',
          });
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      }, 80);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    return undefined;
  }, [location.pathname, location.hash, location.key]);

  return null;
}

function AppRoutes() {
  const { state } = useDerma();

  if (!state.profile.onboardingComplete) {
    return <Onboarding />;
  }

  return (
    <>
      <ScrollManager />
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/routine" element={<Routine />} />
          <Route path="/products" element={<Products />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <CelebrationHost />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <DermaProvider>
          <AppRoutes />
        </DermaProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

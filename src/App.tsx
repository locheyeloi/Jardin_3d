import { lazy, Suspense, useEffect } from 'react';
import { useStore } from './store';
import { TopBar } from './ui/TopBar';
import { BottomBar } from './ui/BottomBar';
import { Panel } from './ui/Panel';
import { PlantToolBar } from './ui/PlantToolBar';
import { MultiBar } from './ui/MultiBar';
import { Sheets } from './ui/Sheets';
import { Shell } from './ui/app/Shell';

const Scene = lazy(() => import('./three/Scene'));


function Toast() {
  const t = useStore((s) => s.toast);
  useEffect(() => { if (!t) return; const h = setTimeout(() => useStore.setState({ toast: null }), 2600); return () => clearTimeout(h); }, [t]);
  if (!t) return null;
  return <div className="pointer-events-none fixed inset-x-0 top-24 z-50 flex justify-center px-4"><div className="rounded-full bg-black/80 px-4 py-2 text-sm font-semibold text-white shadow-lg">{t.msg}</div></div>;
}

export default function App() {
  useEffect(() => {
    // Empêche le zoom/scroll parasite de Safari (pincement de page, double tap)
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', stop); document.addEventListener('gesturechange', stop);
    return () => { document.removeEventListener('gesturestart', stop); document.removeEventListener('gesturechange', stop); };
  }, []);
  const editing = useStore((s) => s.editing);
  return (
    <>
      {editing ? (
        <div className="fixed inset-0 overflow-hidden bg-[#e8ebdd]">
          <Suspense fallback={<div className="flex h-full items-center justify-center text-leaf-900">Chargement du jardin…</div>}><Scene /></Suspense>
          <TopBar />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col">
            <PlantToolBar />
            <MultiBar />
            <Panel />
            <BottomBar />
          </div>
        </div>
      ) : <Shell />}
      <Sheets />
      <Toast />
    </>
  );
}

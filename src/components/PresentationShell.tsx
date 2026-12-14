import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Maximize2,
  Minimize2,
  Database,
  Sparkles,
} from 'lucide-react';
import { SCENES_META } from '../data/scenesMeta';
import { PresenterNotesDrawer } from './PresenterNotesDrawer';

interface PresentationShellProps {
  currentSceneIndex: number;
  onSelectScene: (index: number) => void;
  children: React.ReactNode;
}

export const PresentationShell: React.FC<PresentationShellProps> = ({
  currentSceneIndex,
  onSelectScene,
  children,
}) => {
  const [notesOpen, setNotesOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const scene = SCENES_META[currentSceneIndex];
  const total = SCENES_META.length;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        onSelectScene(Math.min(total - 1, currentSceneIndex + 1));
      } else if (e.key === 'ArrowLeft') {
        onSelectScene(Math.max(0, currentSceneIndex - 1));
      } else if (e.key.toLowerCase() === 'n') {
        setNotesOpen((prev) => !prev);
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < total) {
          onSelectScene(idx);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentSceneIndex, onSelectScene, total]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            onClick={() => onSelectScene(0)}
            className="flex items-center gap-2.5 text-left group shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Database className="w-4 h-4 text-slate-950 stroke-[2.5]" />
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="text-sm font-extrabold tracking-tight text-white group-hover:text-cyan-300 transition">
                Apache Cassandra
              </div>
              <div className="text-[10px] font-mono text-slate-400">
                Interactive Class Demo
              </div>
            </div>
          </button>

          {/* Chapter Navigation Pills */}
          <nav
            aria-label="Chapters"
            className="flex items-center gap-1 overflow-x-auto py-1 no-scrollbar"
          >
            {SCENES_META.map((s, idx) => {
              const active = idx === currentSceneIndex;
              return (
                <button
                  key={s.id}
                  onClick={() => onSelectScene(idx)}
                  title={`${s.id}. ${s.title}`}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition whitespace-nowrap flex items-center gap-1.5 ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70 border border-transparent'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[10px] font-mono font-bold flex items-center justify-center ${
                      active
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {s.id}
                  </span>
                  <span className="hidden xl:inline">{s.shortTitle}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setNotesOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-semibold transition"
              title="Open Presenter Notes (Shortcut: N)"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Presenter Notes</span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-500/20 text-amber-200">
                N
              </kbd>
            </button>
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/70 text-slate-300 transition"
              title="Toggle Fullscreen"
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Slide Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex flex-col">
        {/* Scene Header + Beginner Takeaway */}
        <div className="mb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-wider mb-1">
              <span>
                Chapter {scene.id} of {total}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-400">{scene.shortTitle}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {scene.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-400 mt-1">{scene.subtitle}</p>
          </div>

          <div className="lg:max-w-md rounded-xl bg-cyan-950/40 border border-cyan-500/25 px-3.5 py-2.5 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-cyan-100/90 leading-snug">
              <span className="font-semibold text-cyan-300">Key Idea: </span>
              {scene.takeaway}
            </p>
          </div>
        </div>

        {/* Animated Scene Content */}
        <div className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={scene.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Bottom Slide Controls */}
      <footer className="border-t border-slate-800/80 bg-slate-950/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            onClick={() => onSelectScene(Math.max(0, currentSceneIndex - 1))}
            disabled={currentSceneIndex === 0}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700/80 text-sm font-medium text-slate-200 transition"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 font-mono">
            <span>Use</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
              ←
            </kbd>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
              →
            </kbd>
            <span>or</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
              1–9
            </kbd>
            <span>to navigate</span>
          </div>

          <button
            onClick={() => onSelectScene(Math.min(total - 1, currentSceneIndex + 1))}
            disabled={currentSceneIndex === total - 1}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-sm font-bold transition shadow-md shadow-cyan-500/20"
          >
            <span>
              {currentSceneIndex === total - 1
                ? 'End of Demo'
                : `Next: ${SCENES_META[currentSceneIndex + 1].shortTitle}`}
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </footer>

      <PresenterNotesDrawer
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        scene={scene}
      />
    </div>
  );
};

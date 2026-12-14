import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Lightbulb, MousePointerClick, HelpCircle } from 'lucide-react';
import { SceneMeta } from '../data/scenesMeta';

interface PresenterNotesDrawerProps {
  open: boolean;
  onClose: () => void;
  scene: SceneMeta;
}

export const PresenterNotesDrawer: React.FC<PresenterNotesDrawerProps> = ({
  open,
  onClose,
  scene,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-slate-900 border-l border-slate-700/80 shadow-2xl z-50 flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                  Presenter Notes • Slide {scene.id}/9
                </p>
                <h2 className="text-lg font-bold text-slate-100">{scene.title}</h2>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
                aria-label="Close presenter notes"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Real-world Analogy */}
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4">
                <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm mb-1.5">
                  <Lightbulb className="w-4 h-4" />
                  <span>Beginner Analogy to Share</span>
                </div>
                <p className="text-sm text-amber-100/90 leading-relaxed">{scene.analogy}</p>
              </div>

              {/* Demo Click Script */}
              <div className="rounded-xl bg-slate-800/70 border border-slate-700/80 p-4">
                <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm mb-2.5">
                  <MousePointerClick className="w-4 h-4" />
                  <span>Live Demo Steps</span>
                </div>
                <ol className="space-y-2.5 text-sm text-slate-200 list-decimal list-inside">
                  {scene.demoCues.map((cue, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {cue}
                    </li>
                  ))}
                </ol>
              </div>

              {/* Likely Q&A */}
              <div className="rounded-xl bg-slate-800/50 border border-slate-700/60 p-4">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm mb-2.5">
                  <HelpCircle className="w-4 h-4" />
                  <span>Likely Class / Professor Q&A</span>
                </div>
                <div className="space-y-3">
                  {scene.qaTips.map((item, idx) => (
                    <div key={idx} className="text-sm">
                      <p className="font-semibold text-slate-100">Q: {item.q}</p>
                      <p className="text-slate-300 mt-0.5 leading-relaxed">A: {item.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 text-xs text-slate-400 flex items-center justify-between">
              <span>Shortcut: Press N to toggle notes</span>
              <span>← / → to change chapters</span>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

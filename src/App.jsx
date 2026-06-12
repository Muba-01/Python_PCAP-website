import React, { useState, useEffect } from 'react';
import QuizEngine from './components/QuizEngine';
import { Sun, Moon } from 'lucide-react';

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem('pcap_dark_mode');
      return saved ? JSON.parse(saved) : false; // Default to Light Mode (White mode)
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = window.document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('pcap_dark_mode', JSON.stringify(darkMode));
  }, [darkMode]);

  return (
    <div className="min-h-screen bg-[#f4f1eb] dark:bg-[#121212] text-zinc-900 dark:text-zinc-100 flex flex-col selection:bg-amber-300 selection:text-black transition-colors duration-200">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full bg-white dark:bg-[#1e1e1e] border-b-[3px] border-zinc-900 dark:border-zinc-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-amber-400 border-2 border-zinc-900 flex items-center justify-center shadow-[2px_2px_0px_0px_#121212]">
              <span className="font-mono font-extrabold text-sm text-zinc-900">PY</span>
            </div>
            <div>
              <span className="font-mono font-black text-base tracking-tight uppercase">PCAP Portal</span>
              <span className="hidden sm:inline-block ml-3 text-[9px] font-bold bg-[#f4f1eb] dark:bg-[#121212] text-zinc-700 dark:text-zinc-400 px-2 py-0.5 border border-zinc-900 dark:border-zinc-500 uppercase font-mono">
                Associate v3.0
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Theme Toggle Button */}
            <button
              onClick={() => setDarkMode(prev => !prev)}
              aria-label="Toggle Theme"
              className="flex items-center gap-2 px-3 py-1.5 border-2 border-zinc-900 dark:border-zinc-200 bg-[#fbbf24] text-zinc-900 font-mono font-bold text-xs uppercase shadow-[2px_2px_0px_0px_rgba(24,24,27,1)] dark:shadow-[2px_2px_0px_0px_rgba(255,255,255,1)] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_0px_rgba(24,24,27,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all duration-100"
            >
              {darkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main content area */}
      <main className="flex-1 w-full max-w-7xl mx-auto pb-12">
        <QuizEngine />
      </main>

      {/* Footer */}
      <footer className="w-full bg-white dark:bg-[#1e1e1e] border-t-[3px] border-zinc-900 dark:border-zinc-200 py-6 px-6 text-center text-xs text-zinc-600 dark:text-zinc-400 font-mono">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 Python PCAP Practice Portal. Built for PCAP Exam readiness.</p>
          <div className="flex gap-4 font-bold">
            <a href="#" className="hover:underline transition">GitHub</a>
            <a href="#" className="hover:underline transition">Terms</a>
            <a href="#" className="hover:underline transition">Privacy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;

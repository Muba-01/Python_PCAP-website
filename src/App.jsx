import React from 'react';
import QuizEngine from './components/QuizEngine';

function App() {
  return (
    <div className="min-h-screen bg-background text-zinc-100 flex flex-col selection:bg-violet-500/30">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <span className="font-mono font-bold text-sm text-zinc-950">Py</span>
            </div>
            <div>
              <span className="font-sans font-bold text-sm tracking-tight text-white">PCAP Portal</span>
              <span className="hidden sm:inline-block ml-2 text-xxs font-semibold bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded border border-zinc-700/60 uppercase">Associate v3.0</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4 text-xs font-sans text-zinc-400">
            <span className="hover:text-zinc-200 transition cursor-pointer">Official syllabus</span>
            <span className="text-zinc-800">|</span>
            <span className="hover:text-zinc-200 transition cursor-pointer">Exam guidelines</span>
          </div>
        </div>
      </header>

      {/* Main content area */}
      <main className="flex-1 w-full max-w-7xl mx-auto pb-12">
        <QuizEngine />
      </main>

      {/* Footer */}
      <footer className="w-full bg-zinc-950 border-t border-zinc-900 py-6 px-6 text-center text-xs text-zinc-600 font-mono">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 Python PCAP Practice Portal. All rights reserved.</p>
          <div className="flex gap-4">
            <a href="#" className="hover:text-zinc-400 transition">GitHub</a>
            <a href="#" className="hover:text-zinc-400 transition">Terms</a>
            <a href="#" className="hover:text-zinc-400 transition">Privacy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;

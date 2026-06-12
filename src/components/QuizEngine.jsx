import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BookOpen, Award, Clock, RotateCcw, CheckCircle2, XCircle, 
  ChevronRight, Sparkles, Filter, Check, HelpCircle, Trophy, 
  Play, ArrowLeft, AlertCircle, Info, ListOrdered, ShieldCheck 
} from 'lucide-react';
import SyntaxHighlighter from './SyntaxHighlighter';
import questionsData from '../data/questions.json';

const EXAM_BLOCKS = [
  "Modules and Packages",
  "Exceptions",
  "Strings",
  "Object-Oriented Programming",
  "Miscellaneous",
  "Bonus questions"
];

// Helper to shuffle array
const shuffleArray = (array) => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

export default function QuizEngine() {
  // --- Persistent State (LocalStorage) ---
  const [attemptedQuestions, setAttemptedQuestions] = useState(() => {
    try {
      const saved = localStorage.getItem('pcap_attempted_questions');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [score, setScore] = useState(() => {
    try {
      const saved = localStorage.getItem('pcap_score');
      return saved ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  // --- Active State ---
  const [mode, setMode] = useState('practice'); // 'practice' | 'exam'
  const [filterBlock, setFilterBlock] = useState('All');
  const [oopOnly, setOopOnly] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  // --- Mock Exam State ---
  const [examStarted, setExamStarted] = useState(false);
  const [examQuestions, setExamQuestions] = useState([]);
  const [examIdx, setExamIdx] = useState(0);
  const [examAnswers, setExamAnswers] = useState({}); // qId -> array of selected options
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [examTimeRemaining, setExamTimeRemaining] = useState(2700); // 45 minutes in seconds
  const [showExamExitConfirm, setShowExamExitConfirm] = useState(false);
  const timerRef = useRef(null);

  // Sync progress to localStorage
  useEffect(() => {
    localStorage.setItem('pcap_attempted_questions', JSON.stringify(attemptedQuestions));
    localStorage.setItem('pcap_score', score.toString());
  }, [attemptedQuestions, score]);

  // Filtered questions for Practice mode
  const filteredQuestions = useMemo(() => {
    let result = questionsData;
    if (oopOnly) {
      result = result.filter(q => q.tags.includes('OOP'));
    } else if (filterBlock !== 'All') {
      result = result.filter(q => q.block === filterBlock);
    }
    return result;
  }, [filterBlock, oopOnly]);

  const currentQuestion = useMemo(() => {
    if (mode === 'practice') {
      return filteredQuestions[currentIdx] || null;
    } else {
      return examQuestions[examIdx] || null;
    }
  }, [mode, filteredQuestions, currentIdx, examQuestions, examIdx]);

  // Adjust index if filtered list size changes
  useEffect(() => {
    if (mode === 'practice') {
      setCurrentIdx(0);
      setSelectedAnswers([]);
      setSubmitted(false);
      setShowExplanation(false);
    }
  }, [filterBlock, oopOnly, mode]);

  // Reset practice progress
  const handleResetProgress = () => {
    if (window.confirm("Are you sure you want to reset all your practice progress?")) {
      setAttemptedQuestions({});
      setScore(0);
      setCurrentIdx(0);
      setSelectedAnswers([]);
      setSubmitted(false);
      setShowExplanation(false);
    }
  };

  // --- Keyboard Shortcuts & Event Handlers ---
  const selectOption = useCallback((optionId) => {
    if (submitted || (mode === 'exam' && examSubmitted)) return;

    const isMultiple = currentQuestion?.correctAnswerIds.length > 1;

    if (isMultiple) {
      setSelectedAnswers(prev => 
        prev.includes(optionId) 
          ? prev.filter(id => id !== optionId) 
          : [...prev, optionId].sort()
      );
    } else {
      setSelectedAnswers([optionId]);
    }
  }, [submitted, examSubmitted, currentQuestion]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore shortcuts if input is focused
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') return;

      const key = e.key.toUpperCase();
      
      // Map keys 1-6 or A-F to options
      if (['A', 'B', 'C', 'D', 'E', 'F'].includes(key)) {
        const optionIdx = key.charCodeAt(0) - 65;
        if (currentQuestion && currentQuestion.options[optionIdx]) {
          selectOption(currentQuestion.options[optionIdx].id);
        }
      } else if (['1', '2', '3', '4', '5', '6'].includes(key)) {
        const optionIdx = parseInt(key, 10) - 1;
        if (currentQuestion && currentQuestion.options[optionIdx]) {
          selectOption(currentQuestion.options[optionIdx].id);
        }
      }

      // Enter key behavior
      if (e.key === 'Enter') {
        if (mode === 'practice') {
          if (selectedAnswers.length > 0 && !submitted) {
            handlePracticeSubmit();
          } else if (submitted) {
            if (!showExplanation) {
              setShowExplanation(true);
            } else {
              handleNextPractice();
            }
          }
        }
      }

      // 'S' key triggers explanation
      if (key === 'S' && mode === 'practice' && submitted) {
        setShowExplanation(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentQuestion, selectOption, selectedAnswers, submitted, showExplanation, mode]);

  // --- Practice Mode Handlers ---
  const handlePracticeSubmit = () => {
    if (selectedAnswers.length === 0 || submitted) return;
    
    const isCorrect = JSON.stringify(selectedAnswers.sort()) === JSON.stringify(currentQuestion.correctAnswerIds.sort());
    
    // Update stats
    setAttemptedQuestions(prev => ({
      ...prev,
      [currentQuestion.id]: {
        isCorrect,
        answers: selectedAnswers,
        timestamp: Date.now()
      }
    }));

    if (isCorrect) {
      setScore(prev => prev + 1);
    }

    setSubmitted(true);
  };

  const handleNextPractice = () => {
    setSelectedAnswers([]);
    setSubmitted(false);
    setShowExplanation(false);
    setCurrentIdx(prev => (prev + 1) % filteredQuestions.length);
  };

  const handlePrevPractice = () => {
    setSelectedAnswers([]);
    setSubmitted(false);
    setShowExplanation(false);
    setCurrentIdx(prev => (prev - 1 + filteredQuestions.length) % filteredQuestions.length);
  };

  // --- Mock Exam Timers & Handlers ---
  const startMockExam = () => {
    // Generate randomized mock exam: 40 questions based on target representation
    // Target: 10 OOP (Block 4), 7 Modules (Block 1), 7 Exceptions (Block 2), 7 Strings (Block 3), 7 Misc (Block 5), 2 Bonus (Block 6)
    const blocks = {
      "Modules and Packages": [],
      "Exceptions": [],
      "Strings": [],
      "Object-Oriented Programming": [],
      "Miscellaneous": [],
      "Bonus questions": []
    };

    questionsData.forEach(q => {
      if (blocks[q.block]) {
        blocks[q.block].push(q);
      }
    });

    const oopQns = shuffleArray(blocks["Object-Oriented Programming"]).slice(0, 10);
    const modQns = shuffleArray(blocks["Modules and Packages"]).slice(0, 7);
    const excQns = shuffleArray(blocks["Exceptions"]).slice(0, 7);
    const strQns = shuffleArray(blocks["Strings"]).slice(0, 7);
    const miscQns = shuffleArray(blocks["Miscellaneous"]).slice(0, 7);
    const bonusQns = shuffleArray(blocks["Bonus questions"]).slice(0, 2);

    const consolidated = [
      ...oopQns, ...modQns, ...excQns, ...strQns, ...miscQns, ...bonusQns
    ];

    // Shuffle the consolidated set
    const shuffledExam = shuffleArray(consolidated);

    setExamQuestions(shuffledExam);
    setExamIdx(0);
    setExamAnswers({});
    setExamSubmitted(false);
    setExamTimeRemaining(2700); // 45 mins
    setExamStarted(true);
    setMode('exam');
  };

  // Timer effect
  useEffect(() => {
    if (examStarted && !examSubmitted && mode === 'exam') {
      timerRef.current = setInterval(() => {
        setExamTimeRemaining(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            submitMockExam(true); // Auto-submit when time is up
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [examStarted, examSubmitted, mode]);

  // Submit Mock Exam
  const submitMockExam = (auto = false) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (!auto && !window.confirm("Are you sure you want to finish and submit your mock exam?")) {
      return;
    }
    setExamSubmitted(true);
  };

  const selectExamOption = (optionId) => {
    if (examSubmitted) return;
    const isMultiple = currentQuestion?.correctAnswerIds.length > 1;
    const currentQId = currentQuestion.id;
    const currentSelections = examAnswers[currentQId] || [];

    if (isMultiple) {
      const updated = currentSelections.includes(optionId)
        ? currentSelections.filter(id => id !== optionId)
        : [...currentSelections, optionId].sort();
      setExamAnswers(prev => ({ ...prev, [currentQId]: updated }));
    } else {
      setExamAnswers(prev => ({ ...prev, [currentQId]: [optionId] }));
    }
  };

  // Score details of Mock Exam
  const examScore = useMemo(() => {
    let correct = 0;
    examQuestions.forEach(q => {
      const selected = examAnswers[q.id] || [];
      const correctAnswers = q.correctAnswerIds;
      if (JSON.stringify(selected.sort()) === JSON.stringify(correctAnswers.sort())) {
        correct++;
      }
    });
    return {
      correct,
      total: examQuestions.length,
      percentage: Math.round((correct / examQuestions.length) * 100),
      passed: correct >= 28 // 70% passing threshold
    };
  }, [examQuestions, examAnswers]);

  // Format time remaining
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Overall database statistics
  const statistics = useMemo(() => {
    const totalQns = questionsData.length;
    const attemptedKeys = Object.keys(attemptedQuestions);
    const totalAttempted = attemptedKeys.length;
    const totalCorrect = attemptedKeys.filter(k => attemptedQuestions[k].isCorrect).length;
    
    // OOP stats
    const totalOop = questionsData.filter(q => q.tags.includes('OOP')).length;
    const oopKeys = attemptedKeys.filter(k => {
      const q = questionsData.find(qn => qn.id === k);
      return q && q.tags.includes('OOP');
    });
    const oopAttempted = oopKeys.length;
    const oopCorrect = oopKeys.filter(k => attemptedQuestions[k].isCorrect).length;

    return {
      totalQns,
      totalAttempted,
      totalCorrect,
      accuracy: totalAttempted ? Math.round((totalCorrect / totalAttempted) * 100) : 0,
      totalOop,
      oopAttempted,
      oopCorrect,
      oopAccuracy: oopAttempted ? Math.round((oopCorrect / oopAttempted) * 100) : 0
    };
  }, [attemptedQuestions]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start w-full max-w-7xl mx-auto px-4 py-6">
      
      {/* --- Sidebar Panel --- */}
      <div className="lg:col-span-1 space-y-6">
        
        {/* Portal Header */}
        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-5 backdrop-blur-md shadow-xl">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-violet-600/10 border border-violet-500/20 rounded-xl text-violet-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold font-sans tracking-tight text-white">
              PCAP Practice
            </h1>
          </div>
          <p className="text-xs text-zinc-400 font-sans leading-relaxed">
            Prepare for the Certified Associate Programmer exam with deep-dive MCQ modules.
          </p>
        </div>

        {/* Mode & Filters */}
        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-5 backdrop-blur-md shadow-xl space-y-4">
          <h2 className="text-sm font-semibold text-zinc-300 font-sans uppercase tracking-wider flex items-center gap-2">
            <Filter className="w-4 h-4 text-violet-400" /> Control Room
          </h2>
          
          {/* Mode Selector */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-950/60 rounded-xl border border-zinc-800">
            <button
              onClick={() => {
                if (mode === 'exam' && examStarted && !examSubmitted) {
                  setShowExamExitConfirm(true);
                } else {
                  setMode('practice');
                }
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold font-sans transition-all ${
                mode === 'practice' 
                  ? 'bg-violet-600/20 border border-violet-500/30 text-violet-300 shadow-md' 
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              Practice
            </button>
            <button
              onClick={() => {
                if (mode === 'practice') {
                  startMockExam();
                }
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold font-sans transition-all flex items-center justify-center gap-1.5 ${
                mode === 'exam' 
                  ? 'bg-violet-600/20 border border-violet-500/30 text-violet-300 shadow-md' 
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              Mock Exam
            </button>
          </div>

          {/* Filter Options (Only in Practice Mode) */}
          {mode === 'practice' && (
            <div className="space-y-3 pt-2">
              {/* OOP Mastery Toggle */}
              <button
                onClick={() => setOopOnly(prev => !prev)}
                className={`w-full py-2.5 px-4 rounded-xl border flex items-center justify-between text-xs font-medium transition-all ${
                  oopOnly 
                    ? 'bg-violet-600/20 border-violet-500/40 text-violet-300 shadow-[0_0_15px_rgba(139,92,246,0.1)]' 
                    : 'bg-zinc-950/40 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Award className={`w-4 h-4 ${oopOnly ? 'text-violet-400' : 'text-zinc-500'}`} />
                  OOP Mastery Mode
                </span>
                {oopOnly ? (
                  <span className="bg-violet-500 text-zinc-950 text-[10px] px-1.5 py-0.5 rounded font-bold uppercase">Active</span>
                ) : (
                  <span className="bg-zinc-800 text-zinc-500 text-[10px] px-1.5 py-0.5 rounded uppercase">Off</span>
                )}
              </button>

              {/* Block Filter Selection */}
              {!oopOnly && (
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-zinc-500 uppercase tracking-wider font-sans">
                    Practice Block
                  </label>
                  <select
                    value={filterBlock}
                    onChange={(e) => setFilterBlock(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 font-sans focus:outline-none focus:border-violet-500/50 cursor-pointer"
                  >
                    <option value="All">All Blocks</option>
                    {EXAM_BLOCKS.map(block => (
                      <option key={block} value={block}>{block}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Stats Panel */}
        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-5 backdrop-blur-md shadow-xl space-y-4">
          <h2 className="text-sm font-semibold text-zinc-300 font-sans uppercase tracking-wider flex items-center gap-2">
            <Trophy className="w-4 h-4 text-violet-400" /> Scoreboard
          </h2>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-zinc-950/60 border border-zinc-800/50 rounded-xl p-3 text-center">
              <span className="text-[10px] font-bold text-zinc-500 uppercase font-sans">Attempted</span>
              <div className="text-xl font-bold text-white font-mono mt-0.5">
                {statistics.totalAttempted}
              </div>
            </div>
            <div className="bg-zinc-950/60 border border-zinc-800/50 rounded-xl p-3 text-center">
              <span className="text-[10px] font-bold text-zinc-500 uppercase font-sans">Correct Rate</span>
              <div className="text-xl font-bold text-violet-400 font-mono mt-0.5">
                {statistics.accuracy}%
              </div>
            </div>
          </div>

          {/* OOP Progress Bar */}
          <div className="space-y-2 pt-2 border-t border-zinc-800/50">
            <div className="flex justify-between text-xs font-sans">
              <span className="text-zinc-400 font-medium">OOP Block Progress</span>
              <span className="text-violet-300 font-semibold font-mono">
                {statistics.oopAttempted} / {statistics.totalOop}
              </span>
            </div>
            <div className="h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-900">
              <div 
                className="h-full bg-violet-600 shadow-[0_0_8px_rgba(139,92,246,0.5)] rounded-full transition-all duration-500" 
                style={{ width: `${(statistics.oopAttempted / statistics.totalOop) * 100 || 0}%` }}
              />
            </div>
            <div className="flex justify-between text-xxs font-mono text-zinc-500">
              <span>Accuracy</span>
              <span>{statistics.oopAccuracy}%</span>
            </div>
          </div>

          {/* Reset Button */}
          <div className="pt-2">
            <button
              onClick={handleResetProgress}
              className="w-full py-1.5 px-3 rounded-lg border border-zinc-800 hover:border-zinc-700/80 hover:bg-zinc-800/20 text-xxs font-semibold text-zinc-500 hover:text-zinc-400 transition-all font-sans flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3 h-3" /> Reset Session Stats
            </button>
          </div>
        </div>

      </div>

      {/* --- Main Quiz Console --- */}
      <div className="lg:col-span-3 space-y-6">
        
        {/* Confirmation Modal for exiting exam */}
        {showExamExitConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="bg-zinc-900 border border-zinc-850 max-w-md w-full rounded-2xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center gap-3 text-rose-500">
                <AlertCircle className="w-6 h-6" />
                <h3 className="text-lg font-bold">Exit Mock Exam?</h3>
              </div>
              <p className="text-sm text-zinc-300 leading-relaxed">
                If you leave the mock exam now, your current progress will be lost. Are you sure you want to go back to Practice mode?
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowExamExitConfirm(false)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-zinc-200 border border-zinc-800 hover:border-zinc-700 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setShowExamExitConfirm(false);
                    setMode('practice');
                    setExamStarted(false);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-xl transition"
                >
                  Exit Exam
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- Exam Results Screen --- */}
        {mode === 'exam' && examSubmitted && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-6 md:p-8 backdrop-blur-md shadow-2xl space-y-6"
          >
            <div className="text-center max-w-md mx-auto space-y-4">
              <div className="inline-flex p-4 rounded-full bg-zinc-950 border border-zinc-800/50 mb-2 relative">
                {examScore.passed ? (
                  <Trophy className="w-12 h-12 text-emerald-400 drop-shadow-[0_0_15px_rgba(16,185,129,0.3)] animate-bounce" />
                ) : (
                  <Award className="w-12 h-12 text-rose-400 drop-shadow-[0_0_15px_rgba(244,63,94,0.3)]" />
                )}
              </div>
              
              <h2 className="text-2xl font-bold font-sans text-white">
                {examScore.passed ? "Congratulations! You Passed!" : "Exam Finished"}
              </h2>
              
              <p className="text-sm text-zinc-400 leading-relaxed font-sans">
                You completed the PCAP Mock Certification Exam. Below are your overall scoring metrics.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="bg-zinc-950/60 border border-zinc-800/50 rounded-xl p-4 text-center">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase font-sans">Correct Items</span>
                  <div className="text-2xl font-bold text-white font-mono mt-1">
                    {examScore.correct} <span className="text-xs text-zinc-500">/ {examScore.total}</span>
                  </div>
                </div>
                <div className="bg-zinc-950/60 border border-zinc-800/50 rounded-xl p-4 text-center">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase font-sans">Score Percentage</span>
                  <div className={`text-2xl font-bold font-mono mt-1 ${examScore.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {examScore.percentage}%
                  </div>
                </div>
              </div>

              <div className="pt-2">
                {examScore.passed ? (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 rounded-full text-xs font-semibold uppercase">
                    <ShieldCheck className="w-4 h-4" /> PCAP Ready (Passing Score: 70%)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-500/10 text-rose-300 border border-rose-500/20 rounded-full text-xs font-semibold uppercase">
                    <AlertCircle className="w-4 h-4" /> Keep Practicing (Passing Score: 70%)
                  </span>
                )}
              </div>

              <div className="flex gap-3 justify-center pt-4">
                <button
                  onClick={() => {
                    setMode('practice');
                    setExamStarted(false);
                  }}
                  className="px-5 py-2.5 text-xs font-semibold text-zinc-300 bg-zinc-950 border border-zinc-850 hover:border-zinc-750 hover:bg-zinc-800/30 rounded-xl transition flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" /> Exit to Practice Mode
                </button>
                <button
                  onClick={startMockExam}
                  className="px-5 py-2.5 text-xs font-semibold text-zinc-950 bg-violet-400 hover:bg-violet-300 rounded-xl transition flex items-center gap-2"
                >
                  <Play className="w-4 h-4" /> Try Another Mock Exam
                </button>
              </div>
            </div>

            {/* Mock Exam review list */}
            <div className="pt-8 border-t border-zinc-850">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <ListOrdered className="w-5 h-5 text-violet-400" /> Review Exam Questions
              </h3>
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                {examQuestions.map((q, idx) => {
                  const selected = examAnswers[q.id] || [];
                  const isCorrect = JSON.stringify(selected.sort()) === JSON.stringify(q.correctAnswerIds.sort());
                  return (
                    <div 
                      key={q.id} 
                      className={`p-4 rounded-xl border bg-zinc-950/40 flex items-start justify-between gap-4 ${
                        isCorrect ? 'border-emerald-500/20' : 'border-rose-500/20'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold font-mono text-zinc-500">#{idx + 1}</span>
                          <span className="text-xs text-zinc-400 font-semibold">{q.block}</span>
                          {q.tags.includes('OOP') && (
                            <span className="text-[9px] font-bold bg-violet-600/10 text-violet-300 border border-violet-500/20 px-1 py-0.25 rounded uppercase">OOP</span>
                          )}
                        </div>
                        <p className="text-sm text-zinc-200 line-clamp-1">{q.questionText}</p>
                      </div>
                      <button
                        onClick={() => {
                          setExamIdx(idx);
                          setExamSubmitted(true);
                          // Temporarily display this question in details
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all ${
                          isCorrect 
                            ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/10' 
                            : 'border-rose-500/30 text-rose-400 bg-rose-500/5 hover:bg-rose-500/10'
                        }`}
                      >
                        {isCorrect ? "Correct" : "Incorrect"} - Review
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* --- Active MCQ Card (Both Practice and Review) --- */}
        {(!examSubmitted || mode === 'exam') && currentQuestion && (
          <div className="space-y-6">
            
            {/* Header info bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-zinc-900/40 border border-zinc-800/80 rounded-2xl px-5 py-3.5 backdrop-blur-md shadow-lg">
              
              <div className="flex items-center gap-2.5">
                <span className="text-xs text-zinc-400 font-semibold bg-zinc-800 border border-zinc-700 px-2.5 py-1 rounded-lg">
                  {mode === 'practice' 
                    ? `Question ${currentIdx + 1} of ${filteredQuestions.length}`
                    : `Exam Question ${examIdx + 1} of ${examQuestions.length}`}
                </span>
                
                <span className="text-xs text-zinc-400 font-medium font-sans">
                  Block: {currentQuestion.block}
                </span>

                {currentQuestion.tags.includes('OOP') && (
                  <span className="text-[10px] font-bold bg-violet-600/10 text-violet-300 border border-violet-500/30 px-2 py-0.5 rounded-full shadow-[0_0_10px_rgba(139,92,246,0.1)]">
                    OOP
                  </span>
                )}
              </div>

              {/* Multiple / Single Choice indicator */}
              <div className="flex items-center gap-2">
                {currentQuestion.correctAnswerIds.length > 1 ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                    <Info className="w-3 h-3" /> Select Multiple Options
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-400 bg-zinc-800/40 border border-zinc-800 px-2 py-0.5 rounded-full">
                    <Info className="w-3 h-3" /> Single Option
                  </span>
                )}
                
                {/* Exam Timer */}
                {mode === 'exam' && !examSubmitted && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold font-mono text-zinc-300 bg-zinc-950 border border-zinc-850 px-3 py-1 rounded-xl">
                    <Clock className="w-4 h-4 text-violet-400" /> {formatTime(examTimeRemaining)}
                  </span>
                )}
              </div>

            </div>

            {/* Main MCQ Content Card */}
            <motion.div 
              key={currentQuestion.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="bg-zinc-900/40 border border-zinc-800/80 rounded-3xl p-6 md:p-8 backdrop-blur-md shadow-2xl space-y-6"
            >
              
              {/* Question Text */}
              <div className="space-y-2">
                <p className="text-base md:text-lg font-medium leading-relaxed font-sans text-zinc-100">
                  {currentQuestion.questionText}
                </p>
              </div>

              {/* Code Block */}
              {currentQuestion.codeSnippet && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xxs font-bold text-zinc-500 uppercase tracking-wider pl-1">
                    <span>Python Code block</span>
                    <span className="font-mono text-zinc-600">pcap_compiler_v1.0</span>
                  </div>
                  <SyntaxHighlighter code={currentQuestion.codeSnippet} />
                </div>
              )}

              {/* Options */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xxs font-bold text-zinc-500 uppercase tracking-wider pl-1">
                  <span>Available Options</span>
                  <span className="hidden sm:inline">Use keyboard shortcuts [A, B, C, D] or [1, 2, 3, 4]</span>
                </div>
                
                <div className="grid grid-cols-1 gap-3">
                  {currentQuestion.options.map((option, idx) => {
                    const isSelected = selectedAnswers.includes(option.id) || (mode === 'exam' && (examAnswers[currentQuestion.id] || []).includes(option.id));
                    const isCorrect = currentQuestion.correctAnswerIds.includes(option.id);
                    
                    // Style states
                    let cardStyle = "bg-zinc-950/40 border-zinc-800 hover:border-zinc-700/80 hover:bg-zinc-800/20";
                    let ringStyle = "border-zinc-700 bg-zinc-900 text-zinc-500";

                    const isSubmitted = submitted || (mode === 'exam' && examSubmitted);
                    
                    if (isSubmitted) {
                      if (isCorrect) {
                        cardStyle = "bg-emerald-950/15 border-emerald-500/50 text-emerald-100";
                        ringStyle = "border-emerald-500 bg-emerald-500/20 text-emerald-400";
                      } else if (isSelected) {
                        cardStyle = "bg-rose-950/15 border-rose-500/50 text-rose-100";
                        ringStyle = "border-rose-500 bg-rose-500/20 text-rose-400";
                      } else {
                        cardStyle = "bg-zinc-950/20 border-zinc-900 text-zinc-500 opacity-60";
                        ringStyle = "border-zinc-800 bg-zinc-900 text-zinc-700";
                      }
                    } else if (isSelected) {
                      cardStyle = "bg-violet-950/20 border-violet-500/50 text-violet-100 shadow-[0_0_15px_rgba(139,92,246,0.1)]";
                      ringStyle = "border-violet-500 bg-violet-600 text-zinc-950 font-bold";
                    }

                    const isMultiple = currentQuestion.correctAnswerIds.length > 1;

                    return (
                      <button
                        key={option.id}
                        onClick={() => {
                          if (mode === 'exam') {
                            selectExamOption(option.id);
                          } else {
                            selectOption(option.id);
                          }
                        }}
                        disabled={submitted || (mode === 'exam' && examSubmitted)}
                        className={`w-full text-left p-4 rounded-xl border flex items-center gap-4 transition-all duration-200 ${cardStyle}`}
                      >
                        {/* Selector indicator */}
                        <div className={`flex-shrink-0 w-6 h-6 flex items-center justify-center border font-mono text-xs transition-all ${
                          isMultiple ? 'rounded-md' : 'rounded-full'
                        } ${ringStyle}`}>
                          {isSubmitted && isCorrect ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            option.id
                          )}
                        </div>

                        {/* Option text */}
                        <div className="font-sans text-sm md:text-base leading-relaxed break-words overflow-hidden">
                          {option.text}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Practice Action Panel */}
              {mode === 'practice' && (
                <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-zinc-800/50">
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={handlePrevPractice}
                      className="flex-1 sm:flex-none px-4 py-3 text-xs font-semibold text-zinc-400 hover:text-zinc-200 border border-zinc-800 hover:border-zinc-700 bg-zinc-950/30 rounded-xl transition"
                    >
                      Previous
                    </button>
                    <button
                      onClick={handleNextPractice}
                      className="flex-1 sm:flex-none px-4 py-3 text-xs font-semibold text-zinc-400 hover:text-zinc-200 border border-zinc-800 hover:border-zinc-700 bg-zinc-950/30 rounded-xl transition"
                    >
                      Skip
                    </button>
                  </div>

                  <div className="flex-1 flex gap-2 justify-end">
                    {submitted ? (
                      <>
                        <button
                          onClick={() => setShowExplanation(prev => !prev)}
                          className={`flex-1 sm:flex-none px-5 py-3 text-xs font-semibold rounded-xl border transition ${
                            showExplanation 
                              ? 'bg-zinc-800 border-zinc-700 text-zinc-200' 
                              : 'bg-zinc-950/40 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-300'
                          }`}
                        >
                          {showExplanation ? "Hide Explanation [S]" : "Show Explanation [S]"}
                        </button>
                        <button
                          onClick={handleNextPractice}
                          className="flex-1 sm:flex-none px-6 py-3 text-xs font-bold bg-violet-600 hover:bg-violet-500 text-white rounded-xl transition flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(139,92,246,0.25)]"
                        >
                          Next Question <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={handlePracticeSubmit}
                        disabled={selectedAnswers.length === 0}
                        className={`w-full sm:w-auto px-8 py-3 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 ${
                          selectedAnswers.length > 0
                            ? 'bg-violet-600 hover:bg-violet-500 text-white shadow-[0_0_15px_rgba(139,92,246,0.25)] cursor-pointer'
                            : 'bg-zinc-900 border border-zinc-850 text-zinc-600 cursor-not-allowed'
                        }`}
                      >
                        Submit Answer <kbd className="hidden sm:inline-block px-1.5 py-0.5 bg-zinc-800 text-zinc-400 text-[10px] rounded font-mono font-bold">Enter</kbd>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Exam Navigation Panel */}
              {mode === 'exam' && (
                <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-zinc-800/50">
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => setExamIdx(prev => Math.max(0, prev - 1))}
                      disabled={examIdx === 0}
                      className={`flex-1 sm:flex-none px-4 py-3 text-xs font-semibold border rounded-xl transition ${
                        examIdx === 0 
                          ? 'border-zinc-900 text-zinc-650 cursor-not-allowed' 
                          : 'text-zinc-400 hover:text-zinc-200 border-zinc-800 hover:border-zinc-700 bg-zinc-950/30'
                      }`}
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setExamIdx(prev => Math.min(examQuestions.length - 1, prev + 1))}
                      disabled={examIdx === examQuestions.length - 1}
                      className={`flex-1 sm:flex-none px-4 py-3 text-xs font-semibold border rounded-xl transition ${
                        examIdx === examQuestions.length - 1 
                          ? 'border-zinc-900 text-zinc-650 cursor-not-allowed' 
                          : 'text-zinc-400 hover:text-zinc-200 border-zinc-800 hover:border-zinc-700 bg-zinc-950/30'
                      }`}
                    >
                      Next
                    </button>
                  </div>

                  <div className="flex-1 flex gap-2 justify-end">
                    {examSubmitted ? (
                      <button
                        onClick={() => {
                          setMode('exam');
                          setExamSubmitted(true); // stay in submission review
                          // Navigate back to overview scroll
                          const resultsHeader = document.querySelector('h2');
                          if (resultsHeader) resultsHeader.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="w-full sm:w-auto px-5 py-3 text-xs font-semibold text-zinc-300 bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-xl transition"
                      >
                        Back to Score Card
                      </button>
                    ) : (
                      <button
                        onClick={() => submitMockExam(false)}
                        className="w-full sm:w-auto px-8 py-3 text-xs font-bold bg-violet-600 hover:bg-violet-500 text-white rounded-xl transition shadow-[0_0_15px_rgba(139,92,246,0.25)]"
                      >
                        Finish & Submit Exam
                      </button>
                    )}
                  </div>
                </div>
              )}

            </motion.div>

            {/* Explanation Section */}
            <AnimatePresence>
              {((mode === 'practice' && showExplanation && submitted) || (mode === 'exam' && examSubmitted)) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-3xl p-6 md:p-8 backdrop-blur-md shadow-2xl space-y-4">
                    <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                      <HelpCircle className="w-5 h-5 text-violet-400" /> Explanation & Rationale
                    </h3>
                    
                    <div className="space-y-4">
                      {/* Correct answer list */}
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-zinc-400 font-medium font-sans">Correct Answer:</span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 rounded font-bold font-mono">
                          {currentQuestion.correctAnswerIds.join(', ')}
                        </span>
                      </div>

                      {/* Explanation content */}
                      {currentQuestion.explanation ? (
                        <p className="text-sm md:text-base leading-relaxed text-zinc-300 font-sans whitespace-pre-line">
                          {currentQuestion.explanation}
                        </p>
                      ) : (
                        <p className="text-sm italic text-zinc-500 font-sans">
                          No additional description was provided for this question. Consult the official Python documentation.
                        </p>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

          </div>
        )}

      </div>
    </div>
  );
}

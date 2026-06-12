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
      
      // Map keys A-F or 1-6 to options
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
            submitMockExam(true);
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

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const statistics = useMemo(() => {
    const totalQns = questionsData.length;
    const attemptedKeys = Object.keys(attemptedQuestions);
    const totalAttempted = attemptedKeys.length;
    const totalCorrect = attemptedKeys.filter(k => attemptedQuestions[k].isCorrect).length;
    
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
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start w-full max-w-7xl mx-auto px-4 py-8">
      
      {/* --- Sidebar Panel --- */}
      <div className="lg:col-span-1 space-y-8">
        
        {/* Portal Header */}
        <div className="bg-white dark:bg-[#1e1e1e] border-[3px] border-zinc-900 dark:border-zinc-200 p-6 shadow-[5px_5px_0px_0px_#121212] dark:shadow-[5px_5px_0px_0px_#ffffff] rounded-none">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-1.5 bg-amber-400 border-2 border-zinc-900 text-zinc-900">
              <Sparkles className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-black font-mono uppercase tracking-tight text-zinc-900 dark:text-zinc-100">
              Console
            </h1>
          </div>
          <p className="text-xs text-zinc-650 dark:text-zinc-400 font-mono leading-relaxed">
            Practice modules focusing heavily on PCAP Exam Block 4 OOP specifications.
          </p>
        </div>

        {/* Mode & Filters */}
        <div className="bg-white dark:bg-[#1e1e1e] border-[3px] border-zinc-900 dark:border-zinc-200 p-6 shadow-[5px_5px_0px_0px_#121212] dark:shadow-[5px_5px_0px_0px_#ffffff] rounded-none space-y-4">
          <h2 className="text-xs font-black text-zinc-900 dark:text-zinc-100 font-mono uppercase tracking-wider flex items-center gap-2">
            <Filter className="w-4 h-4 text-amber-500" /> Controls
          </h2>
          
          {/* Mode Selector */}
          <div className="grid grid-cols-2 border-2 border-zinc-900 dark:border-zinc-300 p-1 bg-[#f4f1eb] dark:bg-[#121212]">
            <button
              onClick={() => {
                if (mode === 'exam' && examStarted && !examSubmitted) {
                  setShowExamExitConfirm(true);
                } else {
                  setMode('practice');
                }
              }}
              className={`py-2 px-3 text-xs font-bold font-mono uppercase transition-all ${
                mode === 'practice' 
                  ? 'bg-amber-400 text-zinc-900 border-2 border-zinc-900 shadow-[2px_2px_0px_0px_#121212]' 
                  : 'text-zinc-650 dark:text-zinc-400 border-2 border-transparent'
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
              className={`py-2 px-3 text-xs font-bold font-mono uppercase transition-all ${
                mode === 'exam' 
                  ? 'bg-amber-400 text-zinc-900 border-2 border-zinc-900 shadow-[2px_2px_0px_0px_#121212]' 
                  : 'text-zinc-650 dark:text-zinc-400 border-2 border-transparent'
              }`}
            >
              Mock Exam
            </button>
          </div>

          {/* Filter Options (Only in Practice Mode) */}
          {mode === 'practice' && (
            <div className="space-y-4 pt-2">
              {/* OOP Mastery Toggle */}
              <button
                onClick={() => setOopOnly(prev => !prev)}
                className={`w-full py-2.5 px-4 border-2 flex items-center justify-between text-xs font-mono font-bold transition-all ${
                  oopOnly 
                    ? 'bg-amber-400 text-zinc-900 border-zinc-900 shadow-[3px_3px_0px_0px_#121212]' 
                    : 'bg-white dark:bg-[#121212] border-zinc-900 dark:border-zinc-350 text-zinc-900 dark:text-zinc-100 shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-zinc-800 dark:text-zinc-200" />
                  OOP Mastery Mode
                </span>
                {oopOnly ? (
                  <span className="bg-zinc-900 text-amber-400 text-[9px] px-1.5 py-0.5 font-bold uppercase">ON</span>
                ) : (
                  <span className="bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-[9px] px-1.5 py-0.5 font-bold uppercase">OFF</span>
                )}
              </button>

              {/* Block Filter Selection */}
              {!oopOnly && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-zinc-600 dark:text-zinc-400 uppercase tracking-wider font-mono">
                    Subject Block
                  </label>
                  <select
                    value={filterBlock}
                    onChange={(e) => setFilterBlock(e.target.value)}
                    className="w-full bg-[#f4f1eb] dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-300 px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none cursor-pointer"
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
        <div className="bg-white dark:bg-[#1e1e1e] border-[3px] border-zinc-900 dark:border-zinc-200 p-6 shadow-[5px_5px_0px_0px_#121212] dark:shadow-[5px_5px_0px_0px_#ffffff] rounded-none space-y-4">
          <h2 className="text-xs font-black text-zinc-900 dark:text-zinc-100 font-mono uppercase tracking-wider flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" /> Stats
          </h2>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#f4f1eb] dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-350 p-3 text-center shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff]">
              <span className="text-[9px] font-bold text-zinc-600 dark:text-zinc-400 uppercase font-mono">Done</span>
              <div className="text-lg font-black text-zinc-900 dark:text-zinc-100 font-mono mt-0.5">
                {statistics.totalAttempted}
              </div>
            </div>
            <div className="bg-[#f4f1eb] dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-350 p-3 text-center shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff]">
              <span className="text-[9px] font-bold text-zinc-600 dark:text-zinc-400 uppercase font-mono">Accuracy</span>
              <div className="text-lg font-black text-amber-500 dark:text-amber-400 font-mono mt-0.5">
                {statistics.accuracy}%
              </div>
            </div>
          </div>

          {/* OOP Progress Bar */}
          <div className="space-y-2.5 pt-2 border-t-2 border-zinc-900 dark:border-zinc-700">
            <div className="flex justify-between text-xs font-mono font-bold">
              <span className="text-zinc-600 dark:text-zinc-400">OOP Progress</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-mono">
                {statistics.oopAttempted}/{statistics.totalOop}
              </span>
            </div>
            <div className="h-4 bg-[#f4f1eb] dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-350 p-0.5">
              <div 
                className="h-full bg-amber-400 border-r-2 border-zinc-900 transition-all duration-500" 
                style={{ width: `${(statistics.oopAttempted / statistics.totalOop) * 100 || 0}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono font-bold text-zinc-500">
              <span>Accuracy</span>
              <span>{statistics.oopAccuracy}%</span>
            </div>
          </div>

          {/* Reset Button */}
          <div className="pt-2">
            <button
              onClick={handleResetProgress}
              className="w-full py-2 px-3 border-2 border-zinc-900 dark:border-zinc-300 bg-white dark:bg-[#121212] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-mono font-bold uppercase shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Stats
            </button>
          </div>
        </div>

      </div>

      {/* --- Main Quiz Console --- */}
      <div className="lg:col-span-3 space-y-8">
        
        {/* Confirmation Modal for exiting exam */}
        {showExamExitConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
            <div className="bg-white dark:bg-[#1e1e1e] border-[3px] border-zinc-900 dark:border-zinc-200 max-w-md w-full p-6 shadow-[6px_6px_0px_0px_#121212] dark:shadow-[6px_6px_0px_0px_#ffffff] space-y-4 rounded-none">
              <div className="flex items-center gap-3 text-red-500">
                <AlertCircle className="w-6 h-6 text-red-600" />
                <h3 className="text-lg font-black font-mono uppercase">Exit Mock Exam?</h3>
              </div>
              <p className="text-sm text-zinc-700 dark:text-zinc-350 leading-relaxed font-mono">
                Current progress inside this exam will be discarded. Go back to Practice mode?
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowExamExitConfirm(false)}
                  className="px-4 py-2 text-xs font-bold font-mono uppercase border-2 border-zinc-900 dark:border-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-none transition"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setShowExamExitConfirm(false);
                    setMode('practice');
                    setExamStarted(false);
                  }}
                  className="px-4 py-2 text-xs font-bold font-mono uppercase bg-red-500 text-zinc-900 border-2 border-zinc-900 rounded-none transition"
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
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white dark:bg-[#1e1e1e] border-[3px] border-zinc-900 dark:border-zinc-200 p-6 md:p-8 shadow-[6px_6px_0px_0px_#121212] dark:shadow-[6px_6px_0px_0px_#ffffff] space-y-6 rounded-none"
          >
            <div className="text-center max-w-md mx-auto space-y-5">
              <div className="inline-flex p-4 bg-amber-400 border-3 border-zinc-900 shadow-[4px_4px_0px_0px_#121212] rounded-none">
                {examScore.passed ? (
                  <Trophy className="w-12 h-12 text-zinc-900" />
                ) : (
                  <Award className="w-12 h-12 text-zinc-900" />
                )}
              </div>
              
              <h2 className="text-xl font-black font-mono uppercase text-zinc-900 dark:text-zinc-100">
                {examScore.passed ? "MOCK EXAM PASSED!" : "EXAM COMPLETED"}
              </h2>
              
              <p className="text-xs font-mono text-zinc-650 dark:text-zinc-400 leading-relaxed">
                Verification report of PCAP mock scoring rules. Passing threshold requires 70%.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="bg-[#f4f1eb] dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-350 p-4 text-center shadow-[3px_3px_0px_0px_#121212] dark:shadow-[3px_3px_0px_0px_#ffffff]">
                  <span className="text-[9px] font-bold text-zinc-600 dark:text-zinc-400 uppercase font-mono">Score</span>
                  <div className="text-xl font-black text-zinc-900 dark:text-zinc-100 font-mono mt-1">
                    {examScore.correct} <span className="text-xs text-zinc-500">/ {examScore.total}</span>
                  </div>
                </div>
                <div className="bg-[#f4f1eb] dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-350 p-4 text-center shadow-[3px_3px_0px_0px_#121212] dark:shadow-[3px_3px_0px_0px_#ffffff]">
                  <span className="text-[9px] font-bold text-zinc-600 dark:text-zinc-400 uppercase font-mono">Percentage</span>
                  <div className={`text-xl font-black font-mono mt-1 ${examScore.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-650 dark:text-red-400'}`}>
                    {examScore.percentage}%
                  </div>
                </div>
              </div>

              <div className="pt-2">
                {examScore.passed ? (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-100 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300 border-2 border-zinc-900 dark:border-zinc-200 font-mono text-xs font-bold uppercase shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff]">
                    <ShieldCheck className="w-4 h-4" /> PCAP READY
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-100 dark:bg-red-950/35 text-red-800 dark:text-red-300 border-2 border-zinc-900 dark:border-zinc-200 font-mono text-xs font-bold uppercase shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff]">
                    <AlertCircle className="w-4 h-4" /> INSUFFICIENT SCORE
                  </span>
                )}
              </div>

              <div className="flex gap-4 justify-center pt-4">
                <button
                  onClick={() => {
                    setMode('practice');
                    setExamStarted(false);
                  }}
                  className="px-5 py-2.5 text-xs font-bold font-mono uppercase bg-white dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 shadow-[3px_3px_0px_0px_#121212] dark:shadow-[3px_3px_0px_0px_#ffffff] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" /> Practice Mode
                </button>
                <button
                  onClick={startMockExam}
                  className="px-5 py-2.5 text-xs font-bold font-mono uppercase bg-amber-400 text-zinc-900 border-2 border-zinc-900 hover:bg-amber-300 shadow-[3px_3px_0px_0px_#121212] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center gap-2"
                >
                  <Play className="w-4 h-4" /> Restart Exam
                </button>
              </div>
            </div>

            {/* Mock Exam review list */}
            <div className="pt-8 border-t-2 border-zinc-900 dark:border-zinc-700">
              <h3 className="text-md font-black font-mono uppercase text-zinc-900 dark:text-zinc-100 mb-4 flex items-center gap-2">
                <ListOrdered className="w-5 h-5 text-amber-500" /> Review Exam Answers
              </h3>
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                {examQuestions.map((q, idx) => {
                  const selected = examAnswers[q.id] || [];
                  const isCorrect = JSON.stringify(selected.sort()) === JSON.stringify(q.correctAnswerIds.sort());
                  return (
                    <div 
                      key={q.id} 
                      className={`p-4 border-2 bg-white dark:bg-[#121212] flex items-center justify-between gap-4 rounded-none ${
                        isCorrect 
                          ? 'border-emerald-500/80 shadow-[2px_2px_0px_0px_#10b981]' 
                          : 'border-red-500/80 shadow-[2px_2px_0px_0px_#ef4444]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-xs font-bold text-zinc-650 dark:text-zinc-500">#{idx + 1}</span>
                          <span className="text-[10px] text-zinc-500">{q.block}</span>
                          {q.tags.includes('OOP') && (
                            <span className="text-[9px] font-bold bg-[#f4f1eb] dark:bg-[#1e1e1e] border border-zinc-900 dark:border-zinc-500 px-1.5 py-0.25 rounded-none uppercase">OOP</span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300 line-clamp-1">{q.questionText}</p>
                      </div>
                      <button
                        onClick={() => {
                          setExamIdx(idx);
                          setExamSubmitted(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`text-[10px] font-bold font-mono uppercase px-3 py-1.5 border-2 transition-all rounded-none ${
                          isCorrect 
                            ? 'border-emerald-500 text-emerald-650 dark:text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/10' 
                            : 'border-red-500 text-red-650 dark:text-red-450 bg-red-500/5 hover:bg-red-500/10'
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

        {/* --- Active MCQ Card --- */}
        {(!examSubmitted || mode === 'exam') && currentQuestion && (
          <div className="space-y-8">
            
            {/* Header info bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#1e1e1e] border-[3px] border-zinc-900 dark:border-zinc-200 px-6 py-4 shadow-[5px_5px_0px_0px_#121212] dark:shadow-[5px_5px_0px_0px_#ffffff] rounded-none">
              
              <div className="flex items-center gap-3 font-mono">
                <span className="text-xs font-bold bg-[#f4f1eb] dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-350 px-2.5 py-1">
                  {mode === 'practice' 
                    ? `${currentIdx + 1} / ${filteredQuestions.length}`
                    : `Exam Q: ${examIdx + 1}/${examQuestions.length}`}
                </span>
                
                <span className="text-xxs font-bold text-zinc-550 dark:text-zinc-400 uppercase hidden sm:inline">
                  {currentQuestion.block}
                </span>

                {currentQuestion.tags.includes('OOP') && (
                  <span className="text-[10px] font-bold bg-amber-400 text-zinc-900 border border-zinc-900 px-2 py-0.5 uppercase">
                    OOP
                  </span>
                )}
              </div>

              {/* Multiple / Single Choice indicator */}
              <div className="flex items-center gap-3 font-mono">
                {currentQuestion.correctAnswerIds.length > 1 ? (
                  <span className="inline-flex items-center gap-1.5 text-[9px] font-black text-amber-600 dark:text-amber-400 bg-amber-400/10 border border-amber-500 px-2.5 py-1 uppercase">
                    <Info className="w-3.5 h-3.5" /> Multiple Choice
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[9px] font-bold text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 uppercase">
                    <Info className="w-3.5 h-3.5" /> Single Option
                  </span>
                )}
                
                {/* Exam Timer */}
                {mode === 'exam' && !examSubmitted && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-100 bg-[#fbbf24] border-2 border-zinc-900 dark:border-zinc-200 px-3 py-1">
                    <Clock className="w-4 h-4 text-zinc-900" /> {formatTime(examTimeRemaining)}
                  </span>
                )}
              </div>

            </div>

            {/* Main MCQ Content Card */}
            <motion.div 
              key={currentQuestion.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="bg-white dark:bg-[#1e1e1e] border-[3px] border-zinc-900 dark:border-zinc-200 p-6 md:p-8 shadow-[6px_6px_0px_0px_#121212] dark:shadow-[6px_6px_0px_0px_#ffffff] rounded-none space-y-6"
            >
              
              {/* Question Text */}
              <div className="space-y-2">
                <p className="text-base font-bold leading-relaxed text-zinc-900 dark:text-zinc-100">
                  {currentQuestion.questionText}
                </p>
              </div>

              {/* Code Block */}
              {currentQuestion.codeSnippet && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold font-mono text-zinc-500 uppercase tracking-wider pl-1">
                    <span>Python Code snippet</span>
                  </div>
                  <SyntaxHighlighter code={currentQuestion.codeSnippet} />
                </div>
              )}

              {/* Options */}
              <div className="space-y-4">
                <div className="flex items-center justify-between text-[10px] font-bold font-mono text-zinc-550 dark:text-zinc-400 uppercase tracking-wider pl-1">
                  <span>Choose Answer</span>
                  <span className="hidden sm:inline">Use keyboard shortcuts [A, B, C, D]</span>
                </div>
                
                <div className="grid grid-cols-1 gap-3">
                  {currentQuestion.options.map((option, idx) => {
                    const isSelected = selectedAnswers.includes(option.id) || (mode === 'exam' && (examAnswers[currentQuestion.id] || []).includes(option.id));
                    const isCorrect = currentQuestion.correctAnswerIds.includes(option.id);
                    
                    // Style states - Neo-Brutalist
                    let cardStyle = "bg-white dark:bg-[#121212] border-zinc-900 dark:border-zinc-300 text-zinc-900 dark:text-zinc-100 shadow-[3px_3px_0px_0px_#121212] dark:shadow-[3px_3px_0px_0px_#ffffff] hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-[4px_4px_0px_0px_#121212] dark:hover:shadow-[4px_4px_0px_0px_#ffffff]";
                    let indicatorStyle = "border-zinc-900 dark:border-zinc-300 bg-[#f4f1eb] dark:bg-[#1e1e1e] text-zinc-700 dark:text-zinc-300";

                    const isSubmitted = submitted || (mode === 'exam' && examSubmitted);
                    
                    if (isSubmitted) {
                      if (isCorrect) {
                        cardStyle = "bg-emerald-200 dark:bg-emerald-900/60 border-zinc-900 dark:border-zinc-200 text-zinc-900 dark:text-zinc-100 shadow-[3px_3px_0px_0px_#121212] dark:shadow-[3px_3px_0px_0px_#ffffff] font-bold";
                        indicatorStyle = "border-zinc-900 dark:border-zinc-200 bg-emerald-500 text-zinc-950 font-black";
                      } else if (isSelected) {
                        cardStyle = "bg-red-200 dark:bg-red-950/60 border-zinc-900 dark:border-zinc-200 text-zinc-900 dark:text-zinc-100 shadow-[3px_3px_0px_0px_#121212] dark:shadow-[3px_3px_0px_0px_#ffffff]";
                        indicatorStyle = "border-zinc-900 dark:border-zinc-200 bg-red-500 text-zinc-950 font-black";
                      } else {
                        cardStyle = "bg-zinc-100 dark:bg-zinc-900/40 border-zinc-300 dark:border-zinc-800 text-zinc-400 dark:text-zinc-650 opacity-60 shadow-none";
                        indicatorStyle = "border-zinc-300 dark:border-zinc-800 bg-zinc-200 dark:bg-zinc-900 text-zinc-400 dark:text-zinc-650";
                      }
                    } else if (isSelected) {
                      cardStyle = "bg-amber-100 dark:bg-[#38260b]/40 border-zinc-900 dark:border-zinc-200 text-zinc-900 dark:text-zinc-100 shadow-[3px_3px_0px_0px_#121212] dark:shadow-[3px_3px_0px_0px_#ffffff] translate-x-[1px] translate-y-[1px] shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff] font-bold";
                      indicatorStyle = "border-zinc-900 dark:border-zinc-200 bg-amber-400 text-zinc-900 font-extrabold";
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
                        className={`w-full text-left p-4 border-2 flex items-center gap-4 transition-all duration-150 rounded-none active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${cardStyle}`}
                      >
                        {/* Selector indicator */}
                        <div className={`flex-shrink-0 w-6 h-6 flex items-center justify-center border-2 font-mono font-bold text-xs transition-all ${
                          isMultiple ? 'rounded-none' : 'rounded-none'
                        } ${indicatorStyle}`}>
                          {isSubmitted && isCorrect ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            option.id
                          )}
                        </div>

                        {/* Option text */}
                        <div className="font-mono text-sm leading-relaxed break-words overflow-hidden">
                          {option.text}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Practice Action Panel */}
              {mode === 'practice' && (
                <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t-2 border-zinc-900 dark:border-zinc-700">
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={handlePrevPractice}
                      className="flex-1 sm:flex-none px-4 py-3 text-xs font-bold font-mono uppercase bg-white dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none rounded-none transition"
                    >
                      Prev
                    </button>
                    <button
                      onClick={handleNextPractice}
                      className="flex-1 sm:flex-none px-4 py-3 text-xs font-bold font-mono uppercase bg-white dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none rounded-none transition"
                    >
                      Skip
                    </button>
                  </div>

                  <div className="flex-1 flex gap-2 justify-end">
                    {submitted ? (
                      <>
                        <button
                          onClick={() => setShowExplanation(prev => !prev)}
                          className={`flex-1 sm:flex-none px-5 py-3 text-xs font-bold font-mono uppercase border-2 transition rounded-none shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff] ${
                            showExplanation 
                              ? 'bg-zinc-200 dark:bg-zinc-800 border-zinc-900 dark:border-zinc-300 text-zinc-900 dark:text-zinc-100' 
                              : 'bg-white dark:bg-[#121212] border-zinc-900 dark:border-zinc-350 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {showExplanation ? "Hide Rationale" : "Show Rationale"}
                        </button>
                        <button
                          onClick={handleNextPractice}
                          className="flex-1 sm:flex-none px-6 py-3 text-xs font-black font-mono uppercase bg-amber-400 text-zinc-900 border-2 border-zinc-900 hover:bg-amber-300 shadow-[3px_3px_0px_0px_#121212] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none rounded-none transition flex items-center justify-center gap-1.5"
                        >
                          Next <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={handlePracticeSubmit}
                        disabled={selectedAnswers.length === 0}
                        className={`w-full sm:w-auto px-8 py-3 text-xs font-black font-mono uppercase border-2 rounded-none transition flex items-center justify-center gap-2 ${
                          selectedAnswers.length > 0
                            ? 'bg-amber-400 hover:bg-amber-300 text-zinc-900 border-zinc-900 shadow-[3px_3px_0px_0px_#121212] cursor-pointer active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
                            : 'bg-zinc-200 dark:bg-zinc-800 border-zinc-400 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 cursor-not-allowed shadow-none'
                        }`}
                      >
                        Submit Answer <span className="hidden sm:inline-block px-1.5 py-0.5 bg-zinc-900 text-amber-400 text-[9px] rounded-none">Enter</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Exam Navigation Panel */}
              {mode === 'exam' && (
                <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t-2 border-zinc-900 dark:border-zinc-700">
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => setExamIdx(prev => Math.max(0, prev - 1))}
                      disabled={examIdx === 0}
                      className={`flex-1 sm:flex-none px-4 py-3 text-xs font-bold font-mono uppercase border-2 rounded-none transition ${
                        examIdx === 0 
                          ? 'border-zinc-300 dark:border-zinc-800 text-zinc-400 dark:text-zinc-650 cursor-not-allowed shadow-none bg-[#f4f1eb] dark:bg-[#1e1e1e]/20' 
                          : 'text-zinc-900 dark:text-zinc-100 bg-white dark:bg-[#121212] border-zinc-900 dark:border-zinc-300 shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff]'
                      }`}
                    >
                      Prev
                    </button>
                    <button
                      onClick={() => setExamIdx(prev => Math.min(examQuestions.length - 1, prev + 1))}
                      disabled={examIdx === examQuestions.length - 1}
                      className={`flex-1 sm:flex-none px-4 py-3 text-xs font-bold font-mono uppercase border-2 rounded-none transition ${
                        examIdx === examQuestions.length - 1 
                          ? 'border-zinc-300 dark:border-zinc-800 text-zinc-400 dark:text-zinc-650 cursor-not-allowed shadow-none bg-[#f4f1eb] dark:bg-[#1e1e1e]/20' 
                          : 'text-zinc-900 dark:text-zinc-100 bg-white dark:bg-[#121212] border-zinc-900 dark:border-zinc-300 shadow-[2px_2px_0px_0px_#121212] dark:shadow-[2px_2px_0px_0px_#ffffff]'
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
                          setExamSubmitted(true);
                          const resultsHeader = document.querySelector('h2');
                          if (resultsHeader) resultsHeader.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="w-full sm:w-auto px-5 py-3 text-xs font-bold font-mono uppercase bg-white dark:bg-[#121212] border-2 border-zinc-900 dark:border-zinc-300 shadow-[3px_3px_0px_0px_#121212] dark:shadow-[3px_3px_0px_0px_#ffffff] rounded-none transition"
                      >
                        Back to Score Card
                      </button>
                    ) : (
                      <button
                        onClick={() => submitMockExam(false)}
                        className="w-full sm:w-auto px-8 py-3 text-xs font-black font-mono uppercase bg-amber-400 text-zinc-900 border-2 border-zinc-900 hover:bg-amber-300 shadow-[3px_3px_0px_0px_#121212] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none rounded-none transition"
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
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="bg-white dark:bg-[#1e1e1e] border-[3px] border-zinc-900 dark:border-zinc-200 p-6 md:p-8 shadow-[6px_6px_0px_0px_#121212] dark:shadow-[6px_6px_0px_0px_#ffffff] space-y-4 rounded-none">
                    <h3 className="text-xs font-black font-mono uppercase tracking-wider flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
                      <HelpCircle className="w-5 h-5 text-amber-500" /> Explanation
                    </h3>
                    
                    <div className="space-y-4">
                      {/* Correct answer list */}
                      <div className="flex items-center gap-2 text-xs font-mono">
                        <span className="text-zinc-500 uppercase font-bold">Correct Option:</span>
                        <span className="inline-flex items-center px-2.5 py-0.5 bg-emerald-250 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-2 border-zinc-900 dark:border-zinc-200 font-black">
                          {currentQuestion.correctAnswerIds.join(', ')}
                        </span>
                      </div>

                      {/* Explanation content */}
                      {currentQuestion.explanation ? (
                        <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 font-mono whitespace-pre-line">
                          {currentQuestion.explanation}
                        </p>
                      ) : (
                        <p className="text-xs italic text-zinc-500 font-mono">
                          No explanation details available for this item. Consult certified documentation.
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

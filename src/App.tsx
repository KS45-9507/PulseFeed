/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Activity, Star, MessageSquare, TrendingUp, Users, Heart, Shield, LogOut, UserCircle, LogIn } from 'lucide-react';
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  limit,
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { auth, db } from './firebase';
import { Feedback, SentimentType } from './types';
import { COLORS, ACCENTS, INITIAL_FEEDBACK, SENTIMENT_TAGS } from './constants';
import { cn } from './lib/utils';

// --- Error Handling ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Sub-components ---

const GlassCard = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn(
    "bg-white/5 border border-white/10 rounded-[2rem] p-8 backdrop-blur-2xl relative overflow-hidden",
    className
  )}>
    {children}
  </div>
);

const Gauge = ({ value }: { value: number }) => {
  const percentage = (value / 5) * 100;
  const strokeDashoffset = 691 - (691 * percentage) / 100;

  return (
    <div className="relative">
      <svg className="w-48 h-48 -rotate-90 md:w-64 md:h-64">
        <circle cx="128" cy="128" r="110" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-white/5" />
        <circle 
          cx="128" 
          cy="128" 
          r="110" 
          stroke="url(#grad)" 
          strokeWidth="16" 
          fill="transparent" 
          strokeDasharray="691" 
          style={{ strokeDashoffset, transition: 'stroke-dashoffset 1.5s cubic-bezier(0.16, 1, 0.3, 1)' }} 
          strokeLinecap="round" 
        />
        <defs>
          <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#bf5af2' }} />
            <stop offset="100%" style={{ stopColor: '#00d2ff' }} />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-6xl md:text-8xl font-black text-white leading-none tracking-tighter drop-shadow-[0_0_20px_rgba(255,255,255,0.3)]">{value.toFixed(1)}</div>
        <div className="text-cyan-400 font-bold text-sm md:text-xl mt-2 tracking-[0.2em] uppercase">Pulse.Link</div>
      </div>
    </div>
  );
};

// --- Main App Component ---

export default function App() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  
  const [currentRating, setCurrentRating] = useState(3);
  const [selectedSentiment, setSelectedSentiment] = useState<SentimentType | null>(null);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Auth Logic ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const login = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  // --- Firestore Real-time Sync ---
  useEffect(() => {
    if (!user) {
      setFeedbacks(INITIAL_FEEDBACK); // Show local defaults if logged out
      return;
    }

    const feedbacksRef = collection(db, 'feedbacks');
    const q = query(feedbacksRef, orderBy('timestamp', 'desc'), limit(15));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Feedback[];
      setFeedbacks(docs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'feedbacks');
    });

    return () => unsubscribe();
  }, [user]);

  const averageRating = useMemo(() => {
    if (feedbacks.length === 0) return 0;
    return feedbacks.reduce((acc, f) => acc + f.rating, 0) / feedbacks.length;
  }, [feedbacks]);

  const sentimentStats = useMemo(() => {
    return feedbacks.reduce((acc, f) => {
      acc[f.sentiment] = (acc[f.sentiment] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }, [feedbacks]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSentiment || !user) return;
    setIsSubmitting(true);
    
    try {
      const feedbackData: Omit<Feedback, 'id'> = {
        rating: currentRating,
        sentiment: selectedSentiment,
        comment: comment.trim() || undefined,
        timestamp: Date.now(),
        userId: user.uid,
        userName: user.displayName || 'Anonymous_User',
        userAvatar: user.photoURL || '👤',
      };

      await addDoc(collection(db, 'feedbacks'), feedbackData);
      
      setIsSubmitting(false);
      setSelectedSentiment(null);
      setComment('');
    } catch (error) {
      setIsSubmitting(false);
      handleFirestoreError(error, OperationType.CREATE, 'feedbacks');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Activity className="w-12 h-12 text-cyan-400 animate-pulse" />
          <div className="text-white/40 font-mono text-xs tracking-widest uppercase">Initializing_Secure_Link...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-black text-white font-sans flex items-center justify-center p-8 overflow-hidden relative">
        <div className="absolute top-[-100px] left-[-100px] w-[500px] h-[500px] bg-purple-600/10 blur-[150px] rounded-full" />
        <div className="absolute bottom-[-100px] right-[-100px] w-[600px] h-[600px] bg-cyan-600/10 blur-[120px] rounded-full" />
        
        <GlassCard className="max-w-md w-full text-center space-y-8 py-16 border-white/5 relative z-10">
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="p-4 bg-white/5 rounded-3xl border border-white/10">
                <Activity className="w-12 h-12 text-cyan-400" />
              </div>
            </div>
            <h1 className="text-4xl font-black italic tracking-tighter">VIBE<span className="text-cyan-400">SYNC</span></h1>
            <p className="text-slate-400 text-sm">Real-time enterprise feedback telemetry. Authenticate to sync your pulse.</p>
          </div>
          
          <button 
            onClick={login}
            className="w-full py-4 rounded-2xl bg-white text-black font-bold flex items-center justify-center gap-3 hover:bg-cyan-400 transition-colors"
          >
            <LogIn className="w-5 h-5" />
            Connect via Google
          </button>

          <footer className="pt-8 border-t border-white/5">
            <p className="text-[10px] font-mono text-white/20 uppercase tracking-[0.3em]">Protocol_v1.2.0 • Restricted_Access</p>
          </footer>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className={cn(
      "min-h-screen bg-[#050505] text-slate-50 font-sans overflow-hidden flex flex-col p-4 md:p-8 transition-all duration-1000",
      "bg-gradient-to-br",
      COLORS[currentRating as keyof typeof COLORS]
    )}>
      {/* Background Decor */}
      <div className="absolute top-[-100px] right-[-100px] w-[600px] h-[600px] bg-purple-600/10 blur-[150px] rounded-full" />
      <div className="absolute bottom-[-100px] left-[-100px] w-[500px] h-[500px] bg-cyan-600/10 blur-[120px] rounded-full" />

      <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col z-10">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6">
          <div>
            <h1 className="text-xs font-mono tracking-[0.3em] text-purple-400 uppercase mb-2">Network.Pulse: Active</h1>
            <div className="text-4xl md:text-5xl font-black tracking-tighter italic uppercase">
              Vibe<span className="text-cyan-400">Sync</span> 
              <span className="text-xl font-light not-italic text-slate-500 ml-2 tracking-normal">Enterprise</span>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-white/5 border border-white/10 rounded-2xl px-4 py-2 hover:bg-white/10 transition-colors group cursor-pointer" onClick={logout}>
            <div className="text-right">
              <div className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">Operator_Handle</div>
              <div className="text-sm font-bold text-white group-hover:text-rose-400 transition-colors uppercase">{user.displayName}</div>
            </div>
            {user.photoURL ? (
              <img src={user.photoURL} alt="Avatar" className="w-10 h-10 rounded-xl border border-white/10 shadow-[0_0_15px_rgba(255,255,255,0.1)]" referrerPolicy="no-referrer" />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/50 flex items-center justify-center">
                <UserCircle className="w-6 h-6 text-purple-400" />
              </div>
            )}
          </div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1">
          {/* Dashboard (Summary Stats) */}
          <div className="lg:col-span-5 flex flex-col gap-8">
            <GlassCard className="flex-1 flex flex-col justify-center items-center relative py-12">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
              <div className="text-slate-400 font-mono text-[10px] mb-8 tracking-widest uppercase flex items-center gap-2">
                <Activity className="w-3 h-3 text-cyan-400" /> Global Pulse Magnitude
              </div>
              <Gauge value={averageRating} />
              <div className="mt-10 flex gap-3">
                <div className="px-4 py-1 bg-white/5 rounded-full border border-white/10 text-[10px] font-mono tracking-widest">STATUS: NOMINAL</div>
                <div className="px-4 py-1 bg-cyan-500/10 text-cyan-400 rounded-full border border-cyan-500/20 text-[10px] font-mono tracking-widest uppercase">Latency: 14ms</div>
              </div>
            </GlassCard>

            <div className="bg-white/5 border border-white/10 rounded-[2rem] p-8 backdrop-blur-md">
              <div className="text-[10px] font-mono text-slate-500 mb-8 uppercase tracking-widest flex items-center gap-2">
                <TrendingUp className="w-3 h-3 text-purple-400" /> Sentiment Analysis Matrix
              </div>
              <div className="flex flex-wrap gap-4 items-center justify-center">
                {SENTIMENT_TAGS.map((tag) => {
                  const count = sentimentStats[tag] || 0;
                  const intensity = count > 0;
                  return (
                    <span 
                      key={tag}
                      className={cn(
                        "transition-all duration-700 font-bold",
                        intensity ? "text-white opacity-100" : "text-slate-700 opacity-30",
                        count > 2 ? "text-3xl underline decoration-cyan-400 underline-offset-8" : count > 0 ? "text-xl" : "text-xs"
                      )}
                    >
                      {tag}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Submission Panel */}
          <div className="lg:col-span-7 flex flex-col">
            <form onSubmit={handleSubmit} className="flex-1 bg-white/5 border border-white/10 rounded-[2.5rem] p-8 md:p-12 backdrop-blur-3xl shadow-2xl flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-purple-400 font-mono text-[10px] uppercase tracking-[0.2em] mb-4">
                  <Shield className="w-3 h-3" /> Encrypted Feedback Channel
                </div>
                <h2 className="text-4xl font-bold tracking-tighter leading-none mb-2">Log your Experience</h2>
                <p className="text-slate-400 text-lg">Detailed telemetry helps us optimize the sync frequency.</p>
              </div>

              <div className="space-y-12 py-12">
                {/* Score Input */}
                <div className="space-y-6">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Pulse Intensity [1-5]</span>
                    <span className="text-6xl font-black text-white tabular-nums tracking-tighter">{currentRating}</span>
                  </div>
                  <div className="relative flex items-center h-8">
                    <input
                      type="range"
                      min="1"
                      max="5"
                      step="1"
                      value={currentRating}
                      onChange={(e) => setCurrentRating(parseInt(e.target.value))}
                      className="w-full h-3 bg-white/10 rounded-full appearance-none cursor-pointer accent-white"
                    />
                  </div>
                </div>

                {/* Sentiment Grid */}
                <div className="space-y-4">
                  <span className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Select Qualitative Vector</span>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {SENTIMENT_TAGS.map((tag, idx) => (
                      <button 
                        key={tag}
                        type="button"
                        onClick={() => setSelectedSentiment(tag)}
                        className={cn(
                          "py-4 px-6 rounded-2xl border transition-all text-left relative overflow-hidden group",
                          selectedSentiment === tag 
                            ? "bg-cyan-500/20 border-cyan-400/50" 
                            : "bg-white/5 border-white/10 hover:border-purple-400/50"
                        )}
                      >
                        <div className="text-[8px] font-mono text-white/30 mb-0.5 uppercase tracking-tighter">Vec_{idx + 1}</div>
                        <div className={cn(
                          "text-base font-bold",
                          selectedSentiment === tag ? "text-cyan-400" : "text-white"
                        )}>{tag}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Detailed Comment */}
                <div className="space-y-4">
                  <span className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Supplemental Observations (Optional)</span>
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Describe technical anomalies or UX wins..."
                    className="w-full h-24 bg-white/5 border border-white/10 rounded-2xl p-4 text-white text-sm focus:outline-none focus:border-cyan-400/50 transition-colors resize-none placeholder:text-white/20"
                  />
                </div>
              </div>

              <motion.button 
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                type="submit"
                disabled={isSubmitting || !selectedSentiment}
                className={cn(
                  "w-full py-6 rounded-3xl font-black text-xl uppercase tracking-tighter transition-all flex items-center justify-center gap-3",
                  isSubmitting ? "bg-white/20 text-white/40" : "bg-white text-black hover:bg-cyan-400"
                )}
              >
                {isSubmitting ? "Transmitting..." : "Sync Session Pulse"}
                <LogOut className="w-6 h-6 rotate-[-90deg]" />
              </motion.button>
            </form>
          </div>
        </main>

        <footer className="mt-12 flex items-center gap-6 overflow-x-auto whitespace-nowrap pb-4 mask-fade-right scrollbar-hide">
          <AnimatePresence mode="popLayout">
            {feedbacks.map((f) => (
              <motion.div 
                key={f.id}
                layout
                initial={{ opacity: 0, scale: 0.8, x: 50 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="flex flex-col gap-3 bg-white/5 border border-white/10 px-8 py-6 rounded-3xl min-w-[380px] backdrop-blur-sm relative overflow-hidden"
              >
                <div className="flex items-center gap-4">
                  {f.userAvatar.length < 5 ? (
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-500/20 to-cyan-500/20 border border-white/10 flex items-center justify-center text-2xl">
                      {f.userAvatar}
                    </div>
                  ) : (
                    <img src={f.userAvatar} alt="Avatar" className="w-12 h-12 rounded-2xl border border-white/10" referrerPolicy="no-referrer" />
                  )}
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-1">
                      <div className="text-xs font-bold text-white uppercase tracking-wider">{f.userName}</div>
                      <div className="text-[8px] font-mono text-slate-500">{new Date(f.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                    <div className="flex items-center gap-2">
                       <div className="flex gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className={cn("w-2.5 h-2.5", i < f.rating ? "text-cyan-400 fill-cyan-400" : "text-white/10")} />
                        ))}
                      </div>
                      <span className="text-[9px] font-bold text-purple-400 uppercase tracking-tighter">[{f.sentiment}]</span>
                    </div>
                  </div>
                </div>
                {f.comment && (
                  <div className="text-xs text-slate-400 leading-relaxed border-t border-white/5 pt-3 italic">
                    "{f.comment}"
                  </div>
                )}
                {!f.comment && (
                  <div className="text-[10px] text-slate-600 font-mono tracking-widest uppercase pt-2">No supplemental data attached</div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </footer>
      </div>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        input[type='range']::-webkit-slider-thumb {
          -webkit-appearance: none;
          height: 28px;
          width: 28px;
          border-radius: 8px;
          background: white;
          cursor: pointer;
          box-shadow: 0 0 25px rgba(255, 255, 255, 0.4);
          border: 4px solid ${ACCENTS[currentRating as keyof typeof ACCENTS]};
          transition: border-color 0.3s ease;
        }
        .mask-fade-right {
          mask-image: linear-gradient(to right, black 85%, transparent 100%);
        }
      `}</style>
    </div>
  );
}

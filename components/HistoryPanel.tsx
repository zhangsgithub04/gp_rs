'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { GraphState, SimulationResult } from '../lib/graph';

interface HistoryEntry {
  graphKey: string;
  initialGraph: GraphState;
  result: SimulationResult;
  createdAt: string;
}

interface Props {
  onLoad: (graph: GraphState, result: SimulationResult) => void;
  /** Bump this to force a refresh after a new simulation is saved */
  refreshToken: number;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function HistoryPanel({ onLoad, refreshToken }: Props) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/simulations');
      if (res.ok) {
        const data = await res.json();
        setEntries(data.simulations ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory, refreshToken]);

  return (
    <div className="flex flex-col h-full bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-700 bg-slate-800/60 flex-shrink-0">
        <span className="text-xs font-semibold tracking-widest uppercase text-slate-500">
          History
        </span>
        <button
          onClick={fetchHistory}
          title="Refresh"
          className="text-slate-500 hover:text-slate-300 transition-colors text-sm"
        >
          ↻
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center h-24 text-slate-600 text-xs">
            Loading…
          </div>
        )}
        {!loading && entries.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-slate-600 text-xs gap-1">
            <span className="text-2xl opacity-30">🕓</span>
            No simulations saved yet
          </div>
        )}
        {!loading &&
          entries.map((e) => {
            const n = e.initialGraph.vertices.length;
            const m = e.initialGraph.edges.length;
            const period = e.result.cycleLength;
            const transient = e.result.cycleStart;
            return (
              <button
                key={e.graphKey}
                onClick={() => onLoad(e.initialGraph, e.result)}
                className="w-full text-left px-4 py-3 border-b border-slate-800 hover:bg-slate-800/60 transition-colors group"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono text-slate-300 font-semibold group-hover:text-sky-300 transition-colors">
                    {n}v · {m}e
                  </span>
                  <span className="text-xs text-slate-600">{timeAgo(e.createdAt)}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span>
                    period{' '}
                    <span className="text-amber-400 font-mono">{period}</span>
                  </span>
                  <span>
                    transient{' '}
                    <span className="text-amber-400 font-mono">{transient}</span>
                  </span>
                </div>
              </button>
            );
          })}
      </div>
    </div>
  );
}

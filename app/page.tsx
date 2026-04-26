'use client';

import React, { useState } from 'react';
import GraphEditor from '../components/GraphEditor';
import GenerationViewer from '../components/GenerationViewer';
import HistoryPanel from '../components/HistoryPanel';
import {
  GraphState,
  simulate,
  SimulationResult,
  normalizeEdge,
  buildGraphKey,
} from '../lib/graph';

// ── Preset graph builder ──────────────────────────────────────────────────────

function makePreset(
  positions: [number, number][],
  edgePairs: [number, number][],
): GraphState {
  const LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const vertices = positions.map(([x, y], i) => ({
    id: String(i + 1),
    x,
    y,
    label: LABELS[i],
  }));
  const edges = edgePairs.map(([i, j]) =>
    normalizeEdge(String(i + 1), String(j + 1)),
  );
  return { vertices, edges };
}

function circlePositions(
  n: number,
  r: number,
  cx = 340,
  cy = 220,
  offset = -Math.PI / 2,
): [number, number][] {
  return Array.from({ length: n }, (_, i) => [
    cx + r * Math.cos((2 * Math.PI * i) / n + offset),
    cy + r * Math.sin((2 * Math.PI * i) / n + offset),
  ]);
}

// ── Preset definitions ────────────────────────────────────────────────────────

const PRESETS: { name: string; desc: string; graph: GraphState }[] = [
  {
    name: 'Triangle',
    desc: 'K₃ — complete graph on 3 vertices',
    graph: makePreset(circlePositions(3, 120), [
      [0, 1], [1, 2], [0, 2],
    ]),
  },
  {
    name: 'Path P₄',
    desc: '4-vertex path graph',
    graph: makePreset(
      [[190, 220], [290, 220], [390, 220], [490, 220]],
      [[0, 1], [1, 2], [2, 3]],
    ),
  },
  {
    name: 'Star K₁,₄',
    desc: 'Central hub connected to 4 leaves',
    graph: makePreset(
      [[340, 220], ...circlePositions(4, 130)],
      [[0, 1], [0, 2], [0, 3], [0, 4]],
    ),
  },
  {
    name: 'Cycle C₅',
    desc: '5-cycle',
    graph: makePreset(circlePositions(5, 120), [
      [0, 1], [1, 2], [2, 3], [3, 4], [4, 0],
    ]),
  },
  {
    name: 'Complete K₄',
    desc: 'Every pair of vertices connected',
    graph: makePreset(circlePositions(4, 120, 340, 220, -Math.PI / 4), [
      [0, 1], [0, 2], [0, 3],
      [1, 2], [1, 3],
      [2, 3],
    ]),
  },
  {
    name: 'Petersen',
    desc: 'Outer 5-cycle + inner pentagram + spokes',
    graph: makePreset(
      [
        ...circlePositions(5, 140),
        ...circlePositions(5, 65, 340, 220, -Math.PI / 2),
      ],
      [
        // outer pentagon
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 0],
        // inner pentagram (skip-1)
        [5, 7], [7, 9], [9, 6], [6, 8], [8, 5],
        // spokes
        [0, 5], [1, 6], [2, 7], [3, 8], [4, 9],
      ],
    ),
  },
];

// ── Page ──────────────────────────────────────────────────────────────────────

export default function Home() {
  const [graph, setGraph] = useState<GraphState>({ vertices: [], edges: [] });
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [cacheHit, setCacheHit] = useState<boolean | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const handleGraphChange = (g: GraphState) => {
    setGraph(g);
    setResult(null);
    setCacheHit(null);
  };

  const handleSimulate = async () => {
    if (graph.vertices.length === 0) return;
    setSimulating(true);
    try {
      const key = buildGraphKey(graph);

      // 1. Check DB cache
      const res = await fetch(`/api/simulations?key=${encodeURIComponent(key)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.found) {
          setResult(data.result as SimulationResult);
          setCacheHit(true);
          return;
        }
      }

      // 2. Compute locally
      const computed = simulate(graph);
      setResult(computed);
      setCacheHit(false);

      // 3. Persist in background
      fetch('/api/simulations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initialGraph: graph, result: computed }),
      }).then(() => setHistoryRefresh((n) => n + 1)).catch(() => {/* non-critical */});
    } finally {
      setSimulating(false);
    }
  };

  const handleLoadFromHistory = (g: GraphState, r: SimulationResult) => {
    setGraph(g);
    setResult(r);
    setCacheHit(true);
    setHistoryOpen(false);
  };

  return (
    <main className="flex flex-col h-screen bg-slate-900 text-slate-100 overflow-hidden">
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <header className="flex items-center gap-3 px-5 py-2.5 bg-slate-800 border-b border-slate-700 shadow-xl shadow-black/30 z-10 flex-shrink-0">
        {/* Logo */}
        <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400 font-bold text-xl flex-shrink-0">
          μ
        </div>

        {/* Title */}
        <div className="mr-3">
          <h1 className="text-sm font-bold text-white leading-none">
            Degree Progression Explorer
          </h1>
          <p className="text-xs text-slate-500 leading-none mt-0.5">
            Undirected graph evolution simulator
          </p>
        </div>

        {/* Divider */}
        <div className="h-6 w-px bg-slate-700 flex-shrink-0" />

        {/* Presets */}
        <div className="flex items-center gap-1.5 flex-wrap overflow-hidden">
          <span className="text-xs text-slate-500 flex-shrink-0">Presets:</span>
          {PRESETS.map((p) => (
            <button
              key={p.name}
              title={p.desc}
              onClick={() => handleGraphChange(p.graph)}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-700 text-slate-300 hover:bg-sky-900/60 hover:text-sky-300 hover:border-sky-700/50 transition-all border border-slate-600/50 flex-shrink-0"
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* Rules toggle */}
        <button
          onClick={() => setRulesOpen((o) => !o)}
          className={`ml-auto text-xs px-3 py-1.5 rounded-md border transition-all flex-shrink-0 ${
            rulesOpen
              ? 'bg-violet-900/40 border-violet-600/50 text-violet-300'
              : 'bg-slate-700 border-slate-600/50 text-slate-400 hover:text-slate-200'
          }`}
        >
          ℹ Rules
        </button>

        {/* History toggle */}
        <button
          onClick={() => setHistoryOpen((o) => !o)}
          className={`text-xs px-3 py-1.5 rounded-md border transition-all flex-shrink-0 ${
            historyOpen
              ? 'bg-sky-900/40 border-sky-600/50 text-sky-300'
              : 'bg-slate-700 border-slate-600/50 text-slate-400 hover:text-slate-200'
          }`}
        >
          🕓 History
        </button>
      </header>

      {/* ── Rules panel ───────────────────────────────────────────────────── */}
      {rulesOpen && (
        <div className="flex-shrink-0 px-5 py-4 bg-violet-950/20 border-b border-violet-900/40">
          <div className="max-w-2xl grid grid-cols-2 gap-x-10 gap-y-1 text-xs text-slate-300 leading-relaxed">
            <div>
              <p className="font-semibold text-violet-300 mb-1.5">
                Same degree (deg u = deg v):
              </p>
              <p>
                ● Adjacent →{' '}
                <span className="text-rose-400 font-medium">remove edge</span>
              </p>
              <p>
                ● Not adjacent →{' '}
                <span className="text-emerald-400 font-medium">add edge</span>
              </p>
            </div>
            <div>
              <p className="font-semibold text-violet-300 mb-1.5">
                Different degree (deg u ≠ deg v):
              </p>
              <p>
                ● Adjacent →{' '}
                <span className="text-sky-400 font-medium">keep edge</span>
              </p>
              <p>
                ● Not adjacent →{' '}
                <span className="text-slate-500">no edge created</span>
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-600 mt-2">
            All degrees are computed simultaneously from the current graph
            G before any changes are applied to produce μ(G).
          </p>
        </div>
      )}

      {/* ── Split panels ──────────────────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0">
        {/* History sidebar */}
        {historyOpen && (
          <div className="flex flex-col w-56 flex-shrink-0 border-r border-slate-700 min-h-0">
            <HistoryPanel onLoad={handleLoadFromHistory} refreshToken={historyRefresh} />
          </div>
        )}
        {/* Left — interactive graph editor */}
        <div className="flex flex-col flex-1 min-w-0 border-r border-slate-700">
          <div className="px-4 py-1.5 bg-slate-800/50 border-b border-slate-700/60 flex-shrink-0">
            <span className="text-xs font-semibold tracking-widest uppercase text-slate-500">
              Graph Editor
            </span>
            <span className="ml-2 text-xs text-slate-700 font-mono">G</span>
          </div>
          <div className="flex-1 min-h-0">
            <GraphEditor graph={graph} onChange={handleGraphChange} />
          </div>
        </div>

        {/* Right — simulation results */}
        <div className="flex flex-col w-[410px] flex-shrink-0 min-h-0">
          <div className="px-4 py-1.5 bg-slate-800/50 border-b border-slate-700/60 flex-shrink-0">
            <span className="text-xs font-semibold tracking-widest uppercase text-slate-500">
              Simulation
            </span>
            <span className="ml-2 text-xs text-slate-700 font-mono">
              μ(G), μ²(G), …
            </span>
          </div>
          <div className="flex-1 min-h-0">
            <GenerationViewer
              result={result}
              currentGraph={graph}
              onSimulate={handleSimulate}
              simulating={simulating}
              cacheHit={cacheHit}
            />
          </div>
        </div>
      </div>
    </main>
  );
}

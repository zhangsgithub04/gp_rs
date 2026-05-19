'use client';

import React, { useEffect, useState } from 'react';
import { SimulationResult, GraphState, getDegrees, getAdjacencyMatrix } from '../lib/graph';
import MiniGraph from './MiniGraph';

interface Props {
  result: SimulationResult | null;
  currentGraph: GraphState;
  onSimulate: () => void;
  simulating?: boolean;
  cacheHit?: boolean | null;
}

/** Map digit characters to Unicode subscript equivalents */
const SUB_DIGITS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
};

function toSub(n: number): string {
  return String(n).replace(/\d/g, (d) => SUB_DIGITS[d]);
}

function DegreeSequence({ graph }: { graph: GraphState }) {
  const deg = getDegrees(graph);
  const vals = Array.from(deg.values()).sort((a, b) => a - b);
  return (
    <span className="text-slate-500 text-xs font-mono">[{vals.join(',')}]</span>
  );
}

export default function GenerationViewer({
  result,
  currentGraph,
  onSimulate,
  simulating = false,
  cacheHit = null,
}: Props) {
  const [focused, setFocused] = useState<number | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);

  useEffect(() => {
    if (focused === null) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocused(null);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focused]);

  useEffect(() => {
    setFocused(null);
    setZoomLevel(1);
  }, [result]);

  const selectedGeneration =
    result && focused !== null ? result.generations[focused] : null;

  return (
    <div className="flex flex-col h-full relative">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 bg-slate-800/60 flex-shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-slate-200">μ(G) Sequence</h2>
          <p className="text-xs text-slate-500 mt-0.5">Apply Degree Progression Function</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <button
            onClick={onSimulate}
            disabled={currentGraph.vertices.length === 0 || simulating}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-sky-500/20 active:scale-95"
          >
            {simulating ? (
              <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
            ) : (
              <span>▶</span>
            )}
            {simulating ? 'Running…' : 'Run Simulation'}
          </button>
          {cacheHit === true && (
            <span className="text-xs text-emerald-500">✓ loaded from cache</span>
          )}
          {cacheHit === false && (
            <span className="text-xs text-sky-500">computed &amp; saved</span>
          )}
        </div>
      </div>

      {/* Empty state */}
      {!result && (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-10 text-slate-600">
          <div
            className="text-6xl mb-5 font-serif opacity-20 select-none"
            aria-hidden
          >
            μ
          </div>
          <p className="text-sm font-medium text-slate-500">
            Build a graph, then run the simulation
          </p>
          <p className="text-xs mt-2 max-w-xs leading-relaxed text-slate-600">
            The function μ will be applied repeatedly until a repeating pattern
            (cycle) is detected.
          </p>
        </div>
      )}

      {result && (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Cycle summary */}
          <div className="px-4 py-3 border-b border-slate-700 flex-shrink-0">
            {result.cycleStart >= 0 ? (
              <div className="rounded-xl border border-amber-700/50 bg-amber-950/30 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base">🔄</span>
                  <span className="text-amber-300 font-semibold text-sm">
                    Cycle Detected
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-amber-400 font-mono font-bold text-xl leading-tight">
                      {result.cycleLength}
                    </div>
                    <div className="text-amber-700 text-xs mt-0.5">period</div>
                  </div>
                  <div>
                    <div className="text-amber-400 font-mono font-bold text-xl leading-tight">
                      G{toSub(result.cycleStart)}
                    </div>
                    <div className="text-amber-700 text-xs mt-0.5">cycle start</div>
                  </div>
                  <div>
                    <div className="text-amber-400 font-mono font-bold text-xl leading-tight">
                      {result.cycleStart}
                    </div>
                    <div className="text-amber-700 text-xs mt-0.5">transient</div>
                  </div>
                </div>
                {result.cycleLength === 1 && (
                  <p className="text-xs text-amber-700/80 text-center mt-2">
                    Fixed point — the graph maps to itself under μ
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-red-700/50 bg-red-950/20 p-3">
                <p className="text-red-400 text-xs">
                  Limit of 500 generations reached — no cycle found.
                </p>
              </div>
            )}
            <p className="text-xs text-slate-600 mt-2 pl-1">
              {result.generations.length} generation
              {result.generations.length !== 1 ? 's' : ''} computed
            </p>
          </div>

          {/* Generation cards grid */}
          <div className="flex-1 overflow-y-auto px-3 pt-3 pb-4">
            <div className="grid grid-cols-2 gap-2">
              {result.generations.map((gen, i) => {
                const inCycle =
                  result.cycleStart >= 0 && i >= result.cycleStart;
                const isCycleStart = i === result.cycleStart;
                const isFocused = i === focused;

                return (
                  <button
                    key={i}
                    onClick={() => setFocused(i)}
                    className={[
                      'rounded-xl border text-left transition-all duration-150 overflow-hidden',
                      inCycle
                        ? 'border-amber-600/50 bg-amber-950/20 hover:bg-amber-950/40'
                        : 'border-slate-700/80 bg-slate-800/40 hover:bg-slate-700/50',
                      isFocused
                        ? 'ring-2 ring-sky-500 ring-offset-1 ring-offset-slate-900'
                        : '',
                    ].join(' ')}
                  >
                    {/* Card header */}
                    <div
                      className={[
                        'flex items-center justify-between px-2.5 py-1.5',
                        inCycle ? 'bg-amber-950/40' : 'bg-slate-900/20',
                      ].join(' ')}
                    >
                      <span
                        className={`font-mono font-bold text-xs ${
                          inCycle ? 'text-amber-400' : 'text-slate-400'
                        }`}
                      >
                        G{i > 0 ? toSub(i) : ''}
                        {i === 0 && (
                          <span className="font-normal text-slate-600 ml-1">
                            init
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        {isCycleStart && (
                          <span
                            title="Cycle starts here"
                            className="text-amber-500 text-xs font-bold"
                          >
                            ↩
                          </span>
                        )}
                        {inCycle && !isCycleStart && (
                          <span className="text-amber-700 text-sm">⟳</span>
                        )}
                      </div>
                    </div>

                    {/* Mini graph */}
                    <div className="flex justify-center py-2">
                      <MiniGraph graph={gen} width={110} height={82} />
                    </div>

                    {/* Stats footer */}
                    <div className="flex items-center justify-between px-2.5 py-1.5 border-t border-slate-700/30">
                      <span className="text-slate-600 text-xs font-mono">
                        {gen.edges.length}e
                      </span>
                      <DegreeSequence graph={gen} />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Cycle arrow */}
            {result.cycleStart >= 0 && (
              <div className="mt-3 flex items-center justify-center py-2 rounded-xl border border-amber-800/30 bg-amber-950/10">
                <span className="text-amber-700 text-xs font-mono">
                  G{toSub(result.generations.length - 1)} → G
                  {toSub(result.cycleStart)}{' '}
                  <span className="text-amber-800">(period {result.cycleLength})</span>
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedGeneration && focused !== null && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-[1px] px-4"
          onClick={() => setFocused(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-sky-700/50 bg-slate-900/95 shadow-2xl shadow-black/50 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3 flex-shrink-0">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  G{focused > 0 ? toSub(focused) : ''}
                  {focused === 0 && (
                    <span className="font-normal text-slate-500 ml-2 text-xs">
                      (initial)
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedGeneration.vertices.length}v, {selectedGeneration.edges.length}e
                </p>
              </div>
              <button
                onClick={() => setFocused(null)}
                className="rounded-md border border-slate-600 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                Close (Esc)
              </button>
            </div>

            {/* Main content */}
            <div className="flex-1 overflow-auto min-h-0">
              {/* Graph section */}
              <div className="p-4 border-b border-slate-700">
                {/* Zoom controls */}
                <div className="flex items-center gap-2 mb-3">
                  <button
                    onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.2))}
                    className="flex items-center justify-center w-8 h-8 rounded-lg border border-slate-600 text-slate-300 hover:bg-slate-700 text-sm"
                    title="Zoom out"
                  >
                    −
                  </button>
                  <span className="text-xs text-slate-400 font-mono w-12 text-center">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    onClick={() => setZoomLevel(Math.min(3, zoomLevel + 0.2))}
                    className="flex items-center justify-center w-8 h-8 rounded-lg border border-slate-600 text-slate-300 hover:bg-slate-700 text-sm"
                    title="Zoom in"
                  >
                    +
                  </button>
                  <button
                    onClick={() => setZoomLevel(1)}
                    className="text-xs px-2 py-1.5 rounded border border-slate-600 text-slate-300 hover:bg-slate-700 ml-auto"
                  >
                    Reset
                  </button>
                </div>

                {/* Graph visualization */}
                <div className="flex justify-center bg-slate-800/40 rounded-lg p-4 overflow-auto max-h-96">
                  <div
                    style={{
                      transform: `scale(${zoomLevel})`,
                      transformOrigin: 'top center',
                      transition: 'transform 0.2s ease-out',
                    }}
                  >
                    <MiniGraph
                      graph={selectedGeneration}
                      width={420}
                      height={300}
                      showDegrees
                    />
                  </div>
                </div>
              </div>

              {/* Matrix section */}
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Adjacency Matrix
                  </h4>
                </div>
                <div className="overflow-auto max-h-80 bg-slate-800/40 rounded-lg p-3">
                  <MatrixDisplay graph={selectedGeneration} />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-slate-700 px-4 py-2.5 text-xs flex-shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-mono">
                  {selectedGeneration.vertices.length} vertices, {selectedGeneration.edges.length} edges
                </span>
                <DegreeSequence graph={selectedGeneration} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MatrixDisplay({ graph }: { graph: GraphState }) {
  const { matrix, vertexIds } = getAdjacencyMatrix(graph);

  if (vertexIds.length === 0) {
    return <p className="text-xs text-slate-500">No vertices</p>;
  }

  return (
    <div className="font-mono text-xs overflow-x-auto">
      {/* Header row with vertex labels */}
      <div className="flex mb-2">
        <div className="w-8"></div>
        {vertexIds.map((id) => {
          const vertex = graph.vertices.find((v) => v.id === id);
          return (
            <div key={id} className="w-6 h-6 flex items-center justify-center text-slate-300 font-bold">
              {vertex?.label || id}
            </div>
          );
        })}
      </div>

      {/* Matrix rows */}
      {matrix.map((row, i) => (
        <div key={i} className="flex mb-1">
          <div className="w-8 flex items-center justify-center text-slate-400 font-bold">
            {graph.vertices.find((v) => v.id === vertexIds[i])?.label ||
              vertexIds[i]}
          </div>
          {row.map((val, j) => (
            <div
              key={`${i}-${j}`}
              className={`w-6 h-6 flex items-center justify-center font-bold ${
                val === 1
                  ? 'bg-sky-900/60 text-sky-300'
                  : 'bg-slate-700/30 text-slate-600'
              }`}
            >
              {val}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

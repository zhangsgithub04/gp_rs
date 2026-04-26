'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  GraphState,
  Vertex,
  normalizeEdge,
  hasEdge,
  getDegrees,
} from '../lib/graph';

// ── Constants ────────────────────────────────────────────────────────────────

const R = 20; // vertex radius

const DEGREE_COLORS = [
  '#64748b',
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#f87171',
  '#a78bfa',
  '#fb923c',
];

function degColor(d: number) {
  return DEGREE_COLORS[Math.min(d, DEGREE_COLORS.length - 1)];
}

function genLabel(n: number): string {
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (n < 26) return L[n];
  return genLabel(Math.floor(n / 26) - 1) + L[n % 26];
}

// ── Types ────────────────────────────────────────────────────────────────────

type Mode = 'select' | 'vertex' | 'edge' | 'delete';

interface DragState {
  id: string;
  startMX: number;
  startMY: number;
  origX: number;
  origY: number;
}

interface Props {
  graph: GraphState;
  onChange: (g: GraphState) => void;
}

// ── Component ────────────────────────────────────────────────────────────────

export default function GraphEditor({ graph, onChange }: Props) {
  const [mode, setMode] = useState<Mode>('vertex');
  const [edgeStart, setEdgeStart] = useState<string | null>(null);
  // Track the identity of the graph so we can detect external replacements
  // (preset load, history load). We key on a stable reference: the sorted
  // vertex ID list. When it changes we reset local UI state.
  const vertexKeyRef = useRef<string>('');
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const hasDraggedRef = useRef(false);
  const counterRef = useRef(100); // offset avoids collision with preset IDs (1-9)

  // ── Reset local state when graph is replaced from outside ──────────────────

  useEffect(() => {
    const key = graph.vertices
      .map((v) => v.id)
      .sort()
      .join(',');

    if (key !== vertexKeyRef.current) {
      vertexKeyRef.current = key;
      // Clear edge-start selection whenever the vertex set changes
      setEdgeStart(null);
      dragRef.current = null;
      hasDraggedRef.current = false;
    } else {
      // Vertex set is the same — but edgeStart vertex might have been deleted
      setEdgeStart((prev) => {
        if (prev === null) return null;
        return graph.vertices.some((v) => v.id === prev) ? prev : null;
      });
    }
  }, [graph.vertices]);

  // ── Cancel drag on global mouseup (handles release outside SVG) ────────────

  useEffect(() => {
    const onUp = () => { dragRef.current = null; };
    window.addEventListener('mouseup', onUp);
    return () => window.removeEventListener('mouseup', onUp);
  }, []);

  // ── Coordinate helper ──────────────────────────────────────────────────────

  const svgPt = useCallback((e: React.MouseEvent | MouseEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  // ── Graph mutations ────────────────────────────────────────────────────────

  const addVertex = useCallback(
    (x: number, y: number) => {
      const id = `u${counterRef.current++}`;
      const label = genLabel(graph.vertices.length);
      onChange({
        ...graph,
        vertices: [...graph.vertices, { id, x, y, label }],
      });
    },
    [graph, onChange]
  );

  const removeVertex = useCallback(
    (id: string) => {
      onChange({
        vertices: graph.vertices.filter((v) => v.id !== id),
        edges: graph.edges.filter(([u, v]) => u !== id && v !== id),
      });
    },
    [graph, onChange]
  );

  const toggleEdge = useCallback(
    (u: string, v: string) => {
      const [a, b] = normalizeEdge(u, v);
      if (hasEdge(graph, u, v)) {
        onChange({
          ...graph,
          edges: graph.edges.filter(([eu, ev]) => !(eu === a && ev === b)),
        });
      } else {
        onChange({ ...graph, edges: [...graph.edges, [a, b]] });
      }
    },
    [graph, onChange]
  );

  const removeEdge = useCallback(
    (u: string, v: string) => {
      const [a, b] = normalizeEdge(u, v);
      onChange({
        ...graph,
        edges: graph.edges.filter(([eu, ev]) => !(eu === a && ev === b)),
      });
    },
    [graph, onChange]
  );

  // ── SVG event handlers ─────────────────────────────────────────────────────

  const handleSvgClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      // Only fire when clicking on the SVG background (not on vertices/edges)
      const tag = (e.target as Element).tagName.toLowerCase();
      if (tag !== 'svg' && tag !== 'rect') return;

      if (mode === 'vertex') {
        const { x, y } = svgPt(e);
        addVertex(x, y);
      } else if (mode === 'edge') {
        setEdgeStart(null);
      }
    },
    [mode, addVertex, svgPt]
  );

  const handleVertexMouseDown = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      hasDraggedRef.current = false; // always reset so edge-mode clicks aren't blocked
      if (mode !== 'select') return;
      const { x, y } = svgPt(e);
      const v = graph.vertices.find((v) => v.id === id)!;
      dragRef.current = { id, startMX: x, startMY: y, origX: v.x, origY: v.y };
    },
    [mode, graph.vertices, svgPt]
  );

  const handleSvgMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      const { x, y } = svgPt(e);
      const dx = x - drag.startMX;
      const dy = y - drag.startMY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) hasDraggedRef.current = true;
      onChange({
        ...graph,
        vertices: graph.vertices.map((v) =>
          v.id === drag.id
            ? { ...v, x: drag.origX + dx, y: drag.origY + dy }
            : v
        ),
      });
    },
    [graph, onChange, svgPt]
  );

  const handleSvgMouseUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  const handleVertexClick = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      if (hasDraggedRef.current) return;

      if (mode === 'delete') {
        removeVertex(id);
        setEdgeStart(null);
      } else if (mode === 'edge') {
        if (edgeStart === null) {
          setEdgeStart(id);
        } else if (edgeStart === id) {
          setEdgeStart(null);
        } else {
          toggleEdge(edgeStart, id);
          setEdgeStart(null);
        }
      }
    },
    [mode, edgeStart, toggleEdge, removeVertex]
  );

  const handleEdgeClick = useCallback(
    (e: React.MouseEvent, u: string, v: string) => {
      e.stopPropagation();
      if (mode === 'delete') removeEdge(u, v);
    },
    [mode, removeEdge]
  );

  // ── Derived data ───────────────────────────────────────────────────────────

  const degrees = getDegrees(graph);
  const vById = new Map<string, Vertex>(graph.vertices.map((v) => [v.id, v]));

  // ── Degree color legend ────────────────────────────────────────────────────

  const LEGEND = [
    { deg: 0, label: 'deg 0' },
    { deg: 1, label: 'deg 1' },
    { deg: 2, label: 'deg 2' },
    { deg: 3, label: 'deg 3' },
    { deg: 4, label: 'deg 4' },
    { deg: 5, label: 'deg 5' },
    { deg: 6, label: 'deg 6+' },
  ];

  // ── Toolbar config ─────────────────────────────────────────────────────────

  const buttons: { m: Mode; icon: string; label: string; tip: string }[] = [
    { m: 'select', icon: '↖', label: 'Select', tip: 'Drag vertices to reposition' },
    { m: 'vertex', icon: '⊕', label: 'Add Vertex', tip: 'Click canvas to place vertex' },
    { m: 'edge', icon: '⟷', label: 'Toggle Edge', tip: 'Click two vertices to add/remove edge' },
    { m: 'delete', icon: '✕', label: 'Delete', tip: 'Click vertex or edge to delete' },
  ];

  const handleNew = useCallback(() => {
    onChange({ vertices: [], edges: [] });
    setEdgeStart(null);
    setMode('vertex');
    dragRef.current = null;
    hasDraggedRef.current = false;
    counterRef.current = 100;
  }, [onChange]);

  const helpText: Record<Mode, string> = {
    select: 'Drag vertices to rearrange the layout.',
    vertex: 'Click anywhere on the canvas to place a new vertex.',
    edge: edgeStart
      ? `Now click a second vertex to connect with "${vById.get(edgeStart)?.label}".`
      : 'Click a vertex to start an edge, then click the destination.',
    delete: 'Click a vertex (and its edges) or click an edge to delete.',
  };

  return (
    <div className="flex flex-col h-full select-none">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-b border-slate-700 bg-slate-800/60">
        {buttons.map(({ m, icon, label, tip }) => (
          <button
            key={m}
            title={tip}
            onClick={() => {
              setMode(m);
              setEdgeStart(null);
              dragRef.current = null;
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
              mode === m
                ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            <span className="text-base leading-none">{icon}</span>
            {label}
          </button>
        ))}
        <button
          onClick={() => {
            onChange({ vertices: [], edges: [] });
            setEdgeStart(null);
            counterRef.current = 100;
          }}
          className="ml-auto px-3 py-1.5 rounded-md text-sm font-medium bg-rose-900/40 text-rose-400 hover:bg-rose-900/70 border border-rose-800/50 transition-all"
        >
          Clear
        </button>
        <button
          onClick={handleNew}
          className="px-3 py-1.5 rounded-md text-sm font-medium bg-slate-600/40 text-slate-300 hover:bg-slate-600/70 border border-slate-500/50 transition-all"
          title="New graph — clear canvas and reset to Add Vertex mode"
        >
          ✦ New
        </button>
      </div>

      {/* Help / status bar */}
      <div className="px-3 py-1 bg-slate-900/40 border-b border-slate-700/60 text-xs text-slate-500 truncate">
        {helpText[mode]}
      </div>

      {/* SVG canvas */}
      <div className="relative flex-1 overflow-hidden bg-slate-950/60">
        <svg
          ref={svgRef}
          className="w-full h-full"
          style={{
            cursor:
              mode === 'vertex'
                ? 'crosshair'
                : mode === 'delete'
                ? 'not-allowed'
                : 'default',
          }}
          onClick={handleSvgClick}
          onMouseMove={handleSvgMouseMove}
          onMouseUp={handleSvgMouseUp}
          onMouseLeave={handleSvgMouseUp}
        >
          {/* Dot-grid background */}
          <defs>
            <pattern
              id="dotgrid"
              x="0"
              y="0"
              width="32"
              height="32"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="0" cy="0" r="1" fill="#1e293b" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dotgrid)" />

          {/* Edges */}
          {graph.edges.map(([u, v]) => {
            const pu = vById.get(u);
            const pv = vById.get(v);
            if (!pu || !pv) return null;
            return (
              <g
                key={`${u}-${v}`}
                onClick={(e) => handleEdgeClick(e, u, v)}
                style={{ cursor: mode === 'delete' ? 'pointer' : 'default' }}
              >
                {/* Wide invisible hit area */}
                <line
                  x1={pu.x}
                  y1={pu.y}
                  x2={pv.x}
                  y2={pv.y}
                  stroke="black"
                  strokeOpacity={0}
                  strokeWidth={16}
                  style={{ pointerEvents: 'stroke' }}
                />
                <line
                  x1={pu.x}
                  y1={pu.y}
                  x2={pv.x}
                  y2={pv.y}
                  stroke="#475569"
                  strokeWidth={2}
                  style={{ pointerEvents: 'none' }}
                />
              </g>
            );
          })}

          {/* Vertices */}
          {graph.vertices.map((vertex) => {
            const deg = degrees.get(vertex.id) ?? 0;
            const color = degColor(deg);
            const selected = edgeStart === vertex.id;

            return (
              <g
                key={vertex.id}
                transform={`translate(${vertex.x},${vertex.y})`}
                onMouseDown={(e) => handleVertexMouseDown(e, vertex.id)}
                onClick={(e) => handleVertexClick(e, vertex.id)}
                style={{
                  cursor: mode === 'select' ? 'grab' : 'pointer',
                }}
              >
                {/* Selection halo */}
                {selected && (
                  <>
                    <circle r={R + 8} fill={color} opacity={0.15} />
                    <circle
                      r={R + 4}
                      fill="none"
                      stroke={color}
                      strokeWidth={2}
                      opacity={0.6}
                    />
                  </>
                )}
                {/* Drop shadow */}
                <circle r={R + 1} fill="black" opacity={0.25} cy={2} />
                {/* Main circle */}
                <circle
                  r={R}
                  fill={color}
                  stroke={selected ? '#fff' : '#0f172a'}
                  strokeWidth={selected ? 2.5 : 1.5}
                />
                {/* Label */}
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="white"
                  fontSize={13}
                  fontWeight="bold"
                  style={{ pointerEvents: 'none', userSelect: 'none' }}
                >
                  {vertex.label}
                </text>
                {/* Degree badge */}
                <circle
                  cx={R - 1}
                  cy={-(R - 1)}
                  r={7}
                  fill="#0f172a"
                  stroke={color}
                  strokeWidth={1}
                />
                <text
                  x={R - 1}
                  y={-(R - 1)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={color}
                  fontSize={8}
                  fontWeight="bold"
                  style={{ pointerEvents: 'none', userSelect: 'none' }}
                >
                  {deg}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Empty state overlay */}
        {graph.vertices.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <svg
              width="56"
              height="56"
              viewBox="0 0 24 24"
              fill="none"
              className="mb-4 text-slate-700"
            >
              <circle cx="5" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="19" cy="5" r="3" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="19" cy="19" r="3" stroke="currentColor" strokeWidth="1.5" />
              <line
                x1="7.5"
                y1="11"
                x2="16.6"
                y2="6.5"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <line
                x1="7.5"
                y1="13"
                x2="16.6"
                y2="17.5"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
            <p className="text-sm font-medium text-slate-600">
              Switch to{' '}
              <span className="text-sky-600 font-semibold">Add Vertex</span> mode
            </p>
            <p className="text-xs mt-1 text-slate-700">
              and click the canvas to build your graph
            </p>
          </div>
        )}

        {/* Degree legend */}
        <div className="absolute bottom-2 right-2 flex flex-col gap-0.5 bg-slate-900/80 border border-slate-700/60 rounded-lg px-2 py-1.5 backdrop-blur-sm">
          <p className="text-xs text-slate-600 mb-0.5 font-medium">Degree</p>
          {LEGEND.map(({ deg, label }) => (
            <div key={deg} className="flex items-center gap-1.5">
              <div
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: degColor(deg) }}
              />
              <span className="text-xs text-slate-500 font-mono">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex gap-5 px-3 py-1.5 border-t border-slate-700 text-xs font-mono text-slate-400 bg-slate-800/40">
        <span>
          o(G) ={' '}
          <span className="text-sky-400">{graph.vertices.length}</span>
        </span>
        <span>
          |E| = <span className="text-sky-400">{graph.edges.length}</span>
        </span>
        {graph.vertices.length > 0 && (
          <span className="ml-auto">
            Σ deg ={' '}
            <span className="text-sky-400">{graph.edges.length * 2}</span>
          </span>
        )}
      </div>
    </div>
  );
}

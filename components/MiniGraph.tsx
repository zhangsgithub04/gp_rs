import React from 'react';
import { GraphState, getDegrees } from '../lib/graph';

const DEGREE_COLORS = [
  '#64748b', // 0 – slate
  '#38bdf8', // 1 – sky
  '#34d399', // 2 – emerald
  '#fbbf24', // 3 – amber
  '#f87171', // 4 – red
  '#a78bfa', // 5 – violet
  '#fb923c', // 6+ – orange
];

function degreeColor(d: number) {
  return DEGREE_COLORS[Math.min(d, DEGREE_COLORS.length - 1)];
}

interface Props {
  graph: GraphState;
  width?: number;
  height?: number;
  showDegrees?: boolean;
}

export default function MiniGraph({
  graph,
  width = 110,
  height = 90,
  showDegrees = false,
}: Props) {
  const padding = 14;
  const r = showDegrees ? 9 : 6;

  // Compute scaled positions that fit within the thumbnail
  const posMap = new Map<string, { x: number; y: number }>();

  if (graph.vertices.length === 1) {
    posMap.set(graph.vertices[0].id, { x: width / 2, y: height / 2 });
  } else if (graph.vertices.length > 1) {
    const xs = graph.vertices.map((v) => v.x);
    const ys = graph.vertices.map((v) => v.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const rangeX = Math.max(maxX - minX, 1);
    const rangeY = Math.max(maxY - minY, 1);
    const scaleX = (width - 2 * padding) / rangeX;
    const scaleY = (height - 2 * padding) / rangeY;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (width - rangeX * scale) / 2;
    const offsetY = (height - rangeY * scale) / 2;

    for (const v of graph.vertices) {
      posMap.set(v.id, {
        x: offsetX + (v.x - minX) * scale,
        y: offsetY + (v.y - minY) * scale,
      });
    }
  }

  const degrees = getDegrees(graph);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
    >
      {/* Edges */}
      {graph.edges.map(([u, v]) => {
        const pu = posMap.get(u);
        const pv = posMap.get(v);
        if (!pu || !pv) return null;
        return (
          <line
            key={`${u}-${v}`}
            x1={pu.x}
            y1={pu.y}
            x2={pv.x}
            y2={pv.y}
            stroke="#475569"
            strokeWidth={1.5}
          />
        );
      })}

      {/* Vertices */}
      {graph.vertices.map((vertex) => {
        const pos = posMap.get(vertex.id);
        if (!pos) return null;
        const deg = degrees.get(vertex.id) ?? 0;
        const color = degreeColor(deg);

        return (
          <g key={vertex.id} transform={`translate(${pos.x},${pos.y})`}>
            <circle r={r} fill={color} stroke="#0f172a" strokeWidth={1} />
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fill="white"
              fontSize={r - 1}
              fontWeight="bold"
              style={{ userSelect: 'none', pointerEvents: 'none' }}
            >
              {vertex.label}
            </text>
            {showDegrees && (
              <text
                x={r + 1}
                y={-(r + 1)}
                textAnchor="start"
                fill={color}
                fontSize={7}
                fontWeight="bold"
                style={{ userSelect: 'none', pointerEvents: 'none' }}
              >
                {deg}
              </text>
            )}
          </g>
        );
      })}

      {graph.vertices.length === 0 && (
        <text
          x={width / 2}
          y={height / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#334155"
          fontSize={11}
        >
          empty
        </text>
      )}
    </svg>
  );
}

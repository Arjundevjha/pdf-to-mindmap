import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import functionPlotModule from 'function-plot';
import type { FunctionPlotOptions, FunctionPlotDatum, FunctionPlotAnnotation } from 'function-plot';
import { RotateCcw, Box, Activity } from 'lucide-react';
import MathRenderer from './MathRenderer';

const runFunctionPlot: (options: FunctionPlotOptions) => unknown =
  typeof functionPlotModule === 'function'
    ? functionPlotModule
    : (functionPlotModule as unknown as { default: (options: FunctionPlotOptions) => unknown }).default;

export interface GraphParametric3D {
  xFn: string;
  yFn: string;
  zFn: string;
  tRange?: [number, number];
}

export interface GraphFunctionItem {
  fn: string;
  label?: string;
  color?: string;
  range?: [number, number];
  closed?: boolean;
  graphType?: 'polyline' | 'scatter' | 'interval';
  parametric3D?: GraphParametric3D;
}

export interface GraphVector3D {
  from?: [number, number, number];
  to: [number, number, number];
  label?: string;
  color?: string;
}

export interface GraphAnnotation {
  x?: number;
  y?: number;
  text?: string;
}

export interface GraphPoint {
  x: number;
  y: number;
  z?: number;
  label?: string;
}

export interface GraphData {
  dimension?: '2d' | '3d';
  title?: string;
  xLabel?: string;
  yLabel?: string;
  zLabel?: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  zDomain?: [number, number];
  functions: GraphFunctionItem[];
  vectors3D?: GraphVector3D[];
  annotations?: GraphAnnotation[];
  points?: GraphPoint[];
}

export interface FunctionPlotProps {
  data: GraphData;
  width?: number;
  height?: number;
  compact?: boolean;
  interactive?: boolean;
  className?: string;
}

const DEFAULT_COLORS = [
  '#2563eb', // blue-600
  '#e11d48', // rose-600
  '#059669', // emerald-600
  '#d97706', // amber-600
  '#7c3aed', // violet-600
];

/**
 * Normalizes a raw mathematical expression (including LaTeX macros, implicit
 * multiplication, or equation left-hand sides like "y = 2x^2 - 4") into a
 * clean algebraic expression string suitable for evaluation.
 */
export function normalizePlotExpression(raw: string, mode: '2d' | '3d' = '2d'): string {
  if (!raw || typeof raw !== 'string') return '0';

  let s = raw.trim();

  // 1. Strip outer LaTeX delimiters ($...$, $$...$$, \(...\), \[...\])
  s = s
    .replace(/^(\$\$|\\\[|\\\(|\$)+/, '')
    .replace(/(\$\$|\\\]|\\\)|\$)+$/, '')
    .trim();

  // 2. If there is a semicolon or comma separating multiple clauses, take the primary formula
  if (s.includes(';')) {
    s = s.split(';')[0].trim();
  }

  // 3. Strip leading LHS assignment e.g. "y = ", "f(x) = ", "z = ", "f(x,y) = ", "v(t) = ", "s = "
  s = s.replace(/^[a-zA-Z_]\w*(?:\s*\([a-zA-Z0-9_,\s]+\))?\s*=\s*/, '');

  // 4. Normalize Unicode math symbols
  s = s
    .replace(/[\u2013\u2014\u2212−]/g, '-')
    .replace(/×|\u00d7|\\times\b|\\cdot\b/g, '*')
    .replace(/÷|\u00f7|\\div\b/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/π|\\pi\b/g, 'pi')
    .replace(/\\theta\b|θ/g, 'x');

  // 5. Convert LaTeX sizing macros (\left, \right, \bigl, \bigr, etc.)
  s = s.replace(/\\(?:left|right|bigl|bigr|Bigl|Bigr|biggl|biggr|Biggl|Biggr)\s*/g, '');

  // 6. Iteratively convert \frac{a}{b} -> ((a)/(b))
  for (let i = 0; i < 5; i++) {
    const next = s.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))');
    if (next === s) break;
    s = next;
  }

  // 7. Convert \sqrt[n]{x} and \sqrt{x}
  s = s.replace(/\\sqrt\s*\[([^\]]+)\]\s*\{([^{}]+)\}/g, '(($2)^(1/($1)))');
  for (let i = 0; i < 4; i++) {
    const next = s.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)');
    if (next === s) break;
    s = next;
  }

  // 8. Convert e^{...} -> exp(...)
  s = s.replace(/\be\s*\^\s*\{([^{}]+)\}/g, 'exp($1)');

  // 9. Replace standard LaTeX math functions with plain identifiers
  s = s.replace(
    /\\(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|sec|csc|cot|ln|log|exp|sqrt|abs)\b/g,
    '$1'
  );

  // 10. Convert remaining curly braces {...} to parentheses (...)
  s = s.replace(/\{/g, '(').replace(/\}/g, ')');

  // 11. Convert absolute value pipes |expr| -> abs(expr) when paired
  s = s.replace(/\|([^|]+)\|/g, 'abs($1)');

  // 12. Handle function powers like sin^2(x) -> (sin(x))^2
  s = s.replace(
    /\b(sin|cos|tan|sec|csc|cot|sinh|cosh|tanh|ln|log)\s*\^\s*(\d+)\s*\(([^()]+)\)/g,
    '(($1($3))^$2)'
  );

  // 13. Ensure trig/log functions followed by simple token without parens get parens: e.g. "sin x" -> "sin(x)"
  s = s.replace(
    /\b(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|sec|csc|cot|ln|log|exp|sqrt|abs)\s+([a-zA-Z0-9_]+)\b/g,
    '$1($2)'
  );

  // 14. In 2D mode, if expression uses 't' as the sole independent variable (physics kinematics), map 't' -> 'x'
  if (mode === '2d' && !/\bx\b/.test(s) && /\bt\b/.test(s)) {
    s = s.replace(/\bt\b/g, 'x');
  }

  // 15. Insert explicit multiplication '*' for implicit multiplication patterns:
  // a) number followed by variable, constant, or function or '(' : "2x" -> "2*x", "2(x+1)" -> "2*(x+1)", "2sin(x)" -> "2*sin(x)"
  s = s.replace(/(\d(?:\.\d+)?)\s*(?=[a-zA-Z(])/g, '$1*');
  // b) ')' followed by '(' or variable/number: "(x+1)(x-1)" -> "(x+1)*(x-1)", "(x+1)x" -> "(x+1)*x"
  s = s.replace(/\)\s*(?=[a-zA-Z0-9(])/g, ')*');
  // c) standalone variable (x, y, t, pi, e) followed by '(' or another variable: "x(x+1)" -> "x*(x+1)", "x y" -> "x*y"
  s = s.replace(/\b(x|y|t|pi)\s*(?=\()/g, '$1*');
  s = s.replace(/\b(x|y|t|pi)\s+(?=(?:x|y|t|pi|sin|cos|tan|sec|csc|cot|ln|log|exp|sqrt|abs)\b)/g, '$1*');
  // d) "xy" or "yx" in 3D expressions -> "x*y"
  s = s.replace(/\bxy\b/g, 'x*y').replace(/\byx\b/g, 'y*x');

  return s.trim() || '0';
}

// ============================================================================
// Pure Zero-Eval Recursive-Descent Mathematical AST Parser & Evaluator
// ============================================================================

type MathASTNode =
  | { type: 'num'; value: number }
  | { type: 'var'; name: string }
  | { type: 'unary'; op: '+' | '-'; arg: MathASTNode }
  | { type: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: MathASTNode; right: MathASTNode }
  | { type: 'call'; fn: string; args: MathASTNode[] };

interface Token {
  type: 'num' | 'id' | 'op' | 'lparen' | 'rparen' | 'comma';
  value: string;
}

function tokenizeMath(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      if (i < expr.length && (expr[i] === 'e' || expr[i] === 'E') && /[0-9+-]/.test(expr[i + 1] || '')) {
        numStr += expr[i++];
        if (expr[i] === '+' || expr[i] === '-') numStr += expr[i++];
        while (i < expr.length && /[0-9]/.test(expr[i])) {
          numStr += expr[i++];
        }
      }
      tokens.push({ type: 'num', value: numStr });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let idStr = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        idStr += expr[i++];
      }
      tokens.push({ type: 'id', value: idStr });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: ch });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ch });
      i++;
      continue;
    }
    // Skip unrecognized character safely
    i++;
  }
  return tokens;
}

export function compileMathExpression(rawExpr: string, mode: '2d' | '3d' = '2d'): (vars: Record<string, number>) => number {
  const normalized = normalizePlotExpression(rawExpr, mode);
  const tokens = tokenizeMath(normalized);
  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    return tokens[pos++];
  }

  // Grammar:
  // Expr -> Term (('+' | '-') Term)*
  // Term -> Factor (('*' | '/') Factor)*
  // Factor -> Unary ('^' Factor)?
  // Unary -> ('+' | '-') Unary | Primary
  // Primary -> NUM | ID '(' Args ')' | ID | '(' Expr ')'

  function parseExpr(): MathASTNode {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value as '+' | '-';
      const right = parseTerm();
      left = { type: 'binary', op, left, right };
    }
    return left;
  }

  function parseTerm(): MathASTNode {
    let left = parseFactor();
    while (peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
      const op = consume().value as '*' | '/';
      const right = parseFactor();
      left = { type: 'binary', op, left, right };
    }
    return left;
  }

  function parseFactor(): MathASTNode {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.value === '^') {
      consume();
      const exponent = parseFactor(); // right-associative
      return { type: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  }

  function parseUnary(): MathASTNode {
    if (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value as '+' | '-';
      const arg = parseUnary();
      return { type: 'unary', op, arg };
    }
    return parsePrimary();
  }

  function parsePrimary(): MathASTNode {
    const tok = peek();
    if (!tok) {
      return { type: 'num', value: 0 };
    }
    if (tok.type === 'num') {
      consume();
      return { type: 'num', value: parseFloat(tok.value) };
    }
    if (tok.type === 'id') {
      consume();
      if (peek()?.type === 'lparen') {
        consume(); // '('
        const args: MathASTNode[] = [];
        if (peek() && peek()!.type !== 'rparen') {
          args.push(parseExpr());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpr());
          }
        }
        if (peek()?.type === 'rparen') {
          consume();
        }
        return { type: 'call', fn: tok.value.toLowerCase(), args };
      }
      return { type: 'var', name: tok.value };
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpr();
      if (peek()?.type === 'rparen') {
        consume();
      }
      return inner;
    }
    consume();
    return { type: 'num', value: 0 };
  }

  let ast: MathASTNode;
  try {
    ast = tokens.length > 0 ? parseExpr() : { type: 'num', value: 0 };
  } catch {
    ast = { type: 'num', value: 0 };
  }

  function evalNode(node: MathASTNode, vars: Record<string, number>): number {
    switch (node.type) {
      case 'num':
        return node.value;
      case 'var': {
        const name = node.name;
        if (name in vars) return vars[name];
        const lower = name.toLowerCase();
        if (lower in vars) return vars[lower];
        if (lower === 'pi') return Math.PI;
        if (lower === 'e') return Math.E;
        if (lower === 'g') return 9.81;
        return 0;
      }
      case 'unary': {
        const v = evalNode(node.arg, vars);
        return node.op === '-' ? -v : v;
      }
      case 'binary': {
        const l = evalNode(node.left, vars);
        const r = evalNode(node.right, vars);
        switch (node.op) {
          case '+':
            return l + r;
          case '-':
            return l - r;
          case '*':
            return l * r;
          case '/':
            return r === 0 ? NaN : l / r;
          case '^':
            return Math.pow(l, r);
        }
      }
      case 'call': {
        const a0 = node.args.length > 0 ? evalNode(node.args[0], vars) : 0;
        const a1 = node.args.length > 1 ? evalNode(node.args[1], vars) : 0;
        switch (node.fn) {
          case 'sin':
            return Math.sin(a0);
          case 'cos':
            return Math.cos(a0);
          case 'tan':
            return Math.tan(a0);
          case 'sec':
            return 1 / Math.cos(a0);
          case 'csc':
            return 1 / Math.sin(a0);
          case 'cot':
            return 1 / Math.tan(a0);
          case 'asin':
          case 'arcsin':
            return Math.asin(a0);
          case 'acos':
          case 'arccos':
            return Math.acos(a0);
          case 'atan':
          case 'arctan':
            return Math.atan(a0);
          case 'sinh':
            return Math.sinh(a0);
          case 'cosh':
            return Math.cosh(a0);
          case 'tanh':
            return Math.tanh(a0);
          case 'sqrt':
            return Math.sqrt(a0);
          case 'cbrt':
            return Math.cbrt(a0);
          case 'abs':
            return Math.abs(a0);
          case 'ln':
          case 'log':
            return a0 <= 0 ? NaN : Math.log(a0);
          case 'log10':
            return a0 <= 0 ? NaN : Math.log10(a0);
          case 'log2':
            return a0 <= 0 ? NaN : Math.log2(a0);
          case 'exp':
            return Math.exp(a0);
          case 'floor':
            return Math.floor(a0);
          case 'ceil':
            return Math.ceil(a0);
          case 'round':
            return Math.round(a0);
          case 'sign':
          case 'sgn':
            return Math.sign(a0);
          case 'max':
            return Math.max(a0, a1);
          case 'min':
            return Math.min(a0, a1);
          case 'pow':
            return Math.pow(a0, a1);
          default:
            return a0;
        }
      }
    }
  }

  return (vars: Record<string, number>) => evalNode(ast, vars);
}

/**
 * Determines whether a GraphData payload should render in 3D mode.
 */
export function isGraph3D(data: GraphData): boolean {
  if (data.dimension === '3d') return true;
  if (data.dimension === '2d') return false;
  if (data.vectors3D && data.vectors3D.length > 0) return true;
  if (data.zDomain || data.zLabel) return true;
  for (const f of data.functions || []) {
    if (f.parametric3D) return true;
    const norm = normalizePlotExpression(f.fn, '3d');
    if (/\by\b/.test(norm) && /\bx\b/.test(norm)) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// 3D Surface, Parametric Curve & Vector Canvas Renderer
// ============================================================================

interface Surface3DProps {
  data: GraphData;
  width: number;
  height: number;
}

const Surface3DRenderer: React.FC<Surface3DProps> = ({ data, width, height }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [angles, setAngles] = useState<{ azimuth: number; elevation: number }>({
    azimuth: -0.65,
    elevation: 0.52,
  });
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; az: number; el: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    az: -0.65,
    el: 0.52,
  });

  const xDom: [number, number] = useMemo(() => {
    if (Array.isArray(data.xDomain) && data.xDomain.length === 2 && data.xDomain[0] < data.xDomain[1]) {
      return [data.xDomain[0], data.xDomain[1]];
    }
    return [-3, 3];
  }, [data.xDomain]);

  const yDom: [number, number] = useMemo(() => {
    if (Array.isArray(data.yDomain) && data.yDomain.length === 2 && data.yDomain[0] < data.yDomain[1]) {
      return [data.yDomain[0], data.yDomain[1]];
    }
    return [-3, 3];
  }, [data.yDomain]);

  // Pre-compile functions
  const compiledSurfaces = useMemo(() => {
    return (data.functions || [])
      .filter((f) => !f.parametric3D && f.fn)
      .map((f, idx) => ({
        evalFn: compileMathExpression(f.fn, '3d'),
        color: f.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
        label: f.label || f.fn,
      }));
  }, [data.functions]);

  const compiledParametrics = useMemo(() => {
    return (data.functions || [])
      .filter((f) => Boolean(f.parametric3D))
      .map((f, idx) => {
        const p = f.parametric3D!;
        return {
          xEval: compileMathExpression(p.xFn, '3d'),
          yEval: compileMathExpression(p.yFn, '3d'),
          zEval: compileMathExpression(p.zFn, '3d'),
          tRange: p.tRange || [0, 4 * Math.PI],
          color: f.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
        };
      });
  }, [data.functions]);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    const gridSteps = 20;
    const [xMin, xMax] = xDom;
    const [yMin, yMax] = yDom;

    // Sample surfaces to find z bounds if zDomain is not explicitly fixed
    let zMin = data.zDomain ? data.zDomain[0] : Infinity;
    let zMax = data.zDomain ? data.zDomain[1] : -Infinity;

    const surfaceGrids: number[][][] = [];
    for (const surf of compiledSurfaces) {
      const grid: number[][] = [];
      for (let i = 0; i <= gridSteps; i++) {
        const row: number[] = [];
        const x = xMin + (i / gridSteps) * (xMax - xMin);
        for (let j = 0; j <= gridSteps; j++) {
          const y = yMin + (j / gridSteps) * (yMax - yMin);
          const z = surf.evalFn({ x, y });
          row.push(z);
          if (!data.zDomain && Number.isFinite(z)) {
            if (z < zMin) zMin = z;
            if (z > zMax) zMax = z;
          }
        }
        grid.push(row);
      }
      surfaceGrids.push(grid);
    }

    // Also include 3D vectors and parametric curves in z-range estimation
    for (const vec of data.vectors3D || []) {
      const fz = vec.from ? vec.from[2] : 0;
      const tz = vec.to[2];
      if (!data.zDomain) {
        zMin = Math.min(zMin, fz, tz, 0);
        zMax = Math.max(zMax, fz, tz, 1);
      }
    }

    const paramCurvesPoints: Array<{ pts: [number, number, number][]; color: string }> = [];
    for (const param of compiledParametrics) {
      const [t0, t1] = param.tRange;
      const samples = 120;
      const pts: [number, number, number][] = [];
      for (let k = 0; k <= samples; k++) {
        const t = t0 + (k / samples) * (t1 - t0);
        const px = param.xEval({ t, x: t });
        const py = param.yEval({ t, x: t });
        const pz = param.zEval({ t, x: t });
        if (Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)) {
          pts.push([px, py, pz]);
          if (!data.zDomain) {
            if (pz < zMin) zMin = pz;
            if (pz > zMax) zMax = pz;
          }
        }
      }
      paramCurvesPoints.push({ pts, color: param.color });
    }

    if (!Number.isFinite(zMin) || !Number.isFinite(zMax) || Math.abs(zMax - zMin) < 1e-5) {
      zMin = -3;
      zMax = 3;
    }

    // Normalize coordinates to [-1, 1] cube
    const normX = (x: number) => ((x - xMin) / (xMax - xMin || 1)) * 2 - 1;
    const normY = (y: number) => ((y - yMin) / (yMax - yMin || 1)) * 2 - 1;
    const normZ = (z: number) => {
      const clamped = Math.max(zMin, Math.min(zMax, z));
      return ((clamped - zMin) / (zMax - zMin || 1)) * 2 - 1;
    };

    const cosA = Math.cos(angles.azimuth);
    const sinA = Math.sin(angles.azimuth);
    const cosE = Math.cos(angles.elevation);
    const sinE = Math.sin(angles.elevation);

    const scale = Math.min(width, height) * 0.34;
    const cx = width * 0.5;
    const cy = height * 0.54;

    const project = (x: number, y: number, z: number): { sx: number; sy: number; depth: number } => {
      const nx = normX(x);
      const ny = normY(y);
      const nz = normZ(z);

      // Rotate around Z axis by azimuth, then tilt by elevation
      const rx = nx * cosA - ny * sinA;
      const ry = nx * sinA + ny * cosA;
      const rz = nz;

      const syWorld = ry * sinE - rz * cosE;
      const depth = ry * cosE + rz * sinE;
      const perspective = 3.6 / (3.6 + depth * 0.45);

      return {
        sx: cx + rx * scale * perspective,
        sy: cy + syWorld * scale * perspective,
        depth,
      };
    };

    // Draw base bounding floor grid at z = zMin (or z = 0 if inside [zMin, zMax])
    const zBase = zMin <= 0 && zMax >= 0 ? 0 : zMin;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.8;
    const axisTicks = 4;
    for (let k = 0; k <= axisTicks; k++) {
      const xv = xMin + (k / axisTicks) * (xMax - xMin);
      const p1 = project(xv, yMin, zBase);
      const p2 = project(xv, yMax, zBase);
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();

      const yv = yMin + (k / axisTicks) * (yMax - yMin);
      const q1 = project(xMin, yv, zBase);
      const q2 = project(xMax, yv, zBase);
      ctx.beginPath();
      ctx.moveTo(q1.sx, q1.sy);
      ctx.lineTo(q2.sx, q2.sy);
      ctx.stroke();
    }

    // Draw X, Y, Z coordinate axes from origin (or corner)
    const ox = xMin <= 0 && xMax >= 0 ? 0 : xMin;
    const oy = yMin <= 0 && yMax >= 0 ? 0 : yMin;
    const oz = zBase;

    const drawAxisLine = (
      from: [number, number, number],
      to: [number, number, number],
      color: string,
      label: string
    ) => {
      const p0 = project(from[0], from[1], from[2]);
      const p1 = project(to[0], to[1], to[2]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = '600 9px Inter, system-ui, sans-serif';
      ctx.fillText(label, p1.sx + 3, p1.sy + 3);
    };

    drawAxisLine([xMin, oy, oz], [xMax, oy, oz], '#475569', data.xLabel || 'x');
    drawAxisLine([ox, yMin, oz], [ox, yMax, oz], '#475569', data.yLabel || 'y');
    drawAxisLine([ox, oy, zMin], [ox, oy, zMax], '#2563eb', data.zLabel || 'z');

    // Collect depth-sorted surface quads (Painter's Algorithm)
    interface Quad {
      pts: Array<{ sx: number; sy: number }>;
      depth: number;
      fill: string;
      stroke: string;
    }
    const quads: Quad[] = [];

    surfaceGrids.forEach((grid) => {
      for (let i = 0; i < gridSteps; i++) {
        const x0 = xMin + (i / gridSteps) * (xMax - xMin);
        const x1 = xMin + ((i + 1) / gridSteps) * (xMax - xMin);
        for (let j = 0; j < gridSteps; j++) {
          const y0 = yMin + (j / gridSteps) * (yMax - yMin);
          const y1 = yMin + ((j + 1) / gridSteps) * (yMax - yMin);

          const z00 = grid[i][j];
          const z10 = grid[i + 1][j];
          const z11 = grid[i + 1][j + 1];
          const z01 = grid[i][j + 1];

          if (
            !Number.isFinite(z00) ||
            !Number.isFinite(z10) ||
            !Number.isFinite(z11) ||
            !Number.isFinite(z01)
          ) {
            continue;
          }

          const p00 = project(x0, y0, z00);
          const p10 = project(x1, y0, z10);
          const p11 = project(x1, y1, z11);
          const p01 = project(x0, y1, z01);

          const avgDepth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;
          const avgZ = (z00 + z10 + z11 + z01) * 0.25;
          const tNorm = Math.max(0, Math.min(1, (avgZ - zMin) / (zMax - zMin || 1)));

          // Smooth cool-to-warm educational color gradient (indigo -> cyan -> emerald -> amber)
          const hue = Math.round(230 - tNorm * 185);
          const fill = `hsla(${hue}, 78%, 54%, 0.78)`;
          const stroke = `hsla(${hue}, 82%, 34%, 0.45)`;

          quads.push({
            pts: [p00, p10, p11, p01],
            depth: avgDepth,
            fill,
            stroke,
          });
        }
      }
    });

    // Sort back-to-front (largest depth first)
    quads.sort((a, b) => b.depth - a.depth);

    for (const q of quads) {
      ctx.beginPath();
      ctx.moveTo(q.pts[0].sx, q.pts[0].sy);
      ctx.lineTo(q.pts[1].sx, q.pts[1].sy);
      ctx.lineTo(q.pts[2].sx, q.pts[2].sy);
      ctx.lineTo(q.pts[3].sx, q.pts[3].sy);
      ctx.closePath();
      ctx.fillStyle = q.fill;
      ctx.fill();
      ctx.strokeStyle = q.stroke;
      ctx.lineWidth = 0.55;
      ctx.stroke();
    }

    // Draw 3D parametric curves
    for (const curve of paramCurvesPoints) {
      if (curve.pts.length < 2) continue;
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      curve.pts.forEach((pt, idx) => {
        const p = project(pt[0], pt[1], pt[2]);
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.stroke();
    }

    // Draw 3D vectors (if any)
    for (const vec of data.vectors3D || []) {
      const from = vec.from || [0, 0, 0];
      const to = vec.to;
      const p0 = project(from[0], from[1], from[2]);
      const p1 = project(to[0], to[1], to[2]);
      const col = vec.color || '#e11d48';

      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();

      // Arrowhead
      const angle = Math.atan2(p1.sy - p0.sy, p1.sx - p0.sx);
      const headLen = 7;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p1.sx - headLen * Math.cos(angle - Math.PI / 6), p1.sy - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(p1.sx - headLen * Math.cos(angle + Math.PI / 6), p1.sy - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();

      if (vec.label) {
        ctx.fillStyle = col;
        ctx.font = '600 9.5px Inter, system-ui, sans-serif';
        ctx.fillText(vec.label, p1.sx + 5, p1.sy - 4);
      }
    }

    // Draw 3D highlighted points
    for (const pt of data.points || []) {
      const pz = pt.z ?? (compiledSurfaces[0] ? compiledSurfaces[0].evalFn({ x: pt.x, y: pt.y }) : 0);
      if (!Number.isFinite(pz)) continue;
      const p = project(pt.x, pt.y, pz);
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (pt.label) {
        ctx.fillStyle = '#0f172a';
        ctx.font = '600 9px Inter, system-ui, sans-serif';
        ctx.fillText(pt.label, p.sx + 5, p.sy - 4);
      }
    }

    ctx.restore();
  }, [angles, compiledParametrics, compiledSurfaces, data.points, data.vectors3D, data.xLabel, data.yLabel, data.zDomain, data.zLabel, height, width, xDom, yDom]);

  useEffect(() => {
    drawScene();
  }, [drawScene]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      az: angles.azimuth,
      el: angles.elevation,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.dragging) return;
    e.stopPropagation();
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextAz = dragRef.current.az + dx * 0.015;
    const nextEl = Math.max(-1.35, Math.min(1.35, dragRef.current.el + dy * 0.015));
    setAngles({ azimuth: nextAz, elevation: nextEl });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    dragRef.current.dragging = false;
  };

  return (
    <div className="relative select-none nodrag nowheel" onClick={(e) => e.stopPropagation()}>
      <canvas
        ref={canvasRef}
        style={{ width: `${width}px`, height: `${height}px` }}
        className="block cursor-grab active:cursor-grabbing rounded bg-slate-50"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />
      <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 bg-white/85 backdrop-blur-xs px-1.5 py-0.5 rounded border border-slate-200 text-[9px] text-slate-500">
        <span>Drag to rotate 3D</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setAngles({ azimuth: -0.65, elevation: 0.52 });
          }}
          className="text-slate-600 hover:text-blue-600 p-0.5 cursor-pointer"
          title="Reset 3D angle"
        >
          <RotateCcw className="w-2.5 h-2.5" />
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Main Unified FunctionPlot Component (2D function-plot + 3D Orbit Canvas)
// ============================================================================

export const FunctionPlot: React.FC<FunctionPlotProps> = React.memo(
  ({ data, width = 252, height = 160, compact = false, interactive = false, className = '' }) => {
    const plotContainerRef = useRef<HTMLDivElement | null>(null);
    const default3D = useMemo(() => isGraph3D(data), [data]);
    const [viewModeOverride, setViewModeOverride] = useState<'2d' | '3d' | null>(null);
    const viewMode: '2d' | '3d' = viewModeOverride ?? (default3D ? '3d' : '2d');

    useEffect(() => {
      if (viewMode === '3d') return;
      const container = plotContainerRef.current;
      if (!container || !data || !Array.isArray(data.functions)) return;

      container.innerHTML = '';

      try {
        const plotData: FunctionPlotDatum[] = [];

        data.functions.forEach((item, idx) => {
          if (!item || !item.fn) return;
          const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
          const compiled = compileMathExpression(item.fn, '2d');

          const datum: FunctionPlotDatum = {
            fn: (scope: Record<string, unknown>) => {
              const xVal = Number(scope.x ?? 0);
              const val = compiled({ x: xVal, y: 0, t: xVal });
              return Number.isFinite(val) ? val : NaN;
            },
            sampler: 'builtIn',
            graphType: item.graphType || 'polyline',
            color,
            closed: Boolean(item.closed),
          };

          if (Array.isArray(item.range) && item.range.length === 2) {
            datum.range = [Number(item.range[0]), Number(item.range[1])];
          }

          plotData.push(datum);
        });

        // Add highlighted key points (vertices, intercepts, turning points)
        if (Array.isArray(data.points) && data.points.length > 0) {
          const validPts = data.points
            .filter((p) => Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
            .map((p) => [Number(p.x), Number(p.y)]);

          if (validPts.length > 0) {
            plotData.push({
              points: validPts,
              fnType: 'points',
              graphType: 'scatter',
              color: '#e11d48',
            });
          }

          // Render point text labels on the plot when not compact or when short
          data.points.forEach((p) => {
            if (p.label && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) {
              plotData.push({
                location: [Number(p.x) + 0.25, Number(p.y) + 0.35],
                text: p.label,
                fnType: 'text',
                graphType: 'text',
                color: '#1e293b',
              });
            }
          });
        }

        const annotations: FunctionPlotAnnotation[] = (data.annotations || [])
          .filter((a) => Number.isFinite(a.x) || Number.isFinite(a.y))
          .map((a) => ({
            ...(Number.isFinite(a.x) ? { x: Number(a.x) } : {}),
            ...(Number.isFinite(a.y) ? { y: Number(a.y) } : {}),
            text: a.text || '',
          }));

        const xDomain: [number, number] =
          Array.isArray(data.xDomain) && data.xDomain.length === 2 && data.xDomain[0] < data.xDomain[1]
            ? [Number(data.xDomain[0]), Number(data.xDomain[1])]
            : [-6, 6];

        const yDomain: [number, number] =
          Array.isArray(data.yDomain) && data.yDomain.length === 2 && data.yDomain[0] < data.yDomain[1]
            ? [Number(data.yDomain[0]), Number(data.yDomain[1])]
            : [-6, 6];

        runFunctionPlot({
          target: container,
          width,
          height,
          grid: true,
          disableZoom: !interactive,
          xAxis: {
            domain: xDomain,
            label: compact ? undefined : data.xLabel || 'x',
          },
          yAxis: {
            domain: yDomain,
            label: compact ? undefined : data.yLabel || 'y',
          },
          tip: {
            xLine: true,
            yLine: true,
          },
          data: plotData,
          annotations,
        });
      } catch (err) {
        console.warn('FunctionPlot render warning:', err);
        container.textContent = 'Unable to render graph preview';
      }
    }, [data, width, height, compact, interactive, viewMode]);

    if (!data || ((!data.functions || data.functions.length === 0) && (!data.vectors3D || data.vectors3D.length === 0))) {
      return null;
    }

    return (
      <div
        className={`w-full bg-slate-50 rounded border border-slate-200 overflow-hidden flex flex-col nodrag nowheel ${className}`}
        onClick={(e) => {
          if (interactive) e.stopPropagation();
        }}
      >
        {/* Header Bar */}
        <div className="px-2 py-1 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 min-w-0">
            {viewMode === '3d' ? (
              <Box className="w-3 h-3 text-indigo-600 shrink-0" />
            ) : (
              <Activity className="w-3 h-3 text-blue-600 shrink-0" />
            )}
            <span className="text-[10px] font-semibold text-slate-700 truncate">
              {data.title || (viewMode === '3d' ? '3D Concept Graph' : 'Function Graph')}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setViewModeOverride(viewMode === '2d' ? '3d' : '2d');
            }}
            className="shrink-0 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded border border-slate-300 bg-white text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors cursor-pointer"
            title="Switch between 2D and 3D graph projection"
          >
            {viewMode === '3d' ? '3D View' : '2D Plot'}
          </button>
        </div>

        {/* Graph Canvas / SVG Target */}
        <div className="w-full flex items-center justify-center bg-white overflow-hidden">
          {viewMode === '3d' ? (
            <Surface3DRenderer data={data} width={width} height={height} />
          ) : (
            <div
              ref={plotContainerRef}
              className="function-plot-wrapper text-[9px] select-none"
              style={{ width: `${width}px`, height: `${height}px` }}
            />
          )}
        </div>

        {/* Function & Point Legend */}
        <div className="px-2 py-1 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {(data.functions || []).slice(0, 3).map((fnItem, idx) => {
            const color = fnItem.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
            const displayLabel = fnItem.label || fnItem.fn;
            const formattedMathLabel = formatLegendLabelForMath(displayLabel);
            return (
              <div key={idx} className="flex items-center gap-1 min-w-0 max-w-full">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span className="text-[9.5px] text-slate-700 truncate">
                  <MathRenderer content={formattedMathLabel} inline />
                </span>
              </div>
            );
          })}
          {(data.points || []).slice(0, 2).map((pt, idx) => (
            <span
              key={`pt-${idx}`}
              className="text-[9px] font-medium text-rose-600 bg-rose-50 border border-rose-200 px-1 py-0.2 rounded truncate"
            >
              <MathRenderer content={formatLegendLabelForMath(pt.label || `(${pt.x}, ${pt.y})`)} inline />
            </span>
          ))}
        </div>
      </div>
    );
  }
);

const LEGEND_MATH_WORDS = new Set([
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'ln', 'log', 'exp', 'sqrt', 'Delta', 'pi', 'theta',
]);

function hasPlainWords(str: string): boolean {
  const words = str.match(/[a-zA-Z]{2,}/g) || [];
  return words.some((w) => !LEGEND_MATH_WORDS.has(w));
}

function formatLegendLabelForMath(rawLabel: string): string {
  if (!rawLabel) return '';
  const trimmed = rawLabel.trim();
  if (trimmed.includes('$') || trimmed.includes('\\(') || trimmed.includes('\\[')) {
    return trimmed;
  }
  // Pattern 1: Leading word label + coordinate/math in parens, e.g. "Min (2, -5)" or "Saddle (0,0,0)"
  const prefixCoordMatch = trimmed.match(/^([A-Za-z][A-Za-z\s-]*?)\s+(\([0-9.,\s+\-π/]+\))$/);
  if (prefixCoordMatch) {
    return `${prefixCoordMatch[1]} $${prefixCoordMatch[2].replace(/π/g, '\\pi ')}$`;
  }
  // Pattern 2: Math expression + trailing plain-text note or unit, e.g. "Δ > 0 (2 roots)" or "v(4) = 12 m/s"
  const trailingNoteMatch = trimmed.match(/^(.+?)\s+(\([a-zA-Z0-9\s-]{2,}\)|m\/s²?|m|s|N|J|V|A)$/);
  if (trailingNoteMatch && !hasPlainWords(trailingNoteMatch[1]) && /[=<>Δ\\^_]|sin|cos|tan|ln|log/.test(trailingNoteMatch[1])) {
    const mathPart = normalizeLegendMathTokens(trailingNoteMatch[1]);
    return `$${mathPart}$ ${trailingNoteMatch[2]}`;
  }
  // Pattern 3: Pure coordinate or equation with zero non-math words, e.g. "y = 2(x-2)^2 - 5", "(-2, 0)"
  if (!hasPlainWords(trimmed) && (/[=<>^_\\Δ²³]|^\([0-9.,\s+\-π/]+\)$|(?:\b(?:sin|cos|tan|ln|log|exp|sqrt)\b)/.test(trimmed))) {
    return `$${normalizeLegendMathTokens(trimmed)}$`;
  }
  return trimmed;
}

function normalizeLegendMathTokens(expr: string): string {
  return expr
    .replace(/Δ/g, '\\Delta ')
    .replace(/π/g, '\\pi ')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/\bexp\(([^()]+)\)/g, 'e^{$1}')
    .replace(/(?<!\\)\b(sin|cos|tan|sec|csc|cot|ln|log)\b/g, '\\$1')
    .replace(/\*/g, ' \\cdot ');
}

/**
 * Client-side fallback graph inference for pre-existing or cached nodes
 * that teach graphical math/physics concepts without an explicit graphData field.
 */
export function inferNodeGraphData(label: string, summary: string, isRoot = false): GraphData | undefined {
  if (isRoot || !label) return undefined;
  const combined = `${label}\n${summary || ''}`.toLowerCase();

  const nonGraphical = [
    'surd',
    'conjugate',
    'rationaliz',
    'binomial expansion',
    'partial fraction',
    'citizenship',
    'governance',
    'treaty of versailles',
    'league of nations',
    'meritocracy',
    'jus soli',
    'jus sanguinis',
    'significant figure',
  ];
  if (nonGraphical.some((m) => label.toLowerCase().includes(m))) {
    return undefined;
  }

  if (
    ['3d', 'saddle point', 'paraboloid', 'multivariable', 'partial derivative', 'surface z'].some((k) =>
      combined.includes(k)
    )
  ) {
    return {
      dimension: '3d',
      title: '3D Surface Topography',
      xLabel: 'x',
      yLabel: 'y',
      zLabel: 'z',
      xDomain: [-3, 3],
      yDomain: [-3, 3],
      functions: [{ fn: 'x^2 - y^2', label: 'z = x^2 - y^2' }],
      points: [{ x: 0, y: 0, z: 0, label: 'Saddle (0,0,0)' }],
    };
  }

  if (['lorentz force', 'helical', 'charged particle in magnetic', 'cyclotron'].some((k) => combined.includes(k))) {
    return {
      dimension: '3d',
      title: '3D Helical Magnetic Trajectory',
      xLabel: 'x',
      yLabel: 'y',
      zLabel: 'z (B)',
      xDomain: [-2, 2],
      yDomain: [-2, 2],
      zDomain: [0, 6],
      functions: [
        {
          fn: '0',
          label: 'r(t) = (cos t, sin t, 0.3t)',
          parametric3D: {
            xFn: 'cos(t)',
            yFn: 'sin(t)',
            zFn: '0.3 * t',
            tRange: [0, 18.85],
          },
        },
      ],
    };
  }

  if (combined.includes('discriminant') || combined.includes('nature of roots') || combined.includes('b^2 - 4ac')) {
    return {
      dimension: '2d',
      title: 'Discriminant Cases (Δ > 0, Δ = 0, Δ < 0)',
      xLabel: 'x',
      yLabel: 'y',
      xDomain: [-4, 4],
      yDomain: [-5, 7],
      functions: [
        { fn: 'x^2 - 4', label: 'Δ > 0 (2 roots)', color: '#2563eb' },
        { fn: 'x^2', label: 'Δ = 0 (tangent)', color: '#059669' },
        { fn: 'x^2 + 2.5', label: 'Δ < 0 (no real roots)', color: '#e11d48' },
      ],
      points: [
        { x: -2, y: 0, label: '(-2, 0)' },
        { x: 2, y: 0, label: '(2, 0)' },
        { x: 0, y: 0, label: '(0, 0)' },
      ],
    };
  }

  if (
    ['quadratic', 'completing the square', 'vertex form', 'turning point', 'parabola', 'minimum point', 'maximum point'].some(
      (k) => combined.includes(k)
    )
  ) {
    return {
      dimension: '2d',
      title: 'Quadratic Parabola & Turning Point',
      xLabel: 'x',
      yLabel: 'y',
      xDomain: [-2, 6],
      yDomain: [-6, 10],
      functions: [{ fn: '2 * (x - 2)^2 - 5', label: 'y = 2(x-2)^2 - 5', color: '#2563eb' }],
      points: [{ x: 2, y: -5, label: 'Min (2, -5)' }],
      annotations: [{ x: 2, text: 'x = 2' }],
    };
  }

  if (
    ['exponential', 'logarithm', 'asymptote', 'e^x', 'ln(x)'].some((k) => combined.includes(k)) &&
    ['graph', 'curve', 'growth', 'decay', 'asymptote', 'exponential', 'inverse'].some((k) => combined.includes(k))
  ) {
    return {
      dimension: '2d',
      title: 'Exponential & Logarithmic Curves',
      xLabel: 'x',
      yLabel: 'y',
      xDomain: [-3, 5],
      yDomain: [-3, 5],
      functions: [
        { fn: 'exp(x)', label: 'y = e^x', color: '#2563eb' },
        { fn: 'ln(x)', label: 'y = ln(x)', color: '#059669', range: [0.05, 5] },
      ],
      points: [
        { x: 0, y: 1, label: '(0, 1)' },
        { x: 1, y: 0, label: '(1, 0)' },
      ],
    };
  }

  if (['trigonometr', 'sine', 'cosine', 'amplitude', 'sin(x)', 'cos(x)', 'waveform'].some((k) => combined.includes(k))) {
    return {
      dimension: '2d',
      title: 'Trigonometric Waveforms',
      xLabel: 'x (rad)',
      yLabel: 'y',
      xDomain: [-3.14, 6.28],
      yDomain: [-1.8, 1.8],
      functions: [
        { fn: 'sin(x)', label: 'y = sin(x)', color: '#2563eb' },
        { fn: 'cos(x)', label: 'y = cos(x)', color: '#e11d48' },
      ],
    };
  }

  if (['kinematics', 'velocity-time', 'displacement-time', 'motion graph', 'uniformly accelerated'].some((k) => combined.includes(k))) {
    return {
      dimension: '2d',
      title: 'Kinematics: Velocity & Displacement vs Time',
      xLabel: 't (s)',
      yLabel: 'v (m/s), s (m)',
      xDomain: [0, 5],
      yDomain: [0, 26],
      functions: [
        { fn: '3 * x', label: 'v(t) = 3t', color: '#2563eb', range: [0, 4], closed: true },
        { fn: '1.5 * x^2', label: 's(t) = 1.5t²', color: '#e11d48', range: [0, 4] },
      ],
      points: [{ x: 4, y: 12, label: 'v(4) = 12 m/s' }],
    };
  }

  return undefined;
}

export default FunctionPlot;

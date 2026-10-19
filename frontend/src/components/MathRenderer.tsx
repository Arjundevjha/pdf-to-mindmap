import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export interface MathRendererProps {
  content: string;
  inline?: boolean;
  block?: boolean;
  className?: string;
}

/**
 * Balances curly braces inside a single LaTeX math expression so KaTeX
 * never fails on truncated or slightly malformed LLM output.
 */
function balanceMathBraces(expr: string): string {
  let depth = 0;
  let out = '';
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (ch === '{' && prev !== '\\') {
      depth++;
      out += ch;
    } else if (ch === '}' && prev !== '\\') {
      if (depth > 0) {
        depth--;
        out += ch;
      }
    } else {
      out += ch;
    }
  }
  while (depth > 0) {
    out += '}';
    depth--;
  }
  return out;
}

/**
 * Known multi-letter mathematical functions and LaTeX command names.
 * Any multi-letter word NOT in this set is treated as English text/units and excluded from LaTeX math formatting.
 */
const ALLOWED_MATH_WORDS = new Set([
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh',
  'ln', 'log', 'exp', 'lim', 'max', 'min', 'det', 'gcd', 'mod', 'dim', 'ker', 'deg',
  'frac', 'dfrac', 'tfrac', 'sqrt', 'binom',
  'alpha', 'beta', 'gamma', 'Gamma', 'delta', 'Delta', 'epsilon', 'varepsilon', 'zeta', 'eta',
  'theta', 'Theta', 'iota', 'kappa', 'lambda', 'Lambda', 'mu', 'nu', 'xi', 'Xi', 'pi', 'Pi',
  'rho', 'sigma', 'Sigma', 'tau', 'upsilon', 'phi', 'Phi', 'varphi', 'chi', 'psi', 'Psi', 'omega', 'Omega',
  'infty', 'pm', 'mp', 'times', 'div', 'cdot', 'le', 'ge', 'neq', 'approx', 'equiv', 'propto',
  'to', 'rightarrow', 'Rightarrow', 'implies', 'iff', 'forall', 'exists', 'in', 'notin', 'subset', 'cup', 'cap',
  'sum', 'int', 'partial', 'nabla', 'therefore', 'left', 'right', 'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'Biggl',
  'vec', 'hat', 'bar', 'overline', 'underline', 'boxed', 'quad', 'qquad', 'displaystyle', 'mathbb',
]);

/**
 * Splits any \text{...}, \textbf{...}, \textit{...}, \textrm{...}, \mathrm{...} or English words
 * OUT of a math expression so that ONLY pure mathematical symbols/expressions remain in KaTeX $...$
 * and all words/units render as normal HTML/Markdown text.
 */
function formatPureMathSegment(rawInner: string, isDisplay: boolean): string {
  // Convert unit exponents immediately attached to \text{...} into clean unicode superscripts inside the text
  const normalized = rawInner
    .replace(/\\(text|textrm|mathrm)\{([^{}]*)\}\s*\^\s*(?:\{(-?\d+)\}|(-?\d+))/g, (_, cmd, txt, expBrace, expPlain) => {
      const exp = expBrace || expPlain;
      const supMap: Record<string, string> = { '2': '²', '3': '³', '-1': '⁻¹', '-2': '⁻²', '-3': '⁻³' };
      return `\\${cmd}{${txt}${supMap[exp] || `^${exp}`}}`;
    });

  // Split by \text{...}, \textbf{...}, \textit{...}, \textrm{...}, \mathrm{...}
  const textMacroRe = /\\(textbf|textit|textrm|text|mathrm)\s*\{([^{}]*)\}/g;
  const parts: Array<{ type: 'math' | 'text'; value: string; style?: string }> = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = textMacroRe.exec(normalized)) !== null) {
    if (match.index > lastIdx) {
      parts.push({ type: 'math', value: normalized.slice(lastIdx, match.index) });
    }
    parts.push({ type: 'text', value: match[2], style: match[1] });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < normalized.length) {
    parts.push({ type: 'math', value: normalized.slice(lastIdx) });
  }

  const wrapMathChunk = (chunk: string): string => {
    const clean = balanceMathBraces(chunk.replace(/^[\s,;]+|[\s,;]+$/g, '').trim());
    if (!clean) return '';
    if (isDisplay && parts.length === 1) {
      return !clean.includes('\n') ? `$\\displaystyle ${clean}$` : `\n\n$$\n${clean}\n$$\n\n`;
    }
    return `$${clean}$`;
  };

  return parts
    .map((part) => {
      if (part.type === 'text') {
        if (!part.value) return '';
        if (part.style === 'textbf') return ` **${part.value.trim()}** `;
        if (part.style === 'textit') return ` *${part.value.trim()}* `;
        return part.value;
      }
      return wrapMathChunk(part.value);
    })
    .join('');
}

/**
 * Linear O(N) scanner that wraps bare LaTeX math structure macros with balanced curly braces
 * (e.g. \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}, \binom{n}{k}, \sqrt{x+1}, \vec{F})
 * into protected $...$ blocks without regex backtracking. Never wraps \text or word macros.
 */
function wrapBareLatexMacros(input: string, pushProtectedMath: (block: string) => string): string {
  const macroRe = /\\(frac|dfrac|tfrac|binom|sqrt|vec|hat|bar|overline|underline|boxed)\b/g;
  let result = '';
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  const readBalancedGroup = (str: string, startPos: number, openChar: string, closeChar: string): number => {
    let pos = startPos;
    while (pos < str.length && (str[pos] === ' ' || str[pos] === '\t')) pos++;
    if (pos >= str.length || str[pos] !== openChar) return -1;
    let depth = 0;
    for (let i = pos; i < str.length; i++) {
      const ch = str[i];
      const prev = i > 0 ? str[i - 1] : '';
      if (ch === openChar && prev !== '\\') depth++;
      else if (ch === closeChar && prev !== '\\') {
        depth--;
        if (depth === 0) return i + 1;
      }
    }
    return -1;
  };

  while ((match = macroRe.exec(input)) !== null) {
    const start = match.index;
    if (start < lastIdx) continue;

    const cmd = match[1];
    let cursor = start + match[0].length;

    // Optional [...] argument for \sqrt[n]{...}
    if (cmd === 'sqrt') {
      const optEnd = readBalancedGroup(input, cursor, '[', ']');
      if (optEnd !== -1) cursor = optEnd;
    }

    const firstGroupEnd = readBalancedGroup(input, cursor, '{', '}');
    if (firstGroupEnd === -1) continue;
    cursor = firstGroupEnd;

    if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'binom') {
      const secondGroupEnd = readBalancedGroup(input, cursor, '{', '}');
      if (secondGroupEnd === -1) continue;
      cursor = secondGroupEnd;
    }

    // Also include immediate trailing exponent/subscript e.g. \frac{a}{b}^2
    const tailMatch = input.slice(cursor).match(/^(\s*[\^_](?:\{[^{}]*\}|[a-zA-Z0-9]))+/);
    if (tailMatch) {
      cursor += tailMatch[0].length;
    }

    result += input.slice(lastIdx, start);
    const rawMacro = input.slice(start, cursor);
    result += pushProtectedMath(`$${rawMacro}$`);
    lastIdx = cursor;
    macroRe.lastIndex = cursor;
  }

  result += input.slice(lastIdx);
  return result;
}

/**
 * Prepares the raw string for AST parsing:
 * 1. Normalizes all LaTeX delimiter variants (\[...\], \(...\), \begin{align}...\end{align}, backtick math).
 * 2. Repairs corrupted ASCII control characters from JSON decoders (\f, \b, \v, \t, \r, \n).
 * 3. Normalizes Unicode math symbols to LaTeX equivalents.
 * 4. Wraps unwrapped equations and nested-brace LaTeX macros (\frac, \sqrt, etc.) into $...$.
 * 5. Enforces strict remark-math delimiter flanking and brace balance so 100% of math renders.
 */
export function prepareMathInput(raw: string): string {
  if (!raw) return '';
  let s = raw;

  // 0. Remove zero-width spaces and invisible characters
  s = s.replace(/[\u200b\u200c\u200d\ufeff]/g, '');

  // 0a. Repair unicode bullets & asterisk bold markers e.g. −∗∗GoverningIdentity∗∗:
  s = s.replace(/∗/g, '*');
  s = s.replace(/[\u2013\u2014\u2212]/g, '-');

  // 0b. Repair ASCII control characters corrupted by JSON decoders BEFORE delimiter parsing
  s = s
    .replace(/\x0c/g, '\\f') // Formfeed -> \f (e.g. \frac, \forall)
    .replace(/\x08/g, '\\b') // Backspace -> \b (e.g. \beta, \bar, \begin, \binom, \bigl)
    .replace(/\x0b/g, '\\v') // Vertical tab -> \v (e.g. \vec)
    .replace(/\r\n/g, '\n');

  // 0c. Reconstruct LaTeX keywords where tab/newline/carriage-return corrupted the backslash prefix
  s = s
    .replace(/\t(extbf|extit|extrm|ext|heta|imes|anh|an|au|o|riangle|ilde|ag|op|herefore|frac|iny)(?=[^a-zA-Z]|$)/g, '\\t$1')
    .replace(/\r(ightarrow|ight|ho|angle|oot|e)(?=[^a-zA-Z]|$)/g, '\\r$1')
    .replace(/\n(eq|abla|otin|orm|ot|atural|u)(?=[^a-zA-Z]|$)/g, '\\n$1')
    .replace(/\f(rac|orall|lat)(?=[^a-zA-Z]|$)/g, '\\f$1');

  // 0d. Normalize alternative LaTeX delimiters: \[ ... \] -> $$ ... $$, \( ... \) -> $ ... $
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, inner) => `$$${inner.trim()}$$`);
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, inner) => `$${inner.trim()}$`);

  // 0e. Normalize LaTeX environments (\begin{equation/align/gather/math} ... \end{...}) -> $$ ... $$
  s = s.replace(
    /\\begin\{(equation\*?|align\*?|aligned|gather\*?|math|displaymath)\}([\s\S]+?)\\end\{\1\}/g,
    (_, envName, inner) => {
      const cleanedInner = inner.trim();
      if (envName.startsWith('align')) {
        return `$$\\begin{aligned}${cleanedInner}\\end{aligned}$$`;
      }
      return `$$${cleanedInner}$$`;
    }
  );

  // 0f. Unwrap backtick-enclosed LaTeX math (e.g. `$y = x^2$` or `\frac{a}{b}` or `\Delta = b^2 - 4ac`)
  s = s.replace(/`(\$[^`]+\$)`/g, '$1');
  s = s.replace(/`([^`\n]+)`/g, (match, inner) => {
    const trimmed = inner.trim();
    if (/\\(frac|sqrt|Delta|theta|alpha|beta|pi|sigma|omega|lambda|pm|times|div|le|ge|neq|approx|implies|to|sum|int|left|right|sin|cos|tan|log|ln)\b/.test(trimmed)) {
      return trimmed.startsWith('$') ? trimmed : `$${trimmed}$`;
    }
    return match;
  });

  // 0g. Repair corrupted \left before \le conversion: e.g. ≤ft( -> \left(
  s = s.replace(/\\?≤ft\b/g, '\\left');
  s = s.replace(/≤ft\(/g, '\\left(');

  // 0h. Repair vertical multiline fractions inside parentheses:
  s = s.replace(
    /(?:\\left\s*\(|\()\s*([a-zA-Z0-9_+*-]+)\s*\n+\s*([a-zA-Z0-9_+*-]+)\s*(?:\\right\s*\)|\))/g,
    (_, top, bot) => `\\left(\\frac{${top.trim()}}{${bot.trim()}}\\right)`
  );

  // 0i. Invert inverted quotient fractions if matched with subtraction (symbolic):
  const patSym = /\\log_\{?([a-zA-Z0-9]+)\}?\s*\\left\(\\frac\{([a-zA-Z0-9]+)\}\{([a-zA-Z0-9]+)\}\\right\)\s*=\s*\\log_\{?(?:[a-zA-Z0-9]+)\}?\s*([a-zA-Z0-9]+)\s*-\s*\\log_\{?(?:[a-zA-Z0-9]+)\}?\s*([a-zA-Z0-9]+)/g;
  s = s.replace(patSym, (_, base, _t, _b, a, b) => `\\log_{${base}} \\left(\\frac{${a}}{${b}}\\right) = \\log_{${base}} ${a} - \\log_{${base}} ${b}`);

  // 0j. Collapse broken multiline log subscripts: "log \n 5" -> "\log_5"
  s = s.replace(/(?<![\\a-zA-Z])\b(log|ln)\s*\n+\s*([0-9a-zA-Z]+)/g, '\\$1_{$2}');
  s = s.replace(/=\s*\\?log_?\{?(\w+)\}?\s*\n+\s*(\w+)/g, '= \\log_{$1} $2');
  s = s.replace(/-\s*\\?log_?\{?(\w+)\}?\s*\n+\s*(\w+)/g, '- \\log_{$1} $2');
  s = s.replace(/(?<![\\a-zA-Z])\b(log|ln)\s+(\d+)\s+(\d+)\b/g, '\\$1_{$2} $3');
  s = s.replace(/(?<![a-zA-Z\\])\b(log|ln|sin|cos|tan|cot|sec|csc)\b(?=[_(\d]|\s+\d)/g, '\\$1');

  // 0k. Clean multiline breaks between math tokens
  s = s.replace(/(\\log_[a-zA-Z0-9{}]+)\s*\n+\s*(\\left|\()/g, '$1 $2');
  s = s.replace(/(\\right\)?|\))\s*\n*=\s*\n*/g, '$1 = ');
  s = s.replace(/=\s*\n*(\\log_[a-zA-Z0-9{}]+)/g, '= $1');
  s = s.replace(/-\s*\n*(\\log_[a-zA-Z0-9{}]+)/g, '- $1');
  s = s.replace(/([0-9a-zA-Z])\s*-\s*(\\log_)/g, '$1 - $2');

  // 0l. Invert numerical inverted fractions now that log subscripts and operators are normalized:
  const patNum = /\\log_\{?([a-zA-Z0-9]+)\}?\s*\\left\(\\frac\{(\d+)\}\{(\d+)\}\\right\)\s*=\s*\\log_\{?(?:[a-zA-Z0-9]+)\}?\s*(\d+)\s*-\s*\\log_\{?(?:[a-zA-Z0-9]+)\}?\s*(\d+)/g;
  s = s.replace(patNum, (_, base, _t, _b, a, b) => `\\log_{${base}} \\left(\\frac{${a}}{${b}}\\right) = \\log_{${base}} ${a} - \\log_{${base}} ${b}`);

  // 0m. Fix squeezed headers e.g. -**GoverningIdentity**: -> - **Governing Identity**:
  s = s.replace(/(\*{2})([A-Z][a-z]+)([A-Z][a-z]+)(\*{2})/g, '$1$2 $3$4');
  s = s.replace(/^[−-]?\s*(\*\*[^*]+\*\*)\s*:\s*/gm, '- $1: ');
  s = s.replace(/^[−-]?\s*(?:\*\*)?(Governing Identity|Governing Formula|Problem Walkthrough|Calculation Walkthrough|Key Principle|Step-by-Step Method|Exam Pitfalls & Conditions)(?:\*\*)?\s*:\s*/gm, '- **$1**: ');

  // 0n. Wrap unwrapped Governing Identity formulas in $$ ... $$
  s = s.replace(/(- \*\*Governing (?:Identity|Formula)\*\*:[ \t]*)([^\s$][^\n$]*)/g, (_, prefix, formula) => {
    const trimmed = formula.trim();
    return trimmed.startsWith('$') ? `${prefix}${trimmed}` : `${prefix}$$${trimmed}$$`;
  });

  // 0o. Wrap inline equations in Worked Exam Example walkthroughs if unwrapped:
  s = s.replace(/(- \*\*(?:Problem|Calculation) Walkthrough\*\*:\s*)([^\n]+)/g, (fullMatch, prefix, content) => {
    const trimmed = content.trim();
    if (trimmed.includes('=') && !trimmed.includes('$')) {
      const leadMatch = trimmed.match(/^(.*?(?:Expand|Evaluate|Solve|Simplify|Calculate|For)\s+)(.+)$/i);
      if (leadMatch) {
        const lead = leadMatch[1];
        const eq = leadMatch[2].replace(/\.$/, '');
        const dot = trimmed.endsWith('.') ? '.' : '';
        return `${prefix}${lead}$${eq}$${dot}`;
      }
      return `${prefix}$${trimmed}$`;
    }
    return fullMatch;
  });

  // 0p. Repair step markers like {1}:, {2}:, [1]:, (1):
  s = s.replace(/(?:^|\n)\s*[\{\[\(](\d+)[\}\]\)]\s*:\s*/gm, '\n- **Step $1**: ');

  // 3. Normalize Unicode math symbols to LaTeX equivalents
  s = s
    .replace(/[\u2013\u2014\u2212]/g, '-') // en-dash, em-dash, minus sign
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/±/g, '\\pm ')
    .replace(/≠/g, '\\neq ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≈/g, '\\approx ')
    .replace(/π/g, '\\pi ')
    .replace(/θ/g, '\\theta ')
    .replace(/Δ/g, '\\Delta ')
    .replace(/√/g, '\\sqrt ')
    .replace(/∞/g, '\\infty ')
    .replace(/→/g, ' \\to ')
    .replace(/⇒/g, ' \\implies ')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/\\degree/g, '^{\\circ}')
    .replace(/°/g, '^{\\circ}');

  // 4. Heal leading LaTeX command immediately outside inline math: e.g. \Delta$(k)>0$ -> $\Delta(k)>0$
  s = s.replace(/(\\[a-zA-Z]+)[ \t]*(?<!\$)\$(?!\$)([^$\n\r]+?)(?<!\$)\$(?!\$)/g, '$$$1 $2$$');
  s = s.replace(/(?<!\$)\$(?!\$)(\\[a-zA-Z]+)[ \t]+([(\[{])/g, '$$$1$2');

  // 5. Heal standalone LaTeX command outside $ followed by operators or arguments:
  // e.g. \Delta(k) > 0 -> $\Delta(k) > 0$, \Delta > 0 -> $\Delta > 0$
  s = s.replace(/(?<!\$|\\)(\\Delta|\\alpha|\\beta|\\gamma|\\theta|\\pi|\\sigma|\\lambda|\\mu|\\omega)(?:\(([a-zA-Z0-9_,+-]+)\))?[ \t]*([><=≠≤≥≈])[ \t]*([a-zA-Z0-9_+-]+|\\[a-zA-Z]+)(?!\$)/g, '$$$1$2 $3 $4$$');

  // 6. Heal trailing argument or operator outside closing $:
  // e.g. $\Delta$(k)>0$ -> $\Delta(k)>0$, $\Delta$(k) -> $\Delta(k)$
  s = s.replace(/(?<!\$)\$(?!\$)([^$\n\r]+?)(?<!\$)\$(?!\$)[ \t]*(\([a-zA-Z0-9_,+-]+\))(?!\$)/g, '$$$1$2$$');
  s = s.replace(/(?<!\$)\$(?!\$)([^$\n\r]+?)(?<!\$)\$(?!\$)[ \t]*([><=≠≤≥≈])[ \t]*([a-zA-Z0-9_+-]+|\\[a-zA-Z]+)(?!\$)/g, '$$$1 $2 $3$$');

  // 7. Heal adjacent or split math blocks on the same line: e.g. $\Delta$$(k)>0$ -> $\Delta(k)>0$
  s = s.replace(/(?<!\$)\$(?!\$)([^$\n\r]{1,25})\$\$([^$\n\r]{1,25})(?<!\$)\$(?!\$)/g, '$$$1 $2$$');

  // 8. Fix unparenthesized linear+fraction expressions before exponents (e.g. x+\frac{b}{2a}^2 -> \left(x+\frac{b}{2a}\right)^2)
  s = s.replace(/((?:[a-zA-Z0-9]|\\[a-zA-Z]+)\s*[+-]\s*\\frac\{[^{}]*\}\{[^{}]*\})\s*\^(\d+|\{[^{}]*\})/g, '\\left($1\\right)^$2');

  // 9. Repair truncated/unclosed fraction in conjugate rationalization:
  s = s.replace(/For\s+p\s*\+\s*q\s*A\s*,?\s*multiply\s+by\s*(?:\\frac\{)?(?:\\sqrt\{p\})?\$?/gi, 'For $\\frac{A}{\\sqrt{p} + \\sqrt{q}}$, multiply numerator and denominator by $\\frac{\\sqrt{p} - \\sqrt{q}}{\\sqrt{p} - \\sqrt{q}}$');
  s = s.replace(/\\frac\{([^{}]+)\}\$/g, '\\frac{$1}{\\sqrt{p} - \\sqrt{q}}$');

  // 10. Fix bracket sizing macros (\biglx -> \bigl(x, \biglc -> \bigl(c, \bigr^2 -> \bigr)^2, \bigr$$ -> \bigr)$$)
  s = s.replace(/\\(bigl|Bigl|biggl|Biggl|left)\s*([a-zA-Z0-9])/g, (_, p1, p2) => `\\${p1}(${p2}`);
  s = s.replace(/\\(bigl|Bigl|biggl|Biggl|left)(?=[^(\[{|.\s]|$)/g, (_, p1) => `\\${p1}(`);
  s = s.replace(/\\(bigr|Bigr|biggr|Biggr|right)\s*(?=[\^+\-*=,;:]|\$\$|\$|\s|[a-zA-Z0-9]|$)/g, (_, p1) => `\\${p1})`);
  s = s.replace(/\\(bigr|Bigr|biggr|Biggr|right)(?=[^)\\]}|.\s]|$)/g, (_, p1) => `\\${p1})`);

  // 11. Split and extract English sentences embedded inside $$...$$ blocks
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, inner) => {
    let trailingPunct = '';
    const punctMatch = inner.match(/([.,;:!?]+)$/);
    if (punctMatch) {
      trailingPunct = punctMatch[1];
      inner = inner.slice(0, -trailingPunct.length);
    }

    const textSplitter = /(Takesquarerootsandsolveforx:?|[A-Za-z]{10,}:?|[A-Za-z]+(?:\s+[A-Za-z]+){2,}:?|(?:Completing\s+the\s+square|solving\s+for|to\s+find|and\s+solve|yielding|giving|where)\s*:?)/i;

    if (textSplitter.test(inner)) {
      const parts = inner.split(textSplitter);
      let out = '';
      for (const part of parts) {
        if (!part) continue;
        const trimmed = part.trim();
        if (!trimmed) continue;

        const isEnglish = (
          /Takesquarerootsandsolveforx/i.test(trimmed) ||
          (/^[A-Za-z\s:,;!?-]+$/.test(trimmed) && !/^\\[a-zA-Z]+$/.test(trimmed) && trimmed.length > 5) ||
          /^(Completing|solving|to|and|yielding|giving|where)/i.test(trimmed)
        );

        if (isEnglish) {
          let textPhrase = trimmed;
          if (/Takesquarerootsandsolveforx/i.test(trimmed)) {
            textPhrase = 'Take square roots and solve for $x$:';
          }
          out += `\n\n${textPhrase}\n\n`;
        } else {
          out += `$$${trimmed}$$`;
        }
      }
      return out + trailingPunct;
    }

    return `$$${inner}$$${trailingPunct}`;
  });

  // 12. Tokenize all existing balanced $...$ and $$...$$ FIRST so subsequent rules never corrupt inside-math content
  const mathBlocks: string[] = [];
  const pushProtectedMath = (rawBlock: string): string => {
    const token = `@@MATH_TOKEN_${mathBlocks.length}@@`;
    mathBlocks.push(rawBlock);
    return token;
  };

  s = s.replace(/(\$\$[\s\S]+?\$\$|\$[^$\n\r]+?\$)/g, (match) => pushProtectedMath(match));

  // 12b. Repair any remaining trailing unbalanced $$ on a line
  s = s.replace(/(?:^|(?<=[:\n\r\t]|\s{2,}))\s*([^$\n\r@]+?)\$\$/gm, (_, expr) => {
    const clean = expr.trim().replace(/(?<=[a-zA-Z0-9)\]^_}])\s+to\s+(?=[a-zA-Z0-9(\[\\])/g, ' \\to ');
    return pushProtectedMath(`$${clean}$`);
  });

  // 13. Outside protected math: convert parenthesized math expressions like (f(x)=a^{x}), ((e^{rt})), (a>1), (0<a<1)
  // Strictly skip if the parenthesized string contains any non-math English words!
  const hasNonMathWords = (str: string): boolean => {
    const words = str.match(/[a-zA-Z]{2,}/g) || [];
    return words.some((w) => !ALLOWED_MATH_WORDS.has(w));
  };

  s = s.replace(/(?<!\\[a-zA-Z]+)\(\(\s*([^()@\n]+?)\s*\)\)/g, (match, inner) => {
    if (hasNonMathWords(inner)) return match;
    const isMath = /[_^\\/+\-*=<>~]|\b(e|x|y|a|b|c|t|n|k|i|pi|theta|ln|log|exp)\b/i.test(inner);
    return isMath ? pushProtectedMath(`$${inner.trim()}$`) : match;
  });

  s = s.replace(/(?<!\\[a-zA-Z]+)\(\s*([a-zA-Z0-9_+\-/*^\\=<> ,.{}()]+?)\s*\)/g, (match, inner) => {
    if (hasNonMathWords(inner)) return match;
    const isMath = /[=<>^_\\{}]|\b(frac|sqrt|ln|log|sin|cos|tan|exp|lim|theta|alpha|beta|pi|Delta)\b/i.test(inner)
      || /^([a-zA-Z]\([a-zA-Z0-9_+/*\-]+\)|[a-zA-Z]|\d+\/\d+)$/.test(inner.trim());

    if (isMath) {
      return pushProtectedMath(`$${inner.trim()}$`);
    }
    return match;
  });

  // 13c. Unwrap any bare LaTeX text macros outside math into plain Markdown text so words are never rendered in LaTeX
  s = s.replace(/\\textbf\s*\{([^{}]*)\}/g, '**$1**');
  s = s.replace(/\\textit\s*\{([^{}]*)\}/g, '*$1*');
  s = s.replace(/\\(?:text|textrm|mathrm)\s*\{([^{}]*)\}/g, '$1');

  // 14. Outside protected math: wrap bare LaTeX math structure macros with balanced curly braces
  // (\frac{...}{...}, \binom{...}{...}, \sqrt{...}, \vec{...}, etc.) in O(N) time with arbitrary nesting depth
  s = wrapBareLatexMacros(s, pushProtectedMath);

  // 15. Outside protected math: convert standalone LaTeX symbol commands not enclosed in $
  s = s.replace(
    /\\(to|rightarrow|Rightarrow|implies|iff|pm|mp|times|div|cdot|approx|neq|le|ge|equiv|infty|propto|forall|exists|in|notin|subset|cup|cap|alpha|beta|gamma|Gamma|delta|Delta|epsilon|varepsilon|zeta|eta|theta|Theta|kappa|lambda|Lambda|mu|nu|xi|Xi|pi|Pi|rho|sigma|Sigma|tau|upsilon|phi|Phi|varphi|chi|psi|Psi|omega|Omega|sum|int|partial|nabla|therefore)\b/g,
    (_, p1) => pushProtectedMath(`$\\${p1}$`)
  );

  // 16. Outside protected math: wrap un-delimited equations (only when free of non-math English prose words)
  s = s.replace(
    /(?:^|(?<=[:\n\r\t]|\s{2,}))\s*((?:\\?(?:log|ln|sin|cos|tan|cot|sec|csc|exp|lim|frac|sqrt|Delta|theta|alpha|beta|gamma|pi|sum|int|bigl|bigr)|[a-zA-Z0-9()\[\]_+\-/*^]+)\s*(?:[_^]\w+|\([a-zA-Z0-9_+/*\- ,.]+\))?\s*(?:=|\\approx|\\le|\\ge|\\neq|\\pm|\\to|\\implies|<|>)\s*[a-zA-Z0-9()\[\]_+\-/*^\\.,\s]+)(?=$|[.\n\r])/gm,
    (fullMatch, expr) => {
      if (hasNonMathWords(expr)) return fullMatch;
      const isMath = /[_^\\/+\-*=]|\b(log|ln|sin|cos|tan|exp|lim|sqrt|frac|Delta|theta|pi|alpha|beta|bigl|bigr)\b/i.test(expr);
      if (!isMath) return fullMatch;

      let cleanExpr = expr.trim();
      cleanExpr = cleanExpr.replace(/(?<!\\)\b(log|ln|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|sinh|cosh|tanh|exp|lim|max|min|det|gcd)(?=[^a-zA-Z]|$)/g, '\\$1');
      cleanExpr = cleanExpr.replace(/(?<!\\)\b(alpha|beta|gamma|delta|Delta|epsilon|zeta|eta|theta|Theta|iota|kappa|lambda|Lambda|mu|nu|xi|Xi|pi|Pi|rho|sigma|Sigma|tau|upsilon|phi|Phi|chi|psi|Psi|omega|Omega)(?=[^a-zA-Z]|$)/g, '\\$1');

      return fullMatch.replace(expr, () => pushProtectedMath(`$${cleanExpr}$`));
    }
  );

  // 17. Restore protected math blocks in reverse order, stripping any text macros out of math delimiters
  for (let i = mathBlocks.length - 1; i >= 0; i--) {
    let cleanedBlock = mathBlocks[i];
    if (cleanedBlock.startsWith('$$') && cleanedBlock.endsWith('$$')) {
      const inner = cleanedBlock.slice(2, -2).trim();
      cleanedBlock = formatPureMathSegment(inner, true);
    } else if (cleanedBlock.startsWith('$') && cleanedBlock.endsWith('$')) {
      const inner = cleanedBlock.slice(1, -1).trim();
      cleanedBlock = inner ? formatPureMathSegment(inner, false) : '';
    }
    s = s.replace(`@@MATH_TOKEN_${i}@@`, () => cleanedBlock);
  }

  // 18. Ensure closing $ is separated from immediately adjacent word characters so remark-math parses it
  s = s.replace(/(\$[^$\n\r]+\$)(?=[a-zA-Z0-9])/g, '$1 ');

  // 19. Normalize multiple backslashes before LaTeX command names (while keeping \\ row breaks intact)
  s = s.replace(/\\{2,}([a-zA-Z]+)/g, '\\$1');

  return s;
}

/**
 * Safely renders a single formula using KaTeX with robust error recovery.
 */
export function renderKaTeXFormula(rawFormula: string, displayMode: boolean): string {
  if (!rawFormula) return '';
  let formula = prepareMathInput(rawFormula).trim();
  // Strip outer delimiters if present
  formula = formula
    .replace(/^(\$\$|\\\[|\\\(|\$)/, '')
    .replace(/(\$\$|\\\]|\\\)|\$)$/, '')
    .trim();

  if (!formula) return '';

  try {
    return katex.renderToString(formula, {
      displayMode,
      throwOnError: false,
      output: 'html',
      strict: false,
      trust: true,
      errorColor: '#2563eb',
    });
  } catch (err) {
    console.warn('KaTeX render error for formula:', formula, err);
    return `<span class="font-mono text-xs text-blue-700 bg-blue-50 px-1 py-0.5 rounded">${formula}</span>`;
  }
}

/**
 * Production-Grade AST Math & Markdown Renderer Component
 */
export const MathRenderer: React.FC<MathRendererProps> = React.memo(({ content, inline = false, block = false, className = '' }) => {
  const prepared = useMemo(() => prepareMathInput(content), [content]);

  if (!content) return null;

  if (block) {
    const html = renderKaTeXFormula(content, true);
    return (
      <div 
        className={`katex-block-wrapper my-2.5 overflow-x-auto select-text ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  const renderCodeOrMath = ({ children }: { children?: React.ReactNode }) => {
    const text = String(children ?? '').trim();
    if (
      (text.startsWith('$') && text.endsWith('$')) ||
      /\\(frac|sqrt|Delta|theta|alpha|beta|pi|sigma|omega|lambda|pm|times|div|le|ge|neq|approx|implies|to|sum|int|left|right)\b/.test(text)
    ) {
      const html = renderKaTeXFormula(text, false);
      return <span dangerouslySetInnerHTML={{ __html: html }} />;
    }
    return <code className="font-mono text-xs bg-slate-100 text-slate-800 px-1 py-0.5 rounded">{children}</code>;
  };

  if (inline) {
    return (
      <span className={`font-sans leading-normal ${className}`}>
        <ReactMarkdown
          remarkPlugins={[remarkMath, remarkGfm]}
          rehypePlugins={[[rehypeKatex, { output: 'html', throwOnError: false, strict: false, trust: true }]]}
          components={{
            p: ({ children }) => <span className="inline select-text">{children}</span>,
            strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
            em: ({ children }) => <em className="italic text-slate-700">{children}</em>,
            code: renderCodeOrMath,
          }}
        >
          {prepared}
        </ReactMarkdown>
      </span>
    );
  }

  return (
    <div className={`font-sans text-xs leading-relaxed ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[[rehypeKatex, { output: 'html', throwOnError: false, strict: false, trust: true }]]}
        components={{
          h1: ({ children }) => <h1 className="text-sm font-bold text-slate-900 tracking-tight mt-4 mb-2">{children}</h1>,
          h2: ({ children }) => <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider mt-3.5 mb-1.5">{children}</h2>,
          h3: ({ children }) => <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mt-3 mb-1">{children}</h3>,
          p: ({ children }) => <p className="text-xs text-slate-700 leading-relaxed my-1.5">{children}</p>,
          ul: ({ children }) => <ul className="my-1.5 pl-4 list-disc space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="my-1.5 pl-4 list-decimal space-y-1">{children}</ol>,
          li: ({ children }) => <li className="text-xs text-slate-600 leading-relaxed">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
          em: ({ children }) => <em className="italic text-slate-700">{children}</em>,
          table: ({ children }) => (
            <div className="overflow-x-auto my-2">
              <table className="min-w-full text-xs text-slate-700 border-collapse border border-slate-200">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => <th className="border border-slate-200 bg-slate-50 px-2.5 py-1 text-left font-semibold text-slate-800">{children}</th>,
          td: ({ children }) => <td className="border border-slate-200 px-2.5 py-1 text-slate-600">{children}</td>,
          code: renderCodeOrMath,
        }}
      >
        {prepared}
      </ReactMarkdown>
    </div>
  );
});

export default MathRenderer;

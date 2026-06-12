import React from 'react';

const PYTHON_KEYWORDS = new Set([
  'class', 'def', 'return', 'import', 'from', 'try', 'except', 'finally', 
  'for', 'while', 'if', 'else', 'elif', 'print', 'lambda', 'assert', 
  'raise', 'pass', 'global', 'nonlocal', 'del', 'in', 'is', 'not', 'and', 'or', 'as'
]);

const PYTHON_BUILTINS = new Set([
  'len', 'range', 'list', 'map', 'filter', 'open', 'int', 'str', 'dict', 
  'set', 'tuple', 'self', 'super', 'append', 'split', 'join', 'sorted', 'sort'
]);

export default function SyntaxHighlighter({ code }) {
  if (!code) return null;

  // Split code into lines
  const lines = code.split('\n');

  // Simple tokenizer for Python
  const tokenizeLine = (line) => {
    const tokens = [];
    let i = 0;
    
    // Check if line is a comment or starts with a comment
    if (line.trim().startsWith('#')) {
      return [{ type: 'comment', value: line }];
    }

    while (i < line.length) {
      const char = line[i];

      // Handle comments in-line
      if (char === '#' && i > 0 && line[i - 1] !== '\\') {
        tokens.push({ type: 'comment', value: line.substring(i) });
        break;
      }

      // Handle strings (single and double quotes)
      if (char === '"' || char === "'") {
        const quoteChar = char;
        let strVal = quoteChar;
        i++;
        while (i < line.length) {
          strVal += line[i];
          if (line[i] === quoteChar && line[i - 1] !== '\\') {
            i++;
            break;
          }
          i++;
        }
        tokens.push({ type: 'string', value: strVal });
        continue;
      }

      // Handle numbers
      if (/\d/.test(char)) {
        let numVal = '';
        while (i < line.length && /[\d\.]/.test(line[i])) {
          numVal += line[i];
          i++;
        }
        tokens.push({ type: 'number', value: numVal });
        continue;
      }

      // Handle identifiers / keywords
      if (/[a-zA-Z_]/.test(char)) {
        let identVal = '';
        while (i < line.length && /[a-zA-Z0-9_]/.test(line[i])) {
          identVal += line[i];
          i++;
        }
        if (PYTHON_KEYWORDS.has(identVal)) {
          tokens.push({ type: 'keyword', value: identVal });
        } else if (PYTHON_BUILTINS.has(identVal)) {
          tokens.push({ type: 'builtin', value: identVal });
        } else {
          tokens.push({ type: 'identifier', value: identVal });
        }
        continue;
      }

      // Handle standard operators / whitespace
      tokens.push({ type: 'plain', value: char });
      i++;
    }

    return tokens;
  };

  return (
    <pre className="p-4 bg-zinc-950 border-2 border-zinc-900 dark:border-zinc-300 rounded-none font-mono text-xs sm:text-sm overflow-x-auto leading-relaxed text-zinc-300 shadow-[3px_3px_0px_0px_rgba(24,24,27,1)] dark:shadow-[3px_3px_0px_0px_rgba(255,255,255,1)]">
      <code>
        {lines.map((line, lineIdx) => {
          // Check if the line has line numbering (e.g. "1 | class Spam:")
          const numberingMatch = line.match(/^(\s*\d+\s*(?:\||:)?\s*)(.*)$/);
          let numberingPrefix = '';
          let actualLineContent = line;

          if (numberingMatch) {
            numberingPrefix = numberingMatch[1];
            actualLineContent = numberingMatch[2];
          }

          const tokens = tokenizeLine(actualLineContent);

          return (
            <div key={lineIdx} className="table-row hover:bg-zinc-900/50 transition-colors">
              {numberingPrefix && (
                <span className="table-cell select-none pr-3 text-zinc-600 text-right font-medium border-r border-zinc-800/50 text-xxs sm:text-xs">
                  {numberingPrefix.replace(/[|:]/g, '').trim()}
                </span>
              )}
              <span className={`table-cell pl-3 whitespace-pre`}>
                {tokens.map((token, tokenIdx) => {
                  let colorClass = 'text-zinc-300';
                  if (token.type === 'keyword') colorClass = 'text-fuchsia-400 font-medium';
                  else if (token.type === 'builtin') colorClass = 'text-cyan-400';
                  else if (token.type === 'string') colorClass = 'text-emerald-400';
                  else if (token.type === 'comment') colorClass = 'text-zinc-500 italic';
                  else if (token.type === 'number') colorClass = 'text-amber-400';
                  else if (token.type === 'identifier') colorClass = 'text-indigo-200';

                  return (
                    <span key={tokenIdx} className={colorClass}>
                      {token.value}
                    </span>
                  );
                })}
              </span>
            </div>
          );
        })}
      </code>
    </pre>
  );
}

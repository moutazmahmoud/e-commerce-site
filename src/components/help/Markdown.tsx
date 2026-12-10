import type { ReactNode } from "react";

/** Renders the markdown used in the help-center articles: ## headings, paragraphs and tables. */
export default function Markdown({ text, idPrefix }: { text: string; idPrefix: string }) {
  const blocks: ReactNode[] = [];
  let table: string[][] = [];
  let section = 0;

  const flushTable = () => {
    if (!table.length) return;
    const [head, ...rows] = table;
    blocks.push(
      <div key={`t${blocks.length}`} className="my-4 overflow-x-auto rounded-2xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-900">
            <tr>
              {head.map((cell, i) => (
                <th key={i} className="px-4 py-2.5 text-start font-bold text-zinc-900 dark:text-white">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className="border-t border-zinc-100 dark:border-zinc-800">
                {row.map((cell, i) => (
                  <td key={i} className="px-4 py-2 text-zinc-600 tabular-nums dark:text-zinc-300">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
    );
    table = [];
  };

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("|")) {
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      if (!cells.every((c) => /^-+$/.test(c))) table.push(cells);
      continue;
    }
    flushTable();
    if (!line) continue;
    if (line.startsWith("## ")) {
      section += 1;
      blocks.push(
        <h3
          key={`h${blocks.length}`}
          id={`${idPrefix}-${section}`}
          className="mt-6 scroll-mt-24 text-base font-bold text-zinc-900 first:mt-0 dark:text-white"
        >
          {line.slice(3)}
        </h3>,
      );
    } else {
      blocks.push(
        <p key={`p${blocks.length}`} className="mt-2 leading-relaxed text-zinc-600 dark:text-zinc-300">
          {line}
        </p>,
      );
    }
  }
  flushTable();
  return <>{blocks}</>;
}

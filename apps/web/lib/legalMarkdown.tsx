import { Fragment, type ReactNode } from "react";

/**
 * Minimal Markdown renderer for ReWorth legal documents (terms, privacy).
 * Supports: # headings, paragraphs, "- " lists, "> " callouts, "---" rules,
 * pipe tables, **bold** and `code`. Content is rendered as React text, so
 * nothing in the file is injected as HTML.
 */

export type LegalHeading = { id: string; text: string };

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={i}>{part.slice(1, -1)}</code>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Drops everything from a heading that starts with `marker` (e.g. internal drafting notes). */
export function stripSection(markdown: string, marker: RegExp): string {
  const lines = markdown.split("\n");
  const cut = lines.findIndex((line) => marker.test(line));
  if (cut === -1) return markdown;
  let end = cut;
  // Also drop the horizontal rule and blank lines that introduce the section.
  while (end > 0 && /^\s*(---)?\s*$/.test(lines[end - 1])) end -= 1;
  return lines.slice(0, end).join("\n");
}

export function extractHeadings(markdown: string): LegalHeading[] {
  return markdown
    .split("\n")
    .filter((line) => /^##\s+/.test(line))
    .map((line) => {
      const text = line.replace(/^##\s+/, "").trim();
      return { id: slugify(text), text };
    });
}

export function renderLegalMarkdown(markdown: string): ReactNode[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;

  const isBlockStart = (line: string) =>
    /^(#{1,6}\s|>\s?|-\s|\|)/.test(line) || /^---\s*$/.test(line) || line.trim() === "";

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = slugify(text);
      if (level === 1) out.push(<h1 key={key++} id={id}>{renderInline(text)}</h1>);
      else if (level === 2) out.push(<h2 key={key++} id={id}>{renderInline(text)}</h2>);
      else out.push(<h3 key={key++} id={id}>{renderInline(text)}</h3>);
      i += 1;
      continue;
    }

    if (/^---\s*$/.test(line)) {
      out.push(<hr key={key++} />);
      i += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      out.push(
        <aside key={key++} className="rw-legal-callout" role="note">
          {quote
            .join("\n")
            .split(/\n\s*\n/)
            .map((para, j) => (
              <p key={j}>
                {para.split("\n").map((l, k) => (
                  <Fragment key={k}>
                    {k > 0 ? <br /> : null}
                    {renderInline(l)}
                  </Fragment>
                ))}
              </p>
            ))}
        </aside>,
      );
      continue;
    }

    if (/^-\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^-\s/.test(lines[i])) {
        items.push(lines[i].replace(/^-\s+/, ""));
        i += 1;
      }
      out.push(
        <ul key={key++}>
          {items.map((item, j) => (
            <li key={j}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\|/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\|/.test(lines[i])) {
        const cells = lines[i]
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((c) => c.trim());
        if (!cells.every((c) => /^:?-{3,}:?$/.test(c))) rows.push(cells);
        i += 1;
      }
      const [head, ...body] = rows;
      out.push(
        <div key={key++} className="rw-legal-table">
          <table>
            {head ? (
              <thead>
                <tr>
                  {head.map((c, j) => (
                    <th key={j}>{renderInline(c)}</th>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {body.map((row, r) => (
                <tr key={r}>
                  {row.map((c, j) => (
                    <td key={j}>{renderInline(c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && !isBlockStart(lines[i])) {
      para.push(lines[i].trim());
      i += 1;
    }
    // Keep the author's line breaks (address blocks, "Effective date / Last updated").
    out.push(
      <p key={key++}>
        {para.map((l, k) => (
          <Fragment key={k}>
            {k > 0 ? <br /> : null}
            {renderInline(l)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return out;
}

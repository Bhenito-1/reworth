import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { brandPublic } from "../../lib/brand";
import {
  extractHeadings,
  renderLegalMarkdown,
  stripSection,
} from "../../lib/legalMarkdown";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms that apply when you buy, sell, swap or give away items on ReWorth.",
  // Draft pending legal review — keep out of search results until published.
  robots: { index: false, follow: true },
};

async function loadTerms() {
  const file = path.join(process.cwd(), "content/legal/terms-of-use.md");
  const raw = await readFile(file, "utf8");
  // Internal drafting notes are marked "remove before publication".
  return stripSection(raw, /^###\s+Drafting notes/i);
}

export default async function TermsPage() {
  const markdown = await loadTerms();
  const headings = extractHeadings(markdown);
  const toc = (
    <ol>
      {headings.map((h) => (
        <li key={h.id}>
          <a href={`#${h.id}`}>{h.text}</a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="rw-login rw-legal">
      <header className="rw-login-header">
        <div className="rw-login-wrap rw-legal-header">
          <Link href="/" className="rw-login-brand" aria-label="ReWorth home">
            <Image
              src={brandPublic.mark}
              alt=""
              width={40}
              height={40}
              priority
              className="rw-login-logo"
            />
            <span className="rw-login-brand-text">
              <span className="rw-login-brand-name">ReWorth</span>
              <span className="rw-login-brand-meta">
                <span className="rw-login-hub">
                  <span className="rw-login-hub-dot" />
                  Lagos Hub
                </span>
              </span>
            </span>
          </Link>
          <Link href="/login" className="rw-legal-back">
            ← Sign in
          </Link>
        </div>
      </header>

      <main className="rw-login-wrap rw-legal-main">
        <div className="rw-legal-grid">
          <nav className="rw-legal-toc" aria-label="Contents">
            <details className="rw-only-mobile">
              <summary>Contents</summary>
              {toc}
            </details>
            <div className="rw-only-desktop">
              <p className="rw-legal-toc-title">Contents</p>
              {toc}
            </div>
          </nav>

          <article className="rw-legal-prose">{renderLegalMarkdown(markdown)}</article>
        </div>
      </main>

      <footer className="rw-login-footer">
        <div className="rw-login-wrap rw-login-footer-inner rw-legal-footer">
          <span className="rw-login-copyright">
            © 2026 ReWorth Circular Inc. · Lagos Chapter Hub
          </span>
          <nav className="rw-login-footer-links" aria-label="Legal">
            <Link href="/support">Privacy</Link>
            <Link href="/terms" aria-current="page">
              Terms
            </Link>
            <Link href="/support">Trust &amp; Safety</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

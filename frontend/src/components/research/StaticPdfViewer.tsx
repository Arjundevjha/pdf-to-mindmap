import { useRef } from 'react';
import { FileText } from 'lucide-react';
import type { ResearchTopic } from '../../data/researchTopics';

interface StaticPdfViewerProps {
  topic: ResearchTopic;
  onFirstAction: (source: string) => void;
  onPdfScroll: (scrollPct: number) => void;
}

export function StaticPdfViewer({
  topic,
  onFirstAction,
  onPdfScroll,
}: StaticPdfViewerProps) {
  const lastScrollLogRef = useRef<number>(0);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    onFirstAction('pdf_scroll');
    const now = Date.now();
    // Throttle scroll telemetry to at most once every 2.5 seconds
    if (now - lastScrollLogRef.current < 2500) return;
    lastScrollLogRef.current = now;

    const el = e.currentTarget;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const pct = Math.min(100, Math.round((el.scrollTop / maxScroll) * 100));
    onPdfScroll(pct);
  };

  const handleClick = () => {
    onFirstAction('pdf_click');
  };

  const { pdfContent } = topic;

  return (
    <div className="w-full h-full flex flex-col bg-slate-200/80 border border-slate-200 overflow-hidden">
      {/* Static Document Viewer Top Chrome (intentionally minimal, no ADHD scaffolding) */}
      <div className="h-10 bg-slate-800 text-slate-200 px-4 flex items-center justify-between text-xs shrink-0 select-none">
        <div className="flex items-center gap-2 truncate">
          <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium truncate">{pdfContent.documentTitle}.pdf</span>
        </div>
        <span className="text-[11px] text-slate-400 shrink-0">
          Static PDF Viewer • Read-Only
        </span>
      </div>

      {/* Scrollable Document Page */}
      <div
        onScroll={handleScroll}
        onClick={handleClick}
        className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center"
      >
        <article className="w-full max-w-[760px] bg-white shadow-md border border-slate-300/80 px-6 sm:px-12 py-8 sm:py-10 text-slate-800 h-fit">
          {/* Paper Header */}
          <header className="border-b-2 border-slate-800 pb-4 mb-6">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 mb-1">
              {pdfContent.sourceTag}
            </p>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-slate-900 leading-snug">
              {pdfContent.documentTitle}
            </h1>
            <p className="text-sm text-slate-600 mt-1 font-serif italic">
              {pdfContent.subtitle}
            </p>
          </header>

          {/* Document Sections */}
          <div className="space-y-6 font-serif leading-7 text-[15px] text-slate-800">
            {pdfContent.sections.map((section, idx) => (
              <section key={idx} className="space-y-3">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-sans tracking-tight">
                  {section.heading}
                </h2>
                {section.paragraphs.map((paragraph, pIdx) => (
                  <p key={pIdx} className="text-justify">
                    {paragraph}
                  </p>
                ))}
                {section.keyFormulaOrQuote && (
                  <div className="my-3 px-4 py-3 bg-slate-50 border-l-4 border-slate-700 font-mono text-sm text-slate-900">
                    {section.keyFormulaOrQuote}
                  </div>
                )}
                {section.callout && (
                  <div className="my-3 px-4 py-3 bg-slate-100/80 border border-slate-300 text-sm text-slate-800 font-sans">
                    {section.callout}
                  </div>
                )}
              </section>
            ))}
          </div>

          <footer className="mt-10 pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400 font-sans">
            <span>{topic.subjectLabel}</span>
            <span>Page 1 of 1</span>
          </footer>
        </article>
      </div>
    </div>
  );
}

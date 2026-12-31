"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

const GAP = 48;
export const Pager = ({ page, n, go, what = "page", children }: { page: number; n: number; go: (p: number) => void; what?: string; children?: ReactNode }) => n < 2 && !children ? null : <nav className="pager" aria-label={`Turn the ${what}`}>
  {n > 1 && <><button aria-label={`Previous ${what}`} disabled={page < 1} onClick={() => go(page - 1)}>‹ Back</button><span aria-live="polite">{page + 1} of {n}</span><button aria-label={`Next ${what}`} disabled={page >= n - 1} onClick={() => go(page + 1)}>More ›</button></>}{children}
</nav>;

/** Turns pages with the wheel, a trackpad or a swipe, one page per gesture. */
export function useTurn(turn: (by: number) => void) {
  const last = useRef(0), from = useRef<[number, number] | null>(null);
  return {
    onWheel: (e: React.WheelEvent) => {
      const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX, t = e.target as HTMLElement;
      if (e.ctrlKey || Math.abs(d) < 12 || (t.tagName === "TEXTAREA" && t.scrollHeight > t.clientHeight + 2)) return;
      const quiet = e.timeStamp - last.current > 260; last.current = e.timeStamp;
      if (quiet) turn(d > 0 ? 1 : -1);
    },
    onTouchStart: (e: React.TouchEvent) => { from.current = [e.touches[0].clientX, e.touches[0].clientY]; },
    onTouchEnd: (e: React.TouchEvent) => { if (!from.current) return; const x = e.changedTouches[0].clientX - from.current[0], y = e.changedTouches[0].clientY - from.current[1], d = Math.abs(x) > Math.abs(y) ? x : y; if (Math.abs(d) > 50) turn(d < 0 ? 1 : -1); },
  };
}

/** Lays content of any length out as pages that fit the space it is given, so nothing has to scroll. */
export function Pages({ children, two, className = "", tail, follow }: { children: ReactNode; follow?: boolean; two?: boolean; className?: string; tail?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), flow = useRef<HTMLDivElement>(null), [page, setPage] = useState(0), [n, setN] = useState(1), [w, setW] = useState(0);
  const measure = useCallback(() => {
    const b = box.current, f = flow.current; if (!b || !f || !b.clientWidth) return;
    const W = b.clientWidth, cols = two && W > 860 ? 2 : 1;
    f.style.columnWidth = `${(W - GAP * (cols - 1)) / cols}px`; b.style.setProperty("--page", `${b.clientHeight}px`);
    setW(W); setN(Math.max(1, Math.ceil((f.scrollWidth + GAP - 4) / (W + GAP))));
  }, [two]);
  useLayoutEffect(measure);
  useEffect(() => {
    const r = new ResizeObserver(measure), m = new MutationObserver(measure);
    r.observe(box.current!); m.observe(flow.current!, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["open", "rows"] });
    document.fonts?.ready.then(measure);
    return () => { r.disconnect(); m.disconnect(); };
  }, [measure]);
  const at = Math.min(page, n - 1), go = (p: number) => setPage(Math.max(0, Math.min(n - 1, p)));
  // While the red pen is writing, the page turns with it, unless the reader turns it first.
  const free = useRef(false), was = useRef(false), hand = (p: number) => { free.current = true; go(p); };
  useEffect(() => { if (follow) free.current = false; else if (was.current && !free.current) setPage(0); was.current = !!follow; }, [follow]);
  return <div className={`pages ${className}`} {...useTurn(by => hand(at + by))}
    onAnimationStart={e => { if (!follow || free.current || !/^(strike|write)$/.test(e.animationName)) return; const x = (e.target as HTMLElement).getClientRects()[0]; if (x) go(Math.floor((x.left - flow.current!.getBoundingClientRect().left + 4) / (w + GAP))); }}>
    <div className="pagebox" ref={box}
      // Tabbing to a field, or finding text with the browser, turns to the page it is on.
      onFocus={e => { const x = e.target.getBoundingClientRect().left - flow.current!.getBoundingClientRect().left; box.current!.scrollLeft = 0; go(Math.floor((x + 4) / (w + GAP))); }}
      onScroll={e => { const b = e.currentTarget, by = Math.round(b.scrollLeft / (w + GAP)); b.scrollLeft = 0; b.scrollTop = 0; if (by) go(at + by); }}>
      <div className="flow" ref={flow} style={{ columnGap: GAP, transform: at ? `translateX(${-at * (w + GAP)}px)` : undefined }}>{children}</div>
    </div>
    <Pager page={at} n={n} go={hand}>{tail}</Pager>
  </div>;
}

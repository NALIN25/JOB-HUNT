/** A loose red-pen ring around whatever it wraps. */
export const Ring = ({ className = "" }: { className?: string }) => (
  <svg className={`ring ${className}`} viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
    <path d="M70 5C44-1 9 6 4 27c-4 19 22 29 49 28 27-1 45-14 43-30C94 9 66 2 33 8" />
  </svg>
);
export const Logo = () => <span className="logo">Hunt Agent<Ring /></span>;

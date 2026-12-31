const D = {
  home: "M4 11 12 4l8 7M6 10v10h12V10M10 20v-6h4v6",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 21 21",
  sent: "M21 3 10 14M21 3l-7 18-4-7-7-4z",
  resume: "M6 3h8l4 4v14H6zM9 11h6M9 15h6",
  account: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1-5 4-6.500 8-6.500s7 1.500 8 6.500",
  admin: "M5 20V11M12 20V4M19 20v-6",
  filter: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5",
  heart: "M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z",
  hide: "M5 5l14 14M19 5 5 19",
  agent: "M7 9h10a2 2 0 0 1 2 2v7H5v-7a2 2 0 0 1 2-2zM12 9V5M12 5h.01M9 13.500v1M15 13.500v1M2.500 13v3M21.500 13v3",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  tick: "M4 12.500 9.500 18 20 6.500",
  back: "M15 5l-7 7 7 7",
};
export const Icon = ({ n }: { n: keyof typeof D }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={D[n]} /></svg>;
/** A loose red-pen ring around whatever it wraps. */
export const Ring = ({ className = "" }: { className?: string }) => (
  <svg className={`ring ${className}`} viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
    <path d="M70 5C44-1 9 6 4 27c-4 19 22 29 49 28 27-1 45-14 43-30C94 9 66 2 33 8" />
  </svg>
);
export const Logo = () => <span className="logo">Hunt Agent<Ring /></span>;

import s from "./rosa.module.css";

/** Drawn for this page. A picture says what a button does before anybody reads it. */
const DRAWN = {
  watch: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  film: <><rect x="2" y="6" width="13" height="12" rx="2" /><path d="m15 11 7-4v10l-7-4" /></>,
  send: <><path d="M3 11 21 3l-7 18-3-7-8-3Z" /><path d="m11 14 10-11" /></>,
  stop: <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" />,
  no: <path d="M5 5l14 14M19 5 5 19" />,
  back: <path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3" />,
  done: <><circle cx="12" cy="12" r="10" /><path d="m7 12.5 3.5 3.5L17 9" /></>,
  more: <><circle cx="5" cy="12" r="1.6" fill="currentColor" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><circle cx="19" cy="12" r="1.6" fill="currentColor" /></>,
};
export const Icon = ({ of, className = s.icon }: { of: keyof typeof DRAWN; className?: string }) => <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{DRAWN[of]}</svg>;

const STEPS = ["watch", "film", "send"] as const;
export const Steps = ({ at }: { at: (typeof STEPS)[number] }) => <div className={s.steps} role="img" aria-label={`Step ${STEPS.indexOf(at) + 1} of 3: ${at}`}>{STEPS.map((x) => <span key={x} data-on={x === at}><Icon of={x} /></span>)}</div>;

/** Head to hips, both arms free. It lies over the camera picture before the filming starts. */
export const Guide = () => <svg className={s.guide} viewBox="0 0 320 180" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="9 7" strokeLinecap="round"><circle cx="160" cy="48" r="25" /><path d="M104 176c0-58 20-86 56-86s56 28 56 86" /></svg>;

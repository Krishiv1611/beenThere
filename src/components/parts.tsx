/** A place that only a person can fill. */
export const Outline = ({ children }: { children?: React.ReactNode }) => (
  <div className="outline"><svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="9 7" strokeLinecap="round"><circle cx="100" cy="70" r="33" /><path d="M28 198c0-62 32-86 72-86s72 24 72 86" /></g></svg>{children && <p>{children}</p>}</div>
);
/** 988's own page for Deaf people: they answer in ASL by videophone. */
export const Danger = () => (
  <section className="danger" role="alert"><p><b>In danger now? Call or text 911.</b></p><p>Thinking about suicide? <a href="https://988lifeline.org/deaf-hard-of-hearing-hearing-loss/" target="_blank" rel="noreferrer">988 has help in ASL (US).</a></p></section>
);
export const Terms = () => <><a href="https://www.sign-speak.com/legal/customer" target="_blank" rel="noreferrer">licence agreement</a> and <a href="https://www.sign-speak.com/legal/privacy" target="_blank" rel="noreferrer">privacy policy</a></>;
export const Top = ({ judge = "", plain }: { judge?: string; plain?: boolean }) => { const q = judge && `?judge=${encodeURIComponent(judge)}`; return <><a className="skip" href="#main">Skip to the main part</a><header className="top"><a className="brand" href={`/${q}`}>Been There</a>{!plain && <nav><a href={`/proof${q}`}>For judges</a></nav>}</header></>; };
export const AGREE = "I am 18 or over. Only the two people on this page can open it. The Been There team stores our videos, names and words, so that the page works, and could see them. I can delete my own films at any time.";

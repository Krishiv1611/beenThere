"use client";
/** Shown when a page breaks. It says so, and it offers a way on. */
export default function Broken({ retry }: { error: unknown; retry: () => void }) {
  return <main><section className="panel"><h1>Something went wrong on our side.</h1><p>Please try again. If it keeps happening, come back in a few minutes.</p>
    <div className="row"><button className="btn yellow" onClick={() => retry()}>Try again</button><a className="btn line next" href="/">Go to the first page</a></div></section></main>;
}

/** Approves every clip of one made-up test signer, the way they would on their private page. */
export async function approveAll(site, token, english = "This is what the test clip says.") {
  const v = await (await fetch(`${site}/api/review/${token}`)).json();
  for (const c of v.clips) { const r = await fetch(`${site}/api/review/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "approve", clipId: c.id, sha: c.sha, english }) }); if (!r.ok) throw new Error(`approve ${c.id}: ${r.status}`); }
  return v.clips.length;
}

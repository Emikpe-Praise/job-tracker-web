"use client";
import { useEffect, useMemo, useState } from "react";
import { checkJob, alerts, emptyProfile, type Check, type Job, type Profile } from "@/lib/logic";
import { supabaseConfigured } from "@/lib/supabase";

const STAGES: Job["stage"][] = ["Saved", "Applied", "Interview", "Offer", "Rejected"];
const load = <T,>(k: string, fb: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };

function Verdict({ c }: { c: Check }) {
  const eCls = c.eligibility === "Looks eligible" ? "green" : c.eligibility === "Not eligible" ? "red" : "amber";
  const rCls = c.risk === "High risk" ? "red" : c.risk === "No warning signs found" ? "green" : "amber";
  return <div>
    <div className={`verdict ${eCls}`}><b>1 · Eligibility: {c.eligibility}</b>
      {c.eligibilityReasons.map((r, i) => <div key={i}><small>{r}</small></div>)}</div>
    <div className={`verdict ${rCls}`}><b>2 · Scam risk: {c.risk}</b>
      {c.risk === "No warning signs found" && <div><small>This does not prove the job is genuine.</small></div>}
      {c.warnings.map((w, i) => <div key={i} style={{ marginTop: 8 }}><b>{w.title}</b>
        <div><small>Evidence: “{w.evidence}”</small></div><div><small>Next: {w.next}</small></div></div>)}
    </div>
    <div className="verdict grey"><b>3 · Fit score: </b>
      {c.score === null ? <span>Not enough information (fewer than 3 known requirements)</span> : <span className="score">{c.score}/100</span>}
      <div>{c.matched.map(m => <span key={m} className="pill ok">✓ {m}</span>)}
        {c.missing.map(m => <span key={m} className="pill no">✕ {m}</span>)}
        {c.unknown.map(m => <span key={m} className="pill unk">? {m}</span>)}</div>
      {c.missing.length > 0 && <div><small>CV gap: the job asks for {c.missing.join(", ")}. Add it only if it is true — never invent experience.</small></div>}
    </div>
    <div className="card"><b>Ask before you apply</b><ul>{c.questions.map(q => <li key={q}>{q}</li>)}</ul></div>
  </div>;
}

export default function Home() {
  const [tab, setTab] = useState<"Check" | "Jobs" | "Search" | "Deadlines" | "Profile">("Check");
  const [text, setText] = useState(""); const [title, setTitle] = useState(""); const [company, setCompany] = useState("");
  const [deadline, setDeadline] = useState(""); const [result, setResult] = useState<Check | null>(null);
  const [aiMsg, setAiMsg] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]); const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [followUp, setFollowUp] = useState(10);
  const [q, setQ] = useState(""); const [found, setFound] = useState<any[]>([]); const [searchMsg, setSearchMsg] = useState("");

  useEffect(() => { setJobs(load("jt-jobs", [])); setProfile(load("jt-profile", emptyProfile)); setFollowUp(load("jt-followup", 10)); }, []);
  useEffect(() => { if (jobs.length || localStorage.getItem("jt-jobs")) localStorage.setItem("jt-jobs", JSON.stringify(jobs)); }, [jobs]);
  useEffect(() => { localStorage.setItem("jt-profile", JSON.stringify(profile)); }, [profile]);

  const myAlerts = useMemo(() => alerts(jobs, profile, followUp), [jobs, profile, followUp]);
  const gaps = useMemo(() => { const m = new Map<string, number>(); jobs.forEach(j => j.check?.missing.forEach(x => m.set(x, (m.get(x) || 0) + 1))); return [...m.entries()].sort((a, b) => b[1] - a[1]); }, [jobs]);

  const runCheck = () => setResult(checkJob(text, profile));
  const save = (t = title, co = company, body = text, url = "") => {
    const c = checkJob(body, profile);
    if (jobs.some(j => j.title.toLowerCase() === (t || "Untitled job").toLowerCase() && j.company.toLowerCase() === co.toLowerCase())) {
      if (!confirm("This looks like a duplicate. Add anyway?")) return;
    }
    setJobs([{ id: crypto.randomUUID(), title: t || "Untitled job", company: co, stage: "Saved", deadline, appliedAt: "", url, text: body, check: c, createdAt: Date.now() }, ...jobs]);
    setTab("Jobs");
  };
  const aiExtract = async () => {
    setAiMsg("Asking AI…");
    const r = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    const d = await r.json();
    if (!r.ok) { setAiMsg(d.error || "AI unavailable. Free checker still works."); return; }
    if (d.result?.title) setTitle(d.result.title); if (d.result?.company) setCompany(d.result.company);
    setAiMsg(`${d.provider} extracted: ${(d.result?.requirements || []).map((x: any) => x.name).join(", ") || "no requirements found"}. Code still decides eligibility/score.`);
    runCheck();
  };
  const search = async () => {
    setSearchMsg("Searching free sources (Remotive + Arbeitnow" + ")…");
    const r = await fetch(`/api/jobs?q=${encodeURIComponent(q)}`); const d = await r.json();
    setFound(d.jobs || []);
    setSearchMsg(`${(d.jobs || []).length} jobs${d.adzunaEnabled ? " (Adzuna on)" : " (Adzuna off — no key set)"}${d.errors?.length ? " · " + d.errors.join(", ") : ""}. ${d.note}`);
  };
  const toggle = (k: keyof Profile, label: string) => (
    <div><label>{label}</label><select value={profile[k] === null ? "" : String(profile[k])}
      onChange={e => setProfile({ ...profile, [k]: e.target.value === "" ? null : e.target.value === "true" })}>
      <option value="">Unknown / not answered</option><option value="true">Yes</option><option value="false">No</option></select></div>);

  return <main>
    <header className="hero"><h1>Eligibility first. <span>Score second.</span><br />Warning signs always.</h1>
      <p>Paste any job — driver, nurse, plumber, teacher, remote, sales. Free scam check, eligibility, CV gaps and deadlines. No job is ever labelled “legit” or “safe”.</p></header>
    <div className="wrap">
      <nav className="tabs">{(["Check", "Jobs", "Search", "Deadlines", "Profile"] as const).map(t =>
        <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}{t === "Deadlines" && myAlerts.length ? ` (${myAlerts.length})` : ""}</button>)}</nav>

      {tab === "Check" && <section>
        <div className="card"><label>Paste a job post (any job type)</label>
          <textarea value={text} onChange={e => setText(e.target.value)} placeholder="Paste the full job posting text here. Example wording only — use a real posting you found." />
          <div className="grid"><div><label>Job title</label><input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Delivery Driver" /></div>
            <div><label>Company</label><input value={company} onChange={e => setCompany(e.target.value)} placeholder="e.g. Example Logistics" /></div>
            <div><label>Deadline</label><input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} /></div></div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn primary" onClick={runCheck}>Free check</button>
            <button className="btn" onClick={aiExtract}>AI extract (if key set)</button>
            <button className="btn" onClick={() => save()}>One-tap save to tracker</button></div>
          {aiMsg && <p><small>{aiMsg}</small></p>}
        </div>
        {result && <Verdict c={result} />}
      </section>}

      {tab === "Jobs" && <section>
        {!jobs.length && <div className="card">No jobs yet. Paste one in Check, or find jobs in Search. Tracker starts empty — no fake listings.</div>}
        {jobs.map(j => <div className="card" key={j.id}>
          <div className="row"><b>{j.title}</b><span className="mut">{j.company}</span>
            {j.check && <span className="pill unk">{j.check.eligibility} · {j.check.risk}{j.check.score !== null ? ` · ${j.check.score}/100` : ""}</span>}</div>
          {j.url && <div><a href={j.url} target="_blank" rel="noreferrer">Open original listing ↗</a></div>}
          <div className="grid"><div><label>Stage</label><select value={j.stage} onChange={e => setJobs(jobs.map(x => x.id === j.id ? { ...x, stage: e.target.value as Job["stage"], appliedAt: e.target.value === "Applied" && !x.appliedAt ? new Date().toISOString().slice(0, 10) : x.appliedAt } : x))}>
            {STAGES.map(s => <option key={s}>{s}</option>)}</select></div>
            <div><label>Deadline</label><input type="date" value={j.deadline} onChange={e => setJobs(jobs.map(x => x.id === j.id ? { ...x, deadline: e.target.value } : x))} /></div></div>
          {j.check?.missing.length ? <p><small>CV angle: lead with what you truly have; gaps to close only if true: {j.check.missing.join(", ")}.</small></p> : null}
          <button className="btn" onClick={() => setJobs(jobs.filter(x => x.id !== j.id))}>Delete</button>
        </div>)}
        {!!gaps.length && <div className="card"><b>CV recommendations (from your saved jobs)</b>
          <ul>{gaps.map(([g, n]) => <li key={g}>{n} job{n > 1 ? "s" : ""} ask for <b>{g}</b> — surface it near the top only if you truly have it. Trades: licences/tools/vehicle first. Healthcare/education: registration + expiry + shift availability under your name. Office/remote/sales: measurable results + timezone/language overlap.</li>)}</ul>
          <small>Keyword mirroring: reuse exact phrases from the posting for skills you already have. Never invent experience.</small></div>}
      </section>}

      {tab === "Search" && <section><div className="card">
        <label>Search free job sources</label>
        <div className="row"><input style={{ flex: 1 }} value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. driver, nurse, react, teacher" />
          <button className="btn primary" onClick={search}>Search</button></div>
        {searchMsg && <p><small>{searchMsg}</small></p>}
        <small>Sources: Remotive + Arbeitnow (no key, link back to source). Adzuna joins only if its env keys are set — free/test limits apply, cache protects them. No scraping.</small></div>
        {found.map(j => { const c = checkJob(`${j.title} ${j.location} ${j.text}`, profile); return <div className="card" key={j.id}>
          <b>{j.title}</b> <span className="mut">{j.company} · {j.location} · {j.source}</span>
          <div><span className="pill unk">{c.eligibility}</span><span className="pill unk">{c.risk}</span>{c.score !== null && <span className="pill ok">{c.score}/100</span>}</div>
          <div className="row" style={{ marginTop: 8 }}><a className="btn" href={j.url} target="_blank" rel="noreferrer">Open listing ↗</a>
            <button className="btn" onClick={() => save(j.title, j.company, `${j.title}\n${j.location}\n${j.text}`, j.url)}>Save + check</button></div>
        </div>; })}
      </section>}

      {tab === "Deadlines" && <section><div className="card"><b>Alerts</b>
        <label>Follow-up nudge after applying (days)</label>
        <select value={followUp} onChange={e => { setFollowUp(+e.target.value); localStorage.setItem("jt-followup", e.target.value); }}>
          {[7, 10, 14].map(d => <option key={d} value={d}>{d} days</option>)}</select>
        {myAlerts.length ? <ul>{myAlerts.map((a, i) => <li key={i}>{a}</li>)}</ul> : <p><small>No alerts. Deadline (7 days / 1 day), follow-up, past-deadline and certificate-expiry alerts show here on open. No push/email is claimed yet.</small></p>}
        <small>Follow-up copy: “Hello, I applied for this role and I am still interested. Please let me know the next step. Thank you.”</small></div></section>}

      {tab === "Profile" && <section><div className="card"><b>Your profile</b>
        <p><small>Blank = Unknown, not “not met”. Stored on this device{typeof window !== "undefined" && supabaseConfigured() ? " · Supabase env detected (run supabase/schema.sql, then add auth sync)" : " · Supabase-ready: set env vars + run supabase/schema.sql to sync across devices"}.</small></p>
        <div className="grid">
          <div><label>Country you live in</label><input value={profile.country} onChange={e => setProfile({ ...profile, country: e.target.value })} placeholder="e.g. Nigeria" /></div>
          <div><label>Skills (comma separated)</label><input value={profile.skills} onChange={e => setProfile({ ...profile, skills: e.target.value })} placeholder="e.g. React, Excel, customer service" /></div>
          <div><label>Licences / certificates</label><input value={profile.licences} onChange={e => setProfile({ ...profile, licences: e.target.value })} placeholder="e.g. driving licence, first aid" /></div>
          <div><label>Languages (spoken / written)</label><input value={profile.languages} onChange={e => setProfile({ ...profile, languages: e.target.value })} placeholder="e.g. English fluent" /></div>
          {toggle("nightShifts", "Night shifts?")}{toggle("weekends", "Weekend work?")}{toggle("onCall", "On-call?")}
          {toggle("heavyLifting", "Heavy lifting?")}{toggle("ownVehicle", "Own vehicle / van?")}{toggle("ownTools", "Own tools?")}
          {toggle("internetLaptop", "Laptop + reliable internet?")}{toggle("passport", "Valid passport?")}
          <div><label>Certificate name (expiry tracker)</label><input value={profile.certName} onChange={e => setProfile({ ...profile, certName: e.target.value })} placeholder="e.g. First Aid certificate" /></div>
          <div><label>Certificate expiry</label><input type="date" value={profile.certExpiry} onChange={e => setProfile({ ...profile, certExpiry: e.target.value })} /></div>
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn" onClick={() => { const b = new Blob([JSON.stringify({ jobs, profile }, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "job-tracker-export.json"; a.click(); }}>Export my data</button>
          <button className="btn" onClick={() => { if (confirm("Delete all jobs and profile on this device?")) { setJobs([]); setProfile(emptyProfile); localStorage.removeItem("jt-jobs"); } }}>Delete all</button>
        </div>
        <p><small>Plan: scam check, eligibility and basic tracking free forever. Paid extras later (more AI checks, CV tailoring, digests) must never change risk or score. Never pay an “application fee” here.</small></p>
      </div></section>}
    </div>
  </main>;
}

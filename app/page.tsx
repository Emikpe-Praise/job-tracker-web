"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { checkJob, alerts, emptyProfile, type Check, type Job, type Profile } from "@/lib/logic";

/* ---------- suggestion vocabularies (tap, don't type) ---------- */
const COUNTRIES = ["Nigeria", "Ghana", "Kenya", "South Africa", "United Kingdom", "United States", "Canada", "Remote / Worldwide"];
const SKILL_GROUPS: [string, string[]][] = [
  ["Tech", ["JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Python", "HTML", "CSS", "SQL", "Git", "WordPress", "UI design"]],
  ["Office & business", ["Excel", "Microsoft Word", "Data entry", "Accounting", "Bookkeeping", "Admin", "Project management", "Virtual assistant", "Customer service", "Sales", "Marketing", "Social media", "Copywriting"]],
  ["People & care", ["Teaching", "Nursing", "Caregiving", "First aid", "Childcare", "Counselling"]],
  ["Trades & hands-on", ["Electrical work", "Plumbing", "Welding", "Carpentry", "Driving", "Logistics", "Cooking", "Cleaning", "Security", "Hairdressing", "Tailoring"]],
  ["Creative", ["Graphic design", "Video editing", "Photography", "Content writing"]],
];
const ALL_SKILLS = SKILL_GROUPS.flatMap(([, s]) => s);
const LICENCES = ["Driving licence", "First aid certificate", "Food hygiene certificate", "Teaching certificate", "Nursing licence", "Forklift licence", "Electrical certificate", "Welding certificate", "Security licence", "Computer certificate", "NYSC discharge", "Trade test certificate"];
const LANGS = ["English fluent", "English basic", "Nigerian Pidgin", "Yoruba", "Igbo", "Hausa", "French", "Arabic", "Spanish", "German"];
const TITLES = ["Frontend Developer", "Software Engineer", "Backend Developer", "Customer Service Representative", "Sales Representative", "Delivery Driver", "Teacher", "Nurse", "Accountant", "Virtual Assistant", "Data Entry Clerk", "Marketing Officer", "Electrician", "Plumber", "Cleaner", "Security Guard", "Cook", "Receptionist", "Admin Officer", "Graphic Designer", "Social Media Manager", "Care Assistant", "Warehouse Worker", "Cashier"];
const COMPANY_TYPES = ["Remote company", "Startup", "Bank", "School", "Hospital", "Logistics company", "Retail store", "Government agency", "NGO", "Hotel", "Restaurant"];
const POPULAR = ["Remote", "Frontend Developer", "Customer service", "Driver", "Teacher", "Nurse", "Sales", "Virtual assistant", "Data entry", "React", "Python", "Accountant", "Electrician", "Marketing", "No experience", "Part-time", "Contract", "Nigeria", "Admin", "Graphic designer"];
const CATS: [string, string, string][] = [
  ["💻", "Tech", "software developer"], ["🎧", "Support", "customer service"],
  ["🚗", "Driving", "driver"], ["🏥", "Health", "nurse"],
  ["🎓", "Teaching", "teacher"], ["💰", "Sales", "sales"],
  ["🧾", "Admin", "admin assistant"], ["🔧", "Trades", "electrician"],
  ["🏠", "Remote", "remote"], ["✨", "Entry level", "entry level"],
];
const PLACES = ["Anywhere", "Remote", "Nigeria", "United Kingdom", "United States", "Europe"];
const SOURCES = ["All sources", "Adzuna", "Remotive", "Arbeitnow"];
const STAGES: Job["stage"][] = ["Saved", "Applied", "Interview", "Offer", "Rejected"];
const SAMPLES: [string, string, string][] = [
  ["Try a normal-looking post", "Customer Service Representative", "BrightHelp Ltd is hiring a Customer Service Representative. Remote, work from Nigeria. You need customer service experience, Excel, and a laptop and reliable internet. Pay is monthly by bank transfer after a signed contract. Apply on our website https://example.com/jobs before the deadline. Interview is by video call."],
  ["Try a scam-looking post", "Data Entry Clerk", "URGENT! Earn $500 per day, no experience needed. No interview, start immediately. Pay a registration fee of $30 to begin and contact us on WhatsApp only. Send your bank details before you start so we can pay you fast."],
];

type Found = { id: string; title: string; company: string; location: string; url: string; source: string; text: string; salary?: string; date?: string; type?: string };
type Tab = "Search" | "Check" | "Jobs" | "Alerts" | "Profile";

const load = <T,>(k: string, fb: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const splitList = (s: string) => s.split(",").map(x => x.trim()).filter(Boolean);
const initials = (name: string) => (name || "?").split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join("") || "?";
const hue = (name: string) => { let h = 0; for (const c of name || "x") h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const daysLeft = (d: string) => d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : null;

/* ---------- small building blocks ---------- */
function Chips({ items, selected, onPick, small }: { items: string[]; selected: string[]; onPick: (v: string) => void; small?: boolean }) {
  const sel = selected.map(s => s.toLowerCase());
  return <div className="chips">{items.map(x => {
    const on = sel.includes(x.toLowerCase());
    return <button type="button" key={x} aria-pressed={on} className={`chip${on ? " on" : ""}${small ? " sm" : ""}`} onClick={() => onPick(x)}>{on ? "✓ " : ""}{x}</button>;
  })}</div>;
}

function Suggest({ value, set, items, placeholder, label }: { value: string; set: (v: string) => void; items: string[]; placeholder: string; label: string }) {
  const [open, setOpen] = useState(false);
  const list = items.filter(x => x.toLowerCase().includes(value.trim().toLowerCase()) && x.toLowerCase() !== value.trim().toLowerCase()).slice(0, 7);
  return <div className="suggest">
    <input aria-label={label} value={value} placeholder={placeholder} autoComplete="off"
      onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 160)}
      onChange={e => { set(e.target.value); setOpen(true); }} />
    {open && list.length > 0 && <div className="drop" role="listbox">
      {list.map(x => <button type="button" key={x} onMouseDown={e => { e.preventDefault(); set(x); setOpen(false); }}><span aria-hidden>⌕</span> {x}</button>)}
    </div>}
  </div>;
}

/** Add-your-own box with autocomplete; selected items show as removable pills. */
function TagPicker({ value, set, items, placeholder, label }: { value: string; set: (v: string) => void; items: string[]; placeholder: string; label: string }) {
  const [draft, setDraft] = useState("");
  const chosen = splitList(value);
  const add = (v: string) => { const t = v.trim(); if (t && !chosen.some(c => c.toLowerCase() === t.toLowerCase())) set([...chosen, t].join(", ")); setDraft(""); };
  const remove = (v: string) => set(chosen.filter(c => c !== v).join(", "));
  const list = items.filter(x => x.toLowerCase().includes(draft.trim().toLowerCase()) && !chosen.some(c => c.toLowerCase() === x.toLowerCase())).slice(0, 7);
  const [open, setOpen] = useState(false);
  return <div>
    {chosen.length > 0 && <div className="chosen">{chosen.map(c =>
      <span key={c} className="tag">{c}<button type="button" aria-label={`Remove ${c}`} onClick={() => remove(c)}>✕</button></span>)}</div>}
    <div className="suggest">
      <input aria-label={label} value={draft} placeholder={placeholder} autoComplete="off"
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 160)}
        onChange={e => { setDraft(e.target.value); setOpen(true); }}
        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(draft); } }} />
      {open && draft.trim() && list.length > 0 && <div className="drop" role="listbox">
        {list.map(x => <button type="button" key={x} onMouseDown={e => { e.preventDefault(); add(x); }}><span aria-hidden>＋</span> {x}</button>)}
      </div>}
    </div>
  </div>;
}

function Pill({ kind, children }: { kind: "ok" | "no" | "unk" | "warn"; children: React.ReactNode }) {
  return <span className={`pill ${kind}`}>{children}</span>;
}
const eligKind = (e: string) => e === "Looks eligible" ? "ok" : e === "Not eligible" ? "no" : "warn";
const riskKind = (r: string) => r === "No warning signs found" ? "ok" : r === "High risk" ? "no" : "warn";

function Verdict({ c, title, company }: { c: Check; title: string; company: string }) {
  return <div aria-live="polite">
    <div className={`verdict ${c.eligibility === "Looks eligible" ? "green" : c.eligibility === "Not eligible" ? "red" : "amber"}`}>
      <div className="vHead"><span className="vNum">1</span><div><b>Can you take this job?</b><div className="vBig">{c.eligibility}</div></div></div>
      {c.eligibilityReasons.map((r, i) => <p key={i} className="vText">{r}</p>)}
    </div>
    <div className={`verdict ${c.risk === "High risk" ? "red" : c.risk === "No warning signs found" ? "green" : "amber"}`}>
      <div className="vHead"><span className="vNum">2</span><div><b>Scam warning signs</b><div className="vBig">{c.risk}</div></div></div>
      {c.risk === "No warning signs found" && <p className="vText">No warning signs found in this text. This does not prove the job is genuine — still verify the company before sending documents or money.</p>}
      {c.warnings.map((w, i) => <div key={i} className="warnBox">
        <b>{w.level === "high" ? "🚩" : w.level === "careful" ? "⚠️" : "ℹ️"} {w.title}</b>
        <blockquote>“{w.evidence}”</blockquote>
        <p className="vText"><b>What to do:</b> {w.next}</p>
      </div>)}
    </div>
    <div className="verdict grey">
      <div className="vHead"><span className="vNum">3</span><div><b>How well it fits your profile</b>
        <div className="vBig">{c.score === null ? "Not enough information" : `${c.score}/100`}</div></div>
        {c.score !== null && <span className="ring" style={{ ["--p" as any]: c.score }}><b>{c.score}</b></span>}</div>
      {c.score === null && <p className="vText">The post names fewer than 3 checkable requirements, so a score would be a guess. Fill in your Profile to get sharper checks.</p>}
      <div className="pillRow">
        {c.matched.map(m => <Pill key={m} kind="ok">✓ You have: {m}</Pill>)}
        {c.missing.map(m => <Pill key={m} kind="no">✕ Missing: {m}</Pill>)}
        {c.unknown.map(m => <Pill key={m} kind="unk">? Not answered: {m}</Pill>)}
      </div>
      {c.missing.length > 0 && <p className="vText"><b>CV tip:</b> this job asks for {c.missing.join(", ")}. Add it to your CV only if it is true — never invent experience.</p>}
      {c.unknown.length > 0 && <p className="vText">Answer these in your Profile (one tap each) and re-check for a clearer answer.</p>}
    </div>
    <div className="card">
      <h3>Ask before you apply{title ? ` — ${title}` : ""}{company ? ` at ${company}` : ""}</h3>
      <ul className="askList">{c.questions.map(q => <li key={q}>{q}</li>)}</ul>
    </div>
  </div>;
}

/* ---------- readable export (never raw JSON) ---------- */
function readableSummary(jobs: Job[], profile: Profile): string {
  const lines: string[] = ["MY JOB TRACKER SUMMARY", `Saved on ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`, ""];
  lines.push("MY PROFILE");
  lines.push(`Country: ${profile.country || "Not set"}`);
  lines.push(`Skills: ${profile.skills || "Not set"}`);
  lines.push(`Licences / certificates: ${profile.licences || "Not set"}`);
  lines.push(`Languages: ${profile.languages || "Not set"}`);
  const yn = (v: boolean | null) => v === null ? "Not sure" : v ? "Yes" : "No";
  lines.push(`Night shifts: ${yn(profile.nightShifts)} · Weekends: ${yn(profile.weekends)} · On-call: ${yn(profile.onCall)}`);
  lines.push(`Own vehicle: ${yn(profile.ownVehicle)} · Own tools: ${yn(profile.ownTools)} · Laptop + internet: ${yn(profile.internetLaptop)} · Passport: ${yn(profile.passport)}`);
  if (profile.certName) lines.push(`Certificate: ${profile.certName}${profile.certExpiry ? ` (expires ${profile.certExpiry})` : ""}`);
  lines.push("", `MY JOBS (${jobs.length})`);
  if (!jobs.length) lines.push("No jobs tracked yet.");
  for (const j of jobs) {
    lines.push("", `• ${j.title}${j.company ? ` — ${j.company}` : ""}`);
    lines.push(`  Stage: ${j.stage}${j.deadline ? ` · Deadline: ${j.deadline}` : ""}${j.appliedAt ? ` · Applied: ${j.appliedAt}` : ""}`);
    if (j.check) lines.push(`  Eligibility: ${j.check.eligibility} · Scam risk: ${j.check.risk}${j.check.score !== null ? ` · Fit: ${j.check.score}/100` : ""}`);
    if (j.check?.missing.length) lines.push(`  Gaps to close (only if true): ${j.check.missing.join(", ")}`);
    if (j.url) lines.push(`  Listing: ${j.url}`);
  }
  lines.push("", "Reminder: never pay a fee to get a job. A check with no warning signs does not prove a job is genuine.");
  return lines.join("\n");
}

export default function Home() {
  const [tab, setTab] = useState<Tab>("Search");
  const [toast, setToast] = useState("");
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (msg: string) => { setToast(msg); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(""), 2600); };

  /* Check tab */
  const [text, setText] = useState(""); const [title, setTitle] = useState(""); const [company, setCompany] = useState("");
  const [deadline, setDeadline] = useState(""); const [result, setResult] = useState<Check | null>(null);

  /* Jobs + profile */
  const [jobs, setJobs] = useState<Job[]>([]); const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [followUp, setFollowUp] = useState(10);
  const [stageFilter, setStageFilter] = useState<string>("All");
  const [jobQuery, setJobQuery] = useState("");
  const [showSummary, setShowSummary] = useState(false);

  /* Search tab */
  const [q, setQ] = useState(""); const [place, setPlace] = useState("Anywhere");
  const [source, setSource] = useState("All sources"); const [sort, setSort] = useState<"Best match" | "Newest">("Best match");
  const [savedQ, setSavedQ] = useState<string[]>([]);
  const [found, setFound] = useState<Found[]>([]); const [searchMsg, setSearchMsg] = useState("");
  const [searching, setSearching] = useState(false); const [searched, setSearched] = useState(false);

  useEffect(() => {
    setJobs(load("jt-jobs", [])); setProfile(load("jt-profile", emptyProfile));
    setFollowUp(load("jt-followup", 10)); setSavedQ(load("jt-savedq", []));
  }, []);
  useEffect(() => { if (jobs.length || localStorage.getItem("jt-jobs")) localStorage.setItem("jt-jobs", JSON.stringify(jobs)); }, [jobs]);
  useEffect(() => { localStorage.setItem("jt-profile", JSON.stringify(profile)); }, [profile]);

  /* Hide the bottom bar while the phone keyboard is up so it never covers typing. */
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    const base = vv.height;
    const onResize = () => setKeyboardOpen(vv.height < base * 0.78);
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);

  const myAlerts = useMemo(() => alerts(jobs, profile, followUp), [jobs, profile, followUp]);
  const gaps = useMemo(() => {
    const m = new Map<string, number>();
    jobs.forEach(j => j.check?.missing.forEach(x => m.set(x, (m.get(x) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [jobs]);
  const profileDone = useMemo(() => {
    const parts = [profile.country, profile.skills, profile.licences, profile.languages,
      profile.nightShifts, profile.weekends, profile.ownVehicle, profile.internetLaptop, profile.passport];
    return Math.round(parts.filter(v => v !== "" && v !== null).length / parts.length * 100);
  }, [profile]);
  const mySkills = splitList(profile.skills);

  const runCheck = () => {
    if (!text.trim()) { say("Paste a job post first — or tap a sample below."); return; }
    setResult(checkJob(text, profile));
    setTimeout(() => document.getElementById("verdict")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  const save = (t = title, co = company, body = text, url = "", dl = deadline) => {
    const name = (t || "Untitled job").trim();
    if (jobs.some(j => j.title.toLowerCase() === name.toLowerCase() && j.company.toLowerCase() === co.trim().toLowerCase())) {
      if (!confirm(`“${name}” is already in your tracker. Add it again anyway?`)) return;
    }
    setJobs([{ id: crypto.randomUUID(), title: name, company: co.trim(), stage: "Saved", deadline: dl, appliedAt: "", url, text: body, check: checkJob(body, profile), createdAt: Date.now() }, ...jobs]);
    say(`Saved “${name}” to your tracker ✓`);
    setTab("Jobs"); window.scrollTo({ top: 0 });
  };
  const isSaved = (j: Found) => jobs.some(x => x.title.toLowerCase() === j.title.toLowerCase() && x.company.toLowerCase() === (j.company || "").toLowerCase());

  const doSearch = async (term: string) => {
    setQ(term); setSearching(true); setSearched(true); setSearchMsg("");
    try {
      const r = await fetch(`/api/jobs?q=${encodeURIComponent(term)}`);
      const d = await r.json();
      setFound(d.jobs || []);
      setSearchMsg((d.jobs || []).length ? "" : "No jobs came back for that search. Try a shorter word, like “driver” or “remote”.");
    } catch { setFound([]); setSearchMsg("Search could not reach the job sources. Check your connection and try again."); }
    setSearching(false);
  };

  const visibleFound = useMemo(() => {
    let list = found.map(j => ({ j, c: checkJob(`${j.title} ${j.location} ${j.text}`, profile) }));
    if (source !== "All sources") list = list.filter(x => x.j.source === source);
    if (place !== "Anywhere") {
      const p = place.toLowerCase();
      list = list.filter(x => `${x.j.location} ${x.j.title} ${x.j.text}`.toLowerCase().includes(p === "europe" ? "europe" : p) || (p === "remote" && /remote|worldwide|anywhere/i.test(x.j.location)));
    }
    if (sort === "Newest") list.sort((a, b) => (b.j.date || "").localeCompare(a.j.date || ""));
    else list.sort((a, b) => (b.c.score ?? -1) - (a.c.score ?? -1));
    return list;
  }, [found, source, place, sort, profile]);

  const toggleList = (field: "skills" | "licences" | "languages", v: string) => {
    const cur = splitList(profile[field]);
    const has = cur.some(x => x.toLowerCase() === v.toLowerCase());
    setProfile({ ...profile, [field]: (has ? cur.filter(x => x.toLowerCase() !== v.toLowerCase()) : [...cur, v]).join(", ") });
  };
  const toggle = (k: keyof Profile, label: string, hint: string) => (
    <div className="toggleRow"><div><b>{label}</b><small>{hint}</small></div>
      <div className="seg" role="group" aria-label={label}>
        {([["Yes", true], ["No", false], ["Not sure", null]] as [string, boolean | null][]).map(([t, v]) =>
          <button type="button" key={t} aria-pressed={profile[k] === v} className={profile[k] === v ? "on" : ""}
            onClick={() => setProfile({ ...profile, [k]: v })}>{t}</button>)}
      </div></div>);

  const copyText = async (t: string, msg: string) => {
    try { await navigator.clipboard.writeText(t); say(msg); }
    catch { say("Copy did not work on this phone — long-press the text to copy it."); }
  };
  const shareText = async (t: string) => {
    if (navigator.share) { try { await navigator.share({ title: "My Job Tracker summary", text: t }); return; } catch { /* user cancelled */ return; } }
    copyText(t, "Summary copied — paste it anywhere ✓");
  };
  const downloadSummary = () => {
    const b = new Blob([readableSummary(jobs, profile)], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b);
    a.download = "my-job-tracker-summary.txt"; a.click(); URL.revokeObjectURL(a.href);
    say("Readable summary downloaded ✓");
  };

  const visibleJobs = jobs.filter(j =>
    (stageFilter === "All" || j.stage === stageFilter) &&
    (!jobQuery.trim() || `${j.title} ${j.company}`.toLowerCase().includes(jobQuery.trim().toLowerCase())));

  const TABS: [Tab, string][] = [["Search", "⌕"], ["Check", "🛡"], ["Jobs", "▦"], ["Alerts", "🔔"], ["Profile", "◉"]];

  return <main>
    <header className="topbar">
      <span className="logo" aria-hidden>✓</span>
      <div className="brandText"><b>Job Tracker</b><small>Eligibility first · warning signs always</small></div>
      <button type="button" className="profileChip" onClick={() => setTab("Profile")} aria-label="Your profile">
        <span className="ring sm" style={{ ["--p" as any]: profileDone }}><b>{profileDone}%</b></span>
      </button>
    </header>

    <div className="wrap">
      {tab === "Search" && <section>
        <div className="heroCard">
          <h1>Find a job you can actually take.</h1>
          <p>Real listings, checked against your profile before you apply. Never pay a fee to get a job.</p>
          <div className="searchBar">
            <span aria-hidden>⌕</span>
            <div className="grow"><Suggest label="Job search" value={q} set={setQ} items={[...POPULAR, ...TITLES, ...ALL_SKILLS]} placeholder="Job title, skill or keyword" /></div>
            <button type="button" className="btn primary" onClick={() => doSearch(q)} disabled={searching}>{searching ? "…" : "Search"}</button>
          </div>
          <Chips small items={PLACES} selected={[place]} onPick={setPlace} />
        </div>

        {mySkills.length > 0 && <div className="card">
          <h3>Picked for your skills</h3>
          <p className="mut">One tap searches using a skill from your profile.</p>
          <Chips items={mySkills.slice(0, 8)} selected={[q]} onPick={doSearch} />
        </div>}

        <div className="card">
          <h3>Popular right now</h3>
          <Chips items={POPULAR} selected={[q]} onPick={doSearch} />
          <h3 style={{ marginTop: 18 }}>Browse by category</h3>
          <div className="cats">{CATS.map(([icon, label, term]) =>
            <button type="button" key={term} onClick={() => doSearch(term)}><span aria-hidden>{icon}</span>{label}</button>)}</div>
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" className="btn" onClick={() => {
              if (!q.trim()) { say("Search something first, then save it."); return; }
              if (!savedQ.includes(q.trim())) { const n = [q.trim(), ...savedQ].slice(0, 10); setSavedQ(n); localStorage.setItem("jt-savedq", JSON.stringify(n)); say("Search saved — find it here any time 🔔"); }
              else say("That search is already saved.");
            }}>🔔 Save this search</button>
          </div>
          {savedQ.length > 0 && <><p className="mut" style={{ marginTop: 12 }}><b>Your saved searches</b></p>
            <Chips items={savedQ} selected={[q]} onPick={doSearch} /></>}
        </div>

        {searched && <div className="card filterCard">
          <div className="row between"><b>{searching ? "Searching job sources…" : `${visibleFound.length} job${visibleFound.length === 1 ? "" : "s"}${q ? ` for “${q}”` : ""}`}</b>
            <div className="seg sm" role="group" aria-label="Sort jobs">
              {(["Best match", "Newest"] as const).map(s =>
                <button type="button" key={s} aria-pressed={sort === s} className={sort === s ? "on" : ""} onClick={() => setSort(s)}>{s}</button>)}
            </div></div>
          <Chips small items={SOURCES} selected={[source]} onPick={setSource} />
          <p className="mut">Every result is checked against your profile and links back to its original listing. “No warning signs found” does not prove a job is genuine.</p>
          {searchMsg && <p className="notice">{searchMsg}</p>}
          {!searching && searched && found.length > 0 && visibleFound.length === 0 &&
            <p className="notice">Jobs were found, but none match the place/source filters above. Tap “Anywhere” and “All sources” to see them all.</p>}
        </div>}

        {searching && [1, 2, 3].map(i => <div key={i} className="card skeleton" aria-hidden><div className="skLine w60" /><div className="skLine w40" /><div className="skLine w80" /></div>)}

        {!searching && visibleFound.map(({ j, c }) => <article className="card jobCard" key={j.id}>
          <div className="jobHead">
            <span className="avatar" style={{ background: `hsl(${hue(j.company || j.title)} 65% 88%)`, color: `hsl(${hue(j.company || j.title)} 55% 28%)` }} aria-hidden>{initials(j.company || j.title)}</span>
            <div className="grow">
              <b className="jobTitle">{j.title}</b>
              <div className="mut">{j.company || "Company not named"}{j.location ? ` · ${j.location}` : ""}</div>
              <div className="mut small">{j.source}{j.type ? ` · ${j.type}` : ""}{j.salary ? ` · ${j.salary}` : ""}{j.date ? ` · ${j.date}` : ""}</div>
            </div>
            {c.score !== null && <span className="ring sm" style={{ ["--p" as any]: c.score }} title="Fit with your profile"><b>{c.score}</b></span>}
          </div>
          <div className="pillRow">
            <Pill kind={eligKind(c.eligibility) as any}>{c.eligibility}</Pill>
            <Pill kind={riskKind(c.risk) as any}>{c.risk}</Pill>
            {c.missing.slice(0, 2).map(m => <Pill key={m} kind="no">Missing: {m}</Pill>)}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <a className="btn primary grow" href={j.url} target="_blank" rel="noreferrer">Open listing ↗</a>
            <button type="button" className="btn grow" disabled={isSaved(j)}
              onClick={() => save(j.title, j.company, `${j.title}\n${j.location}\n${j.text}`, j.url, "")}>
              {isSaved(j) ? "✓ In your tracker" : "＋ Save + check"}</button>
          </div>
        </article>)}
      </section>}

      {tab === "Check" && <section>
        <div className="card">
          <h2>Check a job before you apply</h2>
          <p className="mut">Paste any job post — any job type. You get eligibility first, scam warning signs with the exact evidence, then fit. Nothing is sent anywhere; the check runs on your phone.</p>
          <label htmlFor="post">Job posting</label>
          <textarea id="post" value={text} onChange={e => setText(e.target.value)}
            placeholder="Paste the full job posting here — title, pay, requirements, how to apply…" />
          <div className="row">
            {SAMPLES.map(([label, t, body]) =>
              <button type="button" key={label} className="chip" onClick={() => { setTitle(t); setCompany(""); setText(body); setResult(null); say("Sample loaded — tap “Check this job”."); }}>{label}</button>)}
            {text && <button type="button" className="chip" onClick={() => { setText(""); setResult(null); }}>Clear</button>}
          </div>
          <div className="grid">
            <div><label>Job title — tap or type</label>
              <Suggest label="Job title" value={title} set={setTitle} items={TITLES} placeholder="Start typing, suggestions appear" />
              <Chips small items={TITLES.slice(0, 8)} selected={[title]} onPick={setTitle} /></div>
            <div><label>Company — tap or type</label>
              <Suggest label="Company" value={company} set={setCompany} items={COMPANY_TYPES} placeholder="Company name" />
              <Chips small items={COMPANY_TYPES.slice(0, 6)} selected={[company]} onPick={setCompany} /></div>
            <div><label>Deadline</label>
              <Chips small items={["In 3 days", "In 7 days", "In 14 days", "No deadline"]} selected={[]}
                onPick={v => setDeadline(v === "No deadline" ? "" : new Date(Date.now() + parseInt(v.split(" ")[1]) * 86400000).toISOString().slice(0, 10))} />
              <input type="date" aria-label="Deadline date" value={deadline} onChange={e => setDeadline(e.target.value)} /></div>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" className="btn primary big grow" onClick={runCheck}>🛡 Check this job</button>
            <button type="button" className="btn big grow" onClick={() => text.trim() ? save() : say("Paste a job post first.")}>＋ Save to tracker</button>
          </div>
          {profileDone < 60 && <p className="notice">Your profile is {profileDone}% complete. <button type="button" className="linkBtn" onClick={() => setTab("Profile")}>Tap a few chips in Profile</button> and checks get sharper — no typing needed.</p>}
        </div>
        {result && <div id="verdict">
          <Verdict c={result} title={title} company={company} />
          <div className="row">
            <button type="button" className="btn primary grow" onClick={() => save()}>＋ Save this job</button>
            <button type="button" className="btn grow" onClick={() => shareText(
              `Job check${title ? `: ${title}` : ""}${company ? ` at ${company}` : ""}\nEligibility: ${result.eligibility}\nScam risk: ${result.risk}${result.score !== null ? `\nFit: ${result.score}/100` : ""}\n${result.warnings.map(w => `Warning: ${w.title} — “${w.evidence}”`).join("\n")}\nChecked with Job Tracker. No warning signs found does not prove a job is genuine.`)}>
              Share this check</button>
          </div>
        </div>}
      </section>}

      {tab === "Jobs" && <section>
        <div className="card">
          <h2>Your applications</h2>
          <div className="stats">
            {STAGES.map(s => <button type="button" key={s} className={`stat${stageFilter === s ? " on" : ""}`}
              onClick={() => setStageFilter(stageFilter === s ? "All" : s)}>
              <b>{jobs.filter(j => j.stage === s).length}</b><small>{s}</small></button>)}
          </div>
          {jobs.length > 2 && <div style={{ marginTop: 12 }}>
            <Suggest label="Search your jobs" value={jobQuery} set={setJobQuery}
              items={jobs.map(j => j.title)} placeholder="Search your saved jobs…" /></div>}
          {stageFilter !== "All" && <p className="mut">Showing <b>{stageFilter}</b> only. <button type="button" className="linkBtn" onClick={() => setStageFilter("All")}>Show all</button></p>}
        </div>

        {!jobs.length && <div className="card empty">
          <div className="emptyIcon" aria-hidden>▦</div>
          <b>No jobs yet</b>
          <p className="mut">Your tracker starts empty — no fake listings. Find a real job in Search, or paste one in Check.</p>
          <div className="row center">
            <button type="button" className="btn primary" onClick={() => setTab("Search")}>⌕ Find jobs</button>
            <button type="button" className="btn" onClick={() => setTab("Check")}>🛡 Check a post</button>
          </div>
        </div>}
        {jobs.length > 0 && !visibleJobs.length && <div className="card empty"><b>Nothing here</b>
          <p className="mut">No {stageFilter !== "All" ? stageFilter.toLowerCase() : ""} jobs match. Try another stage above.</p></div>}

        {visibleJobs.map(j => { const d = daysLeft(j.deadline); return <article className="card jobCard" key={j.id}>
          <div className="jobHead">
            <span className="avatar" style={{ background: `hsl(${hue(j.company || j.title)} 65% 88%)`, color: `hsl(${hue(j.company || j.title)} 55% 28%)` }} aria-hidden>{initials(j.company || j.title)}</span>
            <div className="grow"><b className="jobTitle">{j.title}</b>
              <div className="mut">{j.company || "Company not named"}</div>
              {j.deadline && <div className={d !== null && d <= 7 ? "dueSoon" : "mut small"}>
                {d !== null && d < 0 ? `⏰ Deadline passed (${j.deadline})` : d === 0 ? "⏰ Closes today!" : `⏰ Closes in ${d} day${d === 1 ? "" : "s"} (${j.deadline})`}</div>}
              {j.appliedAt && <div className="mut small">Applied {j.appliedAt}</div>}
            </div>
            {j.check?.score != null && <span className="ring sm" style={{ ["--p" as any]: j.check.score }}><b>{j.check.score}</b></span>}
          </div>
          {j.check && <div className="pillRow">
            <Pill kind={eligKind(j.check.eligibility) as any}>{j.check.eligibility}</Pill>
            <Pill kind={riskKind(j.check.risk) as any}>{j.check.risk}</Pill>
          </div>}
          <label>Stage — tap to move</label>
          <Chips small items={STAGES} selected={[j.stage]} onPick={s => {
            setJobs(jobs.map(x => x.id === j.id ? { ...x, stage: s as Job["stage"], appliedAt: s === "Applied" && !x.appliedAt ? new Date().toISOString().slice(0, 10) : x.appliedAt } : x));
            say(`Moved to ${s} ✓`);
          }} />
          <div className="grid">
            <div><label>Deadline</label><input type="date" aria-label="Job deadline" value={j.deadline}
              onChange={e => setJobs(jobs.map(x => x.id === j.id ? { ...x, deadline: e.target.value } : x))} /></div>
          </div>
          {j.check?.missing.length ? <p className="mut"><b>CV angle:</b> lead with what you truly have. Gaps to close only if true: {j.check.missing.join(", ")}.</p> : null}
          <div className="row" style={{ marginTop: 8 }}>
            {j.url && <a className="btn grow" href={j.url} target="_blank" rel="noreferrer">Open listing ↗</a>}
            <button type="button" className="btn danger" onClick={() => { if (confirm(`Delete “${j.title}” from your tracker?`)) { setJobs(jobs.filter(x => x.id !== j.id)); say("Deleted."); } }}>Delete</button>
          </div>
        </article>; })}

        {gaps.length > 0 && <div className="card">
          <h3>Make your CV stronger</h3>
          <p className="mut">From the jobs you saved — surface these near the top of your CV only if they are true. Never invent experience.</p>
          <ul className="askList">{gaps.map(([g, n]) =>
            <li key={g}><b>{g}</b> — asked for by {n} saved job{n > 1 ? "s" : ""}.</li>)}</ul>
          <p className="mut">Reuse the exact phrases from the posting for skills you already have. Trades: licences, tools and vehicle first. Healthcare and teaching: registration, expiry date and shift availability under your name. Office, remote and sales: measurable results plus timezone and language overlap.</p>
        </div>}
      </section>}

      {tab === "Alerts" && <section>
        <div className="card">
          <h2>Alerts</h2>
          <p className="mut">Deadlines, follow-ups and certificate expiry — shown here whenever you open the app.</p>
          <label>Remind me to follow up after applying</label>
          <Chips items={["7 days", "10 days", "14 days"]} selected={[`${followUp} days`]}
            onPick={v => { const n = parseInt(v); setFollowUp(n); localStorage.setItem("jt-followup", String(n)); say(`Follow-up reminder set to ${n} days ✓`); }} />
        </div>
        {!myAlerts.length && <div className="card empty">
          <div className="emptyIcon" aria-hidden>🔔</div><b>All clear</b>
          <p className="mut">No deadlines closing, no follow-ups due, no certificates expiring. Save a job with a deadline and it will show up here in time.</p>
        </div>}
        {myAlerts.map((a, i) => <div className="card alertCard" key={i}><p>{a}</p>
          {a.includes("follow-up") && <button type="button" className="btn"
            onClick={() => copyText("Hello, I applied for this role and I am still interested. Please let me know the next step. Thank you.", "Follow-up message copied ✓")}>
            Copy a polite follow-up</button>}
        </div>)}
      </section>}

      {tab === "Profile" && <section>
        <div className="card">
          <div className="row between"><h2>Your profile</h2>
            <span className="ring" style={{ ["--p" as any]: profileDone }}><b>{profileDone}%</b></span></div>
          <div className="progress" role="progressbar" aria-valuenow={profileDone} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${profileDone}%` }} /></div>
          <p className="mut">Tap chips — no typing stress. Leave anything blank if you are not sure; blank means “unknown”, never “no”. Saved on this device only.</p>

          <label>Country you live in — tap one</label>
          <Chips items={COUNTRIES} selected={[profile.country]} onPick={v => setProfile({ ...profile, country: profile.country === v ? "" : v })} />

          <label>Your skills — tap all that fit</label>
          {SKILL_GROUPS.map(([group, skills]) => <div key={group}>
            <p className="groupLabel">{group}</p>
            <Chips small items={skills} selected={mySkills} onPick={v => toggleList("skills", v)} />
          </div>)}
          <TagPicker label="Add another skill" value={profile.skills} set={v => setProfile({ ...profile, skills: v })}
            items={ALL_SKILLS} placeholder="Add another skill — start typing, tap the suggestion" />

          <label>Licences &amp; certificates — tap yours</label>
          <Chips small items={LICENCES} selected={splitList(profile.licences)} onPick={v => toggleList("licences", v)} />
          <TagPicker label="Add another licence" value={profile.licences} set={v => setProfile({ ...profile, licences: v })}
            items={LICENCES} placeholder="Add another licence or certificate" />

          <label>Languages — tap yours</label>
          <Chips small items={LANGS} selected={splitList(profile.languages)} onPick={v => toggleList("languages", v)} />
          <TagPicker label="Add another language" value={profile.languages} set={v => setProfile({ ...profile, languages: v })}
            items={LANGS} placeholder="Add another language" />
        </div>

        <div className="card">
          <h3>Quick questions</h3>
          <p className="mut">One tap each. These decide eligibility for shift, trade and remote jobs.</p>
          {toggle("nightShifts", "Night shifts", "Can you work overnight shifts?")}
          {toggle("weekends", "Weekend work", "Can you work Saturdays / Sundays?")}
          {toggle("onCall", "On-call", "Can you be on call outside hours?")}
          {toggle("heavyLifting", "Heavy lifting", "Can you lift heavy loads safely?")}
          {toggle("ownVehicle", "Own vehicle / van", "Do you have your own car, van or bike?")}
          {toggle("ownTools", "Own tools", "Do you own the tools of your trade?")}
          {toggle("internetLaptop", "Laptop + internet", "Laptop and reliable internet at home?")}
          {toggle("passport", "Valid passport", "Do you hold a valid passport?")}
          <div className="grid">
            <div><label>Certificate name (expiry reminder)</label>
              <Suggest label="Certificate name" value={profile.certName} set={v => setProfile({ ...profile, certName: v })}
                items={LICENCES} placeholder="e.g. First aid certificate" /></div>
            <div><label>Certificate expiry date</label>
              <input type="date" aria-label="Certificate expiry" value={profile.certExpiry}
                onChange={e => setProfile({ ...profile, certExpiry: e.target.value })} /></div>
          </div>
        </div>

        <div className="card">
          <h3>Your data, in plain words</h3>
          <p className="mut">Get a readable summary of your profile and jobs — to read, copy, share or keep. No codes, no clutter.</p>
          <div className="row">
            <button type="button" className="btn primary grow" onClick={() => setShowSummary(!showSummary)}>{showSummary ? "Hide summary" : "👁 View summary"}</button>
            <button type="button" className="btn grow" onClick={() => copyText(readableSummary(jobs, profile), "Summary copied ✓")}>Copy</button>
            <button type="button" className="btn grow" onClick={() => shareText(readableSummary(jobs, profile))}>Share</button>
            <button type="button" className="btn grow" onClick={downloadSummary}>⬇ Download</button>
          </div>
          {showSummary && <pre className="summaryBox">{readableSummary(jobs, profile)}</pre>}
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" className="btn danger" onClick={() => {
              if (confirm("Delete all jobs and your profile on this device? This cannot be undone.")) {
                setJobs([]); setProfile(emptyProfile); setSavedQ([]);
                localStorage.removeItem("jt-jobs"); localStorage.removeItem("jt-savedq");
                say("Everything deleted from this device.");
              }
            }}>Delete all my data</button>
          </div>
          <p className="mut" style={{ marginTop: 12 }}>Never pay an application fee to use this tracker — and never pay one to get a job.</p>
        </div>
      </section>}
    </div>

    {toast && <div className="toast" role="status">{toast}</div>}

    <nav className={`bottomTabs${keyboardOpen ? " hidden" : ""}`} aria-label="Main">
      {TABS.map(([t, icon]) =>
        <button type="button" key={t} aria-current={tab === t ? "page" : undefined} className={tab === t ? "on" : ""}
          onClick={() => { setTab(t); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
          <span className="tabIcon" aria-hidden>{icon}{t === "Alerts" && myAlerts.length > 0 && <em>{myAlerts.length}</em>}</span>
          <small>{t}</small>
        </button>)}
    </nav>
  </main>;
}

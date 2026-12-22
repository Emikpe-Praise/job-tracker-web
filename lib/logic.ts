// Code decides. AI (optional) only extracts. Every warning quotes evidence.
// Neutral rules for any job type: trades, healthcare, office, remote, sales.

export type Profile = {
  country: string; skills: string; licences: string; languages: string;
  nightShifts: boolean | null; weekends: boolean | null; onCall: boolean | null;
  heavyLifting: boolean | null; ownVehicle: boolean | null; ownTools: boolean | null;
  internetLaptop: boolean | null; passport: boolean | null;
  certName: string; certExpiry: string;
};
export const emptyProfile: Profile = {
  country: "", skills: "", licences: "", languages: "",
  nightShifts: null, weekends: null, onCall: null, heavyLifting: null,
  ownVehicle: null, ownTools: null, internetLaptop: null, passport: null,
  certName: "", certExpiry: "",
};

export type Warning = { level: "high" | "careful" | "low"; title: string; evidence: string; next: string };
export type Check = {
  eligibility: "Looks eligible" | "Check first" | "Not eligible";
  eligibilityReasons: string[];
  risk: "High risk" | "Be careful" | "Unverified" | "No warning signs found";
  warnings: Warning[];
  matched: string[]; missing: string[]; unknown: string[];
  score: number | null;
  questions: string[];
};

const sentences = (t: string) => t.replace(/\s+/g, " ").split(/(?<=[.!?\n])\s+/).map(s => s.trim()).filter(Boolean);
const find = (t: string, re: RegExp) => sentences(t).find(s => re.test(s)) || "";

// Requirement vocabulary across industries (neutral, not personal).
const REQ: [string, RegExp][] = [
  ["driving licence", /driver'?s licen[cs]e|driving licen[cs]e|class [abc] licen[cs]e/i],
  ["own vehicle / van", /own (car|vehicle|van|bike|motorcycle)/i],
  ["own tools", /own tools|must have (your )?tools/i],
  ["first aid certificate", /first aid/i],
  ["food safety / hygiene certificate", /food (safety|hygiene|handler)/i],
  ["nursing registration", /nurs(e|ing) (registration|licen[cs]e)|registered nurse/i],
  ["teaching qualification", /teaching (qualification|certificate|licen[cs]e)|pgce|b\.?ed/i],
  ["electrical licence", /electrician licen[cs]e|electrical licen[cs]e|journeyman/i],
  ["plumbing licence", /plumb(er|ing) licen[cs]e/i],
  ["forklift certificate", /forklift/i],
  ["security licence", /security (licen[cs]e|guard licen[cs]e|sia)/i],
  ["passport", /valid passport|must have a passport/i],
  ["laptop + internet", /(own )?(laptop|computer) and (reliable )?internet|reliable internet/i],
  ["night shifts", /night shifts?|overnight shifts?/i],
  ["weekend work", /weekends? (required|work|shifts?)|work(ing)? weekends/i],
  ["on-call", /on[- ]call/i],
  ["heavy lifting", /heavy lifting|lift (up to )?\d+\s?(kg|lbs)/i],
  ["React", /\breact\b/i], ["TypeScript", /typescript/i], ["JavaScript", /javascript/i],
  ["Python", /\bpython\b/i], ["SQL", /\bsql\b/i], ["Excel", /\bexcel\b/i],
  ["customer service", /customer service/i], ["sales experience", /sales experience/i],
  ["degree", /bachelor'?s degree|university degree|degree in/i],
];

export function checkJob(text: string, p: Profile): Check {
  const t = text || "";
  const warnings: Warning[] = [];
  const add = (level: Warning["level"], title: string, re: RegExp, next: string) => {
    const ev = find(t, re); if (ev) warnings.push({ level, title, evidence: ev.slice(0, 220), next });
  };
  add("high", "Asks for money upfront", /(registration|training|uniform|application|processing|starter kit) fee|pay (a|the) fee|send (money|payment) (to|before)/i, "Never pay to get a job. Ask: is there any fee at any stage?");
  add("high", "Crypto / gift cards", /crypto|bitcoin|gift cards?|wire transfer/i, "Real employers do not pay or charge this way. Stop and verify independently.");
  add("high", "Bank / ID before interview", /(bank|account) (details|number).{0,40}(before|to start|for payroll setup)|send (your )?(id|passport|national id).{0,30}before/i, "Do not send bank or ID numbers before a real interview and contract.");
  add("high", "Extreme pay, no experience", /(earn|make) \$?\d{3,}\s?(\/|per )?(day|hour).{0,40}no experience|no experience.{0,40}\$\d{3,}/i, "Pay far above market for no experience is a classic trap. Verify the company first.");
  add("high", "No interview, start now", /no interview|start (today|immediately) without|hired (instantly|immediately)/i, "Ask for a real interview and a written contract first.");
  add("careful", "Fake-remote signal", /remote (worldwide|anywhere).{0,120}(must (live|reside)|residents? only|work permit|in[- ]person onboarding)/is, "It says remote but requires local residence/permit. Confirm you may work from your country.");
  add("careful", "Contact only by chat app", /whatsapp only|only (on|via) whatsapp|telegram only/i, "Common for small local employers too. Ask for a physical address before visiting; never pay upfront.");
  add("low", "Free email contact", /@(gmail|yahoo|hotmail|outlook)\.com/i, "Normal for small shops/schools. Verify by phone/address; this alone is not a scam sign.");
  if (!/(https?:\/\/|www\.)/i.test(t)) warnings.push({ level: "low", title: "No website in posting", evidence: "No website link was found in the text you pasted.", next: "Ask for the business name and address, then check it exists." });

  const risk: Check["risk"] = warnings.some(w => w.level === "high") ? "High risk"
    : warnings.some(w => w.level === "careful") ? "Be careful"
    : warnings.length ? "Unverified" : "No warning signs found";

  // Requirements vs profile. Blank profile field = Unknown, never "not met".
  const mine = `${p.skills} ${p.licences} ${p.languages}`.toLowerCase();
  const toggleFor: Record<string, boolean | null> = {
    "own vehicle / van": p.ownVehicle, "own tools": p.ownTools, "passport": p.passport,
    "laptop + internet": p.internetLaptop, "night shifts": p.nightShifts,
    "weekend work": p.weekends, "on-call": p.onCall, "heavy lifting": p.heavyLifting,
  };
  const matched: string[] = [], missing: string[] = [], unknown: string[] = [];
  for (const [name, re] of REQ) {
    if (!re.test(t)) continue;
    if (name in toggleFor) {
      const v = toggleFor[name];
      if (v === true) matched.push(name); else if (v === false) missing.push(name); else unknown.push(name);
    } else if (!mine.trim()) unknown.push(name);
    else if (mine.includes(name.split(" ")[0].toLowerCase()) || mine.includes(name.toLowerCase())) matched.push(name);
    else missing.push(name);
  }

  // Eligibility sits ABOVE score.
  const reasons: string[] = [];
  let eligibility: Check["eligibility"] = "Looks eligible";
  const hardMissing = missing.filter(m => /licence|vehicle|tools|passport|registration|certificate|qualification/.test(m));
  if (hardMissing.length) { eligibility = "Not eligible"; reasons.push(`Missing mandatory item: ${hardMissing.join(", ")}. Do not list it on your CV unless you hold it.`); }
  const countryGate = find(t, /(must (live|reside) in|residents? of|based in|work permit (for|in)|authorized to work in)/i);
  if (countryGate) {
    if (p.country && !countryGate.toLowerCase().includes(p.country.toLowerCase())) {
      eligibility = eligibility === "Not eligible" ? eligibility : "Check first";
      reasons.push(`Location/permit wording: “${countryGate.slice(0, 160)}” — confirm it includes ${p.country}.`);
    } else if (!p.country) { eligibility = eligibility === "Not eligible" ? eligibility : "Check first"; reasons.push(`Location/permit wording found; add your country in Profile to check it: “${countryGate.slice(0, 160)}”`); }
  }
  if (unknown.length && eligibility === "Looks eligible") { eligibility = "Check first"; reasons.push(`Unknown (not answered in Profile): ${unknown.join(", ")}.`); }
  if (!reasons.length) reasons.push("No hard blocker found in the text. This does not prove the job is genuine.");

  const total = matched.length + missing.length;
  const score = total < 3 ? null : Math.round((matched.length / total) * 100);

  return {
    eligibility, eligibilityReasons: reasons, risk, warnings, matched, missing, unknown, score,
    questions: ["Is there any fee at any stage?", "Can I work from my country, in writing?", "What is the exact pay, hours, and payment method/timing?", "Can we do a real interview and written contract before I send ID or bank details?"],
  };
}

export type Job = {
  id: string; title: string; company: string; stage: "Saved" | "Applied" | "Interview" | "Offer" | "Rejected";
  deadline: string; appliedAt: string; url: string; text: string; check: Check | null; createdAt: number;
};

export function alerts(jobs: Job[], p: Profile, followUpDays: number): string[] {
  const out: string[] = []; const day = 86400000; const now = Date.now();
  for (const j of jobs) {
    if (j.deadline && j.stage === "Saved") {
      const d = Math.ceil((new Date(j.deadline).getTime() - now) / day);
      if (d < 0) out.push(`⏰ ${j.title} deadline passed (${j.deadline}). Check if it is still open before applying.`);
      else if (d <= 7) out.push(`⏰ ${j.title} closes in ${d} day${d === 1 ? "" : "s"} (${j.deadline}).`);
    }
    if (j.stage === "Applied" && j.appliedAt) {
      const d = Math.floor((now - new Date(j.appliedAt).getTime()) / day);
      if (d >= followUpDays) out.push(`✉️ You applied to ${j.title} ${d} days ago with no update. Send a short polite follow-up?`);
    }
  }
  if (p.certName && p.certExpiry) {
    const d = Math.ceil((new Date(p.certExpiry).getTime() - now) / day);
    if (d < 0) out.push(`📄 Your ${p.certName} expired ${-d} days ago. Renew it before applying where it is required.`);
    else if (d <= 60) out.push(`📄 Your ${p.certName} expires in ${d} days (${p.certExpiry}).`);
  }
  // Gap list across saved jobs (cheap, no AI)
  const gaps = new Map<string, number>();
  jobs.forEach(j => j.check?.missing.forEach(m => gaps.set(m, (gaps.get(m) || 0) + 1)));
  gaps.forEach((n, m) => { if (n >= 2) out.push(`🧩 ${n} saved jobs need: ${m}. Add it to your CV only if true.`); });
  return out;
}

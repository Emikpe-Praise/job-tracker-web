import { NextRequest, NextResponse } from "next/server";

// Free legal job sources. No scraping of LinkedIn/Indeed/Glassdoor.
// - Remotive: no key, link back to source required.
// - Arbeitnow: no key.
// - Adzuna: only if ADZUNA_APP_ID/KEY env set (server-only, limited free/test calls).
// Results cached 1h to protect free limits. Keys never leave the server.
export const revalidate = 3600;

type Out = {
  id: string; title: string; company: string; location: string; url: string;
  source: string; text: string; salary?: string; date?: string; type?: string;
};

const strip = (h: string) => (h || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 4000);
const day = (iso?: string) => {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return undefined;
  const diff = Math.floor((Date.now() - d.getTime()) / 86400000);
  return diff <= 0 ? "Today" : diff === 1 ? "Yesterday" : diff < 30 ? `${diff} days ago` : d.toISOString().slice(0, 10);
};

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").slice(0, 80);
  const jobs: Out[] = []; const errors: string[] = [];

  try {
    const r = await fetch(`https://remotive.com/api/remote-jobs?limit=20${q ? `&search=${encodeURIComponent(q)}` : ""}`, { next: { revalidate: 3600 } });
    if (r.ok) {
      const d = await r.json();
      for (const j of d.jobs || []) jobs.push({
        id: `remotive-${j.id}`, title: j.title, company: j.company_name,
        location: j.candidate_required_location || "Remote", url: j.url, source: "Remotive",
        text: strip(j.description), salary: j.salary || undefined,
        date: day(j.publication_date), type: j.job_type ? String(j.job_type).replace(/_/g, " ") : "Remote",
      });
    } else errors.push(`Remotive ${r.status}`);
  } catch { errors.push("Remotive unreachable"); }

  try {
    const r = await fetch("https://www.arbeitnow.com/api/job-board-api", { next: { revalidate: 3600 } });
    if (r.ok) {
      const d = await r.json();
      const list = (d.data || []).filter((j: any) => !q || `${j.title} ${j.company_name} ${(j.tags || []).join(" ")}`.toLowerCase().includes(q.toLowerCase())).slice(0, 20);
      for (const j of list) jobs.push({
        id: `arbeitnow-${j.slug}`, title: j.title, company: j.company_name,
        location: j.remote ? "Remote" : (j.location || ""), url: j.url, source: "Arbeitnow",
        text: strip(j.description), date: day(j.created_at ? new Date(j.created_at * 1000).toISOString() : undefined),
        type: (j.job_types || []).join(", ") || undefined,
      });
    } else errors.push(`Arbeitnow ${r.status}`);
  } catch { errors.push("Arbeitnow unreachable"); }

  const appId = process.env.ADZUNA_APP_ID, appKey = process.env.ADZUNA_APP_KEY;
  if (appId && appKey) {
    try {
      const country = process.env.ADZUNA_COUNTRY || "gb";
      const r = await fetch(`https://api.adzuna.com/v1/api/jobs/${country}/search/1?app_id=${appId}&app_key=${appKey}&results_per_page=20${q ? `&what=${encodeURIComponent(q)}` : ""}`, { next: { revalidate: 3600 } });
      if (r.ok) {
        const d = await r.json();
        for (const j of d.results || []) {
          const salary = j.salary_min
            ? `${j.salary_is_predicted ? "≈ " : ""}${Math.round(j.salary_min).toLocaleString()}${j.salary_max && j.salary_max !== j.salary_min ? `–${Math.round(j.salary_max).toLocaleString()}` : ""} / year`
            : undefined;
          jobs.push({
            id: `adzuna-${j.id}`, title: strip(j.title), company: j.company?.display_name || "",
            location: j.location?.display_name || "", url: j.redirect_url, source: "Adzuna",
            text: strip(j.description), salary, date: day(j.created),
            type: [j.contract_time, j.contract_type].filter(Boolean).join(" · ").replace(/_/g, " ") || undefined,
          });
        }
      } else errors.push(`Adzuna ${r.status} (check key/limit)`);
    } catch { errors.push("Adzuna unreachable"); }
  }

  // De-duplicate the same listing arriving from two sources.
  const seen = new Set<string>();
  const deduped = jobs.filter(j => {
    const k = `${j.title.toLowerCase().trim()}|${(j.company || "").toLowerCase().trim()}`;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });

  return NextResponse.json({
    jobs: deduped, errors, adzunaEnabled: Boolean(appId && appKey),
    note: "Always check eligibility and warning signs before applying. Listings link back to their source.",
  });
}

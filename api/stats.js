import { createClient } from "@supabase/supabase-js";
import { verifySessionToken, readCookie } from "../lib/session.js";

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

function topN(counts, n) {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([label, count]) => ({ label, count }));
}

export default async function handler(req, res) {
  const token = readCookie(req.headers.cookie, "admin_session");
  const valid = await verifySessionToken(token, process.env.SESSION_SECRET);

  if (!valid) {
    res.status(401).json({ error: "No autorizado" });
    return;
  }

  try {
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [totalViewsRes, cvDownloadsRes, recentRes, allVisitorsRes] = await Promise.all([
      supabase.from("pageviews").select("*", { count: "exact", head: true }),
      supabase.from("pageviews").select("*", { count: "exact", head: true }).eq("path", "/cv-download"),
      supabase
        .from("pageviews")
        .select("created_at, path, referrer, visitor_hash, device")
        .gte("created_at", since30d),
      supabase.from("pageviews").select("visitor_hash"),
    ]);

    if (totalViewsRes.error) throw totalViewsRes.error;
    if (cvDownloadsRes.error) throw cvDownloadsRes.error;
    if (recentRes.error) throw recentRes.error;
    if (allVisitorsRes.error) throw allVisitorsRes.error;

    const recentRows = recentRes.data || [];

    const viewsByDay = {};
    const pathCounts = {};
    const referrerCounts = {};
    const deviceCounts = {};

    for (const row of recentRows) {
      const day = row.created_at.slice(0, 10);
      viewsByDay[day] = (viewsByDay[day] || 0) + 1;
      pathCounts[row.path] = (pathCounts[row.path] || 0) + 1;
      if (row.referrer) referrerCounts[row.referrer] = (referrerCounts[row.referrer] || 0) + 1;
      const device = row.device || "desconocido";
      deviceCounts[device] = (deviceCounts[device] || 0) + 1;
    }

    res.status(200).json({
      totalViews: totalViewsRes.count || 0,
      cvDownloads: cvDownloadsRes.count || 0,
      uniqueVisitorsTotal: new Set((allVisitorsRes.data || []).map((r) => r.visitor_hash)).size,
      uniqueVisitors30d: new Set(recentRows.map((r) => r.visitor_hash)).size,
      viewsByDay,
      topPages: topN(pathCounts, 6),
      topReferrers: topN(referrerCounts, 6),
      deviceBreakdown: topN(deviceCounts, 4),
    });
  } catch (err) {
    res.status(500).json({ error: "No se pudieron obtener las estadísticas" });
  }
}

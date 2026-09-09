import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function hashVisitor(ip, userAgent) {
  const salt = process.env.VISITOR_SALT || "portafolios-adrian-mira";
  const data = new TextEncoder().encode(`${ip}|${userAgent}|${salt}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Buffer.from(digest).toString("hex").slice(0, 32);
}

function parseUserAgent(userAgent) {
  const ua = (userAgent || "").toLowerCase();

  let device = "desktop";
  if (/ipad|tablet/.test(ua)) device = "tablet";
  else if (/mobile|android|iphone/.test(ua)) device = "movil";

  let browser = "otro";
  if (ua.includes("edg/")) browser = "edge";
  else if (ua.includes("firefox/")) browser = "firefox";
  else if (ua.includes("chrome/")) browser = "chrome";
  else if (ua.includes("safari/")) browser = "safari";

  return { device, browser };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).end();
    return;
  }

  const { path, referrer } = req.body || {};
  if (typeof path !== "string" || !path.startsWith("/") || path.length > 200) {
    res.status(400).json({ error: "Ruta inválida" });
    return;
  }

  try {
    const forwardedFor = req.headers["x-forwarded-for"];
    const ip = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor || "")
      .split(",")[0]
      .trim();
    const userAgent = req.headers["user-agent"] || "";
    const visitorHash = await hashVisitor(ip, userAgent);
    const { device, browser } = parseUserAgent(userAgent);

    const { error } = await supabase.from("pageviews").insert({
      path: path.slice(0, 200),
      referrer: typeof referrer === "string" ? referrer.slice(0, 300) : null,
      visitor_hash: visitorHash,
      device,
      browser,
    });

    if (error) throw error;
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: "No se pudo registrar la visita" });
  }
}

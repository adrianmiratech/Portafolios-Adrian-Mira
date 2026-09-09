import { verifySessionToken, readCookie } from "./lib/session.js";

export const config = {
  matcher: ["/admin/:path*"],
};

export default async function middleware(request) {
  const token = readCookie(request.headers.get("cookie"), "admin_session");
  const valid = await verifySessionToken(token, process.env.SESSION_SECRET);

  if (!valid) {
    return Response.redirect(new URL("/login.html", request.url), 307);
  }
}

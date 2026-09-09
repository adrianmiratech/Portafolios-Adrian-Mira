import { createSessionToken } from "../lib/session.js";

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Método no permitido" });
    return;
  }

  const expectedUsername = process.env.ADMIN_USERNAME;
  const expectedPassword = process.env.ADMIN_PASSWORD;
  const secret = process.env.SESSION_SECRET;

  if (!expectedUsername || !expectedPassword || !secret) {
    res.status(500).json({ error: "El servidor no tiene configuradas las credenciales de administración" });
    return;
  }

  const username = req.body && typeof req.body.username === "string" ? req.body.username : "";
  const password = req.body && typeof req.body.password === "string" ? req.body.password : "";

  const validUsername = timingSafeEqual(username, expectedUsername);
  const validPassword = timingSafeEqual(password, expectedPassword);

  if (!validUsername || !validPassword) {
    // Pequeño retardo para dificultar ataques de fuerza bruta.
    await new Promise((resolve) => setTimeout(resolve, 500));
    res.status(401).json({ error: "Usuario o contraseña incorrectos" });
    return;
  }

  const token = await createSessionToken(secret);
  res.setHeader(
    "Set-Cookie",
    `admin_session=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`
  );
  res.status(200).json({ ok: true });
}

// Firma y verificación de la cookie de sesión del panel de administración.
// Usa Web Crypto (SubtleCrypto) porque este módulo lo importan tanto el
// middleware de Edge como las funciones serverless de Node, y solo la API
// de Web Crypto está disponible en ambos entornos.

const encoder = new TextEncoder();

async function getKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function toBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function createSessionToken(secret, ttlSeconds = 8 * 60 * 60) {
  const expires = Date.now() + ttlSeconds * 1000;
  const payload = `admin.${expires}`;
  const key = await getKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return `${payload}.${toBase64Url(signature)}`;
}

export async function verifySessionToken(token, secret) {
  if (!token || !secret) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [scope, expiresStr, signatureB64] = parts;
  const expires = Number(expiresStr);
  if (scope !== "admin" || !Number.isFinite(expires) || Date.now() > expires) return false;

  try {
    const key = await getKey(secret);
    const payload = `${scope}.${expiresStr}`;
    return await crypto.subtle.verify("HMAC", key, fromBase64Url(signatureB64), encoder.encode(payload));
  } catch {
    return false;
  }
}

export function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

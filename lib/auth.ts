import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { io } from "next/cache";

const COOKIE = "admin_session";
const DURACION_S = 60 * 60 * 12;

function secret() {
  const s = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD;
  if (!s) throw new Error("Falta configurar la contraseña del panel (.env.local)");
  return s;
}
function sign(v: string) {
  return crypto.createHmac("sha256", secret()).update(v).digest("base64url");
}
function iguales(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function hashPassword(pw: string) {
  const sal = crypto.randomBytes(16).toString("base64url");
  return `scrypt.${sal}.${crypto.scryptSync(pw, sal, 32).toString("base64url")}`;
}
export function hashOk(pw: string, hash: string | null | undefined) {
  if (!hash) return false;
  const [, sal, h] = hash.split(/[.$]/);
  if (!sal || !h) return false;
  return iguales(crypto.scryptSync(pw || "", sal, 32).toString("base64url"), h);
}
export function passwordOk(pw: string) {
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (hash) return hashOk(pw, hash);
  const real = process.env.ADMIN_PASSWORD || "";
  return real.length > 0 && iguales(sign(pw || ""), sign(real));
}

export async function startSession() {
  const exp = String(Math.floor(Date.now() / 1000) + DURACION_S);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: DURACION_S,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  await io();
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return iguales(sig, sign(exp));
}

const COOKIE_ENF = "enf_session";
export async function startSessionEnf() {
  const exp = String(Math.floor(Date.now() / 1000) + DURACION_S);
  (await cookies()).set(COOKIE_ENF, `${exp}.${sign("enf:" + exp)}`, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: DURACION_S,
  });
}
export async function endSessionEnf() {
  (await cookies()).delete(COOKIE_ENF);
}
export async function isEnfermeria() {
  const v = (await cookies()).get(COOKIE_ENF)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  await io();
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return iguales(sig, sign("enf:" + exp));
}

export function ipDe(req: Request) {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] || req.headers.get("x-real-ip") || "local").trim();
}

import { cookies } from "next/headers";
import { clientIp, rateLimit } from "@/lib/auth/guard";
import { demoLogin, isPersona } from "@/lib/auth/demo-login";
import { SESSION_COOKIE, SESSION_HOURS } from "@/lib/auth/session";
import { LIMITS } from "@/lib/security/rate-limit";

// GET /demo/{citizen|sub-registrar|union-land|ac-land|admin} → signed in as that synthetic demo
// account, then sent to its main page. Rate-limited like the login form.
export async function GET(request: Request, ctx: RouteContext<"/demo/[who]">) {
  const { who } = await ctx.params;
  if (!isPersona(who)) return Response.redirect(new URL("/demo", request.url), 303);
  const limited = await rateLimit(`login:${clientIp(request)}`, LIMITS.login.perMinute, 60);
  if (limited) return limited;
  const { token, next } = await demoLogin(who);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return Response.redirect(new URL(next, request.url), 303);
}

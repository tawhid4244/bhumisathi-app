import { currentUser } from "../auth/current";
import { clientIp, rateLimit } from "../auth/guard";
import type { SessionUser } from "../auth/roles";
import { LIMITS } from "../security/rate-limit";

// Every AI route starts here. Anyone may ask Sathi — most villagers have no email, so a login
// wall would lock out the people BhumiSathi is for. Guests only reach public read tools (the
// agent filters tools by user), and are limited per IP (6 a minute, 60 a day) plus a daily cap
// on all guests together, so the free AI quota cannot be drained. Signed-in users keep their own
// budget (15 a minute, 300 a day) and the personal tools (my land, deed reading, applications).
export async function agentGate(
  request: Request,
): Promise<{ user: SessionUser | null; deny?: undefined } | { user?: undefined; deny: Response }> {
  const user = await currentUser();
  const limited = user
    ? ((await rateLimit(`agent:min:${user.id}`, LIMITS.agent.perMinute, 60)) ??
      (await rateLimit(`agent:day:${user.id}`, LIMITS.agent.perDay, 86_400)))
    : ((await rateLimit(`agent:guest:min:${clientIp(request)}`, LIMITS.guest.perMinute, 60)) ??
      (await rateLimit(`agent:guest:day:${clientIp(request)}`, LIMITS.guest.perDay, 86_400)) ??
      (await rateLimit("agent:guest:all", LIMITS.guest.allPerDay, 86_400)));
  if (limited) return { deny: limited };
  return { user };
}

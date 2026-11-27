import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"; // prettier-ignore
import { clientIp, rateLimit } from "@/lib/auth/guard";
import { createMcpServer } from "@/lib/mcp/server";

// /api/mcp — the BhumiSathi MCP server over Streamable HTTP, so remote AI agents (a bank's
// assistant, a sub-registry system) can call the same 11 public read-only land tools as the
// stdio server (npm run mcp) without a local copy. Stateless: a fresh server per request, JSON
// replies (serverless-friendly). No login: only public read tools are offered; every call still
// goes through runTool (validation, audit log). 60 requests a minute per IP.
async function handle(request: Request): Promise<Response> {
  const limited = await rateLimit(`mcp:${clientIp(request)}`, 60, 60);
  if (limited) return limited;
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await createMcpServer().connect(transport);
  return transport.handleRequest(request);
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;

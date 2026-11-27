import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST } from "@/app/api/mcp/route";
import { closeSql, getSql } from "@/lib/sql";
import { seed } from "@/scripts/seed";

// A real MCP client over Streamable HTTP, talking to the route handler directly (its fetch is
// pointed at POST /api/mcp), so the HTTP transport, rate limit and tools are all exercised.

const sql = getSql();
const client = new Client({ name: "http-test", version: "1.0.0" });

beforeAll(async () => {
  await seed(sql);
  const transport = new StreamableHTTPClientTransport(new URL("http://localhost/api/mcp"), {
    fetch: (input, init) => POST(new Request(input as string | URL, init)),
  });
  await client.connect(transport);
});
afterAll(async () => {
  await client.close();
  await closeSql();
});

describe("MCP over Streamable HTTP", () => {
  it("lists the public read-only tools", async () => {
    const names = (await client.listTools()).tools.map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(["jomi_check", "law_search", "seal_verify"]));
    expect(names).not.toContain("register_sale");
  });

  it("runs jomi_check: dag 142 has a court case (red)", async () => {
    const r = await client.callTool({ name: "jomi_check", arguments: { mouza: "Nayapara", dag_no: 142 } }); // prettier-ignore
    const text = (r.content as { text: string }[])[0]!.text;
    expect(JSON.parse(text).verdict).toBe("red");
  });
});

"""Spawn the MZ MCP server over stdio and call its tools (end-to-end MCP test)."""
import asyncio
import json
import sys
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

ROOT = Path(__file__).resolve().parent.parent


async def main():
    params = StdioServerParameters(command=str(ROOT / ".venv/bin/python"), args=[str(ROOT / "mcp/mz_studio_server.py")])
    async with stdio_client(params) as (r, w):
        async with ClientSession(r, w) as s:
            await s.initialize()
            tools = await s.list_tools()
            print("TOOLS:", [t.name for t in tools.tools])
            res = await s.call_tool("plan_video", {"text": "طائرة تحلق فوق الصحراء عند الغروب"})
            plan = json.loads(res.content[0].text)
            print("PLAN:", len(plan["scenes"]), "scenes;", [(sc["camera"], sc["environment"]) for sc in plan["scenes"]])
            res = await s.call_tool("search_models", {"query": "chair"})
            d = json.loads(res.content[0].text)
            print("SEARCH:", {k: (len(v) if isinstance(v, list) else v) for k, v in d["results"].items()})
            res = await s.call_tool("list_projects", {})
            print("PROJECTS:", res.content[0].text[:200])
    print("MCP_TEST_OK")


asyncio.run(main())

"""Headless host for the ahujasid "MCP for Blender" add-on.

The add-on normally runs inside a Blender GUI and processes commands through
bpy.app.timers, which never fire in background / bpy-module mode. This host
imports the add-on module inside a headless `bpy` process, opens the same TCP
socket (default localhost:9876) and drives the add-on's main-thread command
queue from a plain loop, so the official `blender-mcp` MCP server
(uvx blender-mcp) can talk to a Blender with no display.

Usage:  .venv/bin/python mcp/blender_headless_host.py [--port 9876] [--blend file.blend]
"""
import argparse
import importlib.util
import os
import socket
import sys
import threading
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ADDON_PATH = os.path.join(HERE, "vendor", "blender_mcp_addon.py")


def load_addon():
    if not os.path.exists(ADDON_PATH):
        sys.exit(f"Add-on not found at {ADDON_PATH}. Run setup.sh first.")
    spec = importlib.util.spec_from_file_location("blender_mcp_addon", ADDON_PATH)
    mod = importlib.util.module_from_spec(spec)
    sys.modules["blender_mcp_addon"] = mod
    spec.loader.exec_module(mod)
    return mod


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--host", default="localhost")
    ap.add_argument("--port", type=int, default=int(os.environ.get("BLENDER_PORT", 9876)))
    ap.add_argument("--blend", default=None, help="optional .blend to open")
    ap.add_argument("--poll", type=float, default=0.02)
    args = ap.parse_args()

    if args.blend:
        bpy.ops.wm.open_mainfile(filepath=args.blend)

    addon = load_addon()

    srv = addon.BlenderMCPServer(host=args.host, port=args.port)
    # Re-implementation of BlenderMCPServer.start() without the GUI-only
    # background check and without bpy.app.timers.
    srv.running = True
    srv.socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.socket.bind((args.host, args.port))
    srv.socket.listen(5)
    srv.server_thread = threading.Thread(target=srv._server_loop, args=(srv.socket,), daemon=True)
    srv.server_thread.start()
    print(f"MZ headless Blender {bpy.app.version_string} MCP host listening on {args.host}:{args.port}", flush=True)

    try:
        while srv.running:
            srv._drain_command_queue()
            time.sleep(args.poll)
    except KeyboardInterrupt:
        pass
    finally:
        srv.running = False
        try:
            srv.socket.close()
        except Exception:
            pass


if __name__ == "__main__":
    main()

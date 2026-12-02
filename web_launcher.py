#!/usr/bin/env python3
"""
Munajat Motion Creative Studio v2.12 — Desktop Launcher
Starts local web server on port 8038 and opens clean native Windows desktop window.
Includes Motion Creator 2 (Magic Motion Studio Pro v2.12).

WINDOW CLOSE = SERVER CLOSE (hard requirement, Fix 2):
- Standalone (no --no-window): the window is opened with a DEDICATED
  browser profile (--user-data-dir under
  %LOCALAPPDATA%\\MunajatMotionVideoStudio), so the launched Chrome/Edge
  process is a real process that can be waited on instead of handing
  off to the user's already-running browser. This launcher WAITS on
  that process; when the window closes it shuts down its own HTTP
  server and exits, so its console window closes with it.
- --no-window mode (used by run.bat): there is no window to wait on.
  Its lifetime is owned by the desktop launcher (app/desktop/
  desktop_launcher.py kills whatever listens on port 8038 when its
  window closes) or by stop.bat. Ctrl+C also stops it.
"""

import argparse
import os
import sys
import time
import socket
import subprocess
import threading
from http.server import HTTPServer, SimpleHTTPRequestHandler

PORT = 8038
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(BASE_DIR)

_httpd = None


def is_port_open(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


def _profile_dir(browser):
    """Dedicated browser profile dir for this app (NOT the user's own
    Chrome/Edge profile, so the launched browser is a separate process
    that stays alive until its window closes)."""
    base = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
    path = os.path.join(base, "MunajatMotionVideoStudio", browser + "-profile")
    try:
        os.makedirs(path, exist_ok=True)
    except Exception:
        pass
    return path


def run_server():
    """Create the HTTP server and serve forever (in a daemon thread).
    The server object is kept in _httpd so stop_server() can shut it
    down cleanly when the window closes."""
    global _httpd

    class QuietHandler(SimpleHTTPRequestHandler):
        def end_headers(self):
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
            super().end_headers()

        def log_message(self, format, *args):
            pass # Suppress log spam

    _httpd = HTTPServer(("127.0.0.1", PORT), QuietHandler)
    _httpd.serve_forever()


def stop_server():
    """Shut down the HTTP server started by run_server(). Exiting the
    process would stop it anyway (daemon thread); this is the clean
    shutdown used on window close / Ctrl+C."""
    global _httpd
    if _httpd is not None:
        try:
            _httpd.shutdown()
        except Exception:
            pass
        try:
            _httpd.server_close()
        except Exception:
            pass
        _httpd = None


def _try_pywebview(url):
    """Open the window with pywebview. webview.start() blocks until the
    window closes. Returns True if pywebview was available (window
    shown and closed), False if not installed. (pywebview is NOT in
    requirements.txt, so on most PCs this is unavailable — the
    Chrome/Edge dedicated-profile path is the real mechanism.)"""
    try:
        import webview
    except ImportError:
        return False
    print("[Desktop App] Launching via PyWebView native window...")
    webview.create_window(
        "Munajat Motion Creative Studio",
        url,
        width=1440,
        height=940,
        resizable=True
    )
    webview.start()
    return True


def launch_desktop_window(url):
    """Open the studio window and return (mode, browser_proc).

    mode "browser": Edge/Chrome --app with a DEDICATED profile, and
        browser_proc is the Popen object to WAIT on. The process stays
        alive until its window closes (no handoff to the user's
        existing browser instance, because the profile is separate).
    mode "webview": pywebview was used; webview.start() already blocked
        until the window closed, so there is no process to wait on.
    mode "default-browser": no waitable browser and no pywebview; the
        URL was opened in the default browser and the window close
        CANNOT be detected — the caller keeps the server alive and
        says so. This is the only mode where window-close does NOT
        stop the server (use stop.bat or Ctrl+C there).

    Quick-exit guard: if the launched browser process exits within 2
    seconds, it did not show a window (launch failure, not a user
    closing the window that fast) — fall through to the next window
    type instead of treating it as "window closed".
    """
    edge_paths = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"
    ]
    for p in edge_paths:
        if os.path.exists(p):
            profile = _profile_dir("edge")
            print("[Desktop App] Launching via Windows Native Desktop App Window...")
            print(f"[Desktop App] (dedicated Edge profile: {profile})")
            proc = subprocess.Popen([
                p, f"--app={url}", "--window-size=1440,940",
                f"--user-data-dir={profile}", "--no-first-run",
                "--disable-http-cache",
            ])
            time.sleep(2)
            if proc.poll() is None:
                return "browser", proc
            print("[Desktop App] Edge exited at once without showing a "
                  "window; trying the next window type...")

    chrome_paths = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe")
    ]
    for p in chrome_paths:
        if os.path.exists(p):
            profile = _profile_dir("chrome")
            print("[Desktop App] Launching via Chrome App Mode...")
            print(f"[Desktop App] (dedicated Chrome profile: {profile})")
            proc = subprocess.Popen([
                p, f"--app={url}", "--window-size=1440,940",
                f"--user-data-dir={profile}", "--no-first-run",
                "--disable-http-cache",
            ])
            time.sleep(2)
            if proc.poll() is None:
                return "browser", proc
            print("[Desktop App] Chrome exited at once without showing a "
                  "window; trying the next window type...")

    if _try_pywebview(url):
        return "webview", None

    import webbrowser
    webbrowser.open(url)
    return "default-browser", None


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Munajat Motion Creative Studio launcher (port 8038)")
    parser.add_argument("--no-window", action="store_true",
                        help="Start the web server only; do not open a browser window. "
                             "Same as setting MUNAJAT_NO_WINDOW=1. Used by run.bat so the "
                             "Desktop Studio on port 8030 is the single window.")
    args = parser.parse_args()
    # No-window mode: --no-window flag, or env var MUNAJAT_NO_WINDOW=1.
    no_window = args.no_window or os.environ.get("MUNAJAT_NO_WINDOW") == "1"
    print("=" * 70)
    print("  🎨 Munajat Motion Creative Studio v2.0 — Desktop Edition")
    print("  Motion Creator 2 • Magic Motion Studio Pro • Master Prompt Hub")
    print("=" * 70)

    if not is_port_open(PORT):
        print(f"[Desktop App] Starting local web server on port {PORT}...")
        t = threading.Thread(target=run_server, daemon=True)
        t.start()
        time.sleep(0.5)

    url = f"http://localhost:{PORT}/"
    if no_window:
        # No window to wait on: lifetime is owned by the desktop
        # launcher (it kills port 8038 when its window closes) or by
        # stop.bat. Ctrl+C here also stops this server.
        print(f"[Desktop App] No-window mode: server only, no browser window opened.")
        print(f"[Desktop App] Web Creative Studio is reachable at {url}")
        print("[Desktop App] Open it from the Desktop Studio sidebar link 'Web Creative (8038)'.")
        print("[Desktop App] This server stops when the Desktop Studio window closes")
        print("[Desktop App] (the desktop launcher stops port 8038), or run stop.bat.")
        print("\n" + "=" * 70)
        print(f"  ✅ Creative Studio v2.0 is ACTIVE at {url}")
        print("  Keep this window open while using the software.")
        print("  To stop: Press Ctrl + C, run stop.bat, or close the")
        print("  Desktop Studio window (run.bat mode).")
        print("=" * 70 + "\n")
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            print("\nStopping...")
            stop_server()
            sys.exit(0)

    print(f"[Desktop App] Opening studio interface: {url}")
    print("[Desktop App] Closing this window will stop this server.")
    mode, browser_proc = launch_desktop_window(url)

    if mode in ("webview", "browser"):
        if mode == "browser" and browser_proc is not None:
            print("\n" + "=" * 70)
            print(f"  ✅ Creative Studio v2.0 is ACTIVE at {url}")
            print("  Close the studio window to stop this server.")
            print("  (Or run stop.bat, or press Ctrl + C here.)")
            print("=" * 70 + "\n")
            try:
                browser_proc.wait()
            except KeyboardInterrupt:
                print("\n[Desktop App] Interrupted (Ctrl+C).")
        # webview.start() already returned only after the window closed.
        print("\n[Desktop App] Window closed. Stopping web server...")
        stop_server()
        print("[Desktop App] Web server stopped. This window will close.")
        sys.exit(0)

    # Default-browser fallback: the window close cannot be detected.
    print("\n" + "=" * 70)
    print(f"  ✅ Creative Studio v2.0 is ACTIVE at {url}")
    print("  WARNING: no waitable browser window was available, so")
    print("  closing the browser window will NOT stop this server.")
    print("  To stop it, run stop.bat or press Ctrl + C here.")
    print("=" * 70 + "\n")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping...")
        stop_server()
        sys.exit(0)

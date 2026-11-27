"""Serve this demo locally with the same folder URLs used on GitHub Pages."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Timer
import webbrowser


def main():
    root = Path(__file__).resolve().parent
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8765), handler)
    except OSError:
        print("Preview could not start. Close another preview window and try again.")
        return 1
    with server:
        print("RSVP preview: http://127.0.0.1:8765/")
        print("Keep this window open while viewing the website. Press Ctrl+C to stop.")
        Timer(0.5, webbrowser.open, args=("http://127.0.0.1:8765/",)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

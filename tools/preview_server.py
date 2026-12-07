#!/usr/bin/env python3
"""ManjarOS — پیش‌نمایش دسکتاپ رابط کاربری (بدون APK)

سرور ساده‌ای که assets/www را میزبانی می‌کند تا UI با MockAPI در مرورگر تست شود.

اجرا:
    python3 tools/preview_server.py [port]
سپس:  http://localhost:8765
"""
import http.server
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                    "..", "app", "src", "main", "assets", "www")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=os.path.abspath(ROOT), **kwargs)

    def end_headers(self):
        # کش را غیرفعال کن تا توسعه راحت باشد
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    server = http.server.ThreadingHTTPServer(("0.0.0.0", port), Handler)
    print(f"ManjarOS preview: http://localhost:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

# Lokalni pregled sajta: python serve.py  ->  http://localhost:8080
# Kao Netlify: postojeći fajlovi se serviraju normalno, a sve ostalo (npr. /parfem/...) vraća index.html.
import http.server, os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        path = self.translate_path(self.path)
        if not os.path.exists(path):
            self.path = "/index.html"
        return super().send_head()


http.server.ThreadingHTTPServer(("", PORT), Handler).serve_forever()

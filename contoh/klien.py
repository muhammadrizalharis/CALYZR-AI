"""Bertanya lewat API dari Python, tanpa pustaka tambahan.

    python contoh/klien.py ani "Ubah 5 mil ke km"

Kata sandi ditanyakan saat dijalankan. Alamat lain bisa diisi lewat variabel ALAMAT.
"""
import getpass
import json
import os
import sys
from collections.abc import Iterator
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener


class Klien:
    def __init__(self, pengguna: str, alamat: str = os.environ.get("ALAMAT", "http://localhost:8000")):
        self.alamat = alamat.rstrip("/")
        # Sesi disimpan di cookie, sama seperti peramban.
        self._buka = build_opener(HTTPCookieProcessor(CookieJar())).open
        sandi = getpass.getpass("Kata sandi: ") if sys.stdin.isatty() else input()
        self.kirim("/auth/login", username=pengguna, password=sandi)

    def kirim(self, jalur: str, **isi):
        kepala = {"Content-Type": "application/json", "X-Requested-With": "calyzr"}
        permintaan = Request(f"{self.alamat}/api{jalur}", json.dumps(isi).encode(), kepala)
        try:
            return self._buka(permintaan, timeout=60)
        except HTTPError as galat:
            sys.exit(json.load(galat)["detail"])

    def tanya(self, pertanyaan: str, model: str = "bawaan/serbaguna") -> Iterator[str]:
        """Hasilkan potongan jawaban begitu tiba."""
        percakapan = json.load(self.kirim("/chats"))["id"]
        jawaban = self.kirim(f"/chats/{percakapan}/messages", text=pertanyaan, model=model, use_notes=True)
        for baris in jawaban:
            if baris.startswith(b"data: "):
                kejadian = json.loads(baris.removeprefix(b"data: "))
                yield kejadian.get("text") or kejadian.get("error") or ""


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    for potongan in Klien(sys.argv[1]).tanya(sys.argv[2]):
        print(potongan, end="", flush=True)
    print()

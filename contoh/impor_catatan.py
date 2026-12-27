"""Masukkan semua berkas .txt dan .md di sebuah folder menjadi catatan. Berkas yang panjang dibagi beberapa bagian.

    python contoh/impor_catatan.py ani catatan-lama/
"""
import sys
import textwrap
from pathlib import Path

from klien import Klien

PANJANG = 20_000  # batas huruf satu catatan, lihat docs/PENGATURAN.md


def bagian(isi: str) -> list[str]:
    """Bagi di batas paragraf. Paragraf yang terlalu panjang dibagi di batas kata."""
    hasil = [""]
    for paragraf in isi.split("\n\n"):
        potongan = [paragraf] if len(paragraf) <= PANJANG else textwrap.wrap(paragraf, PANJANG)
        for teks in potongan:
            if len(hasil[-1]) + len(teks) + 2 > PANJANG:
                hasil.append("")
            hasil[-1] += ("\n\n" if hasil[-1] else "") + teks
    return [b for b in hasil if b.strip()]


def main() -> None:
    if len(sys.argv) != 3 or not Path(sys.argv[2]).is_dir():
        sys.exit(__doc__)
    berkas = sorted(b for b in Path(sys.argv[2]).rglob("*") if b.suffix in {".txt", ".md"})
    klien = Klien(sys.argv[1])
    for b in berkas:
        semua = bagian(b.read_text(encoding="utf-8"))
        for nomor, isi in enumerate(semua, 1):
            judul = b.stem if len(semua) == 1 else f"{b.stem} ({nomor}/{len(semua)})"
            klien.kirim("/notes", title=judul[-120:], body=isi)
        print(f"{b}: {len(semua)} catatan")


if __name__ == "__main__":
    main()

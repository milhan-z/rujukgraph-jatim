"""Koneksi Neo4j dan pengaman kueri baca-saja."""
import os, re
from pathlib import Path
from neo4j import GraphDatabase, Query, READ_ACCESS

env = Path(__file__).parent.parent / ".env"
if env.exists():
    for baris in env.read_text(encoding="utf-8").splitlines():
        if "=" in baris and not baris.startswith("#"):
            k, v = baris.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())

_driver = None
def driver():
    global _driver
    if _driver is None:
        _driver = GraphDatabase.driver(os.getenv("NEO4J_URI", "bolt://localhost:7687"),
                                       auth=(os.getenv("NEO4J_USER", "neo4j"), os.getenv("NEO4J_PASSWORD", "")),
                                       notifications_min_severity="OFF")  # peringatan planner tidak dikirim, respons lebih ringan
    return _driver

def rapi(v):
    if isinstance(v, (list, tuple)): return [rapi(x) for x in v if x is not None]
    if isinstance(v, dict): return {k: rapi(x) for k, x in v.items()}
    if hasattr(v, "iso_format"): return v.iso_format()
    if hasattr(v, "labels") or hasattr(v, "type"): return rapi(dict(v))      # node atau relasi
    if isinstance(v, float) and v.is_integer(): return int(v)
    return v if isinstance(v, (int, float, str, bool, type(None))) else str(v)

def q(cypher, param=None, batas=5000, detik=20):
    with driver().session(database=os.getenv("NEO4J_DATABASE") or None, default_access_mode=READ_ACCESS) as s:
        hasil = s.run(Query(cypher, timeout=detik), param or {})
        return [rapi(r.data()) for r in hasil.fetch(batas)]

TULIS = re.compile(r"\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|FOREACH|LOAD\s+CSV|ALTER|GRANT|DENY|REVOKE|START|STOP|TERMINATE|USE)\b"
                   r"|\bCALL\s+(apoc|dbms|db\.)|\bgds\.\S*(write|mutate|drop|project)|\bIN\s+TRANSACTIONS\b", re.I)

def periksa_baca(cypher):
    """Menolak kueri yang menulis. Komentar dan isi string diabaikan saat memeriksa."""
    bersih = re.sub(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|//[^\n]*|/\*.*?\*/", " ", cypher, flags=re.S)
    m = TULIS.search(bersih)
    if m:
        raise ValueError(f"Kueri ditolak: '{m.group(0).strip()}' bisa mengubah data. Halaman ini hanya untuk kueri baca.")
    if ";" in bersih.strip().rstrip(";"):
        raise ValueError("Jalankan satu kueri saja dalam satu waktu.")

def q_pengguna(cypher, param):
    periksa_baca(cypher)
    teks = cypher.strip().rstrip(";")
    with driver().session(database=os.getenv("NEO4J_DATABASE") or None, default_access_mode=READ_ACCESS) as s:
        if s.run("EXPLAIN " + teks, param).consume().query_type != "r":
            raise ValueError("Kueri ditolak: Neo4j menilai kueri ini bukan kueri baca.")
    return q(teks, param, batas=500, detik=10)

"""Menghitung centrality dan komunitas, lalu menyimpannya sebagai properti node Faskes.

Urutan metode: Neo4j Graph Data Science (GDS) kalau plugin terpasang, kalau tidak NetworkX.
Properti hasil: antara_berjenjang, antara_kompetensi (betweenness), masuk_berjenjang,
masuk_kompetensi (degree masuk berbobot), komunitas (Louvain, jaringan berjenjang).
"""
import sys
import networkx as nx
from muat_neo4j import koneksi

SKEMA = ("berjenjang", "kompetensi")

def dengan_gds(q):
    q("RETURN gds.version() AS v")
    for s in SKEMA:
        g = "jaringan_" + s
        q("CALL gds.graph.drop($g, false) YIELD graphName RETURN graphName", {"g": g})
        q("MATCH (a:Faskes)-[m:MERUJUK_KE {skema: $s}]->(b:Faskes) "
          "RETURN gds.graph.project($g, a, b, {relationshipProperties: {jumlah: toFloat(m.jumlah)}}) AS graf", {"g": g, "s": s})
        q("MATCH (n:Faskes) SET n.antara_%s = 0.0, n.masuk_%s = 0" % (s, s))
        q("CALL gds.betweenness.stream($g) YIELD nodeId, score WITH gds.util.asNode(nodeId) AS n, score SET n.antara_%s = round(score, 1)" % s, {"g": g})
        q("CALL gds.degree.stream($g, {orientation: 'REVERSE', relationshipWeightProperty: 'jumlah'}) YIELD nodeId, score "
          "WITH gds.util.asNode(nodeId) AS n, score SET n.masuk_%s = toInteger(score)" % s, {"g": g})
    q("CALL gds.louvain.stream('jaringan_berjenjang', {relationshipWeightProperty: 'jumlah'}) YIELD nodeId, communityId "
      "WITH gds.util.asNode(nodeId) AS n, communityId SET n.komunitas = communityId")

def dengan_networkx(q):
    kode = [r["k"] for r in q("MATCH (n:Faskes) RETURN n.kode AS k")]
    hasil = {k: {} for k in kode}
    for s in SKEMA:
        G = nx.DiGraph(); G.add_nodes_from(kode)
        for r in q("MATCH (a:Faskes)-[m:MERUJUK_KE {skema: $s}]->(b:Faskes) RETURN a.kode AS a, b.kode AS b, m.jumlah AS j", {"s": s}):
            G.add_edge(r["a"], r["b"], jumlah=r["j"])
        for k, v in nx.betweenness_centrality(G, normalized=False).items(): hasil[k]["antara_" + s] = round(v, 1)
        for k, v in G.in_degree(weight="jumlah"): hasil[k]["masuk_" + s] = int(v)
        if s == "berjenjang":
            U = nx.Graph()
            for a, b, d in G.edges(data=True):
                U.add_edge(a, b, jumlah=d["jumlah"] + (U[a][b]["jumlah"] if U.has_edge(a, b) else 0))
            for i, c in enumerate(nx.community.louvain_communities(U, weight="jumlah", seed=9)):
                for k in c: hasil[k]["komunitas"] = i
    rows = [dict(kode=k, p=v) for k, v in hasil.items()]
    q("UNWIND $rows AS r MATCH (n:Faskes {kode: r.kode}) SET n += r.p", {"rows": rows})

if __name__ == "__main__":
    driver, db = koneksi()
    q = lambda c, p=None: [r.data() for r in driver.execute_query(c, p or {}, database_=db).records]
    try:
        dengan_gds(q); print("Selesai dengan GDS.")
    except Exception as e:
        print("GDS tidak dipakai:", str(e).splitlines()[0][:160]); dengan_networkx(q); print("Selesai dengan NetworkX.")
    driver.close()

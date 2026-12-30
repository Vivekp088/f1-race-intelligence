from pathlib import Path
import json, struct, numpy as np
from scipy.spatial.transform import Rotation
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components

b = Path("site/assets/evolution/formula.glb").read_bytes()
l = struct.unpack("<I", b[12:16])[0]
g = json.loads(b[20 : 20 + l])


def att(j):
    a = g["accessors"][j]
    v = g["bufferViews"][a["bufferView"]]
    i = l + 28 + v["byteOffset"] + a.get("byteOffset", 0)
    if a["type"] == "SCALAR":
        return np.frombuffer(b, np.uint16, a["count"], i).astype(np.int32).reshape((-1, 3))
    return np.ndarray((a["count"], 3), np.int16, b, i, (v["byteStride"], 2)).astype(float) / 32767


def walk(k, M):
    n = g["nodes"][k]
    A = np.eye(4)
    A[:3, :3] = Rotation.from_quat(n.get("rotation", [0, 0, 0, 1])).as_matrix() @ np.diag(n.get("scale", [1] * 3))
    A[:3, 3] = n.get("translation", [0] * 3)
    A = M @ A
    for j in n.get("children", []):
        yield from walk(j, A)
    if "mesh" not in n:
        return
    for i, p in enumerate(g["meshes"][n["mesh"]]["primitives"]):
        v = att(p["attributes"]["POSITION"]) @ A[:3, :3].T + A[:3, 3]
        f = att(p["indices"])
        a, c = np.unique(v.round(4), axis=0, return_inverse=True)
        e = c.ravel()[f]
        N = len(a)
        graph = csr_matrix((np.ones(3 * len(e)), (e.flatten(), np.roll(e, -1, axis=1).flatten())), shape=(N, N))
        _, group = connected_components(graph, directed=False)
        ids = group[e[:, 0]]
        parts = sorted([(int(z), int(n)) for z, n in enumerate(np.bincount(ids)) if n], key=lambda t: -t[1])
        yield (k, i, v, f, ids, parts)


def data():
    a = np.eye(4)
    a[:3, :3] = Rotation.from_euler("y", -90, degrees=True).as_matrix()
    return walk(g["scenes"][g["scene"]]["nodes"][0], a)


# Stable IDs refer to the connected surfaces of the credited, normalized LC25.
# Split only at existing mesh boundaries. Keep each triangle's vertex order.
def classify(i, z, s):
    def side(key):
        return key + ("-l" if s > 0 else "-r")

    def corner(key, axle):
        return side(key) + axle

    if i == 0:
        if z <= 1:
            return "nose"
        if z == 2:
            return "body"
        if z <= 6:
            return side("mirror")
        if z == 7:
            return "fin"
        return side("rear-tip")
    if i == 1:
        if z == 0:
            return "front-main"
        if z <= 4:
            return "front-lower"
        if z <= 6:
            return "front-upper"
        if z <= 8:
            return side("front-tip")
        if z in (9, 10, 11, 23, 24, 25, 26):
            return "floor"
        if z <= 17:
            return side("fence")
        if z <= 22:
            return "halo"
        if z == 27:
            return "pylon"
        if z == 28:
            return "rear-main"
        return side("rear-tip")
    if i == 2:
        if z == 0:
            return "nose"
        if z <= 4:
            return side("front-tip")
        if z <= 6:
            return "cell"
        if z <= 10:
            return "body"
        return side("rear-tip")
    if i == 3:
        if z <= 5:
            return "front-main"
        if z <= 20:
            return side("front-tip") if z in (10, 11, 20) else "front-lower"
        if z in (21, 22, 38, 39, 40, 51, 60, 61):
            return "cell"
        if z == 23 or z in (41, 42, 69, 70):
            return "floor"
        if z in (24, 25, 26, 27):
            return corner("upright", "f")
        if z in (28, 29, 34, 35):
            return corner("steer", "f")
        if z in (30, 31):
            return corner("upper", "f")
        if z in (32, 33):
            return corner("rod", "f")
        if z in (36, 37):
            return corner("lower", "f")
        if z <= 48:
            return side("fence")
        if z == 49:
            return "seat"
        if z == 50:
            return "halo"
        if z <= 57:
            return side("mirror")
        if z in (58, 59):
            return side("sill")
        if z == 62:
            return "roof"
        if z <= 66:
            return "body"
        if z in (67, 68, 86, 87):
            return corner("lower", "r")
        if z in (71, 72, 73, 74, 84, 85):
            return corner("upper", "r")
        if z in (75, 76, 79, 80):
            return corner("upright", "r")
        if z in (77, 78):
            return corner("rod", "r")
        if z in (81, 92):
            return "pylon"
        if z in (82, 83):
            return corner("shaft", "r")
        if z in (88, 89):
            return corner("steer", "r")
        if z <= 91:
            return side("rear-tip")
        return "beam"
    if i == 4:
        return "headrest" if z == 6 else "seat"
    if i == 5:
        return "lamp"
    if i == 6:
        return "tailpipe"
    return side("mirror")


def write():
    from hashlib import sha256
    from itertools import groupby

    assert sha256(b).hexdigest() == "6511eb5f1d9883d369135a90db9c11194d9d3a2df3f6a70a3dba12cf019766e2"
    out = {}
    for k, i, v, f, ids, parts in data():
        if k != 32:
            continue
        names = {z: classify(i, z, np.mean(v[f[ids == z], 2])) for z, _ in parts}
        key = g["materials"][g["meshes"][g["nodes"][k]["mesh"]]["primitives"][i]["material"]]["name"]
        runs = [[name, len(list(gr))] for name, gr in groupby(names[j] for j in ids)]
        assert sum(t for _, t in runs) == len(f)
        out[key] = runs
    p = Path("site/assets/evolution/surfaces.mjs")
    p.write_text(
        "// Generated by tools/illustration/exterior.py from formula.glb. Names and triangle counts.\nexport const surfaces = "
        + json.dumps(out, separators=(",", ":"))
        + ";\n"
    )
    print(
        len(out),
        "materials",
        sum(len(a) for a in out.values()),
        "spans",
        len({k for a in out.values() for k, _ in a}),
        "named exterior groups",
    )


if __name__ == "__main__":
    write()

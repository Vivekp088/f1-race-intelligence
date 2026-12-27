"""Prepare Redgrund's AMR23 for the component viewer. See docs/atlas.md."""
from collections import defaultdict
import hashlib
from pathlib import Path
import sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def prepare(source, output):
    if hashlib.sha256(source.read_bytes()).hexdigest() != "cf867aad71b34ca1c774d3215867ed5453a893eef9eb5f11a3372ba43d384289":
        raise ValueError("Unexpected AMR23 source")
    raw = np.fromfile(source, dtype=[("n", "3<f4"), ("p", "(3,3)<f4"), ("a", "<u2")], offset=84)
    v, ix = np.unique(np.round(raw["p"].reshape(-1, 3), 5), axis=0, return_inverse=True)
    faces = ix.reshape(-1, 3)
    matrix = coo_matrix((np.ones(ix.size), (faces.ravel(), faces[:, [1, 2, 0]].ravel())), shape=(len(v), len(v)))
    count, labels = connected_components(matrix, directed=False)
    if count != 127:
        raise ValueError("Unexpected island count")
    # Give each island a stable ID ordered by its smallest coordinate.
    _, order = np.unique(labels, return_index=True)
    labels = np.argsort(np.argsort(order))[labels[faces[:, 0]]]
    groups = defaultdict(list)
    for i in range(count):
        piece = faces[labels == i]
        x, y, z = v[piece].mean((0, 1))
        side = "L" if x > 0 else "R"
        if i in (0, 1, 119, 120):
            name = "WHEEL_" + side + ("F" if y < 0 else "R")
        elif i == 6:
            name = "Bodywork"
        elif i == 48:
            name = "Halo"
        elif i in (7, 110, 111, 19, 112, 25, 3, 126):
            name = "Duct_" + side
        elif i in (109, 14, 33, 101, 113, 30):
            name = "Mirrors"
        elif i in (58, 56, 68, 65, 72, 71, 64, 67, 66, 69, 70, 63):
            name = "Sensors"
        elif i == 15:
            name = "Rear wing"
        elif y < -1.62:
            name = "Front wing"
        elif y > 1.14:
            name = "Beam wing"
        elif i in (62, 60):
            name = "Outlet"
        elif z > .44:
            name = "Cooling outlets"
        elif -.96 < y < -.1:
            name = "Floor vanes"
        else:
            name = "Suspension_" + side
        groups[name].append(piece)
    output.mkdir(exist_ok=True)
    # Align the midpoint between axles with the origin, in viewer coordinates.
    coords = np.column_stack((v[:, 0], v[:, 2], -(v[:, 1]+.1645))) * 1.512
    for name, parts in groups.items():
        ids, index = np.unique(np.concatenate(parts), return_inverse=True)
        xyz = coords[ids]
        if name.startswith("WHEEL_") and name.endswith("F"):
            xyz[:, 0] -= .017*1.512
        xyz.astype("<f4").tofile(output / (name + ".xyz"))
        index.astype("<u4").tofile(output / (name + ".idx"))


if __name__ == "__main__":
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))

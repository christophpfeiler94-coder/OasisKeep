"""Receive rest coordinates and triangle indices. Return one seam
remap shared by every pose. Requires NumPy and xatlas 0.0.11.
"""
import sys
import numpy as np
import xatlas

stream = sys.stdin.buffer
n, k = np.frombuffer(stream.read(8), dtype='<u4')
positions = np.frombuffer(stream.read(12*n), dtype='<f4').reshape(n, 3)
triangles = np.frombuffer(stream.read(4*k), dtype='<u4').reshape(-1, 3)
# The caller checks that the joint assignments also agree at each seam.
welded, original, group = np.unique(positions, axis=0, return_index=True, return_inverse=True)
atlas = xatlas.Atlas()
# Sphere inversion is conformal. Give faces and headwear more texels
# than boots while keeping the local scales in U and V matched. This
# proxy is used only to cut charts. No position in the GLB is modified.
centre = np.array([0, 5.4, 0], np.float32)
delta = welded - centre
weight = (centre[1] ** 2 / (delta * delta).sum(axis=1)).astype(np.float32)
proxy = delta * weight[:, None] + centre
proxy[:, 1] *= -1
atlas.add_mesh(proxy, group.reshape(-1)[triangles].astype(np.uint32))
charts, pack = xatlas.ChartOptions(), xatlas.PackOptions()
charts.max_iterations = 3
charts.max_cost = 1.25
pack.padding = 6
pack.resolution = 2048
atlas.generate(charts, pack)
order, indices, uv = atlas[0]
if atlas.atlas_count != 1 or not np.array_equal(positions[triangles], welded[order[indices]]):
    raise ValueError('The new UVs must keep every triangle and its winding')
if not np.isfinite(uv).all() or uv.min() < 0 or uv.max() > 1:
    raise ValueError('Unreadable charts')
print(len(welded), 'welded vertices and', atlas.chart_count, 'charts', file=sys.stderr)
out = sys.stdout.buffer
out.write(np.array([len(order)], dtype='<u4').tobytes())
out.write(original[order].astype('<u4').tobytes())
out.write(indices.astype('<u4').tobytes())
out.write(uv.astype('<f4').tobytes())

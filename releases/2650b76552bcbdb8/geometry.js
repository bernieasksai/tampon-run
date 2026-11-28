export const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

// First intersection of a tracer's swept segment with a target's hit box.
export function hitTime(x, y, dx, dy, target, hw, hh) {
  const left = target.x - hw, right = target.x + hw;
  const top = target.y - hh, bottom = target.y + hh;
  if ((!dx && (x < left || x > right)) || (!dy && (y < top || y > bottom))) return Infinity;
  const tx1 = dx ? (left - x) / dx : -Infinity, tx2 = dx ? (right - x) / dx : Infinity;
  const ty1 = dy ? (top - y) / dy : -Infinity, ty2 = dy ? (bottom - y) / dy : Infinity;
  const near = Math.max(0, Math.min(tx1, tx2), Math.min(ty1, ty2));
  const far = Math.min(1, Math.max(tx1, tx2), Math.max(ty1, ty2));
  return near <= far ? near : Infinity;
}

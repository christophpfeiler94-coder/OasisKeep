// A street can run beneath an aqueduct. A tile holds one building, so the aqueduct carries the paving under it as a flag (`paved`), as a
// canal carries its bridge. Whatever asks for a street asks here.
export const isRoad = b => !!b && (b.type === 'road' || !!b.paved);
// The one of the two that lies there already when the other is laid across it, or null. owner -1: whoever's it is.
export function crossed(b, type, owner) {
  if (!b || owner >= 0 && b.owner !== owner) return null;
  return type === 'aqueduct' && b.type === 'road' || type === 'road' && b.type === 'aqueduct' && !b.paved ? b : null;
}

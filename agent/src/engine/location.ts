/**
 * Location guard. The demo quietly padded "restaurants in Ibadan" with Lagos
 * and Abuja results. The engine never widens the area: results outside the
 * requested place are dropped and reported.
 *
 * "Lekki, Lagos" means Lekki: the first part is the place that must match.
 * This is a text check. Once real Places data is in, also check the
 * coordinates against the area's bounds.
 */
import type { Candidate } from "../tools/schemas";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

export function isInLocation(c: Candidate, location: string): boolean {
  const place = norm(location.split(",")[0] ?? location);
  if (!place) return false;
  if (norm(c.city) === place) return true;
  return ` ${norm(c.address ?? "")} `.includes(` ${place} `);
}

'use server';

import { resolvePlace, type PlaceResult } from '@/lib/places';

/** Server action used by chart links to turn ?place= into coordinates. */
export async function resolvePlaceAction(query: string): Promise<PlaceResult> {
  return resolvePlace(String(query).slice(0, 120));
}

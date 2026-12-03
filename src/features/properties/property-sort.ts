import type { PropertyCount } from "@carbon-lattice/core";
import { oneOf, preference } from "../settings/preference";
import { byName } from "../vault/by-name";
import { TAG_SORTS, type TagSort } from "../tags/tag-sort";

/** How the properties are ordered: the same orders as the tags. */
export type PropertySort = TagSort;

/** The order of the properties: A to Z until another is picked. */
export const propertySortPreference = preference<PropertySort>(
  "carbon.properties.sort",
  "name-asc",
  oneOf(TAG_SORTS),
);

/**
 * The properties in the order of `sort`: by name, A to Z or Z to A, or by
 * the number of notes, the most or the fewest first, those of the same
 * number A to Z.
 */
export function sortProperties(
  properties: readonly PropertyCount[],
  sort: PropertySort,
): PropertyCount[] {
  return [...properties].sort((a, b) => {
    if (sort === "name-asc") return byName.compare(a.key, b.key);
    if (sort === "name-desc") return byName.compare(b.key, a.key);
    const count = sort === "count-desc" ? b.count - a.count : a.count - b.count;
    return count || byName.compare(a.key, b.key);
  });
}

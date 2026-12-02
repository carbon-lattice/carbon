import { SortMenu } from "../../ui/SortMenu";
import { SORT_BY, type SortOption } from "../../ui/sort-option";
import { propertySortPreference, type PropertySort } from "./property-sort";

/** The orders of the properties, in pairs, as those of the tags. */
const OPTIONS: readonly SortOption<PropertySort>[] = [
  {
    value: "name-asc",
    label: "tree.sortNameAsc",
    by: SORT_BY.name,
    first: true,
  },
  {
    value: "name-desc",
    label: "tree.sortNameDesc",
    by: SORT_BY.name,
    first: false,
  },
  {
    value: "count-desc",
    label: "tags.sortCountDesc",
    by: SORT_BY.count,
    first: true,
  },
  {
    value: "count-asc",
    label: "tags.sortCountAsc",
    by: SORT_BY.count,
    first: false,
  },
];

/**
 * The sort button of the properties (`propertySortPreference`): by name, or by the
 * number of their notes, each either way.
 */
export function PropertySortMenu() {
  const sort = propertySortPreference.use();
  return (
    <SortMenu
      value={sort}
      options={OPTIONS}
      onChange={(value) => propertySortPreference.set(value)}
    />
  );
}

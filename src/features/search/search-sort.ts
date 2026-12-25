import type { SearchSort } from "@carbon-lattice/core";
import { SORT_BY, type SortOption } from "../../ui/sort-option";
import { oneOf, preference } from "../settings/preference";

/** The orders of the notes found, as the sort menu lists them. */
export const SEARCH_SORTS: readonly SortOption<SearchSort>[] = [
  {
    value: "relevance",
    label: "search.sortRelevance",
    by: SORT_BY.relevance,
    first: true,
  },
  {
    value: "modified-desc",
    label: "tree.sortModifiedDesc",
    by: SORT_BY.modified,
    first: true,
  },
  {
    value: "modified-asc",
    label: "tree.sortModifiedAsc",
    by: SORT_BY.modified,
    first: false,
  },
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
];

/** The best match first, until another order is picked. */
export const searchSortPreference = preference<SearchSort>(
  "carbon.search.sort",
  "relevance",
  oneOf(SEARCH_SORTS.map((sort) => sort.value)),
);

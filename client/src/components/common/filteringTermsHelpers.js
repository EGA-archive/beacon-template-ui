import { COMMON_MESSAGES } from "../common/CommonMessage";

/**
 * Utility functions for working with filtering terms.
 * - assignDefaultScopesToTerms: sets a default scope for each term.
 * - searchFilteringTerms: finds terms that contain every word typed.
 * - handleFilterSelection: adds a term IF it's not a duplicate.
 * - getDisplayLabelAndScope: returns label/scope info for display.
 */
// Set default scope for each term
export function assignDefaultScopesToTerms(
  terms,
  defaultScope,
  scopeAlias = {}
) {
  if (!terms?.length || !defaultScope) return {};
  const normalized = scopeAlias[defaultScope] || defaultScope,
    defaults = {};
  terms.forEach((term) => {
    const match = term.scopes?.find(
      (s) => s.toLowerCase() === normalized.toLowerCase()
    );
    defaults[term.id] = match || term.scopes?.[0];
  });
  return defaults;
}

// How scope names are shown to the user (Filtering Terms table and search)
export const SCOPE_DISPLAY_NAMES = {
  individuals: "individuals",
  individual: "individual",
  biosamples: "biosample",
  analyses: "analysis",
  cohorts: "cohort",
  datasets: "dataset",
  g_variants: "Genomic Variation",
  genomicVariations: "Genomic Variation",
  genomicVariation: "Genomic Variation",
};

/**
 * Searches filtering terms (case-insensitive).
 *
 * A term matches when every word typed is contained in its id or label,
 * and, with includeTypeAndScopes, also in its type or one of its scopes
 * (raw name or display name). These are the columns the Filtering Terms
 * table highlights.
 *
 * Results keep their original order, except that terms whose id or label
 * equals the search come first, then those whose id or label starts with it.
 */
export function searchFilteringTerms(
  terms,
  searchInput,
  { includeTypeAndScopes = false } = {}
) {
  const query = searchInput?.trim().toLowerCase() ?? "";
  if (!terms?.length || !query) return [];

  const words = query.split(/\s+/);

  const searchableTexts = (term) => {
    const texts = [term.id, term.label];

    if (includeTypeAndScopes) {
      texts.push(term.type);
      (term.scopes || []).forEach((scope) => {
        texts.push(scope, SCOPE_DISPLAY_NAMES[scope]);
      });
    }

    return texts.filter(Boolean).map((text) => String(text).toLowerCase());
  };

  // 0: id or label equals the search, 1: starts with it, 2: contains it
  const rank = (term) => {
    const idAndLabel = [term.id, term.label]
      .filter(Boolean)
      .map((text) => String(text).toLowerCase());

    if (idAndLabel.some((text) => text === query)) return 0;
    if (idAndLabel.some((text) => text.startsWith(query))) return 1;
    return 2;
  };

  return terms
    .filter((term) => {
      const texts = searchableTexts(term);
      return words.every((word) => texts.some((text) => text.includes(word)));
    })
    .map((term, index) => ({ term, index, rank: rank(term) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ term }) => term);
}

// Add term if not duplicate
export function handleFilterSelection({
  item,
  prevFilters,
  setMessage,
  onSuccess = () => {},
}) {
  if (prevFilters.some((f) => f.id === item.id && f.scope === item.scope)) {
    setMessage(COMMON_MESSAGES.doubleFilter);
    setTimeout(() => setMessage(null), 3000);
    return prevFilters;
  }
  onSuccess();
  return [...prevFilters, item];
}

// Get display label, selected scope, and selection state
export function getDisplayLabelAndScope(term, selectedEntryType) {
  const scopes = term.scopes || [],
    aliasMap = {
      individuals: "individual",
      biosamples: "biosample",
      cohorts: "cohort",
      datasets: "dataset",
      runs: "run",
      analyses: "analysis",
      g_variants: "genomic_variant",
    };
  const type =
    aliasMap[selectedEntryType?.toLowerCase()] ||
    selectedEntryType?.toLowerCase() ||
    "";
  if (!scopes.length)
    return {
      displayLabel: term.label,
      selectedScope: null,
      allScopes: [],
      needsSelection: false,
    };
  if (scopes.length === 1)
    return {
      displayLabel: term.label,
      selectedScope: scopes[0],
      allScopes: scopes,
      needsSelection: false,
    };
  return {
    displayLabel: term.label,
    selectedScope: scopes.find((s) => s.toLowerCase() === type) || scopes[0],
    allScopes: scopes,
    needsSelection: true,
  };
}

/**
 * Pure helpers for adding and editing alphanumeric filters.
 *
 * They have no imports so they can be unit tested on their own.
 * - formatAlphanumericInput: turns the dropdown operator + typed value
 *   into what is sent to the backend and shown on the chip.
 * - buildAlphanumericEditFilter: builds the extraFilter that reopens the
 *   value input for an applied filter, prefilled with its current values.
 * - isDuplicateAlphanumericFilter: checks whether the same filter is applied.
 * - saveAlphanumericFilter: replaces the filter being edited, or adds a new one.
 * - isBlockedByPendingValue: checks whether an open value input must be
 *   completed before another filter can be picked.
 */

// How each dropdown operator is shown on a chip, when it differs from itself
const OPERATOR_DISPLAY = {
  "!": "is not",
  LIKE: "contains",
  "!LIKE": "does not contain",
};

// The reverse: how a chip's operator maps back to the dropdown value
const OPERATOR_FROM_DISPLAY = Object.fromEntries(
  Object.entries(OPERATOR_DISPLAY).map(([operator, display]) => [
    display,
    operator,
  ])
);

/**
 * "contains" and "does not contain" are sent as = and ! with the value
 * wrapped in % (unless the user already typed a %).
 */
export function formatAlphanumericInput(selectedOperator, selectedValue) {
  const isLike = selectedOperator === "LIKE" || selectedOperator === "!LIKE";

  return {
    operator: isLike
      ? selectedOperator === "LIKE"
        ? "="
        : "!"
      : selectedOperator,
    value:
      isLike && !selectedValue.includes("%")
        ? `%${selectedValue}%`
        : selectedValue,
    operatorDisplay: OPERATOR_DISPLAY[selectedOperator] ?? selectedOperator,
  };
}

/**
 * Builds the extraFilter used to edit an applied alphanumeric filter.
 * editingKey marks it as an edit; initialOperator and initialValue prefill
 * the operator dropdown and the value input.
 */
export function buildAlphanumericEditFilter(filter) {
  return {
    id: filter.id,
    key: filter.originalKey ?? filter.key,
    label: filter.filterLabel ?? filter.label,
    scope: filter.scope,
    scopes: filter.scopes,
    type: "alphanumeric",
    editingKey: filter.key,
    initialOperator:
      OPERATOR_FROM_DISPLAY[filter.operatorDisplay] ??
      filter.operatorDisplay ??
      filter.operator ??
      "=",
    initialValue: filter.displayValue ?? filter.value ?? "",
  };
}

/**
 * True when the same alphanumeric filter (term, operator, value and scope)
 * is already applied. The filter being edited does not count.
 * operator and value are the formatted ones (see formatAlphanumericInput).
 */
export function isDuplicateAlphanumericFilter(
  appliedFilters,
  { id, key, operator, value, scope, editingKey }
) {
  return appliedFilters.some(
    (f) =>
      f.key !== editingKey &&
      f.type === "alphanumeric" &&
      f.operator === operator &&
      f.value === value &&
      (f.scope ?? null) === (scope ?? null) &&
      (f.id === id || f.key === key)
  );
}

/**
 * Returns the new list of applied filters. When editingKey names an applied
 * filter, it is replaced where it is and keeps its key; otherwise newFilter
 * is added at the end.
 */
export function saveAlphanumericFilter(appliedFilters, newFilter, editingKey) {
  const isEditing =
    editingKey && appliedFilters.some((f) => f.key === editingKey);

  if (!isEditing) return [...appliedFilters, newFilter];

  return appliedFilters.map((f) =>
    f.key === editingKey ? { ...newFilter, key: editingKey } : f
  );
}

/**
 * Call before adding a filter. Returns true when the pick must be blocked
 * because a new alphanumeric filter is still waiting for its value.
 *
 * Editing an applied filter never blocks: its edit box is closed instead
 * and the applied filter keeps its current value.
 */
export function isBlockedByPendingValue({
  extraFilter,
  setExtraFilter,
  setIsExtraFilterValid,
}) {
  if (!extraFilter) return false;

  if (extraFilter.editingKey) {
    setExtraFilter(null);
    setIsExtraFilterValid(true);
    return false;
  }

  return true;
}

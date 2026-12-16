import {
  formatAlphanumericInput,
  buildAlphanumericEditFilter,
  isDuplicateAlphanumericFilter,
  saveAlphanumericFilter,
  isBlockedByPendingValue,
} from "./alphanumericFilterUtils";

// An applied alphanumeric filter, shaped like the ones FilterTermsExtra creates
const appliedFilter = (overrides = {}) => ({
  id: "age",
  key: "common-free-abc",
  label: "Age > 30",
  filterLabel: "Age",
  operatorDisplay: ">",
  displayValue: "30",
  operator: ">",
  value: "30",
  scope: "individual",
  scopes: ["individual", "biosample"],
  type: "alphanumeric",
  originalKey: "age-individual",
  ...overrides,
});

describe("formatAlphanumericInput", () => {
  test.each([
    ["=", "30", "=", "30", "="],
    [">", "30", ">", "30", ">"],
    ["<", "30", "<", "30", "<"],
    ["!", "30", "!", "30", "is not"],
    ["LIKE", "abc", "=", "%abc%", "contains"],
    ["!LIKE", "abc", "!", "%abc%", "does not contain"],
  ])(
    "%s %s is sent as %s %s and shown as %s",
    (selectedOperator, selectedValue, operator, value, operatorDisplay) => {
      expect(formatAlphanumericInput(selectedOperator, selectedValue)).toEqual(
        { operator, value, operatorDisplay }
      );
    }
  );

  test("does not wrap a contains value that already has a %", () => {
    expect(formatAlphanumericInput("LIKE", "ab%").value).toBe("ab%");
  });
});

describe("buildAlphanumericEditFilter", () => {
  test("prefills the operator and the value as the user typed them", () => {
    expect(buildAlphanumericEditFilter(appliedFilter())).toEqual({
      id: "age",
      key: "age-individual",
      label: "Age",
      scope: "individual",
      scopes: ["individual", "biosample"],
      type: "alphanumeric",
      editingKey: "common-free-abc",
      initialOperator: ">",
      initialValue: "30",
    });
  });

  test.each([
    ["contains", "LIKE"],
    ["does not contain", "!LIKE"],
    ["is not", "!"],
    ["=", "="],
    ["<", "<"],
  ])("maps the chip operator %s back to the dropdown value %s", (shown, op) => {
    const filter = appliedFilter({ operatorDisplay: shown });
    expect(buildAlphanumericEditFilter(filter).initialOperator).toBe(op);
  });

  test("prefills a contains value without the added %", () => {
    const filter = appliedFilter({
      operatorDisplay: "contains",
      displayValue: "abc",
      operator: "=",
      value: "%abc%",
    });

    expect(buildAlphanumericEditFilter(filter)).toMatchObject({
      initialOperator: "LIKE",
      initialValue: "abc",
    });
  });

  test("falls back to the stored operator, value and label", () => {
    const filter = appliedFilter({
      operatorDisplay: undefined,
      displayValue: undefined,
      filterLabel: undefined,
      originalKey: undefined,
    });

    expect(buildAlphanumericEditFilter(filter)).toMatchObject({
      key: "common-free-abc",
      label: "Age > 30",
      initialOperator: ">",
      initialValue: "30",
    });
  });
});

describe("isDuplicateAlphanumericFilter", () => {
  const candidate = {
    id: "age",
    key: "age-individual",
    operator: ">",
    value: "30",
    scope: "individual",
  };

  test("finds the same term, operator, value and scope", () => {
    expect(isDuplicateAlphanumericFilter([appliedFilter()], candidate)).toBe(
      true
    );
  });

  test("the same value on another scope is not a duplicate", () => {
    expect(
      isDuplicateAlphanumericFilter([appliedFilter()], {
        ...candidate,
        scope: "biosample",
      })
    ).toBe(false);
  });

  test("another operator or value is not a duplicate", () => {
    const filters = [appliedFilter()];
    expect(
      isDuplicateAlphanumericFilter(filters, { ...candidate, operator: "<" })
    ).toBe(false);
    expect(
      isDuplicateAlphanumericFilter(filters, { ...candidate, value: "40" })
    ).toBe(false);
  });

  test("the filter being edited does not count", () => {
    expect(
      isDuplicateAlphanumericFilter([appliedFilter()], {
        ...candidate,
        editingKey: "common-free-abc",
      })
    ).toBe(false);
  });

  test("editing into another applied filter's values is a duplicate", () => {
    const filters = [
      appliedFilter(),
      appliedFilter({ key: "common-free-def", value: "40", displayValue: "40" }),
    ];

    expect(
      isDuplicateAlphanumericFilter(filters, {
        ...candidate,
        value: "40",
        editingKey: "common-free-abc",
      })
    ).toBe(true);
  });

  test("finds a duplicate contains filter (compares formatted values)", () => {
    const contains = formatAlphanumericInput("LIKE", "abc");
    const filters = [
      appliedFilter({ operator: contains.operator, value: contains.value }),
    ];

    expect(
      isDuplicateAlphanumericFilter(filters, {
        ...candidate,
        operator: contains.operator,
        value: contains.value,
      })
    ).toBe(true);
  });

  test("ignores filters that are not alphanumeric", () => {
    const filters = [appliedFilter({ type: "ontology" })];
    expect(isDuplicateAlphanumericFilter(filters, candidate)).toBe(false);
  });
});

describe("saveAlphanumericFilter", () => {
  const first = { key: "a", label: "First" };
  const edited = { key: "b", label: "Age > 30" };
  const last = { key: "c", label: "Last" };
  const newFilter = { key: "new-key", label: "Age > 40" };

  test("adds a new filter at the end", () => {
    expect(saveAlphanumericFilter([first, edited], newFilter)).toEqual([
      first,
      edited,
      newFilter,
    ]);
  });

  test("replaces the edited filter in place and keeps its key", () => {
    expect(
      saveAlphanumericFilter([first, edited, last], newFilter, "b")
    ).toEqual([first, { key: "b", label: "Age > 40" }, last]);
  });

  test("adds the filter if the edited one was removed meanwhile", () => {
    expect(saveAlphanumericFilter([first], newFilter, "b")).toEqual([
      first,
      newFilter,
    ]);
  });

  test("does not change the list it was given", () => {
    const filters = [first, edited];
    saveAlphanumericFilter(filters, newFilter, "b");
    expect(filters).toEqual([first, edited]);
  });
});

describe("isBlockedByPendingValue", () => {
  const setup = (extraFilter) => {
    const setExtraFilter = jest.fn();
    const setIsExtraFilterValid = jest.fn();
    const blocked = isBlockedByPendingValue({
      extraFilter,
      setExtraFilter,
      setIsExtraFilterValid,
    });
    return { blocked, setExtraFilter, setIsExtraFilterValid };
  };

  test("does not block when no value input is open", () => {
    const { blocked, setExtraFilter } = setup(null);
    expect(blocked).toBe(false);
    expect(setExtraFilter).not.toHaveBeenCalled();
  });

  test("blocks while a new alphanumeric filter has no value yet", () => {
    const { blocked, setExtraFilter } = setup({ id: "age" });
    expect(blocked).toBe(true);
    expect(setExtraFilter).not.toHaveBeenCalled();
  });

  test("does not block while editing, and closes the edit box", () => {
    const { blocked, setExtraFilter, setIsExtraFilterValid } = setup(
      buildAlphanumericEditFilter(appliedFilter())
    );
    expect(blocked).toBe(false);
    expect(setExtraFilter).toHaveBeenCalledWith(null);
    expect(setIsExtraFilterValid).toHaveBeenCalledWith(true);
  });
});

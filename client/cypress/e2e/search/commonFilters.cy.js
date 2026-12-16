/// <reference types="cypress" />

// Regression tests for Common Filters after AF filter removal,
// and for editing applied alphanumeric filters from "Query Applied".

const INCOMPLETE_FILTER_MESSAGE =
  "Please fill in the current filter value before adding a new one.";

// Same formatting the chips use for scope names
const capitalize = (word) =>
  word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isAlphanumeric = (term) => term.type?.toLowerCase() === "alphanumeric";

// Chips shown in the "Query Applied" box
const appliedChips = () =>
  cy.get('[data-cy="query-applied"] [data-cy="filter-chip"]');

const appliedChip = (text) =>
  cy.contains('[data-cy="query-applied"] [data-cy="filter-chip"]', text);

describe("Common Filters", () => {
  // Yields all filtering terms returned by the backend.
  const getFilteringTerms = () =>
    cy.request("/config/config.json").then(({ body: config }) =>
      cy
        .request(`${config.apiUrl}/filtering_terms?limit=0`)
        .then(({ body }) => body.response?.filteringTerms || [])
    );

  // Searches a term in the (already open) Filtering Terms table and clicks it.
  const pickTermInTable = (termId) => {
    cy.get('input[placeholder="Search Filtering Terms"]')
      .clear()
      .type(termId, { parseSpecialCharSequences: false });

    cy.contains(
      '[data-cy="filtering-term-id"]',
      new RegExp(`^${escapeRegExp(termId)}$`)
    )
      .closest("tr")
      .click();
  };

  // Opens the Filtering Terms table and selects the given term.
  const openTerm = (term) => {
    cy.contains("button", "All Filtering Terms").click();
    pickTermInTable(term.id);
  };

  // Select an alphanumeric filter from the backend.
  const openAlphanumericFilter = () =>
    getFilteringTerms().then((terms) => {
      const term = terms.find(isAlphanumeric);
      const availableTypes = [...new Set(terms.map((item) => item.type))];

      expect(
        term,
        `Alphanumeric filter. Found ${
          terms.length
        } terms with types: ${availableTypes.join(", ")}`
      ).to.exist;

      openTerm(term);
      return cy.wrap(term);
    });

  // Fills in the open value input and adds (or saves) the filter.
  const submitValue = (value, operator) => {
    if (operator) {
      cy.get("#select-value").click();
      cy.contains('[role="option"]', new RegExp(`^${operator}$`)).click();
    }

    cy.get('input[placeholder="Value"]').clear().type(value);
    cy.get('[data-cy="extra-filter-add"]').click();
  };

  beforeEach(() => {
    cy.visit("/");
  });

  it("opens the value input for an alphanumeric filter", () => {
    openAlphanumericFilter();

    cy.contains("Insert value for").should("be.visible");
    cy.get('input[placeholder="Value"]').should("be.visible");
  });

  it("displays the available comparison operators", () => {
    openAlphanumericFilter();

    cy.get("#select-value").click();

    ["contains", "does not contain"].forEach((operator) => {
      cy.contains('[role="option"]', operator).should("exist");
    });
  });

  it("adds an alphanumeric filter", () => {
    openAlphanumericFilter();

    cy.get('input[placeholder="Value"]').type("test123");

    cy.get('[data-cy="extra-filter-add"]').click();

    // Value input disappears after successful addition.
    cy.get('input[placeholder="Value"]').should("not.exist");

    // Added filter appears in the applied filters.
    cy.contains("test123").should("exist");
  });

  describe("editing an applied alphanumeric filter", () => {
    it("opens the value input prefilled and updates the chip in place", () => {
      openAlphanumericFilter();
      submitValue("test123", "contains");

      appliedChips().its("length").as("chipCount");

      // Click the applied chip to edit it.
      appliedChip("test123").click();

      // The value input opens prefilled with the current operator and value.
      cy.contains("Edit value for").should("be.visible");
      cy.get('[data-cy="extra-filter-add"]').should(
        "have.attr",
        "aria-label",
        "Save filter"
      );
      cy.get("#select-value").should("contain", "contains");
      cy.get('input[placeholder="Value"]').should("have.value", "test123");

      submitValue("test456");

      // The chip is updated in place, not duplicated.
      cy.get('input[placeholder="Value"]').should("not.exist");
      appliedChip("test456").should("exist");
      appliedChip("test123").should("not.exist");
      cy.get("@chipCount").then((count) => {
        appliedChips().should("have.length", count);
      });
    });

    it("keeps the old value when the edit is cancelled", () => {
      openAlphanumericFilter();
      submitValue("test123");

      appliedChip("test123").click();
      cy.get('input[placeholder="Value"]').clear().type("test456");

      // Cancel (X) button next to the save button.
      cy.get('[data-cy="extra-filter-add"]').next("svg").click();

      cy.get('input[placeholder="Value"]').should("not.exist");
      appliedChip("test123").should("exist");
      appliedChip("test456").should("not.exist");
    });

    it("closes the edit box when the chip being edited is removed", () => {
      openAlphanumericFilter();
      submitValue("test123");

      appliedChip("test123").click();
      cy.contains("Edit value for").should("be.visible");

      // Remove (x) icon inside the chip.
      appliedChip("test123").parent().find("svg").click();

      appliedChip("test123").should("not.exist");
      cy.contains("Edit value for").should("not.exist");
    });
  });

  describe("picking another filter while a value input is open", () => {
    // Yields one alphanumeric term and one term of another type.
    const getTwoTerms = () =>
      getFilteringTerms().then((terms) => {
        const alphanumericTerm = terms.find(isAlphanumeric);
        const otherTerm = terms.find((term) => !isAlphanumeric(term));

        expect(alphanumericTerm, "an alphanumeric filtering term").to.exist;
        expect(otherTerm, "a non-alphanumeric filtering term").to.exist;

        return cy.wrap({ alphanumericTerm, otherTerm });
      });

    it("is still blocked while a new alphanumeric filter has no value", () => {
      getTwoTerms().then(({ alphanumericTerm, otherTerm }) => {
        openTerm(alphanumericTerm);
        cy.contains("Insert value for").should("be.visible");

        pickTermInTable(otherTerm.id);

        cy.contains(INCOMPLETE_FILTER_MESSAGE).should("be.visible");
        cy.contains("Insert value for").should("be.visible");
      });
    });

    it("closes the edit box, keeps the applied value and adds the new filter", () => {
      getTwoTerms().then(({ alphanumericTerm, otherTerm }) => {
        openTerm(alphanumericTerm);
        submitValue("test123");

        appliedChips().its("length").as("chipCount");

        appliedChip("test123").click();
        cy.contains("Edit value for").should("be.visible");
        cy.get('input[placeholder="Value"]').clear().type("test456");

        pickTermInTable(otherTerm.id);

        cy.contains(INCOMPLETE_FILTER_MESSAGE).should("not.exist");
        cy.contains("Edit value for").should("not.exist");

        // The edited filter keeps its old value; the new filter is added.
        appliedChip("test123").should("exist");
        appliedChip("test456").should("not.exist");
        cy.get("@chipCount").then((count) => {
          appliedChips().should("have.length", count + 1);
        });
      });
    });
  });

  describe("alphanumeric filters with more than one scope", () => {
    // Yields an alphanumeric term with at least two scopes,
    // or skips the test when the backend has none.
    const getMultiScopeTerm = (test) =>
      getFilteringTerms().then((terms) => {
        const term = terms.find(
          (item) => isAlphanumeric(item) && (item.scopes?.length ?? 0) > 1
        );

        if (!term) {
          cy.log("No alphanumeric filtering term with more than one scope");
          test.skip();
        }

        return cy.wrap(term);
      });

    const scopeButton = (scope) =>
      cy.contains(
        '[data-cy="extra-filter-scopes"] button',
        new RegExp(`^${escapeRegExp(capitalize(scope))}$`)
      );

    it("chooses the scope in the value input and edits it", function () {
      getMultiScopeTerm(this).then((term) => {
        const [firstScope, secondScope] = term.scopes;

        openTerm(term);

        // Every scope is offered.
        term.scopes.forEach((scope) => scopeButton(scope).should("exist"));

        scopeButton(secondScope).click();
        scopeButton(secondScope).should("have.class", "MuiButton-contained");
        submitValue("test123");

        appliedChip("test123").should("contain", capitalize(secondScope));
        appliedChips().its("length").as("chipCount");

        // Clicking the chip opens only the edit box, with the scope selected.
        appliedChip("test123").click();
        cy.get('[data-cy="scope-selector-title"]').should("not.exist");
        scopeButton(secondScope).should("have.class", "MuiButton-contained");

        // Change the scope and save.
        scopeButton(firstScope).click();
        cy.get('[data-cy="extra-filter-add"]').click();

        appliedChip("test123").should("contain", capitalize(firstScope));
        appliedChip("test123").should("not.contain", capitalize(secondScope));
        cy.get("@chipCount").then((count) => {
          appliedChips().should("have.length", count);
        });
      });
    });

    it("allows the same value on two different scopes", function () {
      getMultiScopeTerm(this).then((term) => {
        const [firstScope, secondScope] = term.scopes;

        openTerm(term);
        scopeButton(firstScope).click();
        submitValue("test123");

        pickTermInTable(term.id);
        scopeButton(secondScope).click();
        submitValue("test123");

        cy.get('input[placeholder="Value"]').should("not.exist");
        appliedChips()
          .filter(':contains("test123")')
          .should("have.length", 2);
      });
    });
  });
});

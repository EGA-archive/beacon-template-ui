/// <reference types="cypress" />

// This test verifies the All Filtering Terms feature.
// It checks that the button updates its style when selected and ensures the filtering terms table renders properly.
// It validates that all expected table headers are visible in the UI.
// It fetches filtering terms from the backend and confirms that every backend term appears in the UI table.
// It also navigates through paginated results to ensure nothing is missing across all pages.
// The keyword search tests check that the search finds every term containing
// the words typed (in ID, label, type or scopes), whatever their length,
// and nothing else.

describe("All Filtering Terms behavior and backend consistency", () => {
  let config;
  let primaryRgb;

  // Helper: convert HEX → RGB
  const hexToRgb = (hex) => {
    const bigint = parseInt(hex.replace("#", ""), 16);

    return `rgb(${(bigint >> 16) & 255}, ${(bigint >> 8) & 255}, ${
      bigint & 255
    })`;
  };

  const expectedHeaders = ["Select", "ID", "Label", "Scope"];

  before(() => {
    // Load the runtime config served by the app
    cy.request("/config/config.json").then((response) => {
      config = response.body;
      primaryRgb = hexToRgb(config.ui.colors.darkPrimary);
    });
  });

  beforeEach(() => {
    cy.visit("/");
  });

  it("changes border color and renders Filtering Terms table with correct headers", () => {
    cy.contains("button", "All Filtering Terms")
      .as("filterBtn")
      .should("exist")
      .click();

    cy.get("@filterBtn")
      .should("have.css", "border-color")
      .and("eq", primaryRgb);

    cy.contains("p", "Filtering Terms", { timeout: 10000 }).should(
      "be.visible"
    );

    cy.get("table", { timeout: 10000 }).should("be.visible");

    expectedHeaders.forEach((header) => {
      cy.contains("th", header, { matchCase: false }).should("be.visible");
    });

    cy.get("thead th").should("have.length.at.least", expectedHeaders.length);
  });

  it("displays all filtering terms returned by the backend", () => {
    const endpoint = `${config.apiUrl}/filtering_terms?limit=0`;

    // Step 1: Fetch backend filtering terms
    cy.request(endpoint).then((res) => {
      const backendTerms = res.body?.response?.filteringTerms || [];
      expect(backendTerms.length).to.be.greaterThan(0);

      // Step 2: Open UI filtering terms
      cy.contains("button", "All Filtering Terms").click({ force: true });

      cy.contains("p", "Filtering Terms", { timeout: 10000 }).should(
        "be.visible"
      );

      // Step 3: Collect filtering term IDs from all pages
      const uiIds = new Set();

      function collectPage() {
        cy.get('[data-cy="filtering-term-id"]').each(($el) => {
          uiIds.add($el.text().trim());
        });

        cy.get("body").then(($body) => {
          const nextButton = $body.find(
            'button[aria-label="Go to next page"]:not(:disabled)'
          );

          if (nextButton.length > 0) {
            cy.get('button[aria-label="Go to next page"]')
              .click({ force: true })
              .then(() => collectPage());
          }
        });
      }

      collectPage();

      cy.then(() => {
        const backendIds = backendTerms.map((t) => t.id);

        backendIds.forEach((id) => {
          expect([...uiIds]).to.include(
            id,
            `Filtering term '${id}' is missing from UI`
          );
        });
      });
    });
  });

  it("searches filtering terms and returns correct results", () => {
    // Open Filtering Terms
    cy.contains("button", "All Filtering Terms").click({ force: true });

    // Wait for the section to become visible
    cy.contains("p", "Filtering Terms", { timeout: 10000 }).should(
      "be.visible"
    );

    // Store initial list of IDs before searching
    let allUiIds = [];

    cy.get('[data-cy="filtering-term-id"]', { timeout: 10000 })
      .then(($cells) => {
        allUiIds = [...$cells].map((el) => el.innerText.trim());
        expect(allUiIds.length).to.be.greaterThan(0);
      })
      .then(() => {
        // 1. Search for a known prefix
        const searchTerm = "HP";

        cy.get("input[placeholder='Search Filtering Terms']")
          .should("exist")
          .clear()
          .type(searchTerm, { delay: 20 });

        // Every visible row should contain the search query
        // (in its ID, label, type or scopes)
        cy.get('[data-cy="filtering-term-result-row"]').each(($row) => {
          expect($row.text().toLowerCase()).to.include(
            searchTerm.toLowerCase()
          );
        });
      })
      .then(() => {
        // 2. Search for a value that does not exist
        cy.get("input[placeholder='Search Filtering Terms']")
          .clear()
          .type("ZZZ_DOES_NOT_EXIST", { delay: 10 });

        // The table should show exactly one row for the error message
        cy.get('[data-cy="filtering-term-row"]').should("have.length", 1);

        // Check that the error message text is correct
        cy.contains("No match found. Try another filter.")
          .should("be.visible")
          .and("have.class", "MuiAlert-message");
      })
      .then(() => {
        // 3. Clear the search and confirm the original list is restored
        cy.get('button[aria-label="Clear filtering terms search"]')
          .should("be.visible")
          .click();

        cy.get("input[placeholder='Search Filtering Terms']")
          .should("have.value", "");

        cy.get('[data-cy="filtering-term-id"]', { timeout: 10000 }).should(
          ($cells) => {
            const restoredIds = [...$cells].map((el) => el.innerText.trim());
            expect(
              restoredIds,
              "Clearing the search should restore the original first page"
            ).to.deep.equal(allUiIds);
          }
        );
      });
  });

  it("finds the first multi-scope filtering term across all pages and changes scope", () => {
    cy.contains("button", "All Filtering Terms").click({ force: true });
    cy.contains("p", "Filtering Terms", { timeout: 10000 }).should(
      "be.visible"
    );

    let found = false;

    function scanPage() {
      cy.get('[data-cy="filtering-term-scope"]', { timeout: 10000 })
        .should("have.length.greaterThan", 0)
        .then(($cells) => {
          const multiScopeCell = [...$cells].find(
            (cell) =>
              cell.querySelectorAll('[data-cy^="scope-pill"]').length > 1
          );

          if (multiScopeCell) {
            found = true;

            const pills = multiScopeCell.querySelectorAll(
              '[data-cy="scope-pill"]'
            );

            const pillText = pills[0].innerText.trim();

            cy.wrap(pills[0]).click({ force: true });

            cy.wrap(multiScopeCell)
              .find('[data-cy="scope-pill-selected"]', { timeout: 10000 })
              .should("contain.text", pillText);

            return;
          }

          cy.get("body").then(($body) => {
            const nextBtn = $body.find(
              'button[aria-label="Go to next page"]:not(:disabled)'
            );

            if (nextBtn.length > 0) {
              cy.get('button[aria-label="Go to next page"]').click({
                force: true,
              });
              scanPage();
            }
          });
        });
    }

    scanPage();

    cy.then(() => {
      if (!found) {
        cy.log("No multi-scope filtering term found.");
      }
    });
  });
  describe("keyword search", () => {
    let backendTerms = [];

    const SEARCH_INPUT = "input[placeholder='Search Filtering Terms']";
    const NO_MATCH = "No match found. Try another filter.";

    const escapeRegExp = (text) =>
      text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    // Everything the search looks at for a term, in lowercase
    const termText = (term) =>
      [term.id, term.label, term.type, ...(term.scopes || [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

    const openTable = () => {
      cy.contains("button", "All Filtering Terms").click({ force: true });
      cy.get('[data-cy="filtering-term-id"]', { timeout: 10000 }).should(
        "have.length.greaterThan",
        0
      );
    };

    const search = (query) => {
      cy.get(SEARCH_INPUT).clear().type(query, {
        delay: 0,
        parseSpecialCharSequences: false,
      });
    };

    // Total number of results, from the "1–5 of N" pagination label
    const resultCount = () =>
      cy
        .get(".MuiTablePagination-displayedRows")
        .invoke("text")
        .then((text) => Number(text.split("of").pop().replace(/\D/g, "")));

    // Every visible row contains every word of the search
    const expectRowsToContain = (query) => {
      const words = query.toLowerCase().split(/\s+/);

      cy.get('[data-cy="filtering-term-result-row"]')
        .should("have.length.greaterThan", 0)
        .each(($row) => {
          const rowText = $row.text().toLowerCase();
          words.forEach((word) => expect(rowText).to.include(word));
        });
    };

    // A term whose label has a long word (5+ letters) that is not its first
    const findLongWordInLabel = () => {
      for (const term of backendTerms) {
        const words = (term.label || "").split(/[^A-Za-z]+/).filter(Boolean);
        const word = words.slice(1).find((w) => w.length >= 5);
        if (word) return { term, word };
      }
      return null;
    };

    before(() => {
      cy.request("/config/config.json").then(({ body }) =>
        cy
          .request(`${body.apiUrl}/filtering_terms?limit=0`)
          .then((res) => {
            backendTerms = res.body?.response?.filteringTerms || [];
          })
      );
    });

    beforeEach(() => {
      openTable();
    });

    it("finds terms by their full type, not only its first letters", () => {
      const types = [
        ...new Set(backendTerms.map((term) => term.type).filter(Boolean)),
      ];
      expect(types.length, "filtering term types").to.be.greaterThan(0);

      types.forEach((type) => {
        const termsOfType = backendTerms.filter((term) => term.type === type);

        // e.g. "Ont" and "Ontology", "Alp" and "Alphanumeric"
        [type.slice(0, 3), type].forEach((query) => {
          search(query);

          cy.contains(NO_MATCH).should("not.exist");
          expectRowsToContain(query);
          resultCount().should("be.at.least", termsOfType.length);
        });
      });
    });

    it("finds a long word further into a label", function () {
      const found = findLongWordInLabel();
      if (!found) this.skip();

      const { term, word } = found;
      const expectedCount = backendTerms.filter((t) =>
        termText(t).includes(word.toLowerCase())
      ).length;

      search(word);

      cy.contains(NO_MATCH).should("not.exist");
      expectRowsToContain(word);
      resultCount().should("eq", expectedCount);

      // Together with the term's ID, the term itself is listed
      search(`${word} ${term.id}`);
      cy.contains(
        '[data-cy="filtering-term-id"]',
        new RegExp(`^${escapeRegExp(term.id)}$`)
      ).should("be.visible");
    });

    it("finds a term by its full label", () => {
      const term = backendTerms.find((t) => (t.label || "").length > 10);
      expect(term, "a filtering term with a label").to.exist;

      search(term.label);

      cy.contains(NO_MATCH).should("not.exist");
      cy.contains(
        '[data-cy="filtering-term-id"]',
        new RegExp(`^${escapeRegExp(term.id)}$`)
      ).should("be.visible");
    });

    it("returns only exact matches, not similar words", function () {
      const found = findLongWordInLabel();
      if (!found) this.skip();

      // Change one letter of a real word so that no term contains it
      const { word } = found;
      const middle = Math.floor(word.length / 2);
      const misspelled = ["q", "x", "z", "j"]
        .filter((letter) => letter !== word[middle].toLowerCase())
        .map(
          (letter) => word.slice(0, middle) + letter + word.slice(middle + 1)
        )
        .find(
          (candidate) =>
            !backendTerms.some((t) =>
              termText(t).includes(candidate.toLowerCase())
            )
        );

      if (!misspelled) this.skip();

      search(misspelled);

      cy.contains(NO_MATCH).should("be.visible");
      cy.get('[data-cy="filtering-term-result-row"]').should("not.exist");
    });

    it("goes back to the first page when the search changes", function () {
      cy.get('button[aria-label="Go to next page"]').then(($next) => {
        if ($next.is(":disabled")) this.skip();
      });

      cy.get('button[aria-label="Go to next page"]').click();
      cy.get(".MuiTablePagination-displayedRows").should(
        "not.contain",
        "1–"
      );

      const term = backendTerms[0];
      search(term.id);

      cy.get(".MuiTablePagination-displayedRows").should("contain", "1–");
      cy.contains(
        '[data-cy="filtering-term-id"]',
        new RegExp(`^${escapeRegExp(term.id)}$`)
      ).should("be.visible");
    });
  });
});

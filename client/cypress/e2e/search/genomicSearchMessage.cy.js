/// <reference types="cypress" />

// Checks the message shown when the genomic search bar gets a value that is
// not a valid Sequence Query. It must match the query types enabled in
// config.json: gene and HGVS queries are typed in the bar, while range and
// bracket queries need the Genomic Query Builder.

// How each query type is named in the message
const SEARCH_BAR_QUERY_LABELS = { geneId: "Gene ID", hgvsQuery: "HGVS ID" };
const BUILDER_QUERY_LABELS = { rangeQuery: "range", bracketQuery: "bracket" };

const formatQueryList = (labels) =>
  labels.length < 2
    ? labels.join("")
    : `${labels.slice(0, -1).join(", ")} or ${labels.at(-1)}`;

const enabledLabels = (labelsByKey, genomicQueryTypes) =>
  Object.entries(labelsByKey)
    .filter(([configKey]) => genomicQueryTypes?.[configKey])
    .map(([, label]) => label);

describe("Invalid genomic query message", () => {
  let genomicQueryTypes;

  const getGenomicInput = () =>
    cy
      .get(
        'input[placeholder^="Examples:"], input[placeholder="Enter genomic variant"]',
        { timeout: 10000 }
      )
      .first();

  const message = () => cy.get('[data-cy="invalid-genomic-query-message"]');

  before(() => {
    cy.request("/config/config.json").then(({ body }) => {
      genomicQueryTypes = body.ui?.genomicQueries?.genomicQueryTypes || {};
    });
  });

  beforeEach(() => {
    cy.visit("/");
    getGenomicInput().type("BRCA1{enter}");
  });

  it("says the value is not a valid Sequence Query", () => {
    message()
      .should("be.visible")
      .and("contain", "The entered value is not a valid Sequence Query.");
  });

  it("no longer says the bar only supports single nucleotide variants", () => {
    message().should("not.contain", "only supports");
    message().should("not.contain", "SNVs/SNPs");
  });

  it("names the queries that can be typed in the search bar", () => {
    const labels = enabledLabels(SEARCH_BAR_QUERY_LABELS, genomicQueryTypes);

    if (labels.length === 0) {
      message().should("not.contain", "type it in this search bar");
      return;
    }

    message().should(
      "contain",
      `To search by ${formatQueryList(labels)}, type it in this search bar`
    );
  });

  it("names only range and bracket queries for the Genomic Query Builder", () => {
    const labels = enabledLabels(BUILDER_QUERY_LABELS, genomicQueryTypes);

    if (labels.length === 0) {
      message().should("not.contain", "Genomic Query Builder");
      return;
    }

    message().should(
      "contain",
      `Use the Genomic Query Builder for ${formatQueryList(labels)} queries.`
    );

    // Gene and HGVS queries are not sent to the builder
    message().invoke("text").should("not.match", /builder for .*(gene|hgvs)/i);
  });

  it("opens the Genomic Query Builder from the message", function () {
    const labels = enabledLabels(BUILDER_QUERY_LABELS, genomicQueryTypes);
    if (labels.length === 0) this.skip();

    message().contains("span", "Genomic Query Builder").click();
    cy.contains("Genomic Query Builder", { timeout: 10000 }).should(
      "be.visible"
    );
    cy.get('[role="dialog"]').should("be.visible");
  });
});

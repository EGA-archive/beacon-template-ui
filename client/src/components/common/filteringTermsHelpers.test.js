import { searchFilteringTerms } from "./filteringTermsHelpers";

const terms = [
  {
    id: "ICD10:C50",
    label: "Malignant neoplasm of breast",
    type: "ontology",
    scopes: ["individual"],
  },
  {
    id: "OMOP:4112853",
    label: "Malignant tumor of breast",
    type: "ontology",
    scopes: ["individual", "biosample"],
  },
  {
    id: "NCIT:C16576",
    label: "Female",
    type: "ontology",
    scopes: ["individual"],
  },
  {
    id: "HP:0001250",
    label: "Seizure due to an inherited metabolic disorder of the brain",
    type: "ontology",
    scopes: ["individual"],
  },
  {
    id: "age",
    label: "Age at diagnosis",
    type: "alphanumeric",
    scopes: ["individual", "biosample"],
  },
  {
    id: "SO:0001483",
    label: "SNV",
    type: "ontology",
    scopes: ["g_variants"],
  },
];

const ids = (results) => results.map((term) => term.id);

// Search as the All Filtering Terms table does
const searchTable = (query) =>
  ids(searchFilteringTerms(terms, query, { includeTypeAndScopes: true }));

describe("searchFilteringTerms", () => {
  test("returns nothing for an empty search or no terms", () => {
    expect(searchFilteringTerms(terms, "")).toEqual([]);
    expect(searchFilteringTerms(terms, "   ")).toEqual([]);
    expect(searchFilteringTerms([], "breast")).toEqual([]);
    expect(searchFilteringTerms(undefined, "breast")).toEqual([]);
  });

  test("finds a term by its id", () => {
    expect(ids(searchFilteringTerms(terms, "OMOP"))).toEqual(["OMOP:4112853"]);
  });

  test("does not return terms that only look similar (no fuzzy matches)", () => {
    // "OMOP" used to also return the ICD10 term
    expect(ids(searchFilteringTerms(terms, "OMOP"))).not.toContain(
      "ICD10:C50"
    );
    expect(ids(searchFilteringTerms(terms, "breastt"))).toEqual([]);
    expect(ids(searchFilteringTerms(terms, "Femail"))).toEqual([]);
  });

  test("ignores case", () => {
    expect(ids(searchFilteringTerms(terms, "omop"))).toEqual(["OMOP:4112853"]);
    expect(ids(searchFilteringTerms(terms, "FEMALE"))).toEqual([
      "NCIT:C16576",
    ]);
  });

  test("finds short and long searches alike", () => {
    // "Female" contains "mal" too; labels starting with it come first
    expect(ids(searchFilteringTerms(terms, "Mal"))).toEqual([
      "ICD10:C50",
      "OMOP:4112853",
      "NCIT:C16576",
    ]);
    expect(ids(searchFilteringTerms(terms, "Malignant"))).toEqual([
      "ICD10:C50",
      "OMOP:4112853",
    ]);
    expect(ids(searchFilteringTerms(terms, "Malignant neoplasm"))).toEqual([
      "ICD10:C50",
    ]);
  });

  test("finds a word far into a long label", () => {
    expect(ids(searchFilteringTerms(terms, "brain"))).toEqual(["HP:0001250"]);
    expect(ids(searchFilteringTerms(terms, "metabolic disorder"))).toEqual([
      "HP:0001250",
    ]);
  });

  test("needs every word, in any order and any column", () => {
    expect(ids(searchFilteringTerms(terms, "breast tumor"))).toEqual([
      "OMOP:4112853",
    ]);
    expect(ids(searchFilteringTerms(terms, "breast OMOP"))).toEqual([
      "OMOP:4112853",
    ]);
    expect(ids(searchFilteringTerms(terms, "breast seizure"))).toEqual([]);
  });

  test("lists exact matches first, then those starting with the search", () => {
    const list = [
      { id: "a", label: "Ataxia with seizure" },
      { id: "b", label: "Seizures" },
      { id: "c", label: "Seizure" },
    ];

    expect(ids(searchFilteringTerms(list, "seizure"))).toEqual([
      "c",
      "b",
      "a",
    ]);
  });

  test("does not search type or scopes unless asked", () => {
    expect(ids(searchFilteringTerms(terms, "ontology"))).toEqual([]);
    expect(ids(searchFilteringTerms(terms, "biosample"))).toEqual([]);
  });

  describe("in the Filtering Terms table (type and scopes included)", () => {
    test("finds terms by their full type, not only its first letters", () => {
      expect(searchTable("Ont")).toHaveLength(5);
      expect(searchTable("Ontology")).toHaveLength(5);
      expect(searchTable("Alp")).toEqual(["age"]);
      expect(searchTable("Alphanumeric")).toEqual(["age"]);
    });

    test("finds terms by scope, also by its display name", () => {
      expect(searchTable("biosample")).toEqual(["OMOP:4112853", "age"]);
      expect(searchTable("g_variants")).toEqual(["SO:0001483"]);
      expect(searchTable("Genomic Variation")).toEqual(["SO:0001483"]);
    });

    test("combines type, scope and label words", () => {
      expect(searchTable("ontology biosample")).toEqual(["OMOP:4112853"]);
      expect(searchTable("alphanumeric diagnosis")).toEqual(["age"]);
    });
  });
});

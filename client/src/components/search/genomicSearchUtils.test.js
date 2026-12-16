import {
  getSearchBarQueryOptions,
  getBuilderOnlyQueryOptions,
  formatQueryList,
} from "./genomicSearchUtils";

const allEnabled = {
  sequenceQuery: true,
  geneId: true,
  rangeQuery: true,
  bracketQuery: true,
  hgvsQuery: true,
};

const keys = (options) => options.map(({ configKey }) => configKey);

describe("getSearchBarQueryOptions", () => {
  test("gene and HGVS queries can be typed in the search bar", () => {
    expect(keys(getSearchBarQueryOptions(allEnabled))).toEqual([
      "geneId",
      "hgvsQuery",
    ]);
  });

  test("leaves out query types disabled in config.json", () => {
    expect(
      keys(getSearchBarQueryOptions({ ...allEnabled, hgvsQuery: false }))
    ).toEqual(["geneId"]);
    expect(getSearchBarQueryOptions(undefined)).toEqual([]);
  });
});

describe("getBuilderOnlyQueryOptions", () => {
  test("only range and bracket queries need the builder", () => {
    expect(keys(getBuilderOnlyQueryOptions(allEnabled))).toEqual([
      "rangeQuery",
      "bracketQuery",
    ]);
  });

  test("never lists a query type that can be typed in the search bar", () => {
    const barKeys = keys(getSearchBarQueryOptions(allEnabled));
    keys(getBuilderOnlyQueryOptions(allEnabled)).forEach((key) => {
      expect(barKeys).not.toContain(key);
    });
  });

  test("leaves out query types disabled in config.json", () => {
    expect(
      keys(getBuilderOnlyQueryOptions({ ...allEnabled, rangeQuery: false }))
    ).toEqual(["bracketQuery"]);
    expect(
      getBuilderOnlyQueryOptions({ geneId: true, hgvsQuery: true })
    ).toEqual([]);
  });
});

describe("formatQueryList", () => {
  test.each([
    [[], ""],
    [["range"], "range"],
    [["range", "bracket"], "range or bracket"],
    [["Gene ID", "HGVS ID", "range"], "Gene ID, HGVS ID or range"],
  ])("formats %j as %j", (labels, expected) => {
    expect(formatQueryList(labels)).toBe(expected);
  });
});

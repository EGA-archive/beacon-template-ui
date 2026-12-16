import { Box } from "@mui/material";
import CommonMessage, { COMMON_MESSAGES } from "../../common/CommonMessage";

/**
 * Message shown under the genomic search bar.
 *
 * For an invalid Sequence Query it explains, from the query types enabled
 * in config.json:
 * - which other queries can be typed in this bar (searchBarQueryList,
 *   e.g. "Gene ID or HGVS ID");
 * - which queries need the Genomic Query Builder (genomicBuilderWarningList,
 *   e.g. "range or bracket").
 */
export default function GenomicSearchMessage({
  message,
  hasGenomicBuilderQueries,
  genomicBuilderWarningList,
  searchBarQueryList,
  onOpenBuilder,
}) {
  if (!message) return null;

  if (message !== COMMON_MESSAGES.invalidGenomicQuery) {
    return (
      <Box sx={{ mt: 2 }}>
        <CommonMessage text={message} type="error" />
      </Box>
    );
  }
  return (
    <Box sx={{ mt: 2 }} data-cy="invalid-genomic-query-message">
      <CommonMessage
        type="warning"
        text={
          <>
            The entered value is not a valid <b>Sequence Query</b>.
            {searchBarQueryList && (
              <>
                <br />
                To search by <b>{searchBarQueryList}</b>, type it in this search
                bar and pick it from the suggestions.
              </>
            )}
            {hasGenomicBuilderQueries && (
              <>
                <br />
                Use the{" "}
                <span
                  onClick={onOpenBuilder}
                  style={{
                    fontWeight: 700,
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  Genomic Query Builder
                </span>{" "}
                for {genomicBuilderWarningList} queries.
              </>
            )}
          </>
        }
      />
    </Box>
  );
}

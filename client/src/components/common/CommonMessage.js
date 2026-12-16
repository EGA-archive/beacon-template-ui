import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";

// Reusable messages used across the app
export const COMMON_MESSAGES = {
  noMatch: "No match found. Try another filter.",
  loadingTerms: "Loading filtering terms...",
  filteringResults: "Filtering results...",
  doubleFilter:
    "This filter is already in use. Choose another one to continue.",
  doubleValue:
    "This value is already in use. Please change it to a different one.",
  loadingData: "Loading data...",
  fillFields: "Please fill in all the fields",
  addFilter: "Please apply at least one filter to run this search.",
  singleGenomicQuery: "Only one genomic query can be added at a time.",
  incompleteFilter:
    "Please fill in the current filter value before adding a new one.",
  // Shown in full by GenomicSearchMessage, which adds the query types that
  // can be typed in the search bar or need the Genomic Query Builder,
  // built from the query types enabled in config.json.
  invalidGenomicQuery: "The entered value is not a valid Sequence Query.",
  invalidFormat:
    "Unrecognized genomic query format. Please use 22-16050528-C-A or 22:16050528C>A",
};

// Reusable component to display messages (error or success)
export default function CommonMessage({ text, type }) {
  // Determine alert style based on message type
  const severity =
    type === "error" ? "error" : type === "warning" ? "error" : "success";

  const isWarning = type === "warning";

  return (
    <Stack
      sx={{
        width: "100%",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
      spacing={2}
    >
      <Alert
        severity={severity}
        sx={{
          width: "80%",
          justifyContent: "center",
          alignItems: "center",
          ...(isWarning && {
            backgroundColor: "#fdead5",
            color: "#2B2B2B",
          }),
        }}
      >
        {text}
      </Alert>
    </Stack>
  );
}

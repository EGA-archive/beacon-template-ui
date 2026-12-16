import {
  Box,
  Typography,
  Select,
  MenuItem,
  InputBase,
  Button,
  FormControl,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import { useEffect, useState } from "react";
import { useSelectedEntry } from "../context/SelectedEntryContext";
import CommonMessage, { COMMON_MESSAGES } from "../common/CommonMessage";
import config from "../../config/runtimeConfig";
import CancelIcon from "@mui/icons-material/Cancel";
import { alpha } from "@mui/material/styles";
import { lighten } from "@mui/material/styles";
import { capitalize } from "../common/textFormatting";
import { getSelectableScopeStyles } from "../styling/selectableScopeStyles";
import {
  formatAlphanumericInput,
  isDuplicateAlphanumericFilter,
  saveAlphanumericFilter,
} from "./alphanumericFilterUtils";

// FilterTermsExtra allows users to add a custom alphanumeric filter
// It provides:
// - a dropdown to select the operator (> = < ≠ contains does-not-contain)
// - an input field to enter the value
// - a "+" button to confirm and add the filter
// - a "x" button to delete the insertion of the filter
// - basic validation to prevent empty submissions and duplicates
//
// It is also used to edit an applied alphanumeric filter: clicking its chip in
// "Query Applied" opens this section prefilled (extraFilter.editingKey,
// initialOperator, initialValue) and saving replaces that filter in place.
//
// When the filter has more than one scope, the scope is chosen here too.

export default function FilterTermsExtra() {
  // Access global state and setters from context
  const {
    extraFilter,
    setExtraFilter,
    setSelectedFilter,
    setIsExtraFilterValid,
    entryTypes,
  } = useSelectedEntry();

  // Local state to hold operator, input value, and error message
  const [selectedOperator, setSelectedOperator] = useState("=");
  const [selectedValue, setSelectedValue] = useState("");
  const [selectedScope, setSelectedScope] = useState(null);
  const [error, setError] = useState("");

  // True when the user is changing a filter that is already applied
  const isEditing = Boolean(extraFilter?.editingKey);
  const scopeOptions = extraFilter?.scopes || [];
  const hasMultipleScopes = scopeOptions.length > 1;

  // Prefill the inputs whenever a different filter is opened
  useEffect(() => {
    setSelectedOperator(extraFilter?.initialOperator ?? "=");
    setSelectedValue(extraFilter?.initialValue ?? "");
    setSelectedScope(extraFilter?.scope ?? null);
    setError("");
  }, [extraFilter]);

  const bgPrimaryLight = alpha(config.ui.colors.primary, 0.05);
  const bgPrimary = lighten(config.ui.colors.primary, 0.8);
  // const bgPrimaryLight = config.ui.colors.primary;

  // Any single Entry Type uses the same spacing before this section.
  const isSingleEntryType = entryTypes.length === 1;

  // Used to scroll the container into view when a new alphanumeric filter is active
  const { valueInputRef } = useSelectedEntry();

  // When a new filter is selected, scroll to this section smoothly
  useEffect(() => {
    if (extraFilter && valueInputRef?.current) {
      valueInputRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [extraFilter, valueInputRef]);

  // Main function that runs when the "+" button is clicked
  const handleAddFilter = () => {
    setError("");

    // Step 1. If the input is empty, show an error and stop
    if (!selectedValue) {
      setError(COMMON_MESSAGES.fillFields);
      setSelectedValue("");
      setTimeout(() => setError(""), 3000);
      return;
    }

    // Step 2. If there is a value, continue
    setSelectedFilter((prevFilters) => {
      // Create a guaranteed unique key for this new filter
      const uniqueId = `common-free-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 7)}`;

      // Step 3. Format the operator and value as the backend expects them
      // (LIKE and !LIKE are sent as = and ! with the value wrapped in %)
      const {
        operator: formattedOperator,
        value: formattedValue,
        operatorDisplay,
      } = formatAlphanumericInput(selectedOperator, selectedValue);

      // Check if this same filter already exists
      // (when editing, the filter being edited does not count)
      const isDuplicate =
        extraFilter.type === "alphanumeric" &&
        isDuplicateAlphanumericFilter(prevFilters, {
          id: extraFilter.id,
          key: extraFilter.key,
          operator: formattedOperator,
          value: formattedValue,
          scope: selectedScope,
          editingKey: extraFilter.editingKey,
        });

      if (isDuplicate) {
        setError(COMMON_MESSAGES.doubleFilter);
        setSelectedValue("");
        setTimeout(() => setError(""), 3000);
        return prevFilters;
      }

      // Step 4. If no duplicates, create the new filter object
      const extraFilterCustom = {
        id: extraFilter.id,
        key: uniqueId,
        label: `${extraFilter.label} ${operatorDisplay} ${selectedValue}`,
        filterLabel: extraFilter.label,
        operatorDisplay,
        displayValue: selectedValue,
        operator: formattedOperator,
        value: formattedValue,
        scope: selectedScope || null,
        scopes: extraFilter.scopes || [],
        type: extraFilter.type || "alphanumeric",
        originalKey: extraFilter.key,
        bgColor: selectedScope?.includes("genomicVariation")
          ? "genomic"
          : undefined,
      };

      const newKey = `${extraFilter.id || uniqueId}-${
        selectedScope || "noScope"
      }`;

      if (extraFilter.setAddedFilters) {
        extraFilter.setAddedFilters((prevSet) => {
          const newSet = new Set(prevSet);
          newSet.add(newKey);

          setTimeout(() => {
            extraFilter.setAddedFilters((current) => {
              const updated = new Set(current);
              updated.delete(newKey);
              return updated;
            });
          }, 3000);

          return newSet;
        });
      }

      // Step 5. Reset all local inputs after successfully adding the filter
      setIsExtraFilterValid(true);
      extraFilter.onComplete?.();
      setExtraFilter(null);
      setSelectedOperator("=");
      setSelectedValue("");

      // Editing replaces the filter where it is; otherwise add it at the end
      return saveAlphanumericFilter(
        prevFilters,
        extraFilterCustom,
        extraFilter.editingKey
      );
    });
  };

  // Runs when user clicks the Cancel (X) button
  const handleCancelFilter = () => {
    setSelectedOperator("=");
    setSelectedValue("");
    setSelectedScope(null);
    setError("");
    extraFilter?.onComplete?.();
    setExtraFilter(null);
    setIsExtraFilterValid(true);
  };

  // Keep the Search button disabled while an alphanumeric value is pending
  useEffect(() => {
    if (extraFilter?.type === "alphanumeric") {
      setIsExtraFilterValid(false);
      return;
    }

    setIsExtraFilterValid(true);
  }, [extraFilter, setIsExtraFilterValid]);

  const primary = config.ui.colors.primary;

  return (
    <Box
      ref={valueInputRef}
      sx={{
        display: "flex",
        gap: 2,
        pt: 2,
        justifyContent: "center",
        alignItems: "center",
        flexWrap: "wrap",
        mt: isSingleEntryType ? 2 : 0,
        borderRadius: "10px",
        // Color change
        // border: "1px solid #E0E0E0",
        backgroundColor: bgPrimaryLight,
        border: `1px solid ${primary}`,
        padding: "15px 15px",
      }}
    >
      {/* Label showing which filter the user is filling in */}
      <Box>
        <Typography
          sx={{
            color: "black",
            fontSize: "14px",
            fontFamily: '"Open Sans", sans-serif',
            minWidth: "80px",
          }}
        >
          {isEditing ? "Edit value for" : "Insert value for"}{" "}
          <strong>{extraFilter?.label || extraFilter?.key || "filter"}</strong>:
        </Typography>
      </Box>

      {/* Operator dropdown */}
      <Box>
        <FormControl
          sx={{
            minWidth: 60,
            border: `1px solid ${config.ui.colors.primary}`,
            borderRadius: "10px",
            transition: "flex 0.3s ease",
            backgroundColor: "white",
            "& .MuiOutlinedInput-notchedOutline": {
              border: "none",
            },

            "& .MuiSelect-select": {
              padding: "5px 12px",
            },
          }}
          size="small"
        >
          <Select
            labelId="select-value"
            id="select-value"
            value={selectedOperator}
            displayEmpty
            onChange={(e) => setSelectedOperator(e.target.value)}
            sx={{
              "& .MuiInputBase-root": {
                border: "none",
              },
              "& fieldset": {
                border: "none",
              },
              p: 0,
            }}
          >
            <MenuItem value="=">{"="}</MenuItem>
            <MenuItem value=">">{">"}</MenuItem>
            <MenuItem value="<">{"<"}</MenuItem>
            <MenuItem value="!">{"≠"}</MenuItem>
            <MenuItem value="LIKE">{"contains"}</MenuItem>
            <MenuItem value="!LIKE">{"does not contain"}</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Input field for alphanumeric value */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          border: `1.5px solid ${config.ui.colors.primary}`,
          borderRadius: "10px",
          backgroundColor: "#fff",
          transition: "flex 0.3s ease",
          fontFamily: '"Open Sans", sans-serif',
          padding: "1px 12px",
          minWidth: "100px",
        }}
      >
        <InputBase
          type="text"
          placeholder="Value"
          value={selectedValue}
          onChange={(e) => setSelectedValue(e.target.value)}
          sx={{
            fontFamily: '"Open Sans", sans-serif',
            fontSize: "14px",
          }}
        />
      </Box>

      {/* Scope selector, only when the filter has more than one scope */}
      {hasMultipleScopes && (
        <Box
          data-cy="extra-filter-scopes"
          sx={{ display: "flex", alignItems: "center", flexWrap: "wrap" }}
        >
          <Typography
            sx={{
              fontSize: "14px",
              fontFamily: '"Open Sans", sans-serif',
              mr: 1,
            }}
          >
            Scope:
          </Typography>
          {scopeOptions.map((scopeOption) => {
            const isSelected = scopeOption === selectedScope;

            return (
              <Button
                key={scopeOption}
                variant={isSelected ? "contained" : "outlined"}
                onClick={() => setSelectedScope(scopeOption)}
                sx={getSelectableScopeStyles(isSelected)}
              >
                {capitalize(scopeOption)}
              </Button>
            );
          })}
        </Box>
      )}

      {/* Add + Cancel buttons */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          fontFamily: '"Open Sans", sans-serif',
          p: 0,
          gap: 2,
        }}
      >
        <Button
          data-cy="extra-filter-add"
          aria-label={isEditing ? "Save filter" : "Add filter"}
          variant="outlined"
          onClick={handleAddFilter}
          sx={{
            textTransform: "none",
            fontSize: "14px",
            fontWeight: 400,
            fontFamily: '"Open Sans", sans-serif',
            backgroundColor: "white",
            border: `1px solid ${config.ui.colors.primary}`,
            color: config.ui.colors.primary,
            borderRadius: "50%",
            width: "30px",
            height: "30px",
            minWidth: "30px",
            minHeight: "30px",
            padding: 0,

            "&:hover": {
              backgroundColor: config.ui.colors.primary,
              color: "white",
            },
          }}
        >
          {isEditing ? (
            <CheckIcon fontSize="small" />
          ) : (
            <AddIcon fontSize="small" />
          )}
        </Button>

        <CancelIcon
          onClick={handleCancelFilter}
          fontSize="small"
          sx={{
            textTransform: "none",
            fontSize: "14px",
            fontWeight: 400,
            fontFamily: '"Open Sans", sans-serif',
            border: "1px solid #e0e0e0",
            backgroundColor: "white",
            color: "#9e9e9e",
            borderRadius: "50%",
            width: "30px",
            height: "30px",
            minWidth: "30px",
            minHeight: "30px",
            padding: 0,

            "&:hover": {
              backgroundColor: "#8B0000",
              color: "white",
            },
          }}
        />
      </Box>

      {/* Display error message if needed */}
      {error && <CommonMessage text={error} type="error" />}
    </Box>
  );
}

const Joi = require("joi");

// Validation rules for the config.json

const nonEmptyString = Joi.string().trim().min(1);

const hexColor = Joi.string()
  .pattern(/^#[0-9A-Fa-f]{6}$/)
  .messages({
    "string.pattern.base":
      'Color must be a valid 6-digit hex value (e.g. "#3176B1")',
  });

const httpUrl = Joi.string()
  .uri({ scheme: ["http", "https"] })
  .messages({
    "string.uri": "URL must be a valid HTTP or HTTPS URL",
  });

const httpsUrl = Joi.string()
  .uri({ scheme: ["https"] })
  .messages({
    "string.uri": "URL must be a valid HTTPS URL",
  });

const relativePath = Joi.string().uri({ relativeOnly: true });

/**
 * Genomic reference name.
 * The value must be a non-empty string.
 * Valid reference names are determined by
 * genomicQueries.chromosomeLibrary and are validated
 * later through cross-field configuration validation.
 * An optional "chr" prefix is handled during that validation.
 */
const referenceName = nonEmptyString;

/**
 * Normalizes a reference name before comparing it
 * with genomicQueries.chromosomeLibrary.
 *
 * "chr" is treated as an optional prefix and comparison
 * is case-insensitive.
 */
const normalizeReferenceName = (value) =>
  value.replace(/^chr/i, "").toUpperCase();

/**
 * Uppercase IUPAC nucleotide codes, excluding U.
 * "." and "-" are accepted as standalone values.
 */
const nucleotideSequence = Joi.string()
  .pattern(/^(?:[ACGTRYSWKMBDHVN]+|[.-])$/)
  .messages({
    "string.pattern.base":
      "Only uppercase IUPAC nucleotide codes excluding U are allowed. '.' and '-' are allowed as standalone values.",
  });

/**
 * Backend identifiers currently recognized as genomic variation.
 *
 * These are not display labels and are not used to restrict
 * entryTypesOrder.
 */
const GENOMIC_VARIATION_ENTRY_TYPES = [
  "g_variants",
  "genomicVariations",
  "genomicVariation",
];

/**
 * Maps annotation queryType labels to the corresponding
 * genomicQueryTypes configuration switch.
 */
const GENOMIC_QUERY_TYPE_CONFIG_KEYS = {
  "Gene ID": "geneId",
  "Range Query": "rangeQuery",
  "Bracket Query": "bracketQuery",
  "Sequence Query": "sequenceQuery",
  "Genomic Allele Query (HGVS)": "hgvsQuery",
};

const CODE_PROVIDED_GENOMIC_ANNOTATION_CATEGORY = "Molecular Effects";

/**
 * Default amino-acid notations available in the Genomic Query Builder.
 * Includes both standard three-letter and one-letter amino-acid codes.
 * Stop codons are represented by "Ter" and "*".
 * Deployers may override this list in config.json to match their data.
 */
const DEFAULT_AMINO_ACID_NOTATION = [
  "Ala",
  "Cys",
  "Asp",
  "Glu",
  "Phe",
  "Gly",
  "His",
  "Ile",
  "Lys",
  "Leu",
  "Met",
  "Asn",
  "Pro",
  "Gln",
  "Arg",
  "Ser",
  "Thr",
  "Val",
  "Trp",
  "Tyr",
  "A",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "K",
  "L",
  "M",
  "N",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "V",
  "W",
  "Y",
  "Ter",
  "*",
];

const DEFAULT_COOKIE_MESSAGE =
  "This website uses cookies and limited processing of personal data in order to function.";

const DEFAULT_COOKIE_BUTTON_TEXT = "I understand";

/**
 * About page content.
 * All three sections are individually optional.
 */
const aboutLogoSource = Joi.alternatives().try(relativePath, httpUrl);

const aboutContentSchema = Joi.object({
  logos: Joi.array().items(aboutLogoSource).min(1).optional(),

  descriptions: Joi.array().items(nonEmptyString).min(1).optional(),

  fundingOrgs: Joi.array()
    .items(
      Joi.object({
        title: nonEmptyString.required(),

        logos: Joi.array().items(aboutLogoSource).min(1).required(),
      })
    )
    .min(1)
    .optional(),
});

const DEFAULT_OIDC_SCOPE =
  "openid profile email ga4gh_passport_v1 offline_access";

/**
 * OIDC configuration.
 *
 * References:
 * oidc-react AuthProvider:
 * https://github.com/bjerkio/oidc-react/blob/main/src/auth-context-interface.ts
 *
 * oidc-client-ts UserManager settings:
 * https://authts.github.io/oidc-client-ts/interfaces/UserManagerSettings.html
 *
 * OpenID Connect Discovery:
 * https://openid.net/specs/openid-connect-discovery-1_0.html
 *
 * When login is enabled, authority and redirectUri are required.
 * The client ID and secret are read from .env (REACT_APP_OIDC_CLIENT_ID / REACT_APP_OIDC_CLIENT_SECRET).
 *
 * Other supported settings are optional and can be configured by deployers when needed.
 */
const oidcSchema = Joi.object({
  /**
   * Client identifier registered with the OIDC provider.
   */
  clientId: nonEmptyString.optional(),

  /**
   * OIDC provider / issuer URL.
   * OpenID Connect requires the issuer to use HTTPS.
   */
  authority: httpsUrl.optional(),

  /**
   * Application callback URL after authentication.
   * HTTP is allowed for local development.
   * HTTPS should be used in production.
   */
  redirectUri: httpUrl.optional(),

  /**
   * Automatically redirect unauthenticated users to login.
   * oidc-react defaults this to true when omitted.
   */
  autoSignIn: Joi.boolean().optional().messages({
    "boolean.base": "auth.oidc.autoSignIn must be either true or false",
  }),

  /**
   * Requested OIDC scopes.
   * Deployers may override this when using another provider.
   */
  scope: nonEmptyString.default(DEFAULT_OIDC_SCOPE),

  /**
   * Automatically attempt to renew the access token.
   * oidc-client-ts defaults this to true.
   */
  automaticSilentRenew: Joi.boolean().optional().messages({
    "boolean.base":
      "auth.oidc.automaticSilentRenew must be either true or false",
  }),

  /**
   * Optional callback URL used for silent renewal.
   */
  silentRedirectUri: httpUrl.optional(),

  /**
   * Optional URL to return to after logout.
   */
  postLogoutRedirectUri: httpUrl.optional(),

  /**
   * Load additional identity information from UserInfo.
   */
  loadUserInfo: Joi.boolean().optional().messages({
    "boolean.base": "auth.oidc.loadUserInfo must be either true or false",
  }),

  /**
   * Automatically redirect to the provider when silent renewal fails.
   * oidc-react defaults this to true.
   */
  autoSignOut: Joi.boolean().optional().messages({
    "boolean.base": "auth.oidc.autoSignOut must be either true or false",
  }),

  /**
   * Optional redirect URL used for popup authentication.
   */
  popupRedirectUri: httpUrl.optional(),

  /**
   * Window target used for popup authentication.
   */
  popupWindowTarget: nonEmptyString.optional(),

  /**
   * Additional query parameters sent to the authorization endpoint.
   */
  extraQueryParams: Joi.object()
    .pattern(nonEmptyString, Joi.string())
    .optional(),

  /**
   * Optional manually supplied OIDC provider metadata.
   */
  metadata: Joi.object().unknown(true).optional(),
});

const authSchema = Joi.object({
  oidc: oidcSchema,
});

const requiredAuthSchema = authSchema
  .fork(
    ["oidc", "oidc.authority", "oidc.redirectUri"],
    (field) => field.required()
  )
  .required();

/**
 * Genomic query type switches.
 * The relationship requiring at least one enabled query type is validated at UI level when a genomic variation entry type is present.
 */
const genomicQueryTypesSchema = Joi.object({
  sequenceQuery: Joi.boolean().default(true),
  geneId: Joi.boolean().default(true),
  rangeQuery: Joi.boolean().default(true),
  bracketQuery: Joi.boolean().default(true),
  hgvsQuery: Joi.boolean().default(true),
});

/**
 * Genomic query configuration.
 * chromosomeLibrary, queryByAminoacidChange and aminoAcidNotation are shared across genomic-query features.
 * The Genomic Query Builder configuration is required when genomicQueries is configured.
 */
const genomicQueriesSchema = Joi.object({
  /**
   * Shared chromosome / reference-name library.
   * This is defined at genomicQueries level because it is used by the genomic input, genomic annotations and query builder.
   * Cross-validation against referenceName is handled separately.
   */
  chromosomeLibrary: Joi.array()
    .items(nonEmptyString)
    .min(1)
    .unique()
    .required()
    .messages({
      "any.required": "chromosomeLibrary is required under genomicQueries",
      "array.min": "At least one chromosome must be provided",
      "array.unique": "chromosomeLibrary values must be unique",
    }),

  /**
   * Controls whether amino-acid change inputs are available.
   * This setting is shared by the Genomic Query Builder and genomic annotation examples.
   */
  queryByAminoacidChange: Joi.boolean().default(true),

  /**
   * Amino-acid notations available in the Genomic Query Builder
   * and genomic annotation examples.
   *
   * When amino-acid change queries are enabled and this setting is omitted,
   * the standard one-letter and three-letter amino-acid codes are used.
   *
   * Deployers may override the list to match the amino-acid annotations
   * supported by their data, including adding custom values.
   */
  aminoAcidNotation: Joi.when("queryByAminoacidChange", {
    is: true,

    then: Joi.array()
      .items(nonEmptyString)
      .min(1)
      .unique()
      .default(DEFAULT_AMINO_ACID_NOTATION)
      .messages({
        "array.min":
          "At least one amino-acid notation must be provided when queryByAminoacidChange is true",
        "array.unique": "aminoAcidNotation values must be unique",
      }),

    otherwise: Joi.array().items(nonEmptyString).min(1).unique().optional(),
  }),

  /**
   * Query types available in the UI.
   */
  genomicQueryTypes: genomicQueryTypesSchema.required(),

  /**
   * Optional example displayed in the genomic search input.
   * When provided, all four fields are required.
   */
  searchInputExample: Joi.object({
    referenceName: referenceName.required(),

    position: Joi.number().integer().min(0).required().messages({
      "number.base": "position must be a number",
      "number.integer": "position must be an integer",
      "number.min": "position cannot be negative",
    }),

    referenceBases: nucleotideSequence.required(),

    alternateBases: nucleotideSequence.required(),
  }).optional(),
});

/**
 * Genomic annotation query examples.
 * Categories are configurable.
 * Each example contains:
 * - queryType
 * - queryParams
 * - optional custom label
 *
 * If label is omitted, the UI will infer it from queryParams.
 */

const geneIdAnnotationSchema = Joi.object({
  label: nonEmptyString.optional(),
  queryType: Joi.string().valid("Gene ID").required(),

  queryParams: Joi.object({
    geneId: nonEmptyString.required(),

    refAa: nonEmptyString.optional(),

    aaPosition: Joi.alternatives()
      .try(
        Joi.number().integer().positive(),
        Joi.string().pattern(/^[1-9]\d*$/)
      )
      .optional(),

    altAa: nonEmptyString.optional(),
  })
    /**
     * Amino-acid information must either be fully provided
     * or fully omitted.
     */
    .and("refAa", "aaPosition", "altAa")
    .required(),
});

const sequenceAnnotationSchema = Joi.object({
  label: nonEmptyString.optional(),
  queryType: Joi.string().valid("Sequence Query").required(),
  queryParams: Joi.object({
    assemblyId: nonEmptyString.required(),
    referenceName: referenceName.required(),
    start: Joi.array()
      .items(Joi.number().integer().min(0))
      .length(1)
      .required(),
    referenceBases: nucleotideSequence.required(),
    alternateBases: nucleotideSequence.required(),
  }).required(),
});

const rangeAnnotationSchema = Joi.object({
  label: nonEmptyString.optional(),
  queryType: Joi.string().valid("Range Query").required(),
  queryParams: Joi.object({
    assemblyId: nonEmptyString.required(),
    referenceName: referenceName.required(),
    start: Joi.array()
      .items(Joi.number().integer().min(0))
      .length(1)
      .required(),
    end: Joi.array().items(Joi.number().integer().min(1)).length(1).required(),
  })
    .custom((value, helpers) => {
      if (value.start[0] > value.end[0]) {
        return helpers.message(
          "Range Query start position cannot be greater than end position"
        );
      }
      return value;
    }, "Range Query coordinate validation")
    .required(),
});

const bracketAnnotationSchema = Joi.object({
  label: nonEmptyString.optional(),
  queryType: Joi.string().valid("Bracket Query").required(),
  queryParams: Joi.object({
    assemblyId: nonEmptyString.required(),
    referenceName: referenceName.required(),
    start: Joi.array()
      .items(Joi.number().integer().min(0))
      .length(2)
      .required(),
    end: Joi.array().items(Joi.number().integer().min(1)).length(2).required(),
  })
    .custom((value, helpers) => {
      if (value.start[0] > value.start[1]) {
        return helpers.message(
          "Bracket Query start minimum cannot be greater than start maximum"
        );
      }
      if (value.end[0] > value.end[1]) {
        return helpers.message(
          "Bracket Query end minimum cannot be greater than end maximum"
        );
      }
      return value;
    }, "Bracket Query coordinate validation")
    .required(),
});

const hgvsAnnotationSchema = Joi.object({
  label: nonEmptyString.optional(),

  queryType: Joi.string().valid("Genomic Allele Query (HGVS)").required(),

  queryParams: Joi.object({
    genomicAlleleShortForm: nonEmptyString.required(),
  }).required(),
});

/**
 * Any configured genomic annotation example must match
 * one of the supported genomic query structures.
 */
const genomicAnnotationExampleSchema = Joi.alternatives().try(
  geneIdAnnotationSchema,
  sequenceAnnotationSchema,
  rangeAnnotationSchema,
  bracketAnnotationSchema,
  hgvsAnnotationSchema
);

/**
 * Main runtime configuration schema.
 */
const schema = Joi.object({
  beaconType: Joi.string().valid("singleBeacon", "networkBeacon").required(),

  apiUrl: httpUrl.required(),

  assemblyId: Joi.array()
    .items(nonEmptyString)
    .min(1)
    .default(["GRCh38", "GRCh37"])
    .messages({
      "array.min": "At least one assemblyId must be provided",
    }),

  /**
   * Variant Types available in the Genomic Query Builder.
   *
   * Optional. If omitted, the standard Variant Types are used.
   * It can also be set to an empty array if no Variant Types should be available.
   */
  variantType: Joi.array()
    .items(
      Joi.string()
        .pattern(/^[A-Za-z0-9_]+$/)
        .messages({
          "string.pattern.base":
            "Variant Type must contain only letters, numbers, or underscores",
        })
    )
    .optional()
    .default(["SNP", "DEL", "DUP", "INV", "INS", "CNV", "BND"]),

  /**
   * Defines whether users enter genomic query coordinates as 0-based.
   * When false, coordinates are entered as 1-based and converted to
   * 0-based before being sent to the Beacon backend.
   * Optional. Defaults to false (1-based input).
   * When provided, the value must be either true or false.
   */
  enableZeroBasedQueryInput: Joi.boolean().default(false).messages({
    "boolean.base": "enableZeroBasedQueryInput must be either true or false",
  }),

  // UI configuration
  ui: Joi.object({
    title: Joi.string().trim().min(3).max(100).required(),
    favicon: Joi.alternatives().try(relativePath, httpUrl).optional(),

    /**
     * UI colors.
     * Defaults are used when a color is not provided.
     * If provided, colors cannot be empty and must be valid 6-digit hex values.
     */
    colors: Joi.object({
      primary: hexColor.default("#3176B1"),
      darkPrimary: hexColor.default("#173D5D"),
      secondary: hexColor.default("#FFE4D4"),
    }).default(),

    /**
     * Main and founder logos.
     * The main logo is optional and can use a relative path or URL.
     * Founder logos require a src, while the external url is optional.
     */
    logos: Joi.object({
      main: Joi.alternatives().try(relativePath, httpUrl).optional(),
      founders: Joi.array()
        .items(
          Joi.object({
            src: Joi.alternatives().try(relativePath, httpUrl).required(),
            url: httpUrl.optional(),
          })
        )
        .max(6)
        .optional(),
    }).required(),

    /**
     * External navigation links.
     * The feature is disabled by default.
     * When enabled, between 1 and 2 external links must be provided.
     * When disabled, the links may remain configured but are not displayed.
     */
    showExternalNavBarLink: Joi.boolean().default(false),
    externalNavBarLink: Joi.alternatives().conditional(
      "showExternalNavBarLink",
      {
        is: true,

        then: Joi.array()
          .items(
            Joi.object({
              label: Joi.string().trim().min(1).max(30).required(),
              url: httpUrl.required(),
            })
          )
          .min(1)
          .max(2)
          .required()
          .messages({
            "array.min":
              "At least one external navigation link must be provided when showExternalNavBarLink is true",
            "array.max":
              "A maximum of 2 external navigation links is supported",
          }),

        otherwise: Joi.array()
          .items(
            Joi.object({
              label: Joi.string().trim().min(1).max(30).required(),
              url: httpUrl.required(),
            })
          )
          .max(2)
          .optional()
          .messages({
            "array.max":
              "A maximum of 2 external navigation links is supported",
          }),
      }
    ),

    /**
     * About page.
     * The page is disabled by default.
     * When enabled, at least one content section must be provided.
     * When disabled, About content may remain configured.
     */
    showAboutPage: Joi.boolean().default(false),

    about: aboutContentSchema.when("showAboutPage", {
      is: true,

      then: aboutContentSchema
        .or("logos", "descriptions", "fundingOrgs")
        .required(),

      otherwise: aboutContentSchema.optional(),
    }),

    showContactPage: Joi.boolean().default(false),
    contactEmail: Joi.string()
      .email({ tlds: { allow: false } })
      .when("showContactPage", {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),

    // Download functionality
    download: Joi.object({
      enabled: Joi.boolean().default(true).messages({
        "boolean.base": "download.enabled must be either true or false",
      }),

      maxRecordsDownloadableLimit: Joi.number().integer().min(1).default(10000),
    }).default(),

    /**
     * Cookie consent
     * Text receives defaults when omitted.
     * Links are optional and may be replaced, removed,or extended by deployers.
     * Every link object must contain both label and URL.
     */
    cookies: Joi.object({
      enabled: Joi.boolean().default(true).messages({
        "boolean.base": "cookies.enabled must be either true or false",
      }),

      message: nonEmptyString.when("enabled", {
        is: true,
        then: Joi.required().default(DEFAULT_COOKIE_MESSAGE),
        otherwise: Joi.optional(),
      }),

      buttonText: nonEmptyString.when("enabled", {
        is: true,
        then: Joi.required().default(DEFAULT_COOKIE_BUTTON_TEXT),
        otherwise: Joi.optional(),
      }),

      links: Joi.array()
        .items(
          Joi.object({
            label: nonEmptyString.required().messages({
              "string.empty": "Cookie link label cannot be empty",
              "any.required": "Cookie link label is required",
            }),

            url: httpUrl.required().messages({
              "string.empty": "Cookie link URL cannot be empty",
              "any.required":
                "Cookie link URL is required when a label is provided",
            }),
          })
        )
        .default([]),
    }).default(),

    // Show or hide the login option
    showLogin: Joi.boolean().default(false).messages({
      "boolean.base": "showLogin must be either true or false",
    }),

    // IMPACT only: disable login while keeping the option visible
    disableLogin: Joi.boolean().default(false).messages({
      "boolean.base": "disableLogin must be either true or false",
    }),

    // IMPACT only: enable demo mode
    demoMode: Joi.boolean().default(false).messages({
      "boolean.base": "demoMode must be either true or false",
    }),

    auth: authSchema.when("showLogin", {
      is: true,
      then: requiredAuthSchema,
      otherwise: authSchema.optional(),
    }),

    /**
     * Entry type ordering
     * Entry type identifiers are defined by the backend.
     * No fixed list or maximum is imposed here.
     * If omitted, the UI uses the default preferred order.
     * If provided, the deployer may override that order.
     */
    entryTypesOrder: Joi.array()
      .items(nonEmptyString)
      .unique()
      .default([
        "g_variants",
        "individuals",
        "biosamples",
        "analyses",
        "cohorts",
        "datasets",
        "runs",
      ]),

    /**
     * Common filters.
     * Every filterLabels key must correspond to a category declared in filterCategories.
     * A declared category may contain an empty filter array.
     * If all configured categories contain no filters, the Common Filters section is hidden by the UI.
     */
    commonFilters: Joi.object({
      filterCategories: Joi.array()
        .items(Joi.string().trim().min(1).max(50))
        .min(1)
        .max(4)
        .unique()
        .required(),

      filterLabels: Joi.object()
        .pattern(
          Joi.string().trim().min(1).max(50),
          Joi.array()
            .items(
              Joi.object({
                id: nonEmptyString.required(),

                type: Joi.string()
                  .valid(
                    "ontology",
                    "alphanumeric",
                    "ontologyTerm",
                    "customTerm",
                    "custom"
                  )
                  .required(),
                key: Joi.string().trim().min(1).max(100).required(),
                label: Joi.string().trim().min(1).max(100).required(),
                scopes: Joi.array().items(nonEmptyString).optional(),
              })
            )
            .max(6)
        )
        .required(),
    })
      .custom((value, helpers) => {
        /**
         * Every filterLabels key must correspond to a category
         * declared in filterCategories.
         */
        const unknownCategories = Object.keys(value.filterLabels).filter(
          (category) => !value.filterCategories.includes(category)
        );

        if (unknownCategories.length > 0) {
          return helpers.message(
            `filterLabels contains categories not listed in filterCategories: ${unknownCategories.join(
              ", "
            )}`
          );
        }

        /**
         * When commonFilters is configured, at least one
         * actual filter must be provided.
         */
        const hasConfiguredFilter = Object.values(value.filterLabels).some(
          (filters) => filters.length > 0
        );

        if (!hasConfiguredFilter) {
          return helpers.message(
            "commonFilters must contain at least one configured filter"
          );
        }

        return value;
      }, "Filter category validation")
      .optional(),

    /**
     * Genomic annotations
     * Category names and their order are configurable.
     * A maximum of three configurable categories is supported, plus the optional code-provided "Molecular Effects" category.
     * Molecular Effects can be enabled through annotationCategories, but its labels are provided by the application/backend and must not be configured inside annotationLabels.
     * Every annotationLabels key must correspond to a category declared in annotationCategories.
     */
    genomicAnnotations: Joi.object({
      annotationCategories: Joi.array()
        .items(Joi.string().trim().min(1).max(50))
        .min(1)
        .max(4)
        .unique()
        .required()
        .messages({
          "any.required":
            "annotationCategories is required under genomicAnnotations",

          "array.min":
            "At least one genomic annotation category must be provided",

          "array.max":
            "A maximum of 4 genomic annotation categories is supported",

          "array.unique": "Genomic annotation category names must be unique",
        }),

      annotationLabels: Joi.object()
        .pattern(
          Joi.string().trim().min(1).max(50),
          Joi.array().items(genomicAnnotationExampleSchema).min(1).max(6)
        )
        .optional(),
    })
      .custom((value, helpers) => {
        const annotationLabels = value.annotationLabels || {};

        const configurableCategories = value.annotationCategories.filter(
          (category) => category !== CODE_PROVIDED_GENOMIC_ANNOTATION_CATEGORY
        );

        /**
         * Molecular Effects is populated by application/backend logic and therefore cannot be manually configured in annotationLabels.
         */
        if (
          Object.prototype.hasOwnProperty.call(
            annotationLabels,
            CODE_PROVIDED_GENOMIC_ANNOTATION_CATEGORY
          )
        ) {
          return helpers.message(
            `"${CODE_PROVIDED_GENOMIC_ANNOTATION_CATEGORY}" must not be configured in annotationLabels`
          );
        }

        /**
         * A maximum of three user-configurable categories is supported.
         * Molecular Effects does not count toward this limit.
         */
        if (configurableCategories.length > 3) {
          return helpers.message(
            "A maximum of 3 configurable genomic annotation categories is supported"
          );
        }

        /**
         * Every annotationLabels key must exist in annotationCategories.
         */
        const unknownCategories = Object.keys(annotationLabels).filter(
          (category) => !value.annotationCategories.includes(category)
        );

        if (unknownCategories.length > 0) {
          return helpers.message(
            `annotationLabels contains categories not listed in annotationCategories: ${unknownCategories.join(
              ", "
            )}`
          );
        }

        /**
         * Every configurable category must have a matching annotationLabels array.
         * Molecular Effects is excluded because its values come from the application/backend.
         */
        const missingCategories = value.annotationCategories.filter(
          (category) =>
            category !== CODE_PROVIDED_GENOMIC_ANNOTATION_CATEGORY &&
            !annotationLabels[category]
        );

        if (missingCategories.length > 0) {
          return helpers.message(
            `annotationCategories contains categories with no annotationLabels: ${missingCategories.join(
              ", "
            )}`
          );
        }

        /**
         * Prevent duplicate annotation examples within the same category.
         */
        for (const [category, annotations] of Object.entries(
          annotationLabels
        )) {
          const seenAnnotations = new Set();

          for (const annotation of annotations) {
            const annotationKey = `${annotation.queryType}:${JSON.stringify(
              annotation.queryParams
            )}`;

            if (seenAnnotations.has(annotationKey)) {
              return helpers.message(
                `Genomic annotation category "${category}" contains a duplicate annotation example`
              );
            }

            seenAnnotations.add(annotationKey);
          }
        }

        return value;
      }, "Genomic annotation category validation")
      .optional(),

    /**
     * Genomic queries
     * This section is optional at schema-property level.
     * The UI-level relationship validation below makes it mandatory when a genomic variation entry type is present.
     */
    genomicQueries: genomicQueriesSchema.optional(),
  })
    .custom((value, helpers) => {
      const hasGenomicVariants = value.entryTypesOrder?.some((entryType) =>
        GENOMIC_VARIATION_ENTRY_TYPES.includes(entryType)
      );

      if (hasGenomicVariants && !value.genomicQueries) {
        return helpers.message(
          "genomicQueries is required when a recognized genomic variation entry type is present in entryTypesOrder"
        );
      }

      const hasConfiguredAnnotationExamples = Object.values(
        value.genomicAnnotations?.annotationLabels || {}
      ).some((annotations) => annotations.length > 0);

      if (hasConfiguredAnnotationExamples && !value.genomicQueries) {
        return helpers.message(
          "genomicQueries is required when genomic annotation examples are configured"
        );
      }

      /**
       * No genomic queries or configured genomic annotation examples require further query-type validation.
       */
      if (!value.genomicQueries) {
        return value;
      }

      const queryTypes = value.genomicQueries.genomicQueryTypes;

      if (!queryTypes) {
        return value;
      }

      /**
       * When genomic variation is explicitly configured, at least one genomic query type must be enabled.
       */
      if (hasGenomicVariants) {
        const hasEnabledQueryType = Object.values(queryTypes).some(
          (enabled) => enabled === true
        );

        if (!hasEnabledQueryType) {
          return helpers.message(
            "At least one genomic query type must be enabled when a recognized genomic variation entry type is present"
          );
        }
      }

      /**
       * Genomic annotation examples may only use query types that are enabled under genomicQueries.genomicQueryTypes.
       */
      const annotationLabels = value.genomicAnnotations?.annotationLabels || {};

      for (const [category, annotations] of Object.entries(annotationLabels)) {
        for (const annotation of annotations) {
          const configKey =
            GENOMIC_QUERY_TYPE_CONFIG_KEYS[annotation.queryType];

          if (configKey && queryTypes[configKey] !== true) {
            return helpers.message(
              `Genomic annotation category "${category}" uses "${annotation.queryType}", but "${configKey}" is not enabled in genomicQueryTypes`
            );
          }
        }
      }

      return value;
    }, "Genomic query configuration validation")
    .custom((value, helpers) => {
      if (!value.genomicQueries) {
        return value;
      }

      const chromosomeLibrary = value.genomicQueries.chromosomeLibrary || [];

      const normalizedChromosomeLibrary = new Set(
        chromosomeLibrary.map(normalizeReferenceName)
      );

      /**
       * searchInputExample.referenceName must exist in the shared chromosomeLibrary.
       */
      const searchInputReferenceName =
        value.genomicQueries.searchInputExample?.referenceName;

      if (
        searchInputReferenceName &&
        !normalizedChromosomeLibrary.has(
          normalizeReferenceName(searchInputReferenceName)
        )
      ) {
        return helpers.message(
          `searchInputExample referenceName "${searchInputReferenceName}" is not listed in genomicQueries.chromosomeLibrary`
        );
      }

      /**
       * Any genomic annotation example containing referenceName must use a value configured in chromosomeLibrary.
       * This applies to Sequence, Range and Bracket queries.
       */
      const annotationLabels = value.genomicAnnotations?.annotationLabels || {};

      for (const [category, annotations] of Object.entries(annotationLabels)) {
        for (const annotation of annotations) {
          const annotationReferenceName = annotation.queryParams?.referenceName;

          if (
            annotationReferenceName &&
            !normalizedChromosomeLibrary.has(
              normalizeReferenceName(annotationReferenceName)
            )
          ) {
            return helpers.message(
              `Genomic annotation category "${category}" uses referenceName "${annotationReferenceName}", but it is not listed in genomicQueries.chromosomeLibrary`
            );
          }
        }
      }

      return value;
    }, "Genomic reference-name validation")

    .custom((value, helpers) => {
      if (!value.genomicQueries) {
        return value;
      }

      const aminoAcidNotation = value.genomicQueries?.aminoAcidNotation || [];

      const queryByAminoacidChange =
        value.genomicQueries?.queryByAminoacidChange;

      const annotationLabels = value.genomicAnnotations?.annotationLabels || {};

      for (const [category, annotations] of Object.entries(annotationLabels)) {
        for (const annotation of annotations) {
          const { refAa, altAa } = annotation.queryParams || {};

          if ((refAa || altAa) && queryByAminoacidChange !== true) {
            return helpers.message(
              `Genomic annotation category "${category}" uses an amino-acid change, but queryByAminoacidChange is not enabled in genomicQueries`
            );
          }

          if (refAa && !aminoAcidNotation.includes(refAa)) {
            return helpers.message(
              `Genomic annotation category "${category}" uses refAa "${refAa}", but it is not listed in genomicQueries.aminoAcidNotation`
            );
          }

          if (altAa && !aminoAcidNotation.includes(altAa)) {
            return helpers.message(
              `Genomic annotation category "${category}" uses altAa "${altAa}", but it is not listed in genomicQueries.aminoAcidNotation`
            );
          }
        }
      }

      return value;
    }, "Genomic annotation amino-acid validation")

    .required(),
})
  .custom((value, helpers) => {
    const configuredAssemblyIds = value.assemblyId || [];

    const annotationLabels =
      value.ui?.genomicAnnotations?.annotationLabels || {};

    for (const [category, annotations] of Object.entries(annotationLabels)) {
      for (const annotation of annotations) {
        const annotationAssemblyId = annotation.queryParams?.assemblyId;

        if (
          annotationAssemblyId &&
          !configuredAssemblyIds.includes(annotationAssemblyId)
        ) {
          return helpers.message(
            `Genomic annotation category "${category}" uses assemblyId "${annotationAssemblyId}", but it is not listed in the top-level assemblyId configuration`
          );
        }
      }
    }

    return value;
  }, "Genomic annotation assembly validation")
  .prefs({
    /**
     * Reject values such as "true" instead of silently converting them to booleans.
     */
    convert: false,

    /**
     * Collect all validation errors instead of stopping at the first one.
     */
    abortEarly: false,
  });

module.exports = schema;

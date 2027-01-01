// The Localess platform's rules for the Management API, bundled from the Localess platform repository (MIT License,
// Copyright (c) 2020 Lessify GmbH) at commit
// 46f95366ece4ca2396082ae78b07d822cfb3c3db2eae363558e1f4ab5aa36701
// Do not edit it here: run `node scripts/update-platform-rules.mjs [path to the platform checkout]`.
import { z } from "zod";
// packages/shared/src/models/space.model.ts
/** The longest URL of a Visual Editor environment, its placeholders not filled in. */
var PREVIEW_URL_MAX_LENGTH = 2048;
// packages/shared/src/models/common.zod.ts
/**
* A boolean sent as text (a query parameter, an environment variable): exactly `true` or `false`, lowercase; anything
* else is refused. Not `z.coerce.boolean()`, which reads `"false"` as `true` (any non-empty string is).
*/
var zBoolean = z.stringbool({
	truthy: ["true"],
	falsy: ["false"],
	case: "sensitive"
});
z.string().trim().min(2).max(50);
z.string().trim().min(1).max(250);
/** A label of a schema or a translation; the schema imports alone also take one with spaces (`schemaBaseSchema`). */
var zLabel = z.string().min(2).max(50).regex(/^\S+$/, "Labels have no spaces");
/** The description of a schema, a schema's field or a translation. */
var zDescription = z.string().max(250);
z.string().trim().max(PREVIEW_URL_MAX_LENGTH).refine((value) => {
	try {
		const url = new URL(value.replace(/\{[^{}]*\}/g, "x"));
		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
}, "Preview URLs must be absolute http(s) URLs");
// packages/shared/src/models/schema.model.ts
var SchemaType = /* @__PURE__ */ function(SchemaType) {
	SchemaType["ROOT"] = "root";
	SchemaType["NODE"] = "node";
	SchemaType["ENUM"] = "enum";
	return SchemaType;
}({});
/**
* A schema's name (the App API, the push and the web dialog check the same rule): a letter
* first, then letters, digits, `-`, `_` and `.`, a letter or digit last; 2 to {@link SCHEMA_NAME_MAX_LENGTH} characters;
* and taking a type name ({@link schemaTypeName}) that no other schema of the space takes, in any case, and that does
* not start with {@link RESERVED_SCHEMA_PREFIX}.
*/
var SCHEMA_NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/;
/**
* The start of every type name Localess gives its own types: the fixed components of the generated OpenAPI spec
* (`LocalessContent`) and the types the CLI's `type generate` declares (`LocalessContentAsset`). No schema can take one, so
* Localess can add a type without a clash.
*/
var RESERVED_SCHEMA_PREFIX = "Localess";
/**
* The name a schema's types and components take (the CLI's `type generate` and `schema pull`, the SDKs' component
* names): `-`, `_` and `.` separate words, and every word starts upper case, as the name does. `hero-banner`,
* `hero_banner`, `heroBanner` and `HeroBanner` all take `HeroBanner`.
*/
var schemaTypeName = (name) => name.replace(/[-_.]+([a-zA-Z0-9])/g, (_, c) => c.toUpperCase()).replace(/^[a-z]/, (c) => c.toUpperCase());
/**
* Of `names`, the first other than `name` that takes the same type name ({@link schemaTypeName}), in any case: macOS and
* Windows take `HeroCard.tsx` and `Herocard.tsx` for one file.
*/
var schemaTypeNameClash = (name, names) => {
	const typeName = schemaTypeName(name).toLowerCase();
	for (const it of names) if (it !== name && schemaTypeName(it).toLowerCase() === typeName) return it;
};
/**
* Whether the name's type name ({@link schemaTypeName}) starts with {@link RESERVED_SCHEMA_PREFIX}. Compared as written:
* `localess-hero` is reserved, `locales-switcher` (`LocalesSwitcher`) is not.
*/
var isReservedSchemaName = (name) => schemaTypeName(name).startsWith(RESERVED_SCHEMA_PREFIX);
var SWITCHES = [
	"required",
	"translatable",
	"deprecated"
];
var OPTIONAL_TEXTS = [
	"displayName",
	"description",
	"deprecatedDescription",
	"previewField",
	"path"
];
/** Whether a setting says the same as none: a switch that is off, an empty text, no labels, or files of any type. */
function isIdleSetting(key, value) {
	if (SWITCHES.includes(key)) return value !== true;
	if (OPTIONAL_TEXTS.includes(key)) return !value;
	if (key === "labels") return !Array.isArray(value) || value.length === 0;
	return key === "fileType" && value === "any";
}
/**
* A schema's own settings, or an enum's value, as stored, exported and compared: only the settings that say something,
* and the deprecation's message only while deprecated. So what the schema editor saves, what code holds and what a pull
* writes are the same, and `schema diff` shows no change nobody made. `toSchemaExport` of the SDK does the same.
*/
function storedSettings(it) {
	const idle = (key, value) => isIdleSetting(key, value) || key === "deprecatedDescription" && !it.deprecated;
	return Object.fromEntries(Object.entries(it).filter(([key, value]) => !idle(key, value)));
}
var SchemaFieldKind = /* @__PURE__ */ function(SchemaFieldKind) {
	SchemaFieldKind["TEXT"] = "text";
	SchemaFieldKind["TEXTAREA"] = "textarea";
	SchemaFieldKind["RICH_TEXT"] = "richtext";
	SchemaFieldKind["MARKDOWN"] = "markdown";
	SchemaFieldKind["NUMBER"] = "number";
	SchemaFieldKind["COLOR"] = "color";
	SchemaFieldKind["DATE"] = "date";
	SchemaFieldKind["DATETIME"] = "datetime";
	SchemaFieldKind["BOOLEAN"] = "boolean";
	SchemaFieldKind["OPTION"] = "option";
	SchemaFieldKind["OPTIONS"] = "options";
	SchemaFieldKind["LINK"] = "link";
	SchemaFieldKind["REFERENCE"] = "reference";
	SchemaFieldKind["REFERENCES"] = "references";
	SchemaFieldKind["ASSET"] = "asset";
	SchemaFieldKind["ASSETS"] = "assets";
	SchemaFieldKind["SCHEMA"] = "schema";
	SchemaFieldKind["SCHEMAS"] = "schemas";
	return SchemaFieldKind;
}({});
/** A field as stored, exported and compared (`storedSettings`): also no `required` of a deprecated one (`DEPRECATED_REQUIRED`). */
function storedField(field) {
	const kept = storedSettings(field);
	if (kept.deprecated) delete kept.required;
	return kept;
}
/** Why the push and the App API refuse a field that is both: nobody has to fill what is on its way out. */
var DEPRECATED_REQUIRED = "A deprecated field can't be required: remove required";
/** Field kinds that can never be translatable. */
var UNTRANSLATABLE_FIELD_KINDS = /* @__PURE__ */ new Set([
	"reference",
	"references",
	"schema",
	"schemas"
]);
/**
* Whether a field holds a value per locale. Always false for REFERENCE, REFERENCES, SCHEMA and
* SCHEMAS, even when stored data still carries a leftover `translatable` flag on them.
* @param {SchemaField} field schema field
* @return {boolean} true when the field is translatable
*/
function isFieldTranslatable(field) {
	return !UNTRANSLATABLE_FIELD_KINDS.has(field.kind) && "translatable" in field && field.translatable === true;
}
var AssetFileType = /* @__PURE__ */ function(AssetFileType) {
	AssetFileType["ANY"] = "any";
	AssetFileType["IMAGE"] = "image";
	AssetFileType["VIDEO"] = "video";
	AssetFileType["TEXT"] = "text";
	AssetFileType["AUDIO"] = "audio";
	AssetFileType["APPLICATION"] = "application";
	return AssetFileType;
}({});
/** Whether anything uses the schema. */
function isSchemaInUse(usage) {
	return usage.fields.length > 0 || usage.contents.count > 0 || usage.blocks.count > 0;
}
var SCHEMA_FIELD_RANGES = [
	[
		"minLength",
		"maxLength",
		true
	],
	[
		"minValue",
		"maxValue",
		false
	],
	[
		"minValues",
		"maxValues",
		true
	]
];
/** The format of a DATE's and a DATETIME's value and of its limits: what the browser's inputs give. No time zone. */
var SCHEMA_DATE_FORMATS = {
	["date"]: {
		label: "YYYY-MM-DD",
		pattern: /^\d{4}-\d{2}-\d{2}$/
	},
	["datetime"]: {
		label: "YYYY-MM-DDTHH:mm",
		pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
	}
};
/** Whether `value` is a limit of a `kind` field: in its format, and a day and time that exist (no 30 February). */
function isDateLimit(kind, value) {
	if (!SCHEMA_DATE_FORMATS[kind].pattern.test(value)) return false;
	const date = /* @__PURE__ */ new Date(kind === "date" ? `${value}T00:00Z` : `${value}Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
/**
* A field's impossible ranges, one rule for the push, the App API and the schema editor (and @localess/schema's
* `validate()`, `field/invalid-range`): a minimum is at most its maximum, and `minLength`, `maxLength`,
* `minValues` and `maxValues` are whole numbers, not negative; `minDate` and `maxDate` are dates in the field's own format
* (`SCHEMA_DATE_FORMATS`). Takes any object, as the editor's form values are untyped; an emptied date (`''`) is no limit.
*/
function schemaFieldRangeProblems(field) {
	const problems = [];
	const valueOf = (key) => {
		const value = field[key];
		return typeof value === "number" ? value : void 0;
	};
	for (const [minKey, maxKey, count] of SCHEMA_FIELD_RANGES) {
		const min = valueOf(minKey);
		const max = valueOf(maxKey);
		if (count) {
			if (min !== void 0 && min < 0) problems.push({
				kind: "negative",
				key: minKey,
				message: `Field ${minKey} (${min}) is negative`
			});
			if (max !== void 0 && max < 0) problems.push({
				kind: "negative",
				key: maxKey,
				message: `Field ${maxKey} (${max}) is negative`
			});
			for (const [key, value] of [[minKey, min], [maxKey, max]]) if (value !== void 0 && !Number.isInteger(value)) problems.push({
				kind: "fraction",
				key,
				message: `Field ${key} (${value}) is not a whole number`
			});
		}
		if (min !== void 0 && max !== void 0 && min > max) problems.push({
			kind: "order",
			key: minKey,
			message: `Field ${minKey} (${min}) is greater than ${maxKey} (${max}): no value can satisfy both`
		});
	}
	problems.push(...dateLimitProblems(field));
	return problems;
}
function dateLimitProblems(field) {
	const { kind } = field;
	if (kind !== "date" && kind !== "datetime") return [];
	const problems = [];
	const limitOf = (key) => {
		const value = field[key];
		if (typeof value !== "string" || value === "") return void 0;
		if (isDateLimit(kind, value)) return value;
		problems.push({
			kind: "format",
			key,
			message: `Field ${key} (${value}) is not a ${kind} (${SCHEMA_DATE_FORMATS[kind].label})`
		});
	};
	const min = limitOf("minDate");
	const max = limitOf("maxDate");
	if (min !== void 0 && max !== void 0 && min > max) problems.push({
		kind: "order",
		key: "minDate",
		message: `Field minDate (${min}) is after maxDate (${max}): no value can satisfy both`
	});
	return problems;
}
/** Field kinds whose value can be a schema's preview (`previewField`): one short value. */
var SCHEMA_PREVIEW_FIELD_KINDS = [
	"text",
	"textarea",
	"number",
	"color",
	"date",
	"datetime",
	"boolean",
	"option",
	"options"
];
// packages/shared/src/models/schema.zod.ts
/** Matches a name in one way only: with a `+` at the ends, a long name that breaks it takes minutes to refuse. */
var FIELD_NAME_PATTERN = /^[a-z][a-zA-Z0-9_]*[a-zA-Z0-9]$/;
var RESERVED_FIELD_NAMES = ["_id", "_schema"];
/**
* A schema's name, one rule for every way one is made (App API create and rename, the push): what a pull reads
* always pushes again. `SCHEMA_NAME_PATTERN` (`schema.model.ts`) says what it is.
*/
var zSchemaName = z.string().min(2).max(50).regex(SCHEMA_NAME_PATTERN, "Schema names start with a letter, then letters, digits, -, _ and ., and end with a letter or digit").refine((name) => !isReservedSchemaName(name), { message: `Schema names starting with ${RESERVED_SCHEMA_PREFIX} are reserved` });
var schemaTypeSchema = z.enum(SchemaType);
/**
* A display name without spaces around it, which nobody sees and the editor refuses. Refused, not trimmed: a push whose
* code has them would differ from what is stored, and `schema diff` would show it for ever.
*/
var zDisplayName = (max) => z.string().max(max).refine((it) => it.trim() === it, "Display names have no spaces around");
/** A schema's display name: the push, the App API, the editor and `validate()` take the same. */
var zSchemaDisplayName = zDisplayName(50);
/** `Deprecatable`: of a schema, a field and an enum's value. */
var deprecatableShape = {
	deprecated: z.boolean().optional(),
	deprecatedDescription: zDescription.optional()
};
var schemaBaseSchema = z.object({
	id: zSchemaName,
	type: schemaTypeSchema,
	displayName: zSchemaDisplayName.optional(),
	description: zDescription.optional(),
	labels: z.array(z.string().min(2).max(50)).optional(),
	...deprecatableShape
});
var schemaEnumValueSchema = z.object({
	name: z.string(),
	value: z.string(),
	...deprecatableShape
});
/**
* An enum value as the App API and the push take it: `name` (what editors see) 1-50 characters without spaces around,
* `value` (what content stores) 1-50 characters of `SCHEMA_ENUM_VALUE_PATTERN`. Imports take any strings
* (`schemaEnumValueSchema`), so an export made before these rules imports again.
*/
var zSchemaEnumValue = z.object({
	name: z.string().min(1).max(50).refine((it) => it.trim() === it, "Enum value names have no spaces around"),
	value: z.string().min(1).max(50).regex(/^[a-zA-Z]([a-zA-Z0-9-_]*[a-zA-Z0-9])?$/, "Enum values start with a letter, hold letters, digits, - or _, and end with a letter or digit")
});
/** The issues of an enum's values under `path`: each one against `zSchemaEnumValue`, and a `value` used twice. */
function addEnumValueIssues(ctx, values, path) {
	const seen = /* @__PURE__ */ new Set();
	values?.forEach((it, index) => {
		for (const issue of zSchemaEnumValue.safeParse(it).error?.issues ?? []) ctx.addIssue({
			code: "custom",
			path: [
				...path,
				index,
				...issue.path.map((key) => typeof key === "symbol" ? String(key) : key)
			],
			message: issue.message
		});
		if (seen.has(it.value)) ctx.addIssue({
			code: "custom",
			path: [
				...path,
				index,
				"value"
			],
			message: `Enum value '${it.value}' is used twice`
		});
		seen.add(it.value);
	});
}
var schemaFieldKindSchema = z.enum(SchemaFieldKind);
var schemaFieldBaseSchema = z.object({
	name: z.string().min(2).max(50).regex(FIELD_NAME_PATTERN).refine((name) => !name.includes("_i18n_"), { message: "Field name must not contain _i18n_" }).refine((name) => !RESERVED_FIELD_NAMES.some((it) => it.toLowerCase() === name.toLowerCase()), { message: "Reserved field name" }),
	kind: schemaFieldKindSchema,
	displayName: zDisplayName(50).optional(),
	required: z.boolean().optional(),
	description: zDescription.optional(),
	...deprecatableShape
});
var schemaFieldTranslatableBaseSchema = schemaFieldBaseSchema.extend({ translatable: z.boolean().optional() });
var lengthLimitsShape = {
	minLength: z.number().optional(),
	maxLength: z.number().optional()
};
var entryLimitsShape = {
	minValues: z.number().optional(),
	maxValues: z.number().optional()
};
var dateLimitsShape = {
	minDate: z.string().min(1).optional(),
	maxDate: z.string().min(1).optional()
};
var schemaFieldTextSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.TEXT),
	...lengthLimitsShape
});
var schemaFieldTextareaSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.TEXTAREA),
	...lengthLimitsShape
});
var schemaFieldRichTextSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.RICH_TEXT),
	...lengthLimitsShape
});
var schemaFieldMarkdownSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.MARKDOWN),
	...lengthLimitsShape
});
var schemaFieldNumberSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.NUMBER),
	minValue: z.number().optional(),
	maxValue: z.number().optional()
});
var schemaFieldColorSchema = schemaFieldTranslatableBaseSchema.extend({ kind: z.literal(SchemaFieldKind.COLOR) });
var schemaFieldDateSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.DATE),
	...dateLimitsShape
});
var schemaFieldDateTimeSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.DATETIME),
	...dateLimitsShape
});
var schemaFieldBooleanSchema = schemaFieldTranslatableBaseSchema.extend({ kind: z.literal(SchemaFieldKind.BOOLEAN) });
var schemaFieldSchemasSchema = schemaFieldBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.SCHEMAS),
	schemas: z.array(z.string()).optional(),
	...entryLimitsShape
});
var schemaFieldSchemaSchema = schemaFieldBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.SCHEMA),
	schemas: z.array(z.string()).optional()
});
var schemaFieldOptionSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.OPTION),
	source: z.string()
});
var schemaFieldOptionsSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.OPTIONS),
	source: z.string(),
	...entryLimitsShape
});
var schemaFieldLinkSchema = schemaFieldTranslatableBaseSchema.extend({ kind: z.literal(SchemaFieldKind.LINK) });
var schemaFieldReferenceSchema = schemaFieldBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.REFERENCE),
	path: z.string().optional()
});
var schemaFieldReferencesSchema = schemaFieldBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.REFERENCES),
	path: z.string().optional(),
	...entryLimitsShape
});
var assetFileTypeSchema = z.enum(AssetFileType);
var schemaEnumSchema = schemaBaseSchema.extend({
	type: z.literal(SchemaType.ENUM),
	values: z.array(schemaEnumValueSchema).optional()
});
var schemaFieldAssetSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.ASSET),
	fileType: assetFileTypeSchema.optional()
});
var schemaFieldAssetsSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.ASSETS),
	fileType: assetFileTypeSchema.optional(),
	...entryLimitsShape
});
/** Told apart by `kind`, so that a refused field answers the rule of its kind it breaks, not that no kind fits. */
var schemaFieldSchema = z.discriminatedUnion("kind", [
	schemaFieldTextSchema,
	schemaFieldTextareaSchema,
	schemaFieldRichTextSchema,
	schemaFieldMarkdownSchema,
	schemaFieldNumberSchema,
	schemaFieldColorSchema,
	schemaFieldDateSchema,
	schemaFieldDateTimeSchema,
	schemaFieldBooleanSchema,
	schemaFieldSchemaSchema,
	schemaFieldSchemasSchema,
	schemaFieldOptionSchema,
	schemaFieldOptionsSchema,
	schemaFieldLinkSchema,
	schemaFieldReferenceSchema,
	schemaFieldReferencesSchema,
	schemaFieldAssetSchema,
	schemaFieldAssetsSchema
], { error: `Field kind must be one of: ${Object.values(SchemaFieldKind).join(", ")}` });
var schemaComponentSchema = schemaBaseSchema.extend({
	type: z.literal([SchemaType.ROOT, SchemaType.NODE]),
	previewField: z.string().optional(),
	fields: z.array(schemaFieldSchema).optional()
});
/** Told apart by `type`, as {@link schemaFieldSchema} by `kind`. */
var schemaSchema = z.discriminatedUnion("type", [schemaComponentSchema, schemaEnumSchema], { error: `Schema type must be one of: ${Object.values(SchemaType).join(", ")}` });
var zSchemaExportArraySchema = z.array(schemaSchema);
/** The rules within one field that the push and the App API refuse, and imports take: see zSchemaPush. */
function addFieldIssues(ctx, field, path) {
	if (field.deprecated && field.required) ctx.addIssue({
		code: "custom",
		path: [...path, "required"],
		message: DEPRECATED_REQUIRED
	});
	for (const problem of schemaFieldRangeProblems(field)) ctx.addIssue({
		code: "custom",
		path: [...path, problem.key],
		message: problem.message
	});
}
/**
* A loss as `POST …/losses` answers it (`SchemaChangeLoss`), sent back with the change to accept it; its documents, and
* any other key, are dropped, so an answer can be sent back as it is.
*/
var zSchemaChangeLoss = z.discriminatedUnion("reason", [
	z.object({
		reason: z.literal([
			"field-removed",
			"kind-changed",
			"kind-mismatch",
			"untranslated",
			"translations-restored",
			"source-changed"
		]),
		field: z.string()
	}),
	z.object({
		reason: z.literal("schema-unlisted"),
		field: z.string(),
		schema: z.string()
	}),
	z.object({
		reason: z.literal("value-removed"),
		value: z.string()
	})
]);
/**
* `POST /api/management/v1/spaces/:spaceId/schemas`: creates and updates; schemas left out are kept, but for those of
* `deleteUnused`. Strict, so the pre-5.0.0 `type` and `dryRun` keys are refused rather than ignored: an older CLI's dry
* run must never write.
* Push only: a SCHEMA/SCHEMAS field must allow at least one schema, or the editor can add no block; and a field's
* range must be one a value can satisfy (`schemaFieldRangeProblems`), and a deprecated one is not required; a label has no spaces (`zLabel`); and an
* enum's values are valid (`zSchemaEnumValue`), none twice. Imports keep accepting such fields, labels and values, since
* existing spaces and their exports may already hold them.
*/
var zSchemaPush = z.strictObject({
	schemas: zSchemaExportArraySchema,
	/** What the push may take off the website, as `POST …/schemas/losses` answered it: anything else refuses it. */
	acceptedLosses: z.array(z.object({
		id: z.string(),
		losses: z.array(zSchemaChangeLoss)
	})).optional(),
	/** Names of schemas the push leaves out, to delete with it. One in use is kept, whatever `acceptedLosses` says. */
	deleteUnused: z.array(z.string()).max(1e3).optional()
}).superRefine((push, ctx) => {
	const pushed = new Set(push.schemas.map((it) => it.id));
	push.deleteUnused?.forEach((name, index) => {
		if (pushed.has(name)) ctx.addIssue({
			code: "custom",
			path: ["deleteUnused", index],
			message: `Schema '${name}' is in the push`
		});
	});
	push.schemas.forEach((schema, schemaIndex) => {
		schema.labels?.forEach((label, labelIndex) => {
			if (!zLabel.safeParse(label).success) ctx.addIssue({
				code: "custom",
				path: [
					"schemas",
					schemaIndex,
					"labels",
					labelIndex
				],
				message: `Label '${label}' has spaces`
			});
		});
		if (schema.type === SchemaType.ENUM) addEnumValueIssues(ctx, schema.values, [
			"schemas",
			schemaIndex,
			"values"
		]);
		if (!("fields" in schema)) return;
		schema.fields?.forEach((field, fieldIndex) => {
			if ((field.kind === SchemaFieldKind.SCHEMA || field.kind === SchemaFieldKind.SCHEMAS) && !field.schemas?.length) ctx.addIssue({
				code: "custom",
				path: [
					"schemas",
					schemaIndex,
					"fields",
					fieldIndex,
					"schemas"
				],
				message: `${field.kind} field '${field.name}' must allow at least one schema`
			});
			addFieldIssues(ctx, field, [
				"schemas",
				schemaIndex,
				"fields",
				fieldIndex
			]);
		});
	});
});
z.enum(SchemaType).optional();
z.strictObject({
	name: zSchemaName,
	type: z.enum(SchemaType),
	displayName: zSchemaDisplayName.optional()
});
z.strictObject({
	displayName: zSchemaDisplayName.optional(),
	description: zDescription.optional(),
	labels: z.array(zLabel).optional(),
	previewField: z.string().max(200).optional(),
	...deprecatableShape,
	fields: z.array(schemaFieldSchema).optional(),
	values: z.array(schemaEnumValueSchema).optional(),
	/** What the change may take off the website, as `POST …/losses` answered it: anything else refuses it (409). */
	acceptedLosses: z.array(zSchemaChangeLoss).optional()
}).superRefine((update, ctx) => {
	update.fields?.forEach((field, index) => addFieldIssues(ctx, field, ["fields", index]));
	addEnumValueIssues(ctx, update.values, ["values"]);
});
z.strictObject({
	fields: z.array(schemaFieldSchema).optional(),
	values: z.array(schemaEnumValueSchema).optional()
});
z.strictObject({ name: zSchemaName });
// packages/shared/src/models/content.model.ts
/** A block (`{ _id, _schema, … }`); one stored before `_schema` existed carries only the legacy `schema` key. */
function isContentBlock(arg) {
	if (typeof arg !== "object" || arg === null || Array.isArray(arg)) return false;
	const block = arg;
	return typeof block["_id"] === "string" && (typeof block["_schema"] === "string" || typeof block["schema"] === "string");
}
// packages/shared/src/content.ts
/**
* Schema id of a stored block. Blocks saved before `_schema` existed carry it only under the
* legacy `schema` key, which is read as a fallback and never served.
*/
function contentSchemaId(content) {
	return content._schema || content["schema"];
}
/**
* What `content` itself holds under `key`: not what every object inherits, so that a field may be named `constructor` or
* `toString`.
*/
function ownValue(content, key) {
	return Object.hasOwn(content, key) ? content[key] : void 0;
}
/**
* Whether `value` is a block `field` holds: its schema is one the field lists (`schemas`) and a NODE of the space.
* Any other block, one of a schema taken off the list or deleted since, is not served; the editor keeps it, flagged, until removed.
*/
function isListedBlock(field, value, schemas) {
	if (!isContentBlock(value)) return false;
	const schemaId = contentSchemaId(value);
	return (field.kind === SchemaFieldKind.SCHEMA || field.kind === SchemaFieldKind.SCHEMAS) && !!field.schemas?.includes(schemaId) && schemas.get(schemaId)?.type === SchemaType.NODE;
}
/**
* Whether `content` holds, at any depth, a block of schema `name` that the editor shows, and so lets remove: one in a
* `SCHEMA`/`SCHEMAS` field of its holder, listed by it or not (`isListedBlock`), or anywhere in a holder whose own schema
* was deleted. Not one left under a key the holder's schema has no block field for (a field deleted since): nobody
* sees it. `content` itself is no block. Without recursion: nothing limits how deep blocks nest.
*/
function holdsBlockOf(content, name, schemas) {
	const holders = [content];
	for (let holder = holders.pop(); holder; holder = holders.pop()) for (const value of blockValues(holder, schemas)) {
		if (!isContentBlock(value)) continue;
		if (contentSchemaId(value) === name) return true;
		holders.push(value);
	}
	return false;
}
/** What may be a block among the values of `holder` the editor shows. */
function blockValues(holder, schemas) {
	const schema = schemas.get(contentSchemaId(holder));
	if (!schema) return Object.values(holder).flat();
	if (schema.type === SchemaType.ENUM) return [];
	return (schema.fields ?? []).flatMap((field) => {
		const value = ownValue(holder, field.name);
		if (field.kind === SchemaFieldKind.SCHEMA) return [value];
		return field.kind === SchemaFieldKind.SCHEMAS && Array.isArray(value) ? value : [];
	});
}
/**
* The values of the ENUM an `OPTION`/`OPTIONS` field takes its values from. `undefined` for any other field, and when
* the space has no such ENUM: then nothing says which values are gone, and every value is kept.
*/
function enumValuesOf(field, schemas) {
	if (field.kind !== SchemaFieldKind.OPTION && field.kind !== SchemaFieldKind.OPTIONS) return void 0;
	const source = schemas.get(field.source);
	return source?.type === SchemaType.ENUM ? new Set((source.values ?? []).map((it) => it.value)) : void 0;
}
/**
* An `OPTION`/`OPTIONS` field's value without the values its ENUM no longer has (deleted, or renamed since): an
* `OPTION` keeps its value or has none (`undefined`), an `OPTIONS` list keeps the values still listed, and has none
* when it held only such values. Any other field's value is returned as it is.
*/
function listedOptionValue(field, value, schemas) {
	const values = enumValuesOf(field, schemas);
	if (!values || value === void 0) return value;
	if (field.kind === SchemaFieldKind.OPTION) return typeof value === "string" && values.has(value) ? value : void 0;
	if (!Array.isArray(value)) return void 0;
	const list = value;
	const kept = list.filter((it) => typeof it === "string" && values.has(it));
	return kept.length === 0 && list.length > 0 ? void 0 : kept;
}
/**
* Whether a `LINK`, `REFERENCE` or `ASSET` field's value points nowhere: an object without a `uri`, as the editor
* used to save a field nobody filled when another field changed. It is no value: never served, and never stored again.
*/
function isEmptyPointer(field, value) {
	if (field.kind !== SchemaFieldKind.LINK && field.kind !== SchemaFieldKind.REFERENCE && field.kind !== SchemaFieldKind.ASSET) return false;
	if (!value || typeof value !== "object" || Array.isArray(value)) return false;
	const uri = value.uri;
	return typeof uri !== "string" || uri === "";
}
/**
* Whether a RICH_TEXT value holds nothing: absent, `''`, or a document of empty paragraphs only, which is what an editor
* emptied by hand leaves. An image or a rule alone is content.
*/
function isEmptyRichText(value) {
	if (value === void 0 || value === null || value === "") return true;
	if (typeof value !== "object" || Array.isArray(value)) return false;
	const { type, content } = value;
	if (type !== "doc" && !content && Object.keys(value).length) return false;
	return (content ?? []).every((it) => it.type === "paragraph" && !it.content?.length);
}
/** A field's value as served: none for an empty pointer (`isEmptyPointer`), and options only their enum still has. */
function servedValue(field, value, schemas) {
	return isEmptyPointer(field, value) ? void 0 : listedOptionValue(field, value, schemas);
}
// packages/shared/src/schema-loss.ts
function schemaLossEffect({ reason }) {
	if (reason === "kind-mismatch") return "stays";
	return reason === "translations-restored" ? "returns" : "goes";
}
/** Kinds that hold plain text, or what reads as it: any of them becomes any of `TEXT_KINDS` without harm. */
var TEXT_LIKE_KINDS = /* @__PURE__ */ new Set([
	SchemaFieldKind.TEXT,
	SchemaFieldKind.TEXTAREA,
	SchemaFieldKind.MARKDOWN,
	SchemaFieldKind.COLOR,
	SchemaFieldKind.DATE,
	SchemaFieldKind.DATETIME,
	SchemaFieldKind.OPTION
]);
var TEXT_KINDS = /* @__PURE__ */ new Set([
	SchemaFieldKind.TEXT,
	SchemaFieldKind.TEXTAREA,
	SchemaFieldKind.MARKDOWN
]);
var POINTER_KINDS = /* @__PURE__ */ new Set([
	SchemaFieldKind.LINK,
	SchemaFieldKind.REFERENCE,
	SchemaFieldKind.ASSET
]);
var isBlockKind = (kind) => kind === SchemaFieldKind.SCHEMA || kind === SchemaFieldKind.SCHEMAS;
var isOptionKind = (kind) => kind === SchemaFieldKind.OPTION || kind === SchemaFieldKind.OPTIONS;
var sourceOf = (field) => "source" in field ? field.source : "";
var listedSchemas = (field) => "schemas" in field ? field.schemas ?? [] : [];
var fieldsOf = (schema) => schema && schema.type !== SchemaType.ENUM ? schema.fields ?? [] : [];
/** An enum's values, in their order; `undefined` when there is no such enum: then every value is served. */
function valuesOf(schemas, name) {
	const schema = schemas.get(name);
	return schema?.type === SchemaType.ENUM ? (schema.values ?? []).map((it) => it.value) : void 0;
}
/** Which of enum `from`'s values enum `to` does not have. */
function missingValues(before, from, after, to) {
	const kept = valuesOf(after, to);
	return kept ? (valuesOf(before, from) ?? []).filter((it) => !kept.includes(it)) : [];
}
/**
* Every loss the change can cause, whether or not a document holds anything there: in the order of `before`, of its
* fields, of a field's schemas and of an enum's values.
*/
function possibleLosses(before, after) {
	return [...before].flatMap(([name, schema]) => {
		return (schema.type === SchemaType.ENUM ? missingValues(before, name, after, name).map((value) => ({
			reason: "value-removed",
			value
		})) : possibleFieldLosses(fieldsOf(schema), fieldsOf(after.get(name)), before, after)).map((loss) => ({
			schema: name,
			loss
		}));
	});
}
/**
* The root and node schemas whose content `lossesIn` can find a loss in: those of `possibleLosses`, and for an enum the
* ones with a field that takes its options from it. An enum that was missing until now counts too: its fields kept every
* value, and keep only its own from here on.
*/
function schemasLosing(before, after) {
	const losing = new Set(possibleLosses(before, after).map((it) => it.schema));
	const created = new Set([...after.keys()].filter((it) => !before.has(it)));
	return [...before].filter(([, it]) => it.type !== SchemaType.ENUM).filter(([name, it]) => losing.has(name) || fieldsOf(it).some((field) => losing.has(sourceOf(field)) || created.has(sourceOf(field)))).map(([name]) => name);
}
function possibleFieldLosses(fields, next, before, after) {
	const byName = new Map(next.map((it) => [it.name, it]));
	return fields.flatMap((field) => {
		const to = byName.get(field.name);
		if (!to) return [{
			reason: "field-removed",
			field: field.name
		}];
		if (isBlockKind(field.kind) || isBlockKind(to.kind)) {
			if (field.kind !== to.kind) return [{
				reason: "kind-changed",
				field: field.name
			}];
			return listedSchemas(field).filter((it) => !listedSchemas(to).includes(it)).map((schema) => ({
				reason: "schema-unlisted",
				field: field.name,
				schema
			}));
		}
		const losses = [];
		if (field.kind !== to.kind) {
			if (isOptionKind(to.kind) || field.kind === SchemaFieldKind.RICH_TEXT && POINTER_KINDS.has(to.kind)) losses.push({
				reason: "kind-changed",
				field: field.name
			});
			else if (!readsAs(field.kind, to.kind)) losses.push({
				reason: "kind-mismatch",
				field: field.name
			});
		} else if (isOptionKind(field.kind) && sourceOf(field) !== sourceOf(to)) {
			if (!valuesOf(before, sourceOf(field)) || missingValues(before, sourceOf(field), after, sourceOf(to)).length) losses.push({
				reason: "source-changed",
				field: field.name
			});
		}
		if (isFieldTranslatable(field) && !isFieldTranslatable(to)) losses.push({
			reason: "untranslated",
			field: field.name
		});
		if (!isFieldTranslatable(field) && isFieldTranslatable(to)) losses.push({
			reason: "translations-restored",
			field: field.name
		});
		return losses;
	});
}
function readsAs(from, to) {
	return TEXT_LIKE_KINDS.has(from) && TEXT_KINDS.has(to);
}
/** Whether a served value is one: an empty text, list or rich text is none. */
function hasValue(field, value) {
	if (value === void 0 || value === null || value === "") return false;
	if (Array.isArray(value)) return value.length > 0;
	return field.kind !== SchemaFieldKind.RICH_TEXT || !isEmptyRichText(value);
}
var asList = (value) => Array.isArray(value) ? value : value === void 0 ? [] : [value];
/** The blocks of `holder` in `field` that are served. */
function servedBlocks(holder, field, schemas) {
	const value = ownValue(holder, field.name);
	return (field.kind === SchemaFieldKind.SCHEMAS ? Array.isArray(value) ? value : [] : [value]).filter((it) => isListedBlock(field, it, schemas));
}
/** What `holder` loses of a value `field` once it is `to`, or gets back of an old translation. A value of a locale the space no longer has is not served. */
function valueLosses(holder, field, to, before, after, locales) {
	const own = (loss) => ({
		schema: contentSchemaId(holder),
		loss
	});
	const lost = [field.name, ...isFieldTranslatable(field) ? locales.map((it) => `${field.name}_i18n_${it}`) : []].flatMap((key) => {
		const value = servedValue(field, ownValue(holder, key), before);
		if (!hasValue(field, value)) return [];
		if (!to) return [own({
			reason: "field-removed",
			field: field.name
		})];
		if (isBlockKind(to.kind)) return [own({
			reason: "kind-changed",
			field: field.name
		})];
		const next = servedValue(to, ownValue(holder, key), after);
		const losses = [];
		if (isOptionKind(to.kind)) {
			const kept = asList(next);
			const gone = asList(value).filter((it) => !kept.includes(it));
			if (gone.length && field.kind !== to.kind) losses.push(own({
				reason: "kind-changed",
				field: field.name
			}));
			else if (gone.length && sourceOf(field) !== sourceOf(to)) losses.push(own({
				reason: "source-changed",
				field: field.name
			}));
			else for (const it of gone) losses.push({
				schema: sourceOf(field),
				loss: {
					reason: "value-removed",
					value: String(it)
				}
			});
		} else if (field.kind !== to.kind && !hasValue(to, next)) losses.push(own({
			reason: "kind-changed",
			field: field.name
		}));
		else if (field.kind !== to.kind && !readsAs(field.kind, to.kind) && !(typeof value === "string" && TEXT_KINDS.has(to.kind))) losses.push(own({
			reason: "kind-mismatch",
			field: field.name
		}));
		if (key !== field.name && !isFieldTranslatable(to) && hasValue(to, next)) {
			const shared = servedValue(to, ownValue(holder, field.name), after);
			if (JSON.stringify(shared) !== JSON.stringify(next)) losses.push(own({
				reason: "untranslated",
				field: field.name
			}));
		}
		return losses;
	});
	if (to && !isFieldTranslatable(field) && isFieldTranslatable(to) && locales.some((it) => isTranslationRestored(holder, to, after, it))) lost.push(own({
		reason: "translations-restored",
		field: field.name
	}));
	return lost;
}
/** Whether `holder` has a translation left of `field`, translatable from now on, that is served in place of the shared value. */
function isTranslationRestored(holder, field, schemas, locale) {
	const translation = servedValue(field, ownValue(holder, `${field.name}_i18n_${locale}`), schemas);
	if (translation === void 0) return false;
	const shared = servedValue(field, ownValue(holder, field.name), schemas);
	return (hasValue(field, translation) || hasValue(field, shared)) && JSON.stringify(translation) !== JSON.stringify(shared);
}
/** What `holder` loses of its blocks in `field` once it is `to`: the blocks themselves, not what is in them. */
function blockLosses(field, blocks, to) {
	if (!blocks.length) return [];
	if (!to) return [{
		reason: "field-removed",
		field: field.name
	}];
	if (to.kind !== field.kind) return [{
		reason: "kind-changed",
		field: field.name
	}];
	return blocks.map(contentSchemaId).filter((it) => !listedSchemas(to).includes(it)).map((schema) => ({
		reason: "schema-unlisted",
		field: field.name,
		schema
	}));
}
/**
* What the change takes out of `content` as it is served in `locales` (the space's): of the content itself and its
* served blocks at any depth. Each loss once, in the order they are met. Without recursion: nothing limits how deep
* blocks nest.
*/
function lossesIn(content, before, after, locales) {
	const found = /* @__PURE__ */ new Map();
	const holders = [content];
	for (let holder = holders.pop(); holder; holder = holders.pop()) {
		const name = contentSchemaId(holder);
		const next = fieldsOf(after.get(name));
		for (const field of fieldsOf(before.get(name))) {
			const to = next.find((it) => it.name === field.name);
			let losses;
			if (isBlockKind(field.kind)) {
				const blocks = servedBlocks(holder, field, before);
				losses = blockLosses(field, blocks, to).map((loss) => ({
					schema: name,
					loss
				}));
				for (const it of blocks) holders.push(it);
			} else losses = valueLosses(holder, field, to, before, after, locales);
			for (const it of losses) found.set(schemaLossKey(it), it);
		}
	}
	return [...found.values()];
}
/**
* Gathers what the change takes out of many documents: `add` each one that names a schema of `schemasLosing`, then
* `result` answers by schema, in byte order of the name, its losses in the order of its fields or values, each with
* `describe` of the documents it is in.
*/
function collectLosses(before, after, locales) {
	const found = /* @__PURE__ */ new Map();
	return {
		add(document, content) {
			for (const it of lossesIn(content, before, after, locales)) {
				const key = schemaLossKey(it);
				const entry = found.get(key) ?? {
					...it,
					documents: []
				};
				entry.documents.push(document);
				found.set(key, entry);
			}
		},
		result(describe) {
			const inOrder = [.../* @__PURE__ */ new Set([...possibleLosses(before, after).map(schemaLossKey), ...found.keys()])].flatMap((key) => found.get(key) ?? []);
			return [...new Set(inOrder.map((it) => it.schema))].sort((a, b) => a < b ? -1 : 1).map((id) => ({
				id,
				losses: inOrder.filter((it) => it.schema === id).map((it) => ({
					...it.loss,
					documents: describe(it.documents)
				}))
			}));
		}
	};
}
/** Which of `losses`, by schema, `accepted` does not name. */
function unacceptedLosses(losses, accepted) {
	const keys = new Set(accepted.flatMap(({ id, losses: of }) => of.map((loss) => schemaLossKey({
		schema: id,
		loss
	}))));
	return losses.map((it) => ({
		...it,
		losses: it.losses.filter((loss) => !keys.has(schemaLossKey({
			schema: it.id,
			loss
		})))
	})).filter((it) => it.losses.length);
}
/** The same loss of the same schema has the same key. */
function schemaLossKey({ schema, loss }) {
	return JSON.stringify([
		schema,
		loss.reason,
		"field" in loss ? loss.field : null,
		"schema" in loss ? loss.schema : "value" in loss ? loss.value : null
	]);
}
// packages/shared/src/schema-deprecation.ts
/** The schemas without their deprecated fields. */
function withoutDeprecatedFields(schemas) {
	return new Map([...schemas].map(([name, it]) => [name, it.type === SchemaType.ENUM ? it : {
		...it,
		fields: it.fields?.filter((f) => !f.deprecated)
	}]));
}
/** The schemas without the deprecated values of their enums. */
function withoutDeprecatedValues(schemas) {
	return new Map([...schemas].map(([name, it]) => [name, it.type === SchemaType.ENUM ? {
		...it,
		values: it.values?.filter((v) => !v.deprecated)
	} : it]));
}
/** Whether the schema, one of its fields or one of its values is deprecated. */
function hasDeprecation(schema) {
	if (schema.deprecated) return true;
	return (schema.type === SchemaType.ENUM ? schema.values : schema.fields)?.some((it) => it.deprecated) ?? false;
}
/** How many fields of the other schemas allow `name` or take their options from it. */
function fieldsUsing(schemas, name) {
	return [...schemas.values()].filter((it) => it.name !== name).flatMap((it) => it.type === SchemaType.ENUM ? [] : it.fields ?? []).filter((it) => "schemas" in it && it.schemas?.includes(name) || "source" in it && it.source === name).length;
}
var count = (documents) => ({
	count: documents.length,
	first: []
});
/**
* Counts what uses everything deprecated in the space: `add` the draft of each document that names one of `names` as a
* `_schema`, at any depth, once each; then `result`, with the number of documents created with each ROOT schema. `schemas`:
* all of the space, by name; `locales`: the ones it serves content in. Schemas in byte order of the name.
*/
function collectDeprecations(schemas, locales) {
	const [noFields, noValues] = [withoutDeprecatedFields(schemas), withoutDeprecatedValues(schemas)];
	const ofFields = collectLosses(schemas, noFields, locales);
	const ofValues = collectLosses(schemas, noValues, locales);
	const nodes = [...schemas.values()].filter((it) => it.type === SchemaType.NODE && it.deprecated).map((it) => it.name);
	const holders = new Map(nodes.map((it) => [it, 0]));
	return {
		/** Of a document that names none of them, nothing is counted. Empty: no need to read any. */
		names: [.../* @__PURE__ */ new Set([
			...schemasLosing(schemas, noFields),
			...schemasLosing(schemas, noValues),
			...nodes
		])],
		add(content) {
			ofFields.add(null, content);
			ofValues.add(null, content);
			for (const node of nodes) if (holdsBlockOf(content, node, schemas)) holders.set(node, (holders.get(node) ?? 0) + 1);
		},
		result(documentsOf) {
			const documents = /* @__PURE__ */ new Map();
			for (const { id, losses } of [...ofFields.result(count), ...ofValues.result(count)]) for (const it of losses) if (it.reason === "field-removed") documents.set(JSON.stringify([
				id,
				"field",
				it.field
			]), it.documents.count);
			else if (it.reason === "value-removed") documents.set(JSON.stringify([
				id,
				"value",
				it.value
			]), it.documents.count);
			const left = (name, kind, key) => documents.get(JSON.stringify([
				name,
				kind,
				key
			])) ?? 0;
			return [...schemas.values()].filter(hasDeprecation).sort((a, b) => a.name < b.name ? -1 : 1).map((it) => {
				const fields = it.type === SchemaType.ENUM ? [] : it.fields ?? [];
				const values = it.type === SchemaType.ENUM ? it.values ?? [] : [];
				return {
					schema: it.name,
					...it.deprecated && { usage: {
						documents: (it.type === SchemaType.ROOT ? documentsOf.get(it.name) : holders.get(it.name)) ?? 0,
						fields: fieldsUsing(schemas, it.name)
					} },
					fields: fields.filter((f) => f.deprecated).map((f) => ({
						name: f.name,
						documents: left(it.name, "field", f.name)
					})),
					values: values.filter((v) => v.deprecated).map((v) => ({
						value: v.value,
						documents: left(it.name, "value", v.value)
					}))
				};
			});
		}
	};
}
// packages/shared/src/models/page.zod.ts
/**
* The query of a paginated endpoint: `page` (0-based), `size` (1 … 100), `sort` (one of `fields`, `defaultSort` when
* absent) and `direction` (`asc` | `desc`, `defaultDirection` when absent). Numbers are read from query strings.
* `.extend()` it with the endpoint's filters.
*/
function zPageable(fields, defaultSort, defaultDirection = "asc") {
	return z.object({
		page: z.coerce.number().int().min(0).default(0),
		size: z.coerce.number().int().min(1).max(100).default(20),
		sort: z.enum(fields).default(defaultSort),
		direction: z.enum(["asc", "desc"]).default(defaultDirection)
	});
}
/**
* A filter taking several values, each one of `values`: the parameter repeated (`status=failed&status=finished`), which
* the query parser reads as an array, or once, read as a string. Always an array once parsed.
*/
function zMultiValue(values) {
	return z.union([z.enum(values), z.array(z.enum(values)).min(1).max(values.length)]).transform((it) => Array.isArray(it) ? it : [it]);
}
/**
* `?search=`, the search of a paged list: trimmed, at most 200 characters; empty or only spaces is no search
* (`undefined`). What it matches is the endpoint's (a case-insensitive "contains" over the fields it names).
*/
var zSearch = z.string().trim().max(200).transform((it) => it || void 0).optional();
// packages/shared/src/models/translation.model.ts
/**
* A translation key: a letter first, then letters, digits, `-`, `_` or `.`, ending in a letter or digit (the nested
* JSON format splits keys on `.`). Checked where a key is created or renamed; keys imported from Firebase are kept as
* they are.
*/
var TRANSLATION_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/;
/** The longest value of one locale, on every write. */
var TRANSLATION_VALUE_MAX_LENGTH = 1e4;
function isTranslationKey(key) {
	return key.length <= 150 && TRANSLATION_KEY_PATTERN.test(key);
}
/** What the translation list sorts by: the key (the default), when created, when last changed. */
var TRANSLATION_SORT_FIELDS = [
	"key",
	"createdAt",
	"updatedAt"
];
/** A key's status across the space's locales: a value in every one, in some, in none. */
var TRANSLATION_STATUSES = [
	"translated",
	"partially_translated",
	"untranslated"
];
/** A key's status in one locale (`?locale=`): a non-blank value, or none. */
var LOCALE_STATUSES = ["translated", "untranslated"];
// packages/shared/src/models/translation-file.ts
/** The two shapes of a translation file: `{ "nav.home": "Home" }`, or `{ "nav": { "home": "Home" } }`. Keys are stored flat. */
var TRANSLATION_FILE_FORMATS = ["flat", "nested"];
// packages/shared/src/models/translation.zod.ts
/** A key a translation is created with or renamed to (`isTranslationKey`). */
var zTranslationKey = z.string().refine(isTranslationKey, { message: "Must start with a letter, end with a letter or digit, and use only letters, digits, -, _ and . (at most 150)" });
var zTranslationValue = z.string().max(TRANSLATION_VALUE_MAX_LENGTH);
var zTranslationActionValues = z.record(z.string(), zTranslationValue.min(1));
/** `POST /api/management/v1/spaces/:spaceId/translations/:locale/create`: new keys, with this locale's value. */
var zTranslationValuesCreate = z.object({ values: zTranslationActionValues });
/** `POST /api/management/v1/spaces/:spaceId/translations/:locale/update`: this locale's value of existing keys. */
var zTranslationValuesUpdate = z.object({ values: zTranslationActionValues });
/** `POST /api/management/v1/spaces/:spaceId/translations/delete`: whole keys, in every locale, whatever their form. */
var zTranslationKeysDelete = z.object({ keys: z.array(z.string().min(1)).min(1) });
/** A translation's labels. */
var zLabels = z.array(zLabel).max(100);
z.strictObject({
	key: zTranslationKey,
	locales: z.record(z.string(), zTranslationValue),
	labels: zLabels.optional(),
	description: zDescription.optional()
});
z.strictObject({
	labels: zLabels.optional(),
	description: zDescription.optional()
});
z.strictObject({ value: zTranslationValue });
z.strictObject({
	sourceLocale: z.string().min(1).max(64),
	targetLocale: z.string().min(1).max(64),
	overwrite: z.boolean().default(false),
	after: z.uuid().optional()
}).refine((it) => it.sourceLocale !== it.targetLocale, {
	path: ["targetLocale"],
	message: "Choose another locale than the source"
});
z.object({
	format: z.enum(TRANSLATION_FILE_FORMATS).default("flat"),
	missing: zBoolean.default(false)
});
z.strictObject({
	locale: z.string().min(1).max(64),
	values: zTranslationActionValues
}).extend({ replace: z.boolean() });
z.strictObject({ key: zTranslationKey });
/**
* What both views of the Translations page filter by, the same on the list and the tree: `search` (the key, or the value
* in `locale`; case-insensitive contains), `key` (this key in any letter case: the add and rename dialogs' check), `label` (repeated:
* any of them), `status` (repeated: across the space's locales) and `localeStatus` (in `locale`).
*/
var zTranslationFilter = {
	search: zSearch,
	key: z.string().max(150).optional(),
	locale: z.string().min(1).max(64).optional(),
	label: z.union([z.string().max(200), z.array(z.string().max(200)).max(100)]).transform((it) => Array.isArray(it) ? it : [it]).optional(),
	status: zMultiValue(TRANSLATION_STATUSES).optional(),
	localeStatus: zMultiValue(LOCALE_STATUSES).optional()
};
zPageable(TRANSLATION_SORT_FIELDS, "key").extend(zTranslationFilter);
zPageable(["name"], "name").extend({
	...zTranslationFilter,
	parent: z.string().min(1).max(150).optional()
});
// packages/shared/src/locales.ts
/**
* Locales Google Cloud Translation accepts.
*
* Split by direction because the v3 API models support per direction - `SupportedLanguage` carries
* `supportSource` and `supportTarget`, and they are allowed to differ. Google currently documents
* its set as any-to-any, so every code below is bidirectional and the two one-way lists are empty.
* They exist so a language we later observe to be one-way is a one-line move rather than a
* restructure, and so the two call sites stop being interchangeable by accident.
*
* The server validates translation requests against these sets; the UI offers the same ones.
*/
var GCP_BIDIRECTIONAL_LOCALES = [
	"ab",
	"ace",
	"ach",
	"af",
	"ak",
	"alz",
	"am",
	"ar",
	"as",
	"awa",
	"ay",
	"az",
	"ba",
	"ban",
	"bbc",
	"be",
	"bem",
	"bew",
	"bg",
	"bho",
	"bik",
	"bm",
	"bn",
	"br",
	"bs",
	"bts",
	"btx",
	"bua",
	"ca",
	"ceb",
	"cgg",
	"chm",
	"ckb",
	"cnh",
	"co",
	"crh",
	"crs",
	"cs",
	"cv",
	"cy",
	"da",
	"de",
	"din",
	"doi",
	"dov",
	"dv",
	"dz",
	"ee",
	"el",
	"en",
	"eo",
	"es",
	"et",
	"eu",
	"fa",
	"ff",
	"fi",
	"fil",
	"tl",
	"fj",
	"fr",
	"fr-CA",
	"fr-FR",
	"fy",
	"ga",
	"gaa",
	"gd",
	"gl",
	"gn",
	"gom",
	"gu",
	"ha",
	"haw",
	"hi",
	"hil",
	"hmn",
	"hr",
	"hrx",
	"ht",
	"hu",
	"hy",
	"id",
	"ig",
	"ilo",
	"is",
	"it",
	"iw",
	"he",
	"ja",
	"jw",
	"jv",
	"ka",
	"kk",
	"km",
	"kn",
	"ko",
	"kri",
	"ktu",
	"ku",
	"ky",
	"la",
	"lb",
	"lg",
	"li",
	"lij",
	"lmo",
	"ln",
	"lo",
	"lt",
	"ltg",
	"luo",
	"lus",
	"lv",
	"mai",
	"mak",
	"mg",
	"mi",
	"min",
	"mk",
	"ml",
	"mn",
	"mni-Mtei",
	"mr",
	"ms",
	"ms-Arab",
	"mt",
	"my",
	"ne",
	"new",
	"nl",
	"no",
	"nr",
	"nso",
	"nus",
	"ny",
	"oc",
	"om",
	"or",
	"pa",
	"pa-Arab",
	"pag",
	"pam",
	"pap",
	"pl",
	"ps",
	"pt",
	"pt-BR",
	"pt-PT",
	"qu",
	"rn",
	"ro",
	"rom",
	"ru",
	"rw",
	"sa",
	"scn",
	"sd",
	"sg",
	"shn",
	"si",
	"sk",
	"sl",
	"sm",
	"sn",
	"so",
	"sq",
	"sr",
	"ss",
	"st",
	"su",
	"sv",
	"sw",
	"szl",
	"ta",
	"te",
	"tet",
	"tg",
	"th",
	"ti",
	"tk",
	"tn",
	"tr",
	"ts",
	"tt",
	"ug",
	"uk",
	"ur",
	"uz",
	"vi",
	"xh",
	"yi",
	"yo",
	"yua",
	"yue",
	"zh-CN",
	"zh-TW",
	"zu"
];
/** Accepted only as a translation source. Empty until Google is observed to have one. */
var GCP_SOURCE_ONLY_LOCALES = [];
/** Accepted only as a translation target. Empty until Google is observed to have one. */
var GCP_TARGET_ONLY_LOCALES = [];
[...GCP_BIDIRECTIONAL_LOCALES, ...GCP_SOURCE_ONLY_LOCALES];
[...GCP_BIDIRECTIONAL_LOCALES, ...GCP_TARGET_ONLY_LOCALES];
AssetFileType.AUDIO, AssetFileType.TEXT, AssetFileType.IMAGE, AssetFileType.VIDEO, AssetFileType.APPLICATION;
[
	{
		id: "deepl",
		category: "translation",
		name: "DeepL",
		description: "High-quality machine translation for the most used languages",
		helpUrl: "https://www.deepl.com/your-account/keys",
		lockEnv: ["DEEPL_API_KEY"],
		fields: [{
			key: "apiKey",
			label: "API key",
			type: "secret",
			env: "DEEPL_API_KEY"
		}]
	},
	{
		id: "google-translate",
		category: "translation",
		name: "Google Cloud Translation",
		description: "Machine translation for over a hundred languages through your Google Cloud project",
		helpUrl: "https://console.cloud.google.com/iam-admin/serviceaccounts",
		lockEnv: ["GOOGLE_CLOUD_PROJECT"],
		fields: [{
			key: "serviceAccount",
			label: "Service account key (JSON)",
			type: "file",
			accept: ".json,application/json"
		}, {
			key: "location",
			label: "Location",
			type: "text",
			default: "global",
			optional: true,
			env: "LOCALESS_GOOGLE_TRANSLATE_LOCATION"
		}]
	},
	{
		id: "unsplash",
		category: "assets",
		name: "Unsplash",
		description: "Pick free stock photos straight into Assets",
		helpUrl: "https://unsplash.com/oauth/applications",
		lockEnv: ["UNSPLASH_API_KEY"],
		fields: [{
			key: "apiKey",
			label: "Access Key",
			type: "secret",
			env: "UNSPLASH_API_KEY"
		}]
	}
].map((it) => it.id);
// apps/server/src/modules/schemas/utils/schema-conflicts.ts
/**
* The 409 messages of schema writes, shared by the service (its checks) and the repository (the same checks again
* under the row lock, for what changed between the service's read and the write).
*/
/** "Home (home), News (news) and 1 more". */
function listed({ count, first }) {
	const more = count > first.length ? ` and ${count - first.length} more` : "";
	return `${first.map((it) => `${it.name} (${it.fullSlug})`).join(", ")}${more}`;
}
function lossMessage(loss) {
	const where = `${loss.documents.count} ${loss.documents.count === 1 ? "document" : "documents"}: ${listed(loss.documents)}`;
	switch (loss.reason) {
		case "field-removed": return `field '${loss.field}' goes, with content in ${where}`;
		case "kind-changed": return `the new kind of field '${loss.field}' can not take the content of ${where}`;
		case "kind-mismatch": return `field '${loss.field}' changes its kind, with values of the old one in ${where}`;
		case "untranslated": return `field '${loss.field}' is no longer translatable, with translations in ${where}`;
		case "translations-restored": return `field '${loss.field}' is translatable again, and old translations replace what the website shows in ${where}`;
		case "source-changed": return `field '${loss.field}' takes its options from another enum, which does not have those chosen in ${where}`;
		case "schema-unlisted": return `field '${loss.field}' no longer allows '${loss.schema}', with blocks in ${where}`;
		case "value-removed": return `value '${loss.value}' goes, chosen in ${where}`;
	}
}
/** One line per loss a write was not told to accept: "Schema 'page': field 'title' goes, with content in 1 document: Home (home)". */
function lossMessages(losses) {
	return losses.flatMap(({ id, losses: of }) => of.map((it) => `Schema '${id}': ${lossMessage(it)}`));
}
/** Whether any of `losses` takes content off the website, rather than only changing what it shows. */
var takesContent = (losses) => losses.some((it) => it.losses.some((loss) => schemaLossEffect(loss) === "goes"));
/** Why a push that was not told to accept `losses` is refused, as a client other than the CLI reads it. */
function pushRefusedMessage(losses) {
	return takesContent(losses) ? "The push takes content off the website: deprecate what goes instead, or accept it with @localess/cli 5.4.0 or later" : "The push leaves values that no longer fit, or brings old translations back: accept it with @localess/cli 5.4.0 or later";
}
// apps/server/src/shared/utils/labels.utils.ts
/**
* Returns true if two optional string arrays contain the same elements (order-insensitive).
* Both undefined and empty-array are treated as equivalent.
* @param {string[] | undefined} first - first labels array
* @param {string[] | undefined} second - second labels array
* @return {boolean} true if both arrays contain the same elements
*/
function isLabelsEqual(first, second) {
	const [a, b] = [first ?? [], second ?? []];
	if (a.length !== b.length) return false;
	return [...a].sort().join(",") === [...b].sort().join(",");
}
// apps/server/src/shared/utils/stable-json.ts
/**
* Deterministic JSON serialization: object keys sorted recursively, array order preserved.
* Used for change detection so semantically identical schemas compare equal
* regardless of the key order the client serialized them with.
* @param {unknown} value value to serialize
* @return {string} stable JSON string
*/
function stableStringify(value) {
	return JSON.stringify(sortKeysDeep(value));
}
/**
* Recursively sort object keys.
* @param {unknown} value value to normalize
* @return {unknown} normalized value
*/
function sortKeysDeep(value) {
	if (Array.isArray(value)) return value.map(sortKeysDeep);
	if (value !== null && typeof value === "object") {
		const record = value;
		const out = {};
		for (const key of Object.keys(record).sort()) out[key] = sortKeysDeep(record[key]);
		return out;
	}
	return value;
}
// apps/server/src/shared/utils/schema.utils.ts
/** Whether `field` refers to schema `name`: allows it as a block (`schemas`) or takes its options from it (`source`). */
function fieldRefersTo(field, name) {
	if (field.kind === SchemaFieldKind.SCHEMA || field.kind === SchemaFieldKind.SCHEMAS) return field.schemas?.includes(name) ?? false;
	if (field.kind === SchemaFieldKind.OPTION || field.kind === SchemaFieldKind.OPTIONS) return field.source === name;
	return false;
}
/** One problem of a reference: the schema it names is missing, or of another type than the field needs. */
function referenceProblem(target, types, wanted) {
	return types.has(target) ? `'${target}', which is not ${wanted === SchemaType.ENUM ? "an" : "a"} ${wanted} schema` : `'${target}', which does not exist`;
}
/** The problems of one field's references: blocks (`schemas`) must be NODE schemas, options (`source`) an ENUM. */
function fieldReferenceProblems(field, types) {
	if (field.kind === SchemaFieldKind.SCHEMA || field.kind === SchemaFieldKind.SCHEMAS) return (field.schemas ?? []).filter((it) => types.get(it) !== SchemaType.NODE).map((it) => ({
		target: it,
		problem: `field '${field.name}' allows ${referenceProblem(it, types, SchemaType.NODE)}`
	}));
	if ((field.kind === SchemaFieldKind.OPTION || field.kind === SchemaFieldKind.OPTIONS) && types.get(field.source) !== SchemaType.ENUM) return [{
		target: field.source,
		problem: `field '${field.name}' takes its options from ${referenceProblem(field.source, types, SchemaType.ENUM)}`
	}];
	return [];
}
/** Why `previewField` can not be the preview: not a field of the schema, or of a kind that can not be one. */
function previewFieldProblem(previewField, fields) {
	if (!previewField) return void 0;
	const field = fields.find((it) => it.name === previewField);
	if (!field) return `preview field '${previewField}' is not a field of the schema`;
	if (!SCHEMA_PREVIEW_FIELD_KINDS.includes(field.kind)) return `preview field '${previewField}' is a ${field.kind} field, which can not be a preview`;
}
/**
* The rules across a ROOT/NODE schema's fields, against `types` (every schema of the space by name, as it will be):
* field names unique (case-sensitive), the preview one of its fields of a previewable kind, blocks (`schemas`) NODE
* schemas, options (`source`) an ENUM. Answers the problems, empty when there are none.
*/
function checkSchemaFields(schema, types) {
	const fields = schema.fields ?? [];
	const names = fields.map((it) => it.name);
	const problems = [...new Set(names.filter((name, index) => names.indexOf(name) !== index))].map((name) => `field '${name}' is defined more than once`);
	const preview = previewFieldProblem(schema.previewField, fields);
	if (preview) problems.push(preview);
	for (const field of fields) problems.push(...fieldReferenceProblems(field, types).map((it) => it.problem));
	return problems;
}
/**
* Convert a stored schema into its export representation (no timestamps, no absent optionals). Exports, the SDK
* and Code as Source identify a schema by its name, carried as `id`.
* @param {string} id the schema's name
* @param {Schema} schema stored schema document data
* @return {SchemaExport} export representation
*/
function docSchemaToExport(id, schema) {
	if (schema.type === SchemaType.ENUM) {
		const out = {
			id,
			type: schema.type
		};
		if (schema.displayName) out.displayName = schema.displayName;
		if (schema.description) out.description = schema.description;
		if (schema.labels?.length) out.labels = schema.labels;
		if (schema.deprecated) out.deprecated = true;
		if (schema.deprecated && schema.deprecatedDescription) out.deprecatedDescription = schema.deprecatedDescription;
		if (schema.values) out.values = schema.values.map(storedSettings);
		return out;
	}
	const out = {
		id,
		type: schema.type
	};
	if (schema.displayName) out.displayName = schema.displayName;
	if (schema.description) out.description = schema.description;
	if (schema.labels?.length) out.labels = schema.labels;
	if (schema.deprecated) out.deprecated = true;
	if (schema.deprecated && schema.deprecatedDescription) out.deprecatedDescription = schema.deprecatedDescription;
	if (schema.previewField) out.previewField = schema.previewField;
	if (schema.fields) out.fields = schema.fields.map(storedField);
	return out;
}
/** Fields and enum values as compared: a space may hold what was stored before `storedSettings` (`required: false`). */
var fieldsKey = (fields) => stableStringify((fields ?? []).map(storedField));
var valuesKey = (values) => stableStringify((values ?? []).map(storedSettings));
/**
* Returns true if any imported field differs from the existing Firestore schema document.
* Compares type, displayName, description, labels, deprecated and its description for all schema types.
* For ROOT/NODE schemas, also compares previewField and fields array (deep, key-order-insensitive, a switch that is off
* as one left out).
* For ENUM schemas, also compares the values array (the same way).
* @param {Schema} existing - the current Firestore schema document
* @param {SchemaExport} imported - the schema data parsed from the import file
* @return {boolean} true if at least one field has changed
*/
function isSchemaChanged(existing, imported) {
	if (existing.type !== imported.type) return true;
	const from = storedSettings(existing);
	const to = storedSettings(imported);
	if (from.displayName !== to.displayName) return true;
	if (from.description !== to.description) return true;
	if (!isLabelsEqual(from.labels, to.labels)) return true;
	if (from.deprecated !== to.deprecated) return true;
	if (from.deprecatedDescription !== to.deprecatedDescription) return true;
	if ((existing.type === SchemaType.ROOT || existing.type === SchemaType.NODE) && (imported.type === SchemaType.ROOT || imported.type === SchemaType.NODE)) {
		if ((existing.previewField || void 0) !== (imported.previewField || void 0)) return true;
		if (fieldsKey(existing.fields) !== fieldsKey(imported.fields)) return true;
	}
	if (existing.type === SchemaType.ENUM && imported.type === SchemaType.ENUM) {
		if (valuesKey(existing.values) !== valuesKey(imported.values)) return true;
	}
	return false;
}
/** Why `name` can not be a new schema's name: it takes the type name of the schema `other`, or one that differs only in case. */
function typeNameClashMessage(name, other) {
	const [typeName, otherTypeName] = [schemaTypeName(name), schemaTypeName(other)];
	return typeName === otherTypeName ? `Schema '${name}' takes the type name ${typeName}, as the schema '${other}' does: use another name` : `Schema '${name}' takes the type name ${typeName}, which differs only in case from ${otherTypeName} of the schema '${other}': use another name`;
}
/** `schema`, its fields and its values as they are stored: nothing that is off (`storedField`). */
function storedSchema(schema) {
	const own = storedSettings(schema);
	return own.type === SchemaType.ENUM ? {
		...own,
		...own.values && { values: own.values.map(storedSettings) }
	} : {
		...own,
		...own.fields && { fields: own.fields.map(storedField) }
	};
}
/**
* The changes a schema push would apply: creates and updates only (schemas left out of the push are kept).
* @param {Map<string, Schema>} existing current schemas keyed by name
* @param {SchemaExport[]} pushed the pushed schema definitions
* @return {SchemaPushPlan} classified plan with the errors that block it
*/
function planSchemaPush(existing, pushed) {
	const incoming = pushed.map(storedSchema);
	const creates = [];
	const updates = [];
	const unchanged = [];
	const errors = [];
	for (const schema of incoming) {
		const orig = existing.get(schema.id);
		if (!orig) creates.push(schema);
		else if (orig.type !== schema.type) errors.push(`Schema '${schema.id}': its type is ${orig.type} and can't change to ${schema.type}. Use a new name, or delete the schema in the app first.`);
		else if (isSchemaChanged(orig, schema)) updates.push(schema);
		else unchanged.push(schema.id);
	}
	const names = /* @__PURE__ */ new Set([...existing.keys(), ...incoming.map((it) => it.id)]);
	for (const schema of creates) {
		const other = schemaTypeNameClash(schema.id, names);
		if (other) errors.push(typeNameClashMessage(schema.id, other));
	}
	const types = new Map([...existing].map(([name, schema]) => [name, schema.type]));
	for (const schema of incoming) if (!types.has(schema.id)) types.set(schema.id, schema.type);
	for (const schema of [...creates, ...updates]) {
		if (schema.type === SchemaType.ENUM) continue;
		errors.push(...checkSchemaFields(schema, types).map((it) => `Schema '${schema.id}': ${it}`));
	}
	return {
		creates,
		updates,
		unchanged,
		errors
	};
}
// apps/server/src/modules/schemas/utils/schema-usage.ts
/**
* The fields of the other schemas that refer to schema `name` (one that refers to itself goes with it), in byte order of
* the schema's name.
*/
function usedByFields(name, schemas) {
	return [...schemas.values()].filter((it) => it.name !== name).sort((a, b) => a.name < b.name ? -1 : 1).flatMap((it) => it.type === SchemaType.ENUM ? [] : (it.fields ?? []).filter((field) => fieldRefersTo(field, name)).map((field) => ({
		schema: it.name,
		field: field.name
	})));
}
/**
* What uses each of these schemas when the unused ones go together: a field of one that goes is no use. Those only used
* by each other are therefore not in use (`onlyWith` says which go together); one that a document needs keeps every
* schema its fields name.
*/
function leftOutUsages(usages) {
	const going = new Set([...usages].filter(([, it]) => !isSchemaInUse({
		...it,
		fields: []
	})).map(([name]) => name));
	const staying = (it) => it.fields.filter((field) => !going.has(field.schema));
	let count;
	do {
		count = going.size;
		for (const name of going) if (staying(usages.get(name)).length) going.delete(name);
	} while (going.size < count);
	return [...usages].map(([id, usage]) => ({
		id,
		usage: {
			...usage,
			fields: staying(usage)
		},
		onlyWith: going.has(id) ? [...new Set(usage.fields.map((it) => it.schema))] : []
	}));
}
// apps/server/src/modules/translations/utils/translation.utils.ts
/**
* The values actually stored for one locale: keys with no value, or an empty one, are left out
* rather than filled from the fallback locale the way published translation files are.
* @param {Map<string, Translation>} translations translation documents keyed by id
* @param {string} locale locale to read
* @return {Record<string, string>} stored values keyed by translation id
*/
function storedLocaleValues(translations, locale) {
	const values = {};
	for (const [id, translation] of translations) {
		const value = translation.locales[locale];
		if (value) values[id] = value;
	}
	return values;
}
/**
* The flat `{key: value}` map for one locale, filling gaps from the default locale: what the CDN API serves for a
* locale.
*/
function buildTranslationMap(rows, locale, defaultLocale) {
	const values = {};
	for (const row of rows) values[row.key] = row.locales[locale] || row.locales[defaultLocale];
	return values;
}
export { buildTranslationMap, collectDeprecations, collectLosses, docSchemaToExport, holdsBlockOf, isSchemaInUse, isTranslationKey, leftOutUsages, lossMessages, planSchemaPush, pushRefusedMessage, storedLocaleValues, unacceptedLosses, usedByFields, zSchemaPush, zTranslationKeysDelete, zTranslationValuesCreate, zTranslationValuesUpdate };

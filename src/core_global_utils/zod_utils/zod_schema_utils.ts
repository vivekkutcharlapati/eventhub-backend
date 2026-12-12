import { z } from 'zod';
import type { StringCase } from './zod_data_utils';
import { d_string } from './zod_data_utils';

// Models
export type StringOptions = {
  trim?: boolean;
  min_length?: number;
  max_length?: number;
  case?: StringCase;
};

export type IntOptions = {
  min_value?: number;
  max_value?: number;
  coerce?: boolean;
};

export type FloatOptions = IntOptions & {
  decimal_places?: number;
  rounding?: 'round' | 'reject';
};

export type ArrayOptions = {
  min_items?: number;
  max_items?: number;
  unique?: boolean;
};

export type EnumValues = Readonly<Record<string, string>>;

// Mandatory defaults apply only to undefined input and pass through validation.
// Omit the default (or pass undefined) to keep the input required.

// String Methods
export const z_string_mandatory = (
  label: string,
  default_value: string | undefined = undefined,
  options: StringOptions = {},
) => {
  const value = z
    .string({ error: `${label} must be a string.` })
    .transform((value) =>
      d_string(value, '', options.trim ?? true, options.case ?? 'preserve'),
    )
    .pipe(
      z
        .string()
        .min(Math.max(1, options.min_length ?? 1), {
          error: `${label} is required or too short.`,
        })
        .max(options.max_length ?? 1000, { error: `${label} is too long.` }),
    );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_string_optional = (
  label: string,
  default_value: string | null = '',
  options: StringOptions = {},
) => {
  const value = z
    .string({ error: `${label} must be a string.` })
    .transform((value) =>
      d_string(value, '', options.trim ?? true, options.case ?? 'preserve'),
    )
    .pipe(
      z.union([
        z
          .literal('')
          .transform(() =>
            default_value === null
              ? null
              : d_string(
                  default_value,
                  '',
                  options.trim ?? true,
                  options.case ?? 'preserve',
                ),
          ),
        z
          .string()
          .min(Math.max(1, options.min_length ?? 0), {
            error: `${label} is too short.`,
          })
          .max(options.max_length ?? 1000, { error: `${label} is too long.` }),
      ]),
    );
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

// Integer Methods
export const z_int_mandatory = (
  label: string,
  default_value: number | undefined = undefined,
  options: IntOptions = {},
) => {
  const value = z.preprocess(
    (value) =>
      options.coerce &&
      typeof value === 'string' &&
      /^[+-]?\d+$/.test(value.trim())
        ? Number(value.trim())
        : value,
    z
      .int32({ error: `${label} must be an integer.` })
      .min(options.min_value ?? -2147483648, {
        error: `${label} is below the minimum.`,
      })
      .max(options.max_value ?? 2147483647, {
        error: `${label} exceeds the maximum.`,
      }),
  );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_int_optional = (
  label: string,
  default_value: number | null = 0,
  options: IntOptions = {},
) => {
  const value = z_int_mandatory(label, undefined, options);
  if (default_value === null)
    return z
      .preprocess(
        (input) =>
          input === 0 ||
          (options.coerce &&
            typeof input === 'string' &&
            /^[+-]?\d+$/.test(input.trim()) &&
            Number(input) === 0)
            ? null
            : input,
        value.nullable().transform((value) => (value === 0 ? null : value)),
      )
      .prefault(null);
  return value.prefault(default_value);
};

// Float Methods
export const z_float_mandatory = (
  label: string,
  default_value: number | undefined = undefined,
  options: FloatOptions = {},
) => {
  const value = z.preprocess(
    (value) =>
      options.coerce &&
      typeof value === 'string' &&
      /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim())
        ? Number(value.trim())
        : value,
    z
      .number({ error: `${label} must be a number.` })
      .transform((value) =>
        options.decimal_places !== undefined &&
        (options.rounding ?? 'round') === 'round'
          ? Number(value.toFixed(options.decimal_places))
          : value,
      )
      .refine(
        (value) =>
          options.decimal_places === undefined ||
          options.rounding !== 'reject' ||
          Number(value.toFixed(options.decimal_places)) === value,
        { error: `${label} has too many decimal places.` },
      )
      .pipe(
        z
          .number()
          .min(options.min_value ?? -Number.MAX_VALUE, {
            error: `${label} is below the minimum.`,
          })
          .max(options.max_value ?? Number.MAX_VALUE, {
            error: `${label} exceeds the maximum.`,
          }),
      ),
  );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_float_optional = (
  label: string,
  default_value: number | null = 0,
  options: FloatOptions = {},
) => {
  const value = z_float_mandatory(label, undefined, options);
  if (default_value === null)
    return z
      .preprocess(
        (input) =>
          input === 0 ||
          (options.coerce &&
            typeof input === 'string' &&
            /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(
              input.trim(),
            ) &&
            Number(input) === 0)
            ? null
            : input,
        value.nullable().transform((value) => (value === 0 ? null : value)),
      )
      .prefault(null);
  return value.prefault(default_value);
};

// Boolean Methods
export const z_boolean_mandatory = (
  label: string,
  default_value: boolean | undefined = undefined,
) => {
  const value = z.boolean({ error: `${label} must be true or false.` });
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_boolean_optional = (
  label: string,
  default_value: boolean | null = false,
) => {
  const value = z_boolean_mandatory(label);
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

// Enum Methods
export const z_enum_mandatory = <T extends EnumValues>(
  label: string,
  values: T,
  default_value: T[keyof T] | undefined = undefined,
  allowed_values?: T[keyof T][],
) => {
  const value = z
    .enum(values, { error: `Please select a valid ${label}.` })
    .refine(
      (value) =>
        !allowed_values || allowed_values.includes(value as T[keyof T]),
      { error: `${label} is not an allowed value.` },
    );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_enum_optional = <T extends EnumValues>(
  label: string,
  values: T,
  default_value: T[keyof T] | null,
  allowed_values?: T[keyof T][],
) => {
  const value = z_enum_mandatory(label, values, undefined, allowed_values);
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

// Date Methods
export const z_date_mandatory = (
  label: string,
  default_value: string | undefined = undefined,
  options: { min_date?: string; max_date?: string } = {},
) => {
  const value = z
    .string({ error: `${label} must be a string.` })
    .trim()
    .pipe(z.iso.date())
    .refine((value) => !options.min_date || value >= options.min_date, {
      error: `${label} is before the minimum.`,
    })
    .refine((value) => !options.max_date || value <= options.max_date, {
      error: `${label} is after the maximum.`,
    });
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_date_optional = (
  label: string,
  default_value: string | null = '',
  options: { min_date?: string; max_date?: string } = {},
) => {
  const value = z.union([
    z.literal(''),
    z_date_mandatory(label, undefined, options),
  ]);
  if (default_value === null)
    return value
      .nullable()
      .transform((value) => (value === '' ? null : value))
      .prefault(null);
  return value.prefault(default_value);
};

// Date Time Methods
export const z_date_time_mandatory = (
  label: string,
  default_value: string | undefined = undefined,
  options: { min_date_time?: string; max_date_time?: string } = {},
) => {
  const value = z
    .string({ error: `${label} must be a string.` })
    .trim()
    .pipe(z.iso.datetime({ offset: true }))
    .refine(
      (value) =>
        !options.min_date_time ||
        Date.parse(value) >= Date.parse(options.min_date_time),
      { error: `${label} is before the minimum.` },
    )
    .refine(
      (value) =>
        !options.max_date_time ||
        Date.parse(value) <= Date.parse(options.max_date_time),
      { error: `${label} is after the maximum.` },
    );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_date_time_optional = (
  label: string,
  default_value: string | null = '',
  options: { min_date_time?: string; max_date_time?: string } = {},
) => {
  const value = z.union([
    z.literal(''),
    z_date_time_mandatory(label, undefined, options),
  ]);
  if (default_value === null)
    return value
      .nullable()
      .transform((value) => (value === '' ? null : value))
      .prefault(null);
  return value.prefault(default_value);
};

// Time Methods
export const z_time_mandatory = (
  label: string,
  default_value: string | undefined = undefined,
  options: { min_time?: string; max_time?: string } = {},
) => {
  const value = z
    .string({ error: `${label} must be a string.` })
    .trim()
    .pipe(z.iso.time({ precision: 0 }))
    .refine((value) => !options.min_time || value >= options.min_time, {
      error: `${label} is before the minimum.`,
    })
    .refine((value) => !options.max_time || value <= options.max_time, {
      error: `${label} is after the maximum.`,
    });
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_time_optional = (
  label: string,
  default_value: string | null = '',
  options: { min_time?: string; max_time?: string } = {},
) => {
  const value = z.union([
    z.literal(''),
    z_time_mandatory(label, undefined, options),
  ]);
  if (default_value === null)
    return value
      .nullable()
      .transform((value) => (value === '' ? null : value))
      .prefault(null);
  return value.prefault(default_value);
};

// JSON Methods
export const z_json_object_mandatory = (
  label: string,
  default_value: Record<string, z.infer<ReturnType<typeof z.json>>> | null = {},
) => {
  const value = z.record(z.string(), z.json(), {
    error: `${label} must be a JSON object.`,
  });
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_json_object_optional = (
  label: string,
  default_value: Record<string, z.infer<ReturnType<typeof z.json>>> | null = {},
) => {
  const value = z_json_object_mandatory(label);
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

export const z_json_array_mandatory = (
  label: string,
  default_value: z.infer<ReturnType<typeof z.json>>[] | undefined = undefined,
  options: { min_items?: number; max_items?: number } = {},
) => {
  const value = z
    .array(z.json(), { error: `${label} must be a JSON array.` })
    .min(options.min_items ?? 0, { error: `${label} has too few items.` })
    .max(options.max_items ?? 1000, { error: `${label} has too many items.` });
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_json_array_optional = (
  label: string,
  default_value: z.infer<ReturnType<typeof z.json>>[] | null = [],
  options: { min_items?: number; max_items?: number } = {},
) => {
  const value = z_json_array_mandatory(label, undefined, options);
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

// String Array Methods
export const z_string_array_mandatory = (
  label: string,
  default_value: string[] | undefined = undefined,
  options: ArrayOptions = {},
  item: StringOptions & { default_value?: string } = {},
) => {
  const item_schema =
    item.default_value === undefined
      ? z_string_mandatory(label, undefined, item)
      : z_string_optional(label, item.default_value, item);
  const value = z
    .array(item_schema, { error: `${label} must be an array.` })
    .min(options.min_items ?? 0, { error: `${label} has too few items.` })
    .max(options.max_items ?? 1000, { error: `${label} has too many items.` })
    .refine(
      (values) => !options.unique || new Set(values).size === values.length,
      { error: `${label} must contain unique values.` },
    );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_string_array_optional = (
  label: string,
  default_value: string[] | null = [],
  options: ArrayOptions = {},
  item: StringOptions & { default_value?: string } = {},
) => {
  const value = z_string_array_mandatory(label, undefined, options, item);
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

// Int Array Methods
export const z_int_array_mandatory = (
  label: string,
  default_value: number[] | undefined = undefined,
  options: ArrayOptions = {},
  item: IntOptions & { default_value?: number } = {},
) => {
  const item_schema =
    item.default_value === undefined
      ? z_int_mandatory(label, undefined, item)
      : z_int_optional(label, item.default_value, item);
  const value = z
    .array(item_schema, { error: `${label} must be an array.` })
    .min(options.min_items ?? 0, { error: `${label} has too few items.` })
    .max(options.max_items ?? 1000, { error: `${label} has too many items.` })
    .refine(
      (values) => !options.unique || new Set(values).size === values.length,
      { error: `${label} must contain unique values.` },
    );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_int_array_optional = (
  label: string,
  default_value: number[] | null = [],
  options: ArrayOptions = {},
  item: IntOptions & { default_value?: number } = {},
) => {
  const value = z_int_array_mandatory(label, undefined, options, item);
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

// Float Array Methods
export const z_float_array_mandatory = (
  label: string,
  default_value: number[] | undefined = undefined,
  options: ArrayOptions = {},
  item: FloatOptions & { default_value?: number } = {},
) => {
  const item_schema =
    item.default_value === undefined
      ? z_float_mandatory(label, undefined, item)
      : z_float_optional(label, item.default_value, item);
  const value = z
    .array(item_schema, { error: `${label} must be an array.` })
    .min(options.min_items ?? 0, { error: `${label} has too few items.` })
    .max(options.max_items ?? 1000, { error: `${label} has too many items.` })
    .refine(
      (values) => !options.unique || new Set(values).size === values.length,
      { error: `${label} must contain unique values.` },
    );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_float_array_optional = (
  label: string,
  default_value: number[] | null = [],
  options: ArrayOptions = {},
  item: FloatOptions & { default_value?: number } = {},
) => {
  const value = z_float_array_mandatory(label, undefined, options, item);
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

// Enum Array Methods
export const z_enum_array_mandatory = <T extends EnumValues>(
  label: string,
  values: T,
  default_value: T[keyof T][] | undefined = undefined,
  options: ArrayOptions = {},
  item: { default_value?: T[keyof T]; allowed_values?: T[keyof T][] } = {},
) => {
  const item_schema =
    item.default_value === undefined
      ? z_enum_mandatory(label, values, undefined, item.allowed_values)
      : z_enum_optional(label, values, item.default_value, item.allowed_values);
  const value = z
    .array(item_schema, { error: `${label} must be an array.` })
    .min(options.min_items ?? 0, { error: `${label} has too few items.` })
    .max(options.max_items ?? 1000, { error: `${label} has too many items.` })
    .refine(
      (entries) => !options.unique || new Set(entries).size === entries.length,
      { error: `${label} must contain unique values.` },
    );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const z_enum_array_optional = <T extends EnumValues>(
  label: string,
  values: T,
  default_value: T[keyof T][] | null = [],
  options: ArrayOptions = {},
  item: { default_value?: T[keyof T]; allowed_values?: T[keyof T][] } = {},
) => {
  const value = z_enum_array_mandatory(label, values, undefined, options, item);
  return default_value === null
    ? value.nullable().prefault(null)
    : value.prefault(default_value);
};

// Selection Methods
export const single_select_mandatory = (
  label: string,
  default_value: string | undefined = undefined,
) => {
  const value = z
    .string({ error: `Please select ${label}.` })
    .trim()
    .min(1, { error: `Please select ${label}.` })
    .pipe(z.uuid({ error: `${label} must be a valid UUID.` }));
  return default_value === undefined ? value : value.prefault(default_value);
};

export const single_select_optional = (
  label: string,
  default_value: string | null = '',
) => {
  const value = z
    .string()
    .trim()
    .pipe(
      z.union([
        z.literal(''),
        z.uuid({ error: `${label} must be a valid UUID.` }),
      ]),
    );
  return default_value === null
    ? value
        .nullable()
        .transform((value) => (value === '' ? null : value))
        .prefault(null)
    : value.prefault(default_value);
};

export const multi_select_mandatory = (
  label: string,
  default_value: string[] | undefined = undefined,
  min: number = 1,
  max: number = 1000,
) => {
  const value = z
    .array(single_select_mandatory(label), {
      error: `${label} must be an array of selections.`,
    })
    .min(Math.max(1, min), {
      error: `Please select at least ${Math.max(1, min)} ${label}.`,
    })
    .max(max, { error: `Please select at most ${max} ${label}.` })
    .refine(
      (values) =>
        new Set(values.map((value) => value.toLowerCase())).size ===
        values.length,
      { error: `${label} must contain unique selections.` },
    );
  return default_value === undefined ? value : value.prefault(default_value);
};

export const multi_select_optional = (
  label: string,
  default_value: string[] = [],
  min: number = 0,
  max: number = 1000,
) =>
  z
    .array(single_select_mandatory(label), {
      error: `${label} must be an array of selections.`,
    })
    .min(Math.max(0, min), {
      error: `Please select at least ${Math.max(0, min)} ${label}.`,
    })
    .max(max, { error: `Please select at most ${max} ${label}.` })
    .refine(
      (values) =>
        new Set(values.map((value) => value.toLowerCase())).size ===
        values.length,
      { error: `${label} must contain unique selections.` },
    )
    .prefault(default_value);

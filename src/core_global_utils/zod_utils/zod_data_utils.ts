// String Methods
export type StringCase =
  | 'preserve'
  | 'lower'
  | 'upper'
  | 'sentence_case'
  | 'camel_case'
  | 'snake_case'
  | 'pascal_case'
  | 'title_case';

export const d_string = <D extends string | null = ''>(
  value: string | null,
  default_value: D = '' as D,
  trim: boolean = true,
  string_case: StringCase = 'preserve',
): string | D => {
  let text = typeof value === 'string' ? value : default_value;
  if (text === null) return default_value;
  if (trim) text = text.trim();
  if (!text) text = default_value;
  if (text === null) return default_value;
  if (trim) text = text.trim();
  if (string_case === 'preserve') return text;
  if (string_case === 'lower') return text.toLowerCase();
  if (string_case === 'upper') return text.toUpperCase();
  if (string_case === 'sentence_case')
    return text
      .toLowerCase()
      .replace(/\p{L}/u, (letter) => letter.toUpperCase());
  const words = text
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
  const capitalise = (word: string) =>
    word.charAt(0).toUpperCase() + word.slice(1);
  if (string_case === 'snake_case') return words.join('_');
  if (string_case === 'camel_case')
    return words
      .map((word, index) => (index ? capitalise(word) : word))
      .join('');
  if (string_case === 'pascal_case') return words.map(capitalise).join('');
  if (string_case === 'title_case') return words.map(capitalise).join(' ');
  return text;
};

// Number Methods
export const d_int = <D extends number | null = 0>(
  value: number | null,
  default_value: D = 0 as D,
): number | D => {
  if (typeof value !== 'number' || !Number.isFinite(value))
    return default_value;
  const result = Math.trunc(value);
  return result === 0 && default_value === null ? default_value : result;
};

export const d_float = <D extends number | null = 0>(
  value: number | null,
  default_value: D = 0 as D,
  decimal_places?: number,
): number | D => {
  if (typeof value !== 'number' || !Number.isFinite(value))
    return default_value;
  const result =
    Number.isInteger(decimal_places) &&
    decimal_places! >= 0 &&
    decimal_places! <= 100
      ? Number(value.toFixed(decimal_places))
      : value;
  return result === 0 && default_value === null ? default_value : result;
};

// Boolean Methods
export const d_boolean = <D extends boolean | null = false>(
  value: boolean | null,
  default_value: D = false as D,
): boolean | D => (typeof value === 'boolean' ? value : default_value);

// Enum Methods
export const d_enum = <T extends string, D extends T | null>(
  value: T | null,
  default_value: D,
): T | D => value || default_value;

// Date Methods
export const d_date_time = (
  value: string | null,
  default_value: string | null = null,
): Date | null => {
  const timestamp =
    typeof value === 'string' && value.trim() ? Date.parse(value) : NaN;
  if (Number.isFinite(timestamp)) return new Date(timestamp);
  const fallback =
    typeof default_value === 'string' ? Date.parse(default_value) : NaN;
  return Number.isFinite(fallback) ? new Date(fallback) : null;
};

export const d_date = (
  value: string | null,
  default_value: string | null = null,
): Date | null =>
  d_date_time(
    typeof value === 'string' && value.trim()
      ? `${value.trim()}T00:00:00.000Z`
      : null,
    typeof default_value === 'string' && default_value.trim()
      ? `${default_value.trim()}T00:00:00.000Z`
      : null,
  );

export const d_time = (
  value: string | null,
  default_value: string | null = null,
): Date | null =>
  d_date_time(
    typeof value === 'string' && value.trim()
      ? `1970-01-01T${value.trim()}Z`
      : null,
    typeof default_value === 'string' && default_value.trim()
      ? `1970-01-01T${default_value.trim()}Z`
      : null,
  );

// JSON Methods
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonObject
  | JsonValue[];
export type JsonObject = { [key: string]: JsonValue };

export const d_json_object = <D extends JsonObject | null = JsonObject>(
  value: JsonObject | null,
  default_value: D = {} as D,
): JsonObject | D =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value
    : default_value;

export const d_json_array = <D extends JsonValue[] | null = JsonValue[]>(
  value: JsonValue[] | null,
  default_value: D = [] as unknown as D,
): JsonValue[] | D => (Array.isArray(value) ? [...value] : default_value);

// Array Methods
export const d_string_array = (
  value: (string | null)[] | null,
  default_value: string[] = [],
  unique: boolean = false,
  item: { default_value?: string; trim?: boolean; case?: StringCase } = {},
): string[] => {
  const result = Array.from(
    Array.isArray(value) ? value : default_value,
    (value) =>
      d_string(
        value,
        item.default_value ?? '',
        item.trim ?? true,
        item.case ?? 'preserve',
      ),
  );
  return unique ? [...new Set(result)] : result;
};

export const d_int_array = (
  value: (number | null)[] | null,
  default_value: number[] = [],
  unique: boolean = false,
  item: { default_value?: number } = {},
): number[] => {
  const result = Array.from(
    Array.isArray(value) ? value : default_value,
    (value) => d_int(value, item.default_value ?? 0),
  );
  return unique ? [...new Set(result)] : result;
};

export const d_float_array = (
  value: (number | null)[] | null,
  default_value: number[] = [],
  unique: boolean = false,
  item: { default_value?: number; decimal_places?: number } = {},
): number[] => {
  const result = Array.from(
    Array.isArray(value) ? value : default_value,
    (value) => d_float(value, item.default_value ?? 0, item.decimal_places),
  );
  return unique ? [...new Set(result)] : result;
};

export const d_enum_array = <T extends string>(
  value: (T | null)[] | null,
  default_value: T[],
  unique: boolean,
  item: { default_value: T },
): T[] => {
  const result = Array.from(
    Array.isArray(value) ? value : default_value,
    (value) => d_enum(value, item.default_value),
  );
  return unique ? [...new Set(result)] : result;
};

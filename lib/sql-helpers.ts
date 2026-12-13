/**
 * Helpers for SQL Server compatibility.
 * 
 * SQL Server doesn't support native array or JSON columns.
 * Arrays are stored as JSON strings in NVarChar(Max) columns.
 * These helpers safely serialize/deserialize between JS arrays and DB strings.
 */

/** Parse a JSON-encoded array string from the database. Returns [] if null/empty/invalid. */
export function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // Legacy: handle comma-separated strings
    return value.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

/** Serialize a JS array to a JSON string for storage in SQL Server. */
export function toJsonArray(arr: string[] | null | undefined): string {
  if (!arr || arr.length === 0) return "[]";
  return JSON.stringify(arr);
}

/** Parse a JSON object stored as a string. Returns null if empty/invalid. */
export function parseJsonObject<T = Record<string, unknown>>(value: string | null | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

/** Serialize a JS object to a JSON string for SQL Server storage. */
export function toJsonString(obj: unknown): string | null {
  if (obj === null || obj === undefined) return null;
  return JSON.stringify(obj);
}

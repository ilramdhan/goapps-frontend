/**
 * buildQueryString sends snake_case keys (page_size, date_from, sort_by), but the TQM BFF routes read camelCase
 * (pageSize, dateFrom, sortBy). Returns a copy where every snake_case key also answers to its camelCase name, so
 * sp.get("dateFrom") works for both callers. An explicit camelCase key wins. Values are never changed.
 */
export function withCamelAliases(sp: URLSearchParams): URLSearchParams {
  const out = new URLSearchParams(sp)
  for (const [key, value] of sp) {
    if (!key.includes("_")) continue
    const camel = key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())
    if (!out.has(camel)) out.set(camel, value)
  }
  return out
}

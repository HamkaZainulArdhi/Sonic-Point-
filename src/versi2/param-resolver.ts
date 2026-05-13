

import inquirer from "inquirer";

type ParamCache = Map<string, string>;

// Extract dynamic params from path: /api/lahan/:lahanId => ["lahanId"]
export function extractDynamicParams(path: string): string[] {
  const matches = path.match(/:(\w+)/g) || [];
  return matches.map((m) => m.slice(1)); // Remove leading ':'
}

// Infer collection endpoint: /api/lahan/:lahanId => /api/lahan
export function inferCollectionEndpoint(path: string): string {
  const parts = path.split("/");
  // Remove last part if it's a dynamic param
  if (parts[parts.length - 1]?.startsWith(":")) {
    return parts.slice(0, -1).join("/") || "/";
  }
  return path;
}

// Extract ID from response with priority: id > uuid > _id > first property
export function extractIdFromResponse(data: any): string | null {
  if (!data) return null;

  // If it's an array, get first item
  if (Array.isArray(data)) {
    return data.length > 0 ? extractIdFromResponse(data[0]) : null;
  }

  // If it's an object, look for ID fields
  const idPriority = ["id", "uuid", "_id"];
  for (const key of idPriority) {
    if (data[key] !== undefined && data[key] !== null) {
      return String(data[key]);
    }
  }

  // If no standard ID field found, return first property value
  const firstValue = Object.values(data)[0];
  if (firstValue && typeof firstValue === "string") {
    return firstValue;
  }

  return null;
}

// Unwrap nested data structures: {data: [...]}, {data: {...}}, etc.
export function unwrapResponseData(response: any): any {
  if (!response || typeof response !== "object") return response;

  // Check if response has a 'data' field (common in APIs)
  if (response.data !== undefined) {
    return response.data;
  }

  // Check if response has a 'result' field
  if (response.result !== undefined) {
    return response.result;
  }

  // Return the response as-is if no wrapper detected
  return response;
}

// Match param name to best collection endpoint from available endpoints
// E.g., :lahanId should match /api/lahan, not /api/lahan/... or /api/sensor/...
export function matchParamToCollectionEndpoint(
  paramName: string,
  endpoints: { path: string; method: string }[],
): string | null {
  // Get all GET endpoints (only these can be collection endpoints)
  const getEndpoints = endpoints
    .filter((e) => e.method === "GET")
    .map((e) => e.path);

  // Get all collection endpoints (remove dynamic params)
  const collectionEndpoints = getEndpoints.map(inferCollectionEndpoint);

  // Normalize param name: lahanId => lahan, userId => user, sensorId => sensor
  const resourceName = normalizeResourceName(paramName);

  // Find best match: exact match or ends with resource name
  let bestMatch: string | null = null;

  for (const endpoint of collectionEndpoints) {
    // Exact match (e.g., /api/lahan matches lahanId => lahan)
    if (endpoint.toLowerCase().endsWith("/" + resourceName)) {
      return endpoint;
    }

    // For nested routes like /api/admin/users, extract the last segment
    const lastSegment = endpoint.split("/").pop() || "";
    if (lastSegment === resourceName) {
      bestMatch = endpoint;
    }
  }

  return bestMatch;
}

// Normalize param name: userId => user, lahanId => lahan, sensorId => sensor
export function normalizeResourceName(paramName: string): string {
  // Remove 'Id', 'ID', 'id' suffix
  let normalized = paramName.replace(/[Ii]d$/, "");
  return normalized.toLowerCase();
}

// Fetch sample data from collection endpoint
export async function fetchCollectionData(
  collectionEndpoint: string,
  baseUrl: string,
  token: string,
): Promise<any> {
  try {
    const response = await fetch(baseUrl + collectionEndpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return unwrapResponseData(data);
  } catch {
    return null;
  }
}

// Replace dynamic params in path: /api/lahan/:lahanId => /api/lahan/123
export function replaceDynamicParams(
  path: string,
  params: Record<string, string>,
): string {
  let result = path;
  for (const [key, value] of Object.entries(params)) {
    result = result.replace(`:${key}`, value);
  }
  return result;
}

// Check if path still has unresolved params
export function hasUnresolvedParams(path: string): boolean {
  return /:(\w+)/.test(path);
}

// Main resolver: resolve all dynamic params in a path
export async function resolveDynamicParams(
  path: string,
  endpoints: { path: string; method: string }[],
  baseUrl: string,
  token: string,
  cache: ParamCache,
): Promise<Record<string, string>> {
  const params: Record<string, string> = {};
  const dynamicParams = extractDynamicParams(path);

  for (const param of dynamicParams) {
    // Check cache first
    if (cache.has(param)) {
      params[param] = cache.get(param)!;
      continue;
    }

    // Try to infer collection endpoint
    const collectionEndpoint = matchParamToCollectionEndpoint(param, endpoints);

    if (collectionEndpoint) {
      const data = await fetchCollectionData(
        collectionEndpoint,
        baseUrl,
        token,
      );
      const id = extractIdFromResponse(data);

      if (id) {
        params[param] = id;
        cache.set(param, id);
        continue;
      }
    }

    // Fallback: prompt user
    const answers = await inquirer.prompt([
      {
        type: "input",
        name: "paramValue",
        message: `Provide value for :${param}`,
      },
    ]);

    params[param] = answers.paramValue;
    cache.set(param, answers.paramValue);
  }

  return params;
}

// Resolve all endpoints with dynamic params
export async function resolveAllEndpoints(
  endpoints: { path: string; method: string }[],
  baseUrl: string,
  token: string,
): Promise<{ path: string; method: string }[]> {
  const cache: ParamCache = new Map();
  const resolved: { path: string; method: string }[] = [];

  for (const endpoint of endpoints) {
    if (!hasUnresolvedParams(endpoint.path)) {
      resolved.push(endpoint);
      continue;
    }

    const params = await resolveDynamicParams(
      endpoint.path,
      endpoints,
      baseUrl,
      token,
      cache,
    );
    const resolvedPath = replaceDynamicParams(endpoint.path, params);

    resolved.push({
      ...endpoint,
      path: resolvedPath,
    });
  }

  return resolved;
}

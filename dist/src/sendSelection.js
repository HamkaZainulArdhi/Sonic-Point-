function normalizeEndpointPath(routePath) {
    if (routePath === "/") {
        return routePath;
    }
    return routePath.replace(/\/+$/, "") || "/";
}
export function selectSendEndpoints(endpoints, options) {
    if (options.method) {
        if (!options.endpointTarget) {
            return {
                ok: false,
                error: "Error: endpoint target is required.",
                example: "send --method POST /api/lahan",
            };
        }
        const targetMethod = options.method.toUpperCase();
        const targetPath = normalizeEndpointPath(options.endpointTarget);
        const matches = endpoints.filter((endpoint) => endpoint.method === targetMethod &&
            normalizeEndpointPath(endpoint.path) === targetPath);
        if (matches.length === 0) {
            return {
                ok: false,
                error: `Error: endpoint not found for ${targetMethod} ${options.endpointTarget}.`,
            };
        }
        return {
            ok: true,
            endpoints: [matches[0]],
        };
    }
    if (options.all) {
        return {
            ok: true,
            endpoints,
        };
    }
    return {
        ok: true,
        endpoints: endpoints.filter((endpoint) => endpoint.method === "GET"),
    };
}
export function selectReportEndpoints(endpoints, options) {
    if (options.method) {
        const targetMethod = options.method.toUpperCase();
        if (options.endpointTarget) {
            const targetPath = normalizeEndpointPath(options.endpointTarget);
            const matches = endpoints.filter((endpoint) => endpoint.method === targetMethod &&
                normalizeEndpointPath(endpoint.path) === targetPath);
            if (matches.length === 0) {
                return {
                    ok: false,
                    error: `Error: endpoint not found for ${targetMethod} ${options.endpointTarget}.`,
                };
            }
            return {
                ok: true,
                endpoints: [matches[0]],
            };
        }
        const methodMatches = endpoints.filter((endpoint) => endpoint.method === targetMethod);
        if (methodMatches.length === 0) {
            return {
                ok: false,
                error: `Error: no endpoints found for method ${targetMethod}.`,
                example: "report POST /api/lahan",
            };
        }
        return {
            ok: true,
            endpoints: methodMatches,
        };
    }
    return {
        ok: true,
        endpoints,
    };
}

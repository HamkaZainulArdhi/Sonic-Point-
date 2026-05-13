export function parseMount(mounts, astPath) {
    const callee = astPath.node.callee;
    if (callee.type !== "MemberExpression") {
        return;
    }
    if (callee.object.type === "Identifier" &&
        callee.property.type === "Identifier") {
        const objectName = callee.object.name;
        const method = callee.property.name;
        if ((objectName === "app" || objectName === "router") && method === "use") {
            const args = astPath.node.arguments;
            if (args.length >= 2) {
                const prefixArg = args[0];
                const routerArg = args[1];
                if (prefixArg.type === "StringLiteral" &&
                    routerArg.type === "Identifier") {
                    mounts.push({
                        prefix: prefixArg.value,
                        variableName: routerArg.name,
                        type: objectName === "app" ? "app" : "router",
                    });
                }
            }
        }
    }
}

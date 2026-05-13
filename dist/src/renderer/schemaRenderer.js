import chalk from "chalk";
export function renderSchemas(results) {
    if (results.length === 0) {
        console.log(chalk.red("\n❌ No schema files found\n"));
        return;
    }
    // Show summary (only first result path)
    console.log(chalk.green("\n✅ Found schema file"));
    console.log(chalk.gray(`→ filePath: ${results[0].filePath}`));
    console.log(chalk.green(`→ framework: ${results[0].framework.toUpperCase()} ✅\n`));
    // Show all schemas without repeating file path
    for (const result of results) {
        for (const schema of result.schemas) {
            renderSchema(schema);
        }
    }
    console.log("");
}
function renderSchema(schema) {
    console.log(chalk.blue(`📋 ${schema.name}`));
    for (const prop of schema.properties) {
        const required = prop.required ? chalk.red("*") : " ";
        const defaultPart = prop.default !== undefined
            ? chalk.gray(` = ${formatValue(prop.default)}`)
            : "";
        const fieldType = formatSchemaPropertyType(prop);
        console.log(`${required} ${prop.name.padEnd(20)} ${fieldType}${defaultPart}`);
    }
    console.log("");
}
export function formatSchemaPropertyType(prop) {
    return `${prop.type}${formatMetadata(prop)}`;
}
function formatMetadata(prop) {
    const parts = [];
    if (prop.enumValues && prop.enumValues.length > 0) {
        parts.push(`enum: ${prop.enumValues.map(formatEnumValue).join(" | ")}`);
    }
    if (prop.constraints) {
        parts.push(...prop.constraints);
    }
    if (prop.formats) {
        parts.push(...prop.formats);
    }
    if (parts.length === 0) {
        return "";
    }
    return chalk.gray(` [${parts.join(", ")}]`);
}
function formatEnumValue(value) {
    return JSON.stringify(value);
}
function formatValue(value) {
    if (typeof value === "string") {
        return `"${value}"`;
    }
    if (value === null) {
        return "null";
    }
    return String(value);
}

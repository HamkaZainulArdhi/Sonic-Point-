/**
 * SCHEMA EXTRACTION TYPES
 * Foundation for deterministic request shape inference
 * Supports: Joi, Zod, Yup, and controller-level analysis
 */
export var ValidationType;
(function (ValidationType) {
    ValidationType["JOI"] = "joi";
    ValidationType["ZOD"] = "zod";
    ValidationType["YUP"] = "yup";
    ValidationType["CONTROLLER"] = "controller";
    ValidationType["ORM"] = "orm";
    ValidationType["INFERRED"] = "inferred";
})(ValidationType || (ValidationType = {}));
export var FieldType;
(function (FieldType) {
    FieldType["STRING"] = "string";
    FieldType["NUMBER"] = "number";
    FieldType["BOOLEAN"] = "boolean";
    FieldType["ARRAY"] = "array";
    FieldType["OBJECT"] = "object";
    FieldType["DATE"] = "date";
    FieldType["ENUM"] = "enum";
    FieldType["UNKNOWN"] = "unknown";
})(FieldType || (FieldType = {}));

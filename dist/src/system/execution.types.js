/**
 * EXECUTION SYSTEM TYPES
 * Foundation for transparent execution logging and dependency tracking
 */
export var ExecutionPhase;
(function (ExecutionPhase) {
    ExecutionPhase["DISCOVERY"] = "DISCOVERY";
    ExecutionPhase["PARSING"] = "PARSING";
    ExecutionPhase["RESOLUTION"] = "RESOLUTION";
    ExecutionPhase["EXECUTION"] = "EXECUTION";
    ExecutionPhase["INFERENCE"] = "INFERENCE";
})(ExecutionPhase || (ExecutionPhase = {}));
export var ExecutionStatus;
(function (ExecutionStatus) {
    ExecutionStatus["PENDING"] = "PENDING";
    ExecutionStatus["IN_PROGRESS"] = "IN_PROGRESS";
    ExecutionStatus["SUCCESS"] = "SUCCESS";
    ExecutionStatus["WARNING"] = "WARNING";
    ExecutionStatus["ERROR"] = "ERROR";
    ExecutionStatus["SKIPPED"] = "SKIPPED";
})(ExecutionStatus || (ExecutionStatus = {}));

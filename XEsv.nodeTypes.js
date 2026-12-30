/**
 * ============================================================
 * CUSTOM NODE: XEsv  v1
 * ============================================================
 *
 * Name:        XEsv
 * Description: Reads, optionally stages to nodeState, and evaluates
 *              a PingOne AIC Environment Secret/Variable (ESV) or
 *              JSON ESV property, routing to true or false.
 * Category:    Decision / Configuration
 * Tags:        Decision, Configuration, utilities, esv
 *
 * OUTCOMES:
 * ─────────────────────────────────────────────────────────
 *   true   — Value matches expectedValue (or !match if negate: true)
 *   false  — Value does not match expectedValue (or match if negate: true)
 *   error  — Runtime/lookup exception (when errorOutcome enabled)
 *
 * NATIVE NEXT-GEN BINDINGS (bare or via `this`):
 * ─────────────────────────────────────────────────────────
 *   nodeState, action, logger, properties, outcomes, systemEnv
 *
 * ─────────────────────────────────────────────────────────
 * EXAMPLES / RECIPES:
 * ─────────────────────────────────────────────────────────
 *
 * Example 1: Standard Feature Flag (Replaces CheckMfaBypassed)
 *   esvName: "esv.feature.config"
 *   jsonKey: "toggleMfa"
 *   expectedValue: "true"
 *   negate: false
 *   defaultValue: true
 *   // Outcome: "true" if toggleMfa is enabled, "false" if disabled
 *
 * Example 2: Bypass Check with Negation (Replaces CheckPasskeyBypassed)
 *   esvName: "esv.feature.config"
 *   jsonKey: "togglePasskey"
 *   negate: true
 *   // Outcome: "true" if bypassed (togglePasskey is false/disabled)
 *
 * Example 3: Nested JSON ESV property check
 *   esvName: "esv.feature.config"
 *   jsonKey: "env.tier"
 *   expectedValue: "prod"
 *   // Outcome: "true" if esv.feature.config.env.tier === "prod"
 *
 * Example 4: Direct Scalar ESV Check + Staging into nodeState
 *   esvName: "esv.idm.admin.service.account.id"
 *   jsonKey: ""
 *   stageToState: "serviceAccountId"
 *   expectedValue: "true"
 *   // Stages value into nodeState.get("serviceAccountId") for subsequent nodes
 * ============================================================
 */

(function () {
    var esvName = String(properties.esvName || "").trim();
    var jsonKey = String(properties.jsonKey || "").trim();
    var expectedStr = String(properties.expectedValue !== undefined && properties.expectedValue !== null ? properties.expectedValue : "true").trim();
    var defaultVal = properties.defaultValue !== false;
    var shouldNegate = Boolean(properties.negate);
    var shouldLog = properties.logEvaluations !== false;
    var stageKey = String(properties.stageToState || "").trim();
    var outcomeOnError = String(properties.outcomeOnError || "default").trim().toLowerCase();

    if (!esvName) {
        logger.warn("⚠️ XEsv: No esvName configured; routing to default (" + defaultVal + ")");
        action.goTo(defaultVal ? "true" : "false");
        return;
    }

    function matchesExpected(actual, expected, fallback) {
        if (actual === undefined || actual === null) return fallback;
        var expLower = expected.toLowerCase();
        if (expLower === "true" || expLower === "false") {
            var targetBool = (expLower === "true");
            if (typeof actual === "boolean") return actual === targetBool;
            var actStr = String(actual).trim().toLowerCase();
            if (actStr === "true" || actStr === "1" || actStr === "enabled" || actStr === "yes") return targetBool === true;
            if (actStr === "false" || actStr === "0" || actStr === "disabled" || actStr === "no") return targetBool === false;
            return fallback;
        }
        return String(actual).trim() === expected;
    }

    try {
        var rawEsv = systemEnv.getProperty(esvName);
        var resolvedValue = rawEsv;

        if (jsonKey && rawEsv !== null && rawEsv !== undefined) {
            var isStrLike = typeof rawEsv === "string" || typeof rawEsv.charAt === "function" || rawEsv instanceof String;
            var parsed = isStrLike ? JSON.parse(String(rawEsv) || "{}") : rawEsv;
            var parts = jsonKey.split(".");
            var current = parsed;
            for (var i = 0; i < parts.length; i++) {
                if (current !== null && current !== undefined && typeof current === "object") {
                    current = typeof current.get === "function" ? current.get(parts[i]) : current[parts[i]];
                } else {
                    current = undefined;
                    break;
                }
            }
            resolvedValue = current;
        }

        if (stageKey && resolvedValue !== undefined && resolvedValue !== null) {
            nodeState.putShared(stageKey, resolvedValue);
        }

        var isMissing = resolvedValue === undefined || resolvedValue === null;
        var isMatch = isMissing ? defaultVal : matchesExpected(resolvedValue, expectedStr, defaultVal);
        // When ESV or JSON key is missing, honor defaultValue directly without applying negate
        var finalBool = isMissing ? defaultVal : (shouldNegate ? !isMatch : isMatch);
        var outcome = finalBool ? "true" : "false";

        if (shouldLog) {
            var label = jsonKey ? (esvName + "[" + jsonKey + "]") : esvName;
            // Only log boolean values verbatim; redact scalar/string values to prevent secret ESV leakage
            var safeVal = typeof resolvedValue === "boolean"
                ? String(resolvedValue)
                : (resolvedValue === undefined || resolvedValue === null ? "undefined" : "[redacted]");
            logger.info("ℹ️ XEsv: " + label + " = " + safeVal + " (matched=" + isMatch + (shouldNegate ? ", negated -> " + outcome : " -> " + outcome) + ")");
        }

        action.goTo(outcome);
    } catch (err) {
        var errMsg = (err && (err.message || String(err))) || "Unknown error";
        logger.error("❌ XEsv error (" + esvName + (jsonKey ? "." + jsonKey : "") + "): " + errMsg);
        action.goTo(outcomeOnError === "error" ? "error" : (defaultVal ? "true" : "false"));
    }
}).call(this);

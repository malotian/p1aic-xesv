# XEsv Custom Node for PingOne AIC

Stop writing a brand-new Scripted Decision Node every time a journey needs to check a feature flag or read an Environment Secret/Variable (ESV). **XEsv** turns ESV lookups, JSON dot-path extraction, optional `nodeState` staging, and boolean/value routing into pure node configuration.

A 100% self-contained custom node for PingOne Advanced Identity Cloud (AIC) with zero library dependencies — ready to import and use across any realm.

## Overview

Drop **XEsv** onto any journey canvas, point it at an ESV (`esvName`) and an optional dot-separated JSON path (`jsonKey`), configure `expectedValue`, `negate`, `defaultValue`, or `stageToState`, and wire up the `true` / `false` (and optional `error`) outcomes. Scalar and secret ESV values are automatically redacted in logs so sensitive configuration never leaks into Cloud Logs.

## Why Use XEsv?

- **Eliminate Repetitive Flag Scripts** - Replace dozens of single-purpose feature-flag and bypass decision scripts with one reusable node
- **Native JSON Dot-Path Support** - Read top-level keys (`toggleMfa`) or deeply nested JSON properties (`auth.risk.tier`) from JSON-valued ESVs
- **Scalar ESV Support** - Leave `jsonKey` blank to evaluate standalone scalar ESVs directly
- **Optional State Staging** - Copy the resolved value into `nodeState` via `stageToState` for downstream nodes
- **Built-in Negation & Safe Defaults** - Invert outcomes (`negate: true`) for bypass branches and define deterministic fallback routing (`defaultValue`) when an ESV or key is missing
- **Secret-Safe Logging** - Logs boolean values verbatim while automatically redacting non-boolean scalar/string values as `[redacted]`
- **100% Self-Contained** - Zero `require()` dependencies; uses only native Next-Gen bindings (`systemEnv`, `nodeState`, `properties`, `logger`, `action`)

## Files

- **XEsv.nodeTypes.json** - Node type definition with all 8 configurable properties
- **XEsv.nodeTypes.js** - Self-contained node implementation script

---

## Method 1: Import Using Frodo CLI

[Frodo](https://github.com/rockcarver/frodo-cli) is a command-line tool for managing PingOne AIC configurations. Use it to import the XEsv custom node definition.

### Prerequisites

- Frodo CLI installed: `npm install -g @rockcarver/frodo-cli`
- Frodo authenticated with your PingOne AIC environment
- Access to this repository

### Import Steps

1. **Export existing node types** (optional, for backup):
   ```bash
   frodo node export
   ```

2. **Import the XEsv node type**:
   ```bash
   frodo node import -f XEsv.nodeTypes.json
   ```

3. **Verify import** (optional):
   ```bash
   frodo node list
   ```

The **XEsv** node will now appear in your custom nodes list in the Node Designer and Journey Editor.

---

## Method 2: Manual Creation of Custom Node

If you prefer to create the custom node manually through the PingOne AIC UI, follow these steps based on the [PingOne AIC Node Designer Guide](https://docs.pingidentity.com/pingoneaic/journeys/node-designer.html):

### Step 1: Access Custom Nodes

1. In the Advanced Identity Cloud admin console, in either realm, go to **Journeys > Custom Nodes** and click **New Custom Node**.

   **Note:** Custom nodes are global objects and can be accessed from any realm.

---

### Step 2: Details Section

2. In the **Details** section, enter:

   | Field | Value |
   |-------|-------|
   | **Name** | XEsv |
   | **Description** | Reads, optionally stages to nodeState, and evaluates a PingOne AIC Environment Secret/Variable (ESV) or JSON ESV property, routing to true or false. |
   | **Category** | (Optional) Decision / Configuration |
   | **Tags** | `Decision`, `Configuration`, `utilities`, `esv` |

---

### Step 3: Properties Section

3. Add the following 8 properties in the **Properties** section:

   | Name | Label | Type | Required | Default | Description |
   |------|-------|------|----------|---------|-------------|
   | `esvName` | ESV Name | STRING | Yes | `esv.feature.config` | Name of the ESV in `systemEnv` |
   | `jsonKey` | JSON Key / Path (Optional) | STRING | No | `toggleMfa` | Dot-path inside a JSON ESV (leave empty for scalar ESVs) |
   | `expectedValue` | Expected Value | STRING | No | `true` | Value to match (`true`/`false` for booleans, or exact string/number) |
   | `defaultValue` | Default Outcome When Missing | BOOLEAN | No | `true` | Fallback outcome if the ESV or JSON key is missing |
   | `negate` | Invert Outcome | BOOLEAN | No | `false` | Inverts `true` ↔ `false` when the key is present |
   | `stageToState` | Stage Value to State Key | STRING | No | `""` | Optional `nodeState` shared key to save the resolved value under |
   | `logEvaluations` | Log Evaluations | BOOLEAN | No | `true` | Logs the ESV lookup and resolved outcome |
   | `outcomeOnError` | Outcome on Error | STRING | No | `default` | `default` (uses `defaultValue`) or `error` (routes to error port) |

---

### Step 4: Settings Section

4. Configure the node behavior in the **Settings** section:

   | Setting | Value |
   |---------|-------|
   | **Outcomes** | `true`, `false` |
   | **Require Script Inputs** | (Leave blank) |
   | **Require Script Outputs** | (Leave blank) |
   | **Error Outcome** | Enabled (optional — used when `outcomeOnError` is set to `error`) |

---

### Step 5: Script Section

5. Paste the entire contents of `XEsv.nodeTypes.js` into the JavaScript editor.

   **Note:** Custom node scripts live inside the custom node definition and do not appear under **Scripts > Auth Scripts**.

---

### Step 6: Save Your Changes

6. Click **Save** to create the custom node. It will be available across all realms in the journey editor.

---

## Configuration Recipes

### 1. Standard Feature Flag
Routes `true` when `toggleMfa` is enabled in `esv.feature.config`:

```yaml
esvName: "esv.feature.config"
jsonKey: "toggleMfa"
expectedValue: "true"
negate: false
defaultValue: true
```

### 2. Bypass Check with Negation
Routes `true` when passkeys are **disabled** (bypassed):

```yaml
esvName: "esv.feature.config"
jsonKey: "togglePasskey"
expectedValue: "true"
negate: true
defaultValue: false
```

*(Note: When an ESV or JSON key is missing, `defaultValue` is honored directly without applying `negate`.)*

### 3. Nested JSON Property Comparison
Checks a nested string value inside a JSON ESV:

```yaml
esvName: "esv.feature.config"
jsonKey: "env.tier"
expectedValue: "prod"
defaultValue: false
```

### 4. Scalar ESV Lookup + Staging into `nodeState`
Reads a standalone ESV and stages it into `nodeState` for downstream nodes:

```yaml
esvName: "esv.idm.admin.service.account.id"
jsonKey: ""
stageToState: "serviceAccountId"
expectedValue: "true"
defaultValue: true
```

### Best Practices

- **Use `defaultValue` intentionally** - Choose fail-closed (`false`) for security bypass flags and fail-open (`true`) only where appropriate
- **Set `outcomeOnError: "error"` for strict config gates** - When malformed JSON in an ESV should halt rather than fall back to `defaultValue`
- **Trust automatic log redaction** - Only boolean results are logged verbatim; all strings and secrets are logged as `[redacted]`

---

## Reference Documentation

- [PingOne AIC Node Designer Guide](https://docs.pingidentity.com/pingoneaic/journeys/node-designer.html)
- [PingOne AIC Environment Secrets and Variables (ESVs)](https://docs.pingidentity.com/pingoneaic/tenants/esvs.html)

---

## File Structure

```
p1aic-xesv/
├── README.md
├── XEsv.nodeTypes.json    # Node definition
└── XEsv.nodeTypes.js      # Implementation script
```

---

## Troubleshooting

**Node always routes to `defaultValue`:**
- Verify the ESV name matches its `systemEnv` key format (dots, not hyphens — e.g. `esv.feature.config`, not `esv-feature-config`)
- Verify the ESV has been applied/restarted on the PingOne AIC tenant
- Enable `logEvaluations: true` to inspect the resolved key path in Cloud Logs

**JSON parsing error:**
- Validate that the ESV string contains valid JSON (double-quoted keys and strings)
- Check whether `outcomeOnError` is configured to `default` or `error`

**Frodo import fails:**
- Verify Frodo authentication: `frodo info`
- Check JSON file is valid: `jq . XEsv.nodeTypes.json`

---

## Support

For issues or questions:
1. Check the [PingOne AIC documentation](https://docs.pingidentity.com/pingoneaic/)
2. Review node definition in `XEsv.nodeTypes.json`
3. Verify script implementation in `XEsv.nodeTypes.js`

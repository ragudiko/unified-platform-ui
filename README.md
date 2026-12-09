# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

### Migration Architecture
![alt text](images/migration_architecture.png)

| Component | Responsibility |
|---|---|
| **Unified Platform UI** | Lets the user select an import type, browse for a workbook, start the import, and view progress and results. |
| **Integration Service** | Receives the upload, forwards it to ERPNext using its configured API credentials, starts the import, and proxies status requests. |
| **ERPNext / Frappe API** | Stores the workbook privately, validates the import request, creates a migration run record, and queues the job. |
| **Frappe Background Worker** | Runs the job outside the web request so larger imports don’t depend on the UI request staying open. |
| **Migration scripts** | Read the relevant workbook worksheet(s) and create or update ERPNext records using the existing import logic. |
| **Migration run record** | Stores the import type, source file, status, result counts, and any job-level error details. |
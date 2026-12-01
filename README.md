# Forma Placements (Pushpins) Issues API Tutorial (Node.js)

![platforms](https://img.shields.io/badge/platform-windows%20%7C%20osx%20%7C%20linux-lightgray.svg)
[![Node.js](https://img.shields.io/badge/Node.js-LTS-blue.svg)](https://nodejs.org)
[![license](https://img.shields.io/:license-mit-green.svg)](https://opensource.org/licenses/MIT)
[![Forma Issues API](https://img.shields.io/badge/Forma%20Issues%20API-v1-yellowgreen)](https://aps.autodesk.com/en/docs/acc/v1/overview/field-guide/issues/)

Sample [Autodesk Platform Services](https://aps.autodesk.com) web app that demonstrates the [Forma Issues API](https://aps.autodesk.com/en/docs/acc/v1/overview/field-guide/issues/). It is an **extension** of the open-source sample [aps-acc-issues-api-tutorial](https://github.com/autodesk-platform-services/aps-acc-issues-api-tutorial), which covers OAuth, hub/project navigation, tabular issue export and import, and CSV create/update flows. This repository adds **file-linked placement (pushpin)** workflows on top of that baseline using the [ACC Issues tutorial](https://tutorials.autodesk.io/tutorials/acc-issues) patterns and the [APS Viewer](https://aps.autodesk.com/en/docs/viewer/v7/developers_guide/overview/).

![Application screenshot](thumbnail.PNG)

## Overview

For an authenticated user in [Autodesk Forma](https://www.autodesk.com/products/autodesk-docs/overview), this sample lets you:

| Capability | Summary |
|------------|---------|
| **Browse issues & settings** | List issues, subtypes, root causes, custom attribute definitions, project users, and user profile in tabbed tables |
| **Export / import (CSV)** | Download issue rows as CSV; upload CSV to create or update issues |
| **Placements & pushpins** | Open linked models in the Viewer, display pins, create issues with pins, and attach pins to existing issues |

Complex field values (arrays and nested objects) are shown in the table as JSON or strings. CSV export replaces those values with `<Complicated Object>` so import remains practical.

If you are new to the Issues API sample layout (Express server, `routes/*`, `services/aps.js`, Bootstrap table UI), start with the [base repository](https://github.com/autodesk-platform-services/aps-acc-issues-api-tutorial) and return here for placement-specific client and API routes (`/api/issues/get-placements`, `/api/issues/upsert`, and Viewer integration in `wwwroot/`).

## Prerequisites

- [APS application credentials](https://aps.autodesk.com/en/docs/oauth/v2/tutorials/create-app) (client ID and secret)
- An Autodesk Forma hub and [provisioned Forma hub access](https://get-started.aps.autodesk.com/#provision-access-in-other-products)
- A [Forma project with Issues enabled](https://help.autodesk.com/view/BUILD/ENU/?guid=Issues_About), including a few test issues (some with file placements for pushpin demos)
- [Node.js](https://nodejs.org) (LTS recommended) and a terminal ([PowerShell](https://learn.microsoft.com/en-us/powershell/scripting/overview) or [bash](https://en.wikipedia.org/wiki/Bash_(Unix_shell)))

> [Visual Studio Code](https://code.visualstudio.com) is a convenient choice: it includes an [integrated terminal](https://code.visualstudio.com/docs/terminal/basics) and can launch the server with **F5** (see [.vscode/launch.json](.vscode/launch.json)).

## Setup and run

1. Clone the repository:
   ```bash
   git clone https://github.com/autodesk-platform-services/aps-acc-issues-tutorial-nodejs-placement.git
   cd aps-acc-issues-tutorial-nodejs-placement
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the project root:
   ```bash
   APS_CLIENT_ID="<client-id>"
   APS_CLIENT_SECRET="<client-secret>"
   APS_CALLBACK_URL="http://localhost:8080/api/auth/callback"
   SERVER_SESSION_SECRET="<secret-phrase>"
   ```
   - `APS_CALLBACK_URL` is where users return after Autodesk sign-in.
   - `SERVER_SESSION_SECRET` encrypts session cookies (use a long random string).

   For a custom host, use `http://<your-domain>/api/auth/callback` or `https://<your-domain>/api/auth/callback` and register the same URL in the [APS app console](https://aps.autodesk.com/myapps).

4. Start the server:
   ```bash
   npm start
   ```
5. Open [http://localhost:8080](http://localhost:8080) and sign in.

## Features

### Export issue records

1. Sign in with a user who can access the target Forma project.
2. In the left tree, expand a hub and select a **project**.
3. The app loads issue data into the **ISSUES** tab (default sort: **displayId**). Arrays and objects appear as readable text in the grid.
4. Switch tabs to load **Subtypes**, **Root causes**, **Custom attribute definitions**, **Users**, or **User profile** for the same project.
5. Use the table toolbar **Export** button to download a CSV. Complex columns are written as `<Complicated Object>`.

### Import issues from CSV

1. Sign in and select a project as above.
2. On the **ISSUES** tab, use the toolbar **Import** button and choose a CSV file.
3. When processing finishes, the table refreshes. Creation, update, and failure details are logged in the **browser console**.

**CSV guidelines**

- Prefer the layout produced by **Export** in this app.
- **Create:** leave **id** empty.
- **Update:** set **id** to the issue UUID and change the fields you need.
- POST and PATCH support different fields; see the [Issues API reference](https://aps.autodesk.com/en/docs/acc/v1/reference/http/).
- Import uses a fixed set of columns defined in [`wwwroot/table.js`](wwwroot/table.js) (`IMPORT_ATTRIBUTES_KEYS`).
- **csvRowNum** is used only for error reporting in the console, not sent to the API.

### Working with placements (pushpin issues)

The sample uses the Issues **placements** model, **`pins:batch-get`**, **`placements:upsert`**, and the Viewer **PushPin** extension. Pin math for 2D and 3D viewables runs in the browser; the Node server proxies authenticated Issues and Data Management calls.

#### View a pushpin on a linked document

1. Sign in and select a project.
2. On **ISSUES**, click a row with a non-empty **placements** column (issue linked to a file in Docs).
3. The Viewer loads the linked model. The app calls **`pins:batch-get`** for pin geometry and renders pushpins; the selected issue’s pin is highlighted when available.

#### Create a new pushpin issue

1. Sign in, select a project, and load the **ISSUES** tab.
2. Toolbar: **create new pushpin issue**.
3. Enter **title**, **issue type**, and **issue subtype**, then **Continue to Place Pin**.
4. Click a location on the model (crosshair cursor). The client sends `placements` with `POST /api/issues/issues`.
5. The issue table refreshes with the new record.

#### Attach a pin to an existing issue

1. Sign in, select a project, and load **ISSUES**.
2. Load a document in the Viewer if needed (e.g. by opening an issue that already has a placement).
3. Toolbar: **upsert issue to document**, then click a row with **no** placements.
4. Place the pin in the Viewer. The app calls `POST /api/issues/upsert` (**placements:upsert**).
5. Re-select the project or refresh the table to see updated **placements**.

**Notes**

- Pin metadata is on **placements** and **pins**; legacy **linkedDocuments** is not used. See the [Issues field guide](https://aps.autodesk.com/en/docs/acc/v1/overview/field-guide/issues/).
- **GET issues** lists placements but not pin coordinates; the route `/api/issues/get-placements` combines batch-get pin data with Data Management metadata before Viewer load.
- Sheet-related pushpins (Forma Build Sheets) are out of scope for this sample.

## Limitations

- Placement demos cover **file-linked** pushpins only, not sheet-based placements.
- Create, update, and CSV import support a **subset** of issue fields (see [`wwwroot/table.js`](wwwroot/table.js) and [`wwwroot/issues.js`](wwwroot/issues.js)).
- CSV export does not round-trip complex objects; they appear as `<Complicated Object>` in the file.
- Concurrent CSV import runs many parallel API calls; large files may hit rate limits.

## References

- [Create Issues With File Pushpins (Beta)](https://aps.autodesk.com/en/docs/acc/v1/tutorials/issues/create-issue-pushpin/)
- [Issue Pushpins API Migration Guide](https://aps.autodesk.com/en/docs/acc/v1/overview/migration-guides/pushpins-migration-guide/)

## Troubleshooting

For platform and API questions, use [APS support](https://aps.autodesk.com/en/support/get-help).

## License

This sample is licensed under the [MIT License](LICENSE). See [LICENSE](LICENSE) for the full text.

## Changelog

| Date | Notes |
|------|--------|
| 2025-04-18 | Initial release |
| 2026-04-24 | ACC → Forma rebrand |
| 2026-12-01 | Placement (pushpin) workflows and documentation |
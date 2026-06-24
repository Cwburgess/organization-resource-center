# Laserfiche API Test — Proof of Concept

## What Is This

This is a proof-of-concept (POC) web application that connects to an **on-premises Laserfiche Repository API** server and displays the contents of a Laserfiche folder in a modern web interface. It demonstrates how a lightweight front-end app can authenticate against a self-hosted Laserfiche instance, browse folder contents, resolve document shortcuts, and deep-link back into the Laserfiche Web Client.

The app is **not** production software. It is a technical spike designed to validate the integration pattern and inform future development.

---

## Why This Was Built

Organizations that maintain large document repositories in Laserfiche often need to access those documents from custom internal web applications. The existing Laserfiche Web Client works well for power users, but there are use cases — such as embedding document lists in intranet portals or building custom search interfaces — that require direct API integration.

This POC was built to answer several questions:

- Can we authenticate against the on-prem Laserfiche Repository API using a service account?
- Can we retrieve and display folder contents through a custom UI?
- Can we resolve shortcuts to their target documents?
- What does the developer experience look like when building against this API with modern web tooling (Next.js, TypeScript, Tailwind)?
- What are the gotchas (TLS certificates, endpoint URL patterns, OData response shapes)?

The findings are documented in the companion guide: [`docs/How-to-Connect-to-the-onprem-Laserfiche-API-guide.md`](./docs/How-to-Connect-to-the-onprem-Laserfiche-API-guide.md).

---

## Key Features

- **On-prem Laserfiche authentication** — Obtains a Bearer token from the self-hosted `/v1/Repositories/{repoId}/Token` endpoint using a service account (password grant).
- **Token caching** — Tokens are cached server-side and refreshed automatically before expiry.
- **Folder browsing** — Lists all children (documents, sub-folders, shortcuts) of a given Laserfiche folder.
- **Shortcut resolution** — Detects Laserfiche shortcuts and resolves them to their target document IDs so deep-links open the actual document.
- **Breadcrumb navigation** — Walks the folder tree upward to build a breadcrumb path.
- **Deep-linking** — Each document links directly to the Laserfiche Web Client viewer.
- **Fuzzy search** — Client-side fuzzy search powered by Fuse.js across titles, categories, tags, and descriptions.
- **Search highlighting** — Matching text is highlighted in yellow on card titles as you type.
- **Category & tag filtering** — Sidebar category navigation (All, Documents, Forms, Apps, Favorites) and collapsible tag filter.
- **Favorites** — Star any resource to pin it to the top of results. Favorites are persisted in localStorage.
- **Sorting** — Favorites first, then natural numeric-aware alphabetical order.
- **Relative date display** — Shows human-friendly dates like "yesterday", "last month", or "6 months ago".
- **Resource count** — Footer displays filtered vs. total count with per-type breakdown (documents, apps, forms).
- **Dark / Light / System theme** — Toggle between dark mode, light mode, or follow the OS preference. Powered by `next-themes`.
- **Server-side proxy** — All Laserfiche API calls are made from Next.js API routes, keeping credentials out of the browser and avoiding CORS issues.

---

## Architecture

```mermaid
flowchart LR
    Browser["Browser\n(React client)"]
    API["Next.js API Routes\n/api/laserfiche/*"]
    LF["Laserfiche\nRepository API\n(on-prem server)"]
    WC["Laserfiche\nWeb Client"]

    Browser -- "fetch(/api/laserfiche/folder)" --> API
    API -- "Bearer token + REST" --> LF
    LF -- "OData JSON" --> API
    API -- "JSON response" --> Browser
    Browser -- "deep-link (Open →)" --> WC
```

**How it works:**

1. The **browser** loads the React page and calls the app's own API routes (e.g. `/api/laserfiche/folder?folderId=12345`).
2. The **Next.js API route** reads credentials from `.env.local`, obtains (or reuses) a Bearer token from the Laserfiche server, then fetches folder contents.
3. The API route returns a normalised JSON response to the browser.
4. The browser renders the results as cards. Clicking "Open" deep-links into the **Laserfiche Web Client**.

> Credentials never leave the server. The browser only talks to its own origin.

---

## Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Framework | **Next.js 16** (App Router) | Server-side API routes + React client |
| Language | **TypeScript 5** | Type safety across client and server |
| UI Components | **shadcn/ui** (Radix + Tailwind) | Card, Badge, Input, Button, DropdownMenu, etc. |
| Styling | **Tailwind CSS 4** | Utility-first CSS |
| Theming | **next-themes** | Dark / light / system mode toggle |
| Icons | **Lucide React** | SVG icon set |
| Animation | **Framer Motion** | List entry animations |
| Search | **Fuse.js** | Client-side fuzzy search |
| Runtime | **Node.js 20+** | Server runtime for API routes |
| Package Manager | **npm** | Dependency management |

---

## Project Structure

```
laserficheapi-test/
├── .env.local                          # Credentials & config (not committed)
├── package.json
├── next.config.ts
├── tsconfig.json
├── components.json                     # shadcn/ui configuration
│
├── docs/
│   ├── README.md                       # Detailed project documentation
│   ├── How-to-Connect-to-the-onprem-Laserfiche-API-guide.md
│   ├── application-evaluation-20260528.md
│   └── Updates/                        # Chronological update logs
│
├── public/
│   └── notional_data.json              # Mock data for the Resource Hub page
│
└── src/
    ├── app/
    │   ├── layout.tsx                  # Root layout (fonts, theme provider)
    │   ├── page.tsx                    # Main page — Laserfiche folder browser
    │   ├── clint/
    │   │   └── page.tsx               # Resource Hub mockup page
    │   └── api/
    │       └── laserfiche/
    │           ├── route.ts            # GET /api/laserfiche — list entries
    │           ├── folder/
    │           │   └── route.ts        # GET /api/laserfiche/folder — folder children
    │           └── breadcrumbs/
    │               └── route.ts        # GET /api/laserfiche/breadcrumbs — folder path
    │
    ├── components/
    │   ├── theme-provider.tsx          # next-themes wrapper
    │   ├── theme-toggle.tsx            # Dark/Light/System dropdown toggle
    │   └── ui/                         # shadcn/ui components
    │       ├── badge.tsx
    │       ├── button.tsx
    │       ├── card.tsx
    │       ├── dropdown-menu.tsx
    │       ├── input.tsx
    │       ├── scroll-area.tsx
    │       └── separator.tsx
    │
    └── lib/
        ├── laserfiche.ts               # Auth helper (token fetch + caching)
        └── utils.ts                    # Tailwind class merge utility (cn)
```

### Request Flow

```mermaid
flowchart TD
    A["User opens page"] --> B["page.tsx calls /api/laserfiche/folder"]
    B --> C{"Cached token\nvalid?"}
    C -- Yes --> E["Use cached token"]
    C -- No --> D["POST .../Repositories/{repoId}/Token\n(grant_type=password)"]
    D --> E
    E --> F["GET .../Entries/{id}/Laserfiche.Repository.Folder/Children"]
    F --> G{"Response\ncontains shortcuts?"}
    G -- Yes --> H["Resolve each shortcut → target document ID"]
    G -- No --> I["Return JSON to browser"]
    H --> I
    I --> J["React renders card list\nwith deep-links to Laserfiche Web Client"]
```

---

## How to Install

This guide assumes a **Windows 11 (64-bit)** PC. You will install the following tools in order:

### Step 1 — Install Visual Studio Code

1. Download VS Code from [https://code.visualstudio.com/download](https://code.visualstudio.com/download).
2. Run the installer. Accept the defaults, but check these options when prompted:
   - ✅ Add "Open with Code" action to Windows Explorer file context menu
   - ✅ Add "Open with Code" action to Windows Explorer directory context menu
   - ✅ Add to PATH
3. Launch VS Code after installation.

**Recommended VS Code Extensions** (install from the Extensions sidebar — `Ctrl+Shift+X`):

- **ESLint** — `dbaeumer.vscode-eslint`
- **Tailwind CSS IntelliSense** — `bradlc.vscode-tailwindcss`
- **Prettier** — `esbenp.prettier-vscode`

### Step 2 — Install Git (optional but recommended)

1. Download Git for Windows from [https://git-scm.com/download/win](https://git-scm.com/download/win).
2. Run the installer. Accept the defaults. Key options:
   - Default editor: **Use Visual Studio Code**
   - Adjusting PATH: **Git from the command line and also from 3rd-party software** (recommended)
   - Line ending conversions: **Checkout Windows-style, commit Unix-style** (default)
3. Open a new terminal (PowerShell or Windows Terminal) and verify:

```powershell
git --version
```

### Step 3 — Install GitHub CLI (optional)

If you plan to push code to GitHub:

```powershell
winget install --id GitHub.cli
```

Then authenticate:

```powershell
gh auth login
```

### Step 4 — Install Node.js

1. Download the **LTS** version from [https://nodejs.org/en/download](https://nodejs.org/en/download).
2. Run the installer. Accept the defaults. Make sure **Add to PATH** is checked.
3. Verify in a **new** terminal:

```powershell
node --version    # Should be v20.x or later
npm --version     # Should be v10.x or later
```

### Step 5 — Clone or Copy the Project

If the project is in a Git repository:

```powershell
git clone <repository-url>
cd laserficheapi-test
```

Or copy the project folder to your preferred workspace directory.

### Step 6 — Install Dependencies

From the project root directory, run:

```powershell
npm install
```

This installs everything listed in `package.json`, including:

| Package | What it does |
|---------|-------------|
| `next` | React framework with App Router and API routes |
| `react` / `react-dom` | UI library |
| `typescript` | Type checking |
| `tailwindcss` | Utility-first CSS framework |
| `next-themes` | Dark / light / system theme toggle |
| `shadcn` | CLI for adding pre-built UI components |
| `radix-ui` | Accessible headless UI primitives (used by shadcn) |
| `lucide-react` | Icon library |
| `framer-motion` | Animation library |
| `fuse.js` | Fuzzy search |
| `class-variance-authority` | Component variant helper (used by shadcn) |
| `clsx` / `tailwind-merge` | Class name utilities |

### Step 7 — Install shadcn/ui Components

The shadcn components are already committed to `src/components/ui/`, so you don't need to regenerate them. However, if you ever need to add a new component:

```powershell
npx shadcn@latest add <component-name>
```

For example:

```powershell
npx shadcn@latest add dialog
npx shadcn@latest add table
npx shadcn@latest add tooltip
```

The `components.json` file in the project root configures shadcn to use the `radix-nova` style, Tailwind CSS variables, and the `@/components/ui` alias.

### Step 8 — Configure Environment Variables

Create a file named `.env.local` in the project root (this file is git-ignored and must not be committed):

```env
# Server-side credentials (never exposed to the browser)
AUTHORIZATION_TYPE=API_SERVER_USERNAME_PASSWORD
LASERFICHE_REPOSITORY_ID=<your-repository-id>
LASERFICHE_USERNAME=<your-service-account-username>
LASERFICHE_PASSWORD=<your-service-account-password>
LASERFICHE_BASE_URL=https://<your-laserfiche-server>/LFRepositoryAPI/v1

# Client-side variables (safe to expose)
NEXT_PUBLIC_LF_DOC_BASE=https://<your-laserfiche-server>/laserfiche
NEXT_PUBLIC_LF_REPO=<your-repository-id>
```

> See [`docs/How-to-Connect-to-the-onprem-Laserfiche-API-guide.md`](./docs/How-to-Connect-to-the-onprem-Laserfiche-API-guide.md) for full details on each variable.

### Step 9 — Run the Development Server

```powershell
npm run dev
```

The app will start at [http://localhost:3000](http://localhost:3000).

- **Main page** (`/`) — Laserfiche folder browser showing documents from a configured folder entry ID.
- **Resource Hub** (`/clint`) — Mockup page using local JSON data with search, filtering, and favorites.

### Step 10 — Build for Production (optional)

```powershell
npm run build
npm start
```

This creates an optimised production build and serves it on port 3000.

---

## Additional Resources

- [Laserfiche Repository API Swagger](https://<your-laserfiche-server>/LFRepositoryAPI/swagger/index.html) — Replace with your on-prem server URL to access the live API reference.
- [Next.js Documentation](https://nextjs.org/docs) — Framework docs (App Router, API routes, deployment).
- [shadcn/ui](https://ui.shadcn.com) — Component library documentation.
- [Tailwind CSS](https://tailwindcss.com/docs) — Utility class reference.

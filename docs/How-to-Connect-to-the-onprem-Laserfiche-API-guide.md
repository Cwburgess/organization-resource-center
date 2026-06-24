# How to Connect to the On-Prem Laserfiche Repository API

This guide covers authenticating and making API calls to a **Laserfiche Self-Hosted** Repository API from a Next.js application. It is based on the working implementation in this project.

> **Important:** The on-prem (self-hosted) Laserfiche API uses a different authentication flow than Laserfiche Cloud. Do not use the Cloud OAuth endpoints — they will not work.

---

## Prerequisites

- A Laserfiche Server with the **Repository API** web application deployed (typically at `/LFRepositoryAPI`).
- A Laserfiche service account with API access (e.g. `SrvAppUser`).
- The **Repository ID** (e.g. `MyOrgRepo`).
- The Swagger spec is available at `https://<your-server>/LFRepositoryAPI/swagger/index.html` for endpoint reference.

---

## 1. Environment Variables

Create a `.env.local` file in the Next.js project root with the following variables:

```env
# ── Server-side only ──────────────────────────────────────────
AUTHORIZATION_TYPE=API_SERVER_USERNAME_PASSWORD
LASERFICHE_REPOSITORY_ID=MyOrgRepo
LASERFICHE_USERNAME=SrvAppUser
LASERFICHE_PASSWORD=<service-account-password>

# Base URL including the /v1 API version prefix
LASERFICHE_BASE_URL=https://<your-server>/LFRepositoryAPI/v1

# ── Client-side (NEXT_PUBLIC_) ────────────────────────────────
NEXT_PUBLIC_LF_DOC_BASE=https://<your-server>/laserfiche
NEXT_PUBLIC_LF_REPO=MyOrgRepo
```

### Key points

- `LASERFICHE_BASE_URL` must end with `/v1`. All API paths are appended to this value.
- `NEXT_PUBLIC_` variables are exposed to the browser. **Never** put credentials in a `NEXT_PUBLIC_` variable.
- Server-side variables (`LASERFICHE_USERNAME`, `LASERFICHE_PASSWORD`, etc.) are only accessible in API routes and server components.

---

## 2. TLS / Self-Signed Certificates

On-prem servers often use internal CA certificates that Node.js does not trust by default. If you see `UNABLE_TO_VERIFY_LEAF_SIGNATURE` or similar errors, add this line at the top of your authentication module:

```typescript
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
```

> **Warning:** This disables TLS certificate verification for the entire Node.js process. This is acceptable for internal development but should be replaced with proper CA certificate configuration in production.

---

## 3. Authentication — Obtaining an Access Token

The self-hosted Laserfiche API exposes a token endpoint specific to each repository:

```
POST /v1/Repositories/{repoId}/Token
```

This is the `CreateAccessToken` operation. It is **only available in Laserfiche Self-Hosted** — it does not exist in Laserfiche Cloud.

### Request

- **Content-Type:** `application/x-www-form-urlencoded`
- **Body parameters:**

| Parameter    | Value                          |
|------------- |--------------------------------|
| `grant_type` | `password`                     |
| `username`   | Your Laserfiche service account |
| `password`   | The account password            |

### Example (TypeScript)

```typescript
const apiBase = process.env.LASERFICHE_BASE_URL!;   // includes /v1
const repoId  = process.env.LASERFICHE_REPOSITORY_ID!;

const res = await fetch(
  `${apiBase}/Repositories/${repoId}/Token`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "password",
      username: process.env.LASERFICHE_USERNAME!,
      password: process.env.LASERFICHE_PASSWORD!,
    }),
  }
);

const data = await res.json();
const token = data.access_token;       // Bearer token string
const expiresIn = data.expires_in;     // Lifetime in seconds
```

### Token caching

Tokens should be cached in memory and refreshed before expiry to avoid unnecessary auth round-trips. The implementation in `src/lib/laserfiche.ts` caches the token and refreshes it 60 seconds before the `expires_in` window closes:

```typescript
if (cachedToken && tokenExpiresAt && now < tokenExpiresAt - 60_000) {
  return cachedToken;
}
```

---

## 4. Making Authenticated API Calls

All subsequent API calls require the `Authorization` header with the Bearer token:

```
Authorization: Bearer <access_token>
```

---

## 5. Listing Folder Contents

To retrieve the children (documents, sub-folders, shortcuts) of a folder, use the `GetEntryListing` endpoint:

```
GET /v1/Repositories/{repoId}/Entries/{entryId}/Laserfiche.Repository.Folder/Children
```

### Path parameters

| Parameter | Type    | Description                    |
|-----------|---------|--------------------------------|
| `repoId`  | string  | Repository ID (e.g. `MyOrgRepo`) |
| `entryId` | integer | The folder's entry ID          |

### Optional query parameters

| Parameter          | Type    | Description                              |
|--------------------|---------|------------------------------------------|
| `$top`             | integer | Max number of entries to return           |
| `$skip`            | integer | Number of entries to skip (pagination)    |
| `$orderby`         | string  | OData ordering expression                |
| `$select`          | string  | Comma-separated list of properties        |
| `$count`           | boolean | Include total count in response           |
| `fields`           | array   | Laserfiche field names to include         |
| `groupByEntryType` | boolean | Group results by entry type               |

### Example (TypeScript)

```typescript
const token   = await getAccessToken();
const repoId  = process.env.LASERFICHE_REPOSITORY_ID!;
const base    = process.env.LASERFICHE_BASE_URL!;
const entryId = "12345";  // Replace with your folder's entry ID

const url = `${base}/Repositories/${repoId}/Entries/${entryId}/Laserfiche.Repository.Folder/Children`;

const res = await fetch(url, {
  headers: {
    Authorization: `Bearer ${token}`,
  },
});

const data = await res.json();
const items = data.value;   // Array of entry objects
```

### Response shape

The response is an OData collection. Entries are in the `value` array:

```json
{
  "@odata.context": "...",
  "value": [
    {
      "id": 12345,
      "name": "My Document.pdf",
      "parentId": 12345,
      "entryType": "Document",
      "isContainer": false,
      ...
    },
    {
      "id": 12346,
      "name": "Sub Folder",
      "entryType": "Folder",
      "isContainer": true,
      ...
    }
  ]
}
```

Common `entryType` values: `Document`, `Folder`, `Shortcut`.

---

## 6. Retrieving a Single Entry

To get details about a specific entry (useful for resolving shortcuts):

```
GET /v1/Repositories/{repoId}/Entries/{entryId}
```

```typescript
const res = await fetch(
  `${base}/Repositories/${repoId}/Entries/${entryId}`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);

const entry = await res.json();
// For shortcuts, entry.targetId gives the actual document ID
```

---

## 7. Architecture Pattern — Next.js API Route Proxy

This project uses a Next.js API route (`src/app/api/laserfiche/folder/route.ts`) as a server-side proxy. The browser never talks directly to the Laserfiche API.

```
Browser  →  /api/laserfiche/folder?folderId=12345  →  Next.js API Route  →  Laserfiche API
```

**Why this matters:**

- Credentials stay server-side (never sent to the browser).
- Avoids CORS issues (browser only talks to its own origin).
- Allows server-side token caching and error handling.

---

## 8. Common URL Patterns (Quick Reference)

All paths are relative to the base URL (`https://<server>/LFRepositoryAPI/v1`):

| Operation          | Method | Path                                                                      |
|--------------------|--------|---------------------------------------------------------------------------|
| Get access token   | POST   | `/Repositories/{repoId}/Token`                                            |
| List folder children | GET  | `/Repositories/{repoId}/Entries/{entryId}/Laserfiche.Repository.Folder/Children` |
| Get single entry   | GET    | `/Repositories/{repoId}/Entries/{entryId}`                                |
| List repositories  | GET    | `/Repositories`                                                           |

---

## 9. Troubleshooting

| Symptom | Likely Cause |
|---------|-------------|
| `UNABLE_TO_VERIFY_LEAF_SIGNATURE` | Internal/self-signed TLS cert. Set `NODE_TLS_REJECT_UNAUTHORIZED=0` or install the CA cert. |
| `401 Unauthorized` on token request | Wrong username/password, or account lacks API permissions. |
| `404 Not Found` on folder children | Wrong `entryId`, or the entry is not a folder. Verify the entry exists in the Laserfiche Web Client. |
| `Auth failed` with no detail | Base URL is wrong — verify it ends with `/LFRepositoryAPI/v1`. |
| Empty results (`value: []`) | The folder may genuinely be empty, or the API route is silently catching an error. Check the Next.js server console for logged warnings. |
| `OAuth/Token` endpoint not found | You're using the Cloud auth URL. Self-hosted uses `/v1/Repositories/{repoId}/Token`. |

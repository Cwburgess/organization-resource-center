
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
let cachedToken: string | null = null;
let tokenExpiresAt: number | null = null;

export async function getAccessToken(): Promise<string> {
  try {
    const now = Date.now();

    if (cachedToken && tokenExpiresAt && now < tokenExpiresAt - 60_000) {
      return cachedToken!;
    }

const apiBase = process.env.LASERFICHE_BASE_URL!;
const repoId = process.env.LASERFICHE_REPOSITORY_ID!;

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

    console.log("AUTH STATUS:", res.status);

    if (!res.ok) {
      const text = await res.text();
      console.error("AUTH ERROR RESPONSE:", text);
      throw new Error(`Auth failed (${res.status}): ${text}`);
    }

    const data = await res.json();

    console.log("TOKEN RESPONSE:", data);

    if (!data.access_token) {
      throw new Error("No access token returned");
    }

    cachedToken = data.access_token;
    tokenExpiresAt = now + data.expires_in * 1000;

    return cachedToken!;
    
  } catch (err: any) {
    // ✅ THIS IS THE "DEEPER CATCH LOG"
    console.error("AUTH FETCH ERROR (FULL):", err);
    console.error("STACK:", err.stack);

    throw err;
  }
}

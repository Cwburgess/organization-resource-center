
import { getAccessToken } from "@/lib/laserfiche";

async function resolveShortcut(
  id: number,
  token: string,
  base: string,
  repoId: string
) {
  try {
    const res = await fetch(
      `${base}/Repositories/${repoId}/Entries/${id}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      console.warn("Shortcut resolve failed:", id);
      return null;
    }

    return await res.json();
  } catch (err) {
    console.warn("Shortcut resolve error:", id, err);
    return null;
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const entryId = searchParams.get("folderId") || "12345"; // Replace with your default folder entry ID

    const token = await getAccessToken();
    const repoId = process.env.LASERFICHE_REPOSITORY_ID!;
    const base = process.env.LASERFICHE_BASE_URL!;

    const url = `${base}/Repositories/${repoId}/Entries/${entryId}/Laserfiche.Repository.Folder/Children?maxCount=1000`;

    console.log("LF REQUEST:", url);

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const text = await res.text();
      console.warn("Folder fetch failed:", entryId, text);
      return Response.json({ value: [] });
    }

    const data = await res.json();

    const items = data.value || [];

    console.log(`Fetched ${items.length} items`);

    // ✅ Resolve shortcuts → target document IDs
    const resolved = await Promise.all(
      items.map(async (item: any) => {
        if (item.entryType === "Shortcut") {
          const details = await resolveShortcut(
            item.id,
            token,
            base,
            repoId
          );

          return {
            ...item,
            resolvedId: details?.targetId || item.id,
          };
        }

        return {
          ...item,
          resolvedId: item.id,
        };
      })
    );

    return Response.json({ value: resolved });

  } catch (err: any) {
    console.error("FOLDER ERROR:", err);
    return Response.json({ value: [] });
  }
}

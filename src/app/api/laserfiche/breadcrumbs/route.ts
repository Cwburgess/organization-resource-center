import { getAccessToken } from "@/lib/laserfiche";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const folderId = searchParams.get("folderId");

  const token = await getAccessToken();
  const repoId = process.env.LASERFICHE_REPOSITORY_ID!;
  const base = process.env.LASERFICHE_BASE_URL!;

  const path: any[] = [];

  let currentId = folderId;

  // Walk up the tree until root
  while (currentId) {
    const res = await fetch(
      `${base}/Repositories/${repoId}/Entries/${currentId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) break;

    const data = await res.json();

    path.unshift({
      id: data.id,
      name: data.name,
    });

    currentId = data.parentId;
  }

  return Response.json({ path });
}
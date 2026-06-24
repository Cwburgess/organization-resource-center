
import { getAccessToken } from "@/lib/laserfiche";

export async function GET() {
  const token = await getAccessToken();

  const res = await fetch(
    `${process.env.LASERFICHE_BASE_URL}/v1/Repositories/${process.env.LASERFICHE_REPOSITORY_ID}/Entries`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await res.json();

  return Response.json(data);
}

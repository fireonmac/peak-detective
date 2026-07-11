import { getHormuzLiveSnapshot } from "../../../hormuz-live/_lib/data.ts";

export async function GET() {
  const snapshot = await getHormuzLiveSnapshot();

  return Response.json(snapshot, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

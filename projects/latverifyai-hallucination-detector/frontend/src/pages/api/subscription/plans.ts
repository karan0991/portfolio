import type { NextApiRequest, NextApiResponse } from "next";

const BACKEND_BASE_URL = "http://localhost:8000";

/**
 * Proxy for GET /subscription/plans — no auth required.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res.status(405).end();
  }

  try {
    const backendResponse = await fetch(`${BACKEND_BASE_URL}/subscription/plans`);
    const responseBody = await backendResponse.text();
    res.status(backendResponse.status);

    const contentType = backendResponse.headers.get("content-type");
    if (contentType) {
      res.setHeader("Content-Type", contentType);
    }

    return res.send(responseBody);
  } catch {
    return res.status(502).json({
      detail: "Failed to reach the backend subscription/plans service.",
    });
  }
}

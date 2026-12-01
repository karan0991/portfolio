import type { NextApiRequest, NextApiResponse } from "next";

const BACKEND_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).end();
  }

  const { uid } = req.query;
  
  if (!uid || typeof uid !== "string") {
    return res.status(400).json({ detail: "Missing or invalid uid parameter." });
  }

  try {
    const backendResponse = await fetch(
      `${BACKEND_BASE_URL}/admin/users/${uid}/tier`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(req.headers.authorization && {
            Authorization: req.headers.authorization,
          }),
        },
        body: JSON.stringify(req.body),
      }
    );

    const responseBody = await backendResponse.text();
    res.status(backendResponse.status);

    const contentType = backendResponse.headers.get("content-type");
    if (contentType) {
      res.setHeader("Content-Type", contentType);
    }

    return res.send(responseBody);
  } catch {
    return res.status(502).json({
      detail: "Failed to reach the backend service.",
    });
  }
}

import type { NextApiRequest, NextApiResponse } from "next";

const BACKEND_BASE_URL = "http://localhost:8000";

/**
 * Creates an authenticated proxy handler for forwarding requests to the backend
 * Forwards Authorization header and handles error responses
 */
export function createAuthProxyHandler(
  backendPath: string,
  method: "GET" | "POST",
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    if (req.method !== method) {
      return res.status(405).end();
    }

    try {
      const fetchOptions: RequestInit = {
        method,
        headers: {
          ...(method === "POST" && { "Content-Type": "application/json" }),
          ...(req.headers.authorization && {
            Authorization: req.headers.authorization,
          }),
        },
        ...(method === "POST" && { body: JSON.stringify(req.body) }),
      };

      const backendResponse = await fetch(
        `${BACKEND_BASE_URL}${backendPath}`,
        fetchOptions,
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
        detail: `Failed to reach the backend ${backendPath} service.`,
      });
    }
  };
}

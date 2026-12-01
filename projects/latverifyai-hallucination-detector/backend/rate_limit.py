"""
Rate-limiting and retry primitives for external API calls.
"""

import asyncio
import httpx

# Max 4 concurrent Gemini HTTP calls across all in-flight requests.
GEMINI_SEM = asyncio.Semaphore(4)

# Max 3 full verification jobs running at once.
# Additional requests queue here rather than being rejected.
VERIFY_JOB_SEM = asyncio.Semaphore(3)


async def gemini_post(
    client: httpx.AsyncClient,
    url: str,
    json_body: dict,
    timeout: float = 12.0,
) -> httpx.Response:
    """
    POST to Gemini with rate-limit gating and one retry on 429/503/timeout.
    Hard cap: 12s + 1s backoff + 12s = ~25s max per call.
    """
    last_exc: Exception | None = None
    last_resp: httpx.Response | None = None

    for attempt in range(2):
        if attempt:
            await asyncio.sleep(1.0)
        try:
            async with GEMINI_SEM:
                resp = await client.post(url, json=json_body, timeout=timeout)
            last_resp = resp
            if resp.status_code not in (429, 503):
                resp.raise_for_status()
                return resp
            last_exc = None  # got a response; will raise via raise_for_status below
        except httpx.TimeoutException as exc:
            last_exc = exc

    if last_exc is not None:
        raise last_exc
    last_resp.raise_for_status()  # type: ignore[union-attr]
    return last_resp  # type: ignore[return-value]

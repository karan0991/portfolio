import { createAuthProxyHandler } from "@/lib/proxyHandler";

export default createAuthProxyHandler("/usage/stats", "GET");

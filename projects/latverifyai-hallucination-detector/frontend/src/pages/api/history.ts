import { createAuthProxyHandler } from "@/lib/proxyHandler";

export default createAuthProxyHandler("/history", "GET");

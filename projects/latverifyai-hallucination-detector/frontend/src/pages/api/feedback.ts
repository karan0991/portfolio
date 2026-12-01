import { createAuthProxyHandler } from "@/lib/proxyHandler";

export default createAuthProxyHandler("/feedback", "POST");

import { createAuthProxyHandler } from "@/lib/proxyHandler";

export default createAuthProxyHandler("/subscription/upgrade", "POST");

import { createAuthProxyHandler } from "@/lib/proxyHandler";

export default createAuthProxyHandler("/admin/users", "GET");

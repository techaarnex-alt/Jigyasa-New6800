import { createContext, useCallback, useContext, useMemo, useState } from "react";
import axios from "axios";

const SiteContext = createContext(null);

// Shared HTTP client: future public endpoints can use the same base client.
const api = axios.create({
  headers: { Accept: "application/json" },
  timeout: 8000,
});

export function SiteProvider({ children }) {
  const [siteContent, setSiteContent] = useState(null);
  const [contentStatus, setContentStatus] = useState("idle");

  const loadSiteContent = useCallback(async () => {
    if (contentStatus === "loading" || siteContent) return siteContent;
    setContentStatus("loading");
    try {
      const { data } = await api.get("/content.json");
      setSiteContent(data);
      setContentStatus("ready");
      return data;
    } catch {
      // The page has in-component fallbacks, so a content request never blocks it.
      setContentStatus("error");
      return null;
    }
  }, [contentStatus, siteContent]);

  const value = useMemo(
    () => ({ api, siteContent, contentStatus, loadSiteContent }),
    [contentStatus, loadSiteContent, siteContent],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const context = useContext(SiteContext);
  if (!context) throw new Error("useSite must be used inside SiteProvider.");
  return context;
}

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useApi } from "@/lib/api";

const Ctx = createContext(null);
export const useAppData = () => useContext(Ctx);

export function AppDataProvider({ children }) {
  const api = useApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const reload = useCallback(async () => {
    try {
      const d = await api.get("/overview");
      setData(d);
      setError(null);
      return d;
    } catch (e) {
      setError(e);
    }
  }, [api]);
  useEffect(() => { reload(); }, [reload]);
  return <Ctx.Provider value={{ data, error, reload, api }}>{children}</Ctx.Provider>;
}

import axios from "axios";
import { useAuth } from "@clerk/react";
import { useMemo } from "react";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const errMsg = (e) => e?.response?.data?.detail?.toString?.() || e?.message || "Something went wrong";

export function useApi() {
  const { getToken } = useAuth();
  return useMemo(() => {
    const call = async (method, url, data, extra = {}) => {
      const token = await getToken();
      const res = await axios({ method, url: `${API}${url}`, data, headers: { Authorization: `Bearer ${token}` }, ...extra });
      return res.data;
    };
    return {
      get: (u) => call("get", u),
      post: (u, d, x) => call("post", u, d, x),
      put: (u, d) => call("put", u, d),
    };
  }, [getToken]);
}

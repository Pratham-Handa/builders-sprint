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
      del: (u) => call("delete", u),
    };
  }, [getToken]);
}

export function usePublicApi() {
  const { getToken, isSignedIn } = useAuth();
  return useMemo(() => {
    const call = async (method, url, data) => {
      const token = isSignedIn ? await getToken() : null;
      const res = await axios({ method, url: `${API}${url}`, data, headers: token ? { Authorization: `Bearer ${token}` } : {} });
      return res.data;
    };
    return { get: (u) => call("get", u), post: (u, d) => call("post", u, d), isSignedIn };
  }, [getToken, isSignedIn]);
}

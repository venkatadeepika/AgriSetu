import axios from "axios";
import { authentication } from "./firebase";

const api = axios.create();
api.interceptors.request.use(async (config) => {
  const demoToken = sessionStorage.getItem("agrisetu-demo-token");
  const token = demoToken || (authentication.currentUser && await authentication.currentUser.getIdToken());
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const errorMessage = (error) =>
  error.response?.data?.error || error.message || "The request failed. Please try again.";
export const rupees = (paise) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2
}).format(paise / 100);
export default api;

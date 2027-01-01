
import api from "./api";

export const getCustomerDashboard = async () => {
  const response = await api.get("/user/dashboard");
  return response.data;
};

export const getActiveTokens = async () => {
  const response = await api.get("/tokens/active");
  return response.data;
};

export const getTokenHistory = async (page = 1, limit = 20) => {
  const response = await api.get("/tokens/history", {
    params: { page, limit },
  });
  return response.data;
};

export const joinQueue = async (queueId) => {
  const response = await api.post(`/tokens/${queueId}/join`);
  return response.data;
};

export const cancelToken = async (tokenId) => {
  const response = await api.patch(`/tokens/${tokenId}/cancel`);
  return response.data;
};

export const getTokenDetails = async (tokenId) => {
  const response = await api.get(`/tokens/${tokenId}`);
  return response.data;
};

export const getAvailableQueues = async () => {
  const response = await api.get("/queues/available");
  return response.data;
};

import api from "./api";

export const getAdminDashboard = async () => {
  const response = await api.get("/admin/dashboard");
  return response.data;
};

export const getAdminQueues = async () => {
  const response = await api.get("/queues");
  return response.data;
};

export const getQueueTokens = async (queueId, page = 1, limit = 100) => {
  const response = await api.get(`/admin/tokens/queue/${queueId}`, {
    params: { page, limit },
  });

  return response.data;
};

export const startTokenProcessing = async (tokenId) => {
  const response = await api.patch(`/admin/tokens/${tokenId}/process`);
  return response.data;
};

export const completeToken = async (tokenId) => {
  const response = await api.patch(`/admin/tokens/${tokenId}/complete`);
  return response.data;
};

export const cancelToken = async (tokenId) => {
  const response = await api.patch(`/admin/tokens/${tokenId}/cancel`);
  return response.data;
};

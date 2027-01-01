
import api from "./api";

export const getAdminQueues = async () => {
  const response = await api.get("/queues");
  return response.data;
};

export const getQueueDetails = async (queueId) => {
  const response = await api.get(`/queues/${queueId}`);
  return response.data;
};

export const createQueue = async (queueData) => {
  const response = await api.post("/queues", queueData);
  return response.data;
};

export const updateQueue = async (queueId, queueData) => {
  const response = await api.patch(`/queues/${queueId}`, queueData);
  return response.data;
};

export const pauseQueue = async (queueId) => {
  const response = await api.patch(`/queues/${queueId}/pause`);
  return response.data;
};

export const resumeQueue = async (queueId) => {
  const response = await api.patch(`/queues/${queueId}/resume`);
  return response.data;
};

export const closeQueue = async (queueId) => {
  const response = await api.patch(`/queues/${queueId}/close`);
  return response.data;
};

export const activateQueue = async (queueId) => {
  const response = await api.patch(`/queues/${queueId}/activate`);
  return response.data;
};

export const clearQueue = async (queueId) => {
  const response = await api.delete(`/queues/${queueId}/clear`);
  return response.data;
};

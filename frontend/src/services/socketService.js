
import { io } from "socket.io-client";

let socket = null;

export const connectSocket = () => {
  const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

  if (!token) {
    console.error("Authentication token not found.");
    return null;
  }

  if (!socket) {
    socket = io(
      import.meta.env.VITE_SOCKET_URL || "http://localhost:5000",
      {
        auth: {
          token,
        },
        transports: ["websocket", "polling"],
      }
    );
  }

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

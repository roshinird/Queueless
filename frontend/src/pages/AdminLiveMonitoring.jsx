
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";

import {
  Activity,
  RefreshCw,
  Users,
  Clock,
  CheckCircle,
  XCircle,
  Play,
  AlertCircle,
  Radio,
} from "lucide-react";

import { getAdminQueues } from "../services/queueService";

import {
  getQueueTokens,
  startTokenProcessing,
  completeToken,
  cancelToken,
} from "../services/adminService";

const getAuthToken = () =>
  localStorage.getItem("token") ||
  sessionStorage.getItem("token");

export default function AdminLiveMonitoring() {
  const [queues, setQueues] = useState([]);
  const [selectedQueueId, setSelectedQueueId] = useState("");
  const [tokens, setTokens] = useState([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const socketRef = useRef(null);

  // Load admin queues
  const loadQueues = useCallback(async () => {
    try {
      const response = await getAdminQueues();

      const queueList = Array.isArray(response)
        ? response
        : response.queues || response.data?.queues || [];

      setQueues(queueList);

      setSelectedQueueId((currentId) => {
        if (currentId && queueList.some((q) => q._id === currentId)) {
          return currentId;
        }

        return queueList[0]?._id || "";
      });
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load queues."
      );
    }
  }, []);

  // Load tokens for selected queue
  const loadTokens = useCallback(async (queueId) => {
    if (!queueId) {
      setTokens([]);
      return;
    }

    try {
      const response = await getQueueTokens(queueId, 1, 100);

      const tokenList = Array.isArray(response)
        ? response
        : response.tokens || response.data?.tokens || [];

      setTokens(tokenList);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load queue tokens."
      );
    }
  }, []);

  // Initial queue loading
  useEffect(() => {
    const initialize = async () => {
      setLoading(true);
      await loadQueues();
      setLoading(false);
    };

    initialize();
  }, [loadQueues]);

  // Refresh selected queue tokens
  useEffect(() => {
    if (selectedQueueId) {
      loadTokens(selectedQueueId);
    } else {
      setTokens([]);
    }
  }, [selectedQueueId, loadTokens]);

  // Socket connection
  useEffect(() => {
    const token = getAuthToken();

    if (!token) return;

    const socket = io(
      import.meta.env.VITE_SOCKET_URL || "http://localhost:5000",
      {
        auth: { token },
        transports: ["websocket", "polling"],
        withCredentials: true,
      }
    );

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Admin monitoring connected to Socket.IO");
    });

    socket.on("connect_error", (err) => {
      console.error("Socket connection error:", err.message);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Join selected queue room and listen for live changes
  useEffect(() => {
    const socket = socketRef.current;

    if (!socket || !selectedQueueId) return;

    const joinSelectedQueue = () => {
      socket.emit(
        "queue:join",
        { queueId: selectedQueueId },
        (response) => {
          if (response?.success === false) {
            setError(response.message || "Unable to join queue room.");
          }
        }
      );
    };

    const handleQueueUpdate = () => {
      loadTokens(selectedQueueId);
    };

    if (socket.connected) {
      joinSelectedQueue();
    } else {
      socket.once("connect", joinSelectedQueue);
    }

    const events = [
      "token:created",
      "token:cancelled",
      "token:processing",
      "token:completed",
      "queue:position_updated",
    ];

    events.forEach((event) => {
      socket.on(event, handleQueueUpdate);
    });

    return () => {
      socket.off("connect", joinSelectedQueue);

      events.forEach((event) => {
        socket.off(event, handleQueueUpdate);
      });

      if (socket.connected) {
        socket.emit("queue:leave", { queueId: selectedQueueId });
      }
    };
  }, [selectedQueueId, loadTokens]);

  // Selected queue
  const selectedQueue = queues.find(
    (queue) => queue._id === selectedQueueId
  );

  // Token statistics
  const stats = useMemo(
    () => ({
      total: tokens.length,
      waiting: tokens.filter((t) => t.status === "WAITING").length,
      processing: tokens.filter((t) => t.status === "PROCESSING").length,
      completed: tokens.filter((t) => t.status === "COMPLETED").length,
      cancelled: tokens.filter((t) => t.status === "CANCELLED").length,
    }),
    [tokens]
  );

  // FIFO: oldest waiting token first
  const nextToken = useMemo(() => {
    return tokens
      .filter((token) => token.status === "WAITING")
      .sort((a, b) => {
        const timeA = new Date(a.joinedAt || 0).getTime();
        const timeB = new Date(b.joinedAt || 0).getTime();

        if (timeA !== timeB) return timeA - timeB;

        return Number(a.tokenNumber) - Number(b.tokenNumber);
      })[0];
  }, [tokens]);

  // Customer name
  const getCustomerName = (token) => {
    return (
      token.customer?.fullName ||
      token.customer?.name ||
      token.customer?.email ||
      "Customer"
    );
  };

  // Format time
  const formatTime = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Status styling
  const getStatusStyle = (status) => {
    switch (status) {
      case "WAITING":
        return "bg-yellow-100 text-yellow-700";

      case "PROCESSING":
        return "bg-blue-100 text-blue-700";

      case "COMPLETED":
        return "bg-green-100 text-green-700";

      case "CANCELLED":
        return "bg-gray-100 text-gray-600";

      case "SKIPPED":
        return "bg-red-100 text-red-700";

      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  // Refresh
  const handleRefresh = async () => {
    if (!selectedQueueId) return;

    setError("");
    await loadTokens(selectedQueueId);
  };

  // Start processing
  const handleCallNext = async () => {
    if (!nextToken) {
      setError("There are no waiting customers.");
      return;
    }

    try {
      setActionLoading(nextToken._id);
      setError("");
      setSuccess("");

      await startTokenProcessing(nextToken._id);

      setSuccess(
        `Token #${nextToken.tokenNumber} is now being served.`
      );

      await loadTokens(selectedQueueId);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to call the next customer."
      );

      await loadTokens(selectedQueueId);
    } finally {
      setActionLoading("");
    }
  };

  // Complete token
  const handleComplete = async (token) => {
    try {
      setActionLoading(token._id);
      setError("");
      setSuccess("");

      await completeToken(token._id);

      setSuccess(
        `Token #${token.tokenNumber} completed successfully.`
      );

      await loadTokens(selectedQueueId);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to complete this token."
      );

      await loadTokens(selectedQueueId);
    } finally {
      setActionLoading("");
    }
  };

  // Cancel token
  const handleCancel = async (token) => {
    const confirmed = window.confirm(
      `Are you sure you want to cancel token #${token.tokenNumber}?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(token._id);
      setError("");
      setSuccess("");

      // Uses the existing API route.
      // The backend controller must be updated to set CANCELLED.
      await cancelToken(token._id);

      setSuccess(
        `Token #${token.tokenNumber} cancelled successfully.`
      );

      await loadTokens(selectedQueueId);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to cancel this token."
      );

      await loadTokens(selectedQueueId);
    } finally {
      setActionLoading("");
    }
  };

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-8 sm:px-8">
      <div className="w-full max-w-none space-y-8">

        {/* Header */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-green-600">
              Admin Panel
            </p>

            <h1 className="mt-2 text-3xl font-bold text-gray-900">
              Live Queue Monitoring
            </h1>

            <p className="mt-2 text-gray-500">
              Monitor customers and manage their tokens in real time.
            </p>
          </div>

          <button
            onClick={handleRefresh}
            disabled={!selectedQueueId}
            className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {/* Messages */}
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-700">
            <CheckCircle size={20} />
            {success}
          </div>
        )}

        {/* Queue Selector */}
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <label className="mb-3 block text-sm font-semibold text-gray-700">
            Select Queue
          </label>

          {loading ? (
            <p className="text-gray-500">Loading queues...</p>
          ) : queues.length === 0 ? (
            <p className="text-gray-500">
              No queues found. Create a queue first.
            </p>
          ) : (
            <select
              value={selectedQueueId}
              onChange={(e) => setSelectedQueueId(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-green-500 sm:max-w-lg"
            >
              {queues.map((queue) => (
                <option key={queue._id} value={queue._id}>
                  {queue.name} ({queue.status})
                </option>
              ))}
            </select>
          )}

          {selectedQueue && (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-gray-500">
              <span>
                Queue Code:{" "}
                <strong className="text-green-700">
                  {selectedQueue.queueCode || "—"}
                </strong>
              </span>

              <span className="rounded-full bg-green-50 px-3 py-1 font-semibold capitalize text-green-700">
                {selectedQueue.status}
              </span>
            </div>
          )}
        </div>

        {selectedQueueId && (
          <>
            {/* Statistics */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard
                title="Total Tokens"
                value={stats.total}
                icon={<Users size={21} />}
                color="text-gray-700"
                bg="bg-gray-100"
              />

              <StatCard
                title="Waiting"
                value={stats.waiting}
                icon={<Clock size={21} />}
                color="text-yellow-700"
                bg="bg-yellow-100"
              />

              <StatCard
                title="Currently Serving"
                value={stats.processing}
                icon={<Activity size={21} />}
                color="text-blue-700"
                bg="bg-blue-100"
              />

              <StatCard
                title="Completed"
                value={stats.completed}
                icon={<CheckCircle size={21} />}
                color="text-green-700"
                bg="bg-green-100"
              />

              <StatCard
                title="Cancelled"
                value={stats.cancelled}
                icon={<XCircle size={21} />}
                color="text-gray-600"
                bg="bg-gray-100"
              />
            </div>

            {/* Call Next */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl bg-green-700 p-6 text-white sm:flex-row sm:items-center sm:p-8">
              <div>
                <div className="flex items-center gap-2 text-green-100">
                  <Radio size={19} />
                  <span className="text-sm font-semibold">
                    NEXT CUSTOMER
                  </span>
                </div>

                {nextToken ? (
                  <>
                    <h2 className="mt-3 text-3xl font-bold">
                      Token #{nextToken.tokenNumber}
                    </h2>

                    <p className="mt-2 text-green-100">
                      {getCustomerName(nextToken)}
                    </p>
                  </>
                ) : (
                  <h2 className="mt-3 text-2xl font-bold">
                    No waiting customers
                  </h2>
                )}
              </div>

              <button
                onClick={handleCallNext}
                disabled={!nextToken || !!actionLoading}
                className="flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-4 font-bold text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play size={19} />
                Call Next Customer
              </button>
            </div>

            {/* Token Table */}
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
              <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-6 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Queue Customers
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    Manage all customer tokens in this queue.
                  </p>
                </div>

                <span className="text-sm font-semibold text-gray-500">
                  {tokens.length} Tokens
                </span>
              </div>

              {tokens.length === 0 ? (
                <div className="p-12 text-center">
                  <Users size={40} className="mx-auto text-gray-300" />

                  <h3 className="mt-4 font-semibold text-gray-800">
                    No customers in this queue
                  </h3>

                  <p className="mt-2 text-sm text-gray-500">
                    Customers will appear here when they join.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] text-left">
                    <thead className="bg-gray-50 text-sm text-gray-500">
                      <tr>
                        <th className="px-6 py-4 font-semibold">Token</th>
                        <th className="px-6 py-4 font-semibold">Customer</th>
                        <th className="px-6 py-4 font-semibold">Joined At</th>
                        <th className="px-6 py-4 font-semibold">Status</th>
                        <th className="px-6 py-4 font-semibold">Actions</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {tokens.map((token) => (
                        <tr key={token._id} className="hover:bg-gray-50">
                          <td className="px-6 py-5 font-bold text-gray-900">
                            #{token.tokenNumber}
                          </td>

                          <td className="px-6 py-5">
                            <p className="font-semibold text-gray-800">
                              {getCustomerName(token)}
                            </p>

                            {token.customer?.email && (
                              <p className="mt-1 text-xs text-gray-500">
                                {token.customer.email}
                              </p>
                            )}
                          </td>

                          <td className="px-6 py-5 text-sm text-gray-500">
                            {formatTime(token.joinedAt)}
                          </td>

                          <td className="px-6 py-5">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(token.status)}`}
                            >
                              {token.status}
                            </span>
                          </td>

                          <td className="px-6 py-5">
                            <div className="flex items-center gap-2">
                              {token.status === "PROCESSING" && (
                                <button
                                  disabled={!!actionLoading}
                                  onClick={() => handleComplete(token)}
                                  className="flex items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-100 disabled:opacity-50"
                                >
                                  <CheckCircle size={14} />
                                  {actionLoading === token._id
                                    ? "..."
                                    : "Complete"}
                                </button>
                              )}

                              {(token.status === "WAITING" ||
                                token.status === "PROCESSING") && (
                                <button
                                  disabled={!!actionLoading}
                                  onClick={() => handleCancel(token)}
                                  className="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                                >
                                  <XCircle size={14} />
                                  {actionLoading === token._id
                                    ? "..."
                                    : "Cancel"}
                                </button>
                              )}

                              {token.status !== "WAITING" &&
                                token.status !== "PROCESSING" && (
                                  <span className="text-xs text-gray-400">
                                    No actions
                                  </span>
                                )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Statistics card
function StatCard({ title, value, icon, color, bg }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{title}</p>

        <div className={`rounded-xl p-3 ${bg} ${color}`}>
          {icon}
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold text-gray-900">
        {value}
      </p>
    </div>
  );
}


import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Layers,
  Activity,
  Users,
  Clock,
  CheckCircle,
  PlayCircle,
  ArrowRight,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  getAdminDashboard,
  getAdminQueues,
  getQueueTokens,
} from "../services/adminService";

import { connectSocket } from "../services/socketService";

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [admin, setAdmin] = useState(null);
  const [queues, setQueues] = useState([]);

  const [stats, setStats] = useState({
    totalQueues: 0,
    activeQueues: 0,
    totalCustomers: 0,
    waitingTokens: 0,
    processingTokens: 0,
    completedTokens: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch dashboard information
  const loadDashboard = useCallback(async () => {
    try {
      setError("");

      const [dashboardResponse, queuesResponse] = await Promise.all([
        getAdminDashboard(),
        getAdminQueues(),
      ]);

      const adminData = dashboardResponse.admin || null;

      const queueList = Array.isArray(queuesResponse)
        ? queuesResponse
        : queuesResponse.queues || [];

      setAdmin(adminData);
      setQueues(queueList);

      // Fetch tokens for each queue
      const tokenResponses = await Promise.all(
        queueList.map((queue) =>
          getQueueTokens(queue._id, 1, 100)
        )
      );

      let waiting = 0;
      let processing = 0;
      let completed = 0;

      const customers = new Set();

      tokenResponses.forEach((response) => {
        const tokens = response.tokens || [];

        tokens.forEach((token) => {
          const status = token.status?.toUpperCase();

          if (status === "WAITING") waiting++;
          if (status === "PROCESSING") processing++;
          if (status === "COMPLETED") completed++;

          const customerId =
            token.customer?._id || token.customer?.id;

          if (customerId) {
            customers.add(customerId);
          }
        });
      });

      const activeQueues = queueList.filter(
        (queue) => queue.status?.toLowerCase() === "active"
      ).length;

      setStats({
        totalQueues: queueList.length,
        activeQueues,
        totalCustomers: customers.size,
        waitingTokens: waiting,
        processingTokens: processing,
        completedTokens: completed,
      });
    } catch (err) {
      console.error("Dashboard error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load dashboard information."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial dashboard loading
  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Real-time Socket.IO updates
  useEffect(() => {
    const socket = connectSocket();

    if (!socket) return;

    const handleUpdate = () => {
      loadDashboard();
    };

    socket.on("token:created", handleUpdate);
    socket.on("token:cancelled", handleUpdate);
    socket.on("token:processing", handleUpdate);
    socket.on("token:completed", handleUpdate);
    socket.on("queue:position_updated", handleUpdate);

    return () => {
      socket.off("token:created", handleUpdate);
      socket.off("token:cancelled", handleUpdate);
      socket.off("token:processing", handleUpdate);
      socket.off("token:completed", handleUpdate);
      socket.off("queue:position_updated", handleUpdate);
    };
  }, [loadDashboard]);

  // Join the admin's queue rooms
  useEffect(() => {
    const socket = connectSocket();

    if (!socket || queues.length === 0) return;

    queues.forEach((queue) => {
      socket.emit("queue:join", {
        queueId: queue._id,
      });
    });

    return () => {
      queues.forEach((queue) => {
        socket.emit("queue:leave", {
          queueId: queue._id,
        });
      });
    };
  }, [queues]);

  // Statistics cards
  const statCards = [
    {
      title: "Total Queues",
      value: stats.totalQueues,
      icon: Layers,
      color: "bg-blue-100 text-blue-600",
    },
    {
      title: "Active Queues",
      value: stats.activeQueues,
      icon: Activity,
      color: "bg-green-100 text-green-600",
    },
    {
      title: "Total Customers",
      value: stats.totalCustomers,
      icon: Users,
      color: "bg-purple-100 text-purple-600",
    },
    {
      title: "Waiting Tokens",
      value: stats.waitingTokens,
      icon: Clock,
      color: "bg-orange-100 text-orange-600",
    },
    {
      title: "Processing",
      value: stats.processingTokens,
      icon: PlayCircle,
      color: "bg-indigo-100 text-indigo-600",
    },
    {
      title: "Completed Tokens",
      value: stats.completedTokens,
      icon: CheckCircle,
      color: "bg-emerald-100 text-emerald-600",
    },
  ];

  // Queue status styling
  const getStatusStyle = (status) => {
    switch (status?.toLowerCase()) {
      case "active":
        return "bg-green-100 text-green-700";
      case "paused":
        return "bg-orange-100 text-orange-700";
      case "closed":
        return "bg-red-100 text-red-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <RefreshCw className="mx-auto mb-3 h-8 w-8 animate-spin text-green-600" />
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-2 text-sm font-medium text-green-600">
            ADMIN PANEL
          </p>

          <h1 className="text-3xl font-bold text-gray-800">
            Welcome back
            {admin?.fullName || admin?.name
              ? `, ${admin.fullName || admin.name}`
              : ""}
            !
          </h1>

          <p className="mt-2 text-gray-500">
            Here's an overview of your QueueLess system.
          </p>
        </div>

        <button
          onClick={loadDashboard}
          className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 font-medium text-gray-700 shadow-sm transition hover:bg-gray-50"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
          <AlertCircle size={20} />
          <p>{error}</p>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">
                    {card.title}
                  </p>

                  <h2 className="mt-3 text-3xl font-bold text-gray-800">
                    {card.value}
                  </h2>
                </div>

                <div className={`rounded-xl p-4 ${card.color}`}>
                  <Icon size={25} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Queue Management */}
      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold text-gray-800">
              Your Queues
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Monitor and manage your queues.
            </p>
          </div>

          <button
            onClick={() => navigate("/admin/queues")}
            className="flex items-center gap-2 font-semibold text-green-600 hover:text-green-700"
          >
            Manage Queues
            <ArrowRight size={17} />
          </button>
        </div>

        {queues.length === 0 ? (
          <div className="rounded-xl bg-gray-50 px-4 py-10 text-center">
            <Layers
              className="mx-auto mb-3 text-gray-400"
              size={35}
            />

            <h3 className="font-semibold text-gray-700">
              No queues created yet
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              Create your first queue to get started.
            </p>

            <button
              onClick={() => navigate("/admin/queues")}
              className="mt-5 rounded-xl bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-700"
            >
              Create Queue
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {queues.slice(0, 5).map((queue) => (
              <div
                key={queue._id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-gray-100 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <h3 className="font-semibold text-gray-800">
                    {queue.name}
                  </h3>

                  <p className="mt-1 text-sm text-gray-500">
                    Queue Code: {queue.queueCode || "N/A"}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                      queue.status
                    )}`}
                  >
                    {queue.status || "Unknown"}
                  </span>

                  <button
                    onClick={() => navigate("/admin/monitoring")}
                    className="rounded-lg bg-green-50 p-2 text-green-700 transition hover:bg-green-100"
                    title="Open live monitoring"
                  >
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

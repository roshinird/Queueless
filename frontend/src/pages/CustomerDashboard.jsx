
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Clock,
  Users,
  Ticket,
  RefreshCw,
  CalendarDays,
  CheckCircle,
  XCircle,
  AlertCircle,
  ArrowRight,
  History,
  Bell,
} from "lucide-react";

import {
  getCustomerDashboard,
  getActiveTokens,
  getTokenHistory,
  getAvailableQueues,
  joinQueue,
  cancelToken,
} from "../services/customerService";

import { connectSocket } from "../services/socketService";

import {
  showBrowserNotification,
} from "../services/notificationService";

function CustomerDashboard() {
  const [user, setUser] = useState(null);
  const [activeToken, setActiveToken] = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);
  const [availableQueues, setAvailableQueues] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [joiningQueueId, setJoiningQueueId] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load customer dashboard information
  const loadDashboard = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setError("");

      const [
        dashboardResponse,
        activeTokensResponse,
        historyResponse,
        queuesResponse,
      ] = await Promise.all([
        getCustomerDashboard(),
        getActiveTokens(),
        getTokenHistory(1, 5),
        getAvailableQueues(),
      ]);

      const dashboardData =
        dashboardResponse?.dashboard ||
        dashboardResponse?.data ||
        dashboardResponse;

      const tokens =
        activeTokensResponse?.tokens ||
        activeTokensResponse?.data?.tokens ||
        [];

      const history =
        historyResponse?.tokens ||
        historyResponse?.history ||
        historyResponse?.data?.tokens ||
        [];

      const queues =
        queuesResponse?.queues ||
        queuesResponse?.data?.queues ||
        [];

      setUser(
        dashboardData?.user ||
        dashboardResponse?.user ||
        dashboardData
      );

      setActiveToken(tokens.length > 0 ? tokens[0] : null);
      setRecentActivity(history);
      setAvailableQueues(queues);
    } catch (err) {
      console.error("Customer dashboard error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load your dashboard. Please try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial dashboard loading
  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Real-time Socket.IO updates and browser notifications
  useEffect(() => {
    const socket = connectSocket();

    if (!socket) return;

    const matchesCurrentToken = (data) => {
      const eventTokenId =
        data?.token?._id ||
        data?.tokenId ||
        data?._id;

      return (
        activeToken?._id &&
        String(eventTokenId) === String(activeToken._id)
      );
    };

    const handleNotification = (title, message) => {
      setSuccess(message);
      showBrowserNotification(title, message);
      loadDashboard(false);
    };

    const handleProcessing = (data) => {
      if (!matchesCurrentToken(data)) return;

      handleNotification(
        "QueueLess - Your Turn!",
        "Your turn has arrived. Please proceed for your service."
      );
    };

    const handleCompleted = (data) => {
      if (!matchesCurrentToken(data)) return;

      handleNotification(
        "QueueLess - Service Completed",
        "Your service has been completed. Thank you for using QueueLess!"
      );
    };

    const handleSkipped = (data) => {
      if (!matchesCurrentToken(data)) return;

      handleNotification(
        "QueueLess - Token Skipped",
        "Your token was skipped. Please contact the queue administrator."
      );
    };

    const handleCancelled = (data) => {
      if (!matchesCurrentToken(data)) return;

      handleNotification(
        "QueueLess - Token Cancelled",
        "Your queue token has been cancelled."
      );
    };

    const handlePositionUpdate = (data) => {
      if (!matchesCurrentToken(data)) return;

      const newPosition = data.position;

      if (
        newPosition !== undefined &&
        activeToken?.position !== undefined &&
        Number(newPosition) !== Number(activeToken.position) &&
        data.status === "WAITING"
      ) {
        handleNotification(
          "QueueLess - Position Updated",
          `Your queue position is now ${newPosition}.`
        );
      } else {
        loadDashboard(false);
      }
    };

    const handleTokenCreated = () => {
      loadDashboard(false);
    };

    socket.on("token:created", handleTokenCreated);
    socket.on("token:cancelled", handleCancelled);
    socket.on("token:processing", handleProcessing);
    socket.on("token:completed", handleCompleted);
    socket.on("queue:position_updated", handlePositionUpdate);

    return () => {
      socket.off("token:created", handleTokenCreated);
      socket.off("token:cancelled", handleCancelled);
      socket.off("token:processing", handleProcessing);
      socket.off("token:completed", handleCompleted);
      socket.off("queue:position_updated", handlePositionUpdate);
    };
  }, [loadDashboard, activeToken]);

  // Join the customer's active queue room
  useEffect(() => {
    const socket = connectSocket();
    const queueId = activeToken?.queue?._id;

    if (!socket || !queueId) return;

    const joinQueueRoom = () => {
      socket.emit("queue:join", { queueId });
    };

    socket.on("connect", joinQueueRoom);

    if (socket.connected) {
      joinQueueRoom();
    }

    return () => {
      socket.off("connect", joinQueueRoom);
      socket.emit("queue:leave", { queueId });
    };
  }, [activeToken?.queue?._id]);

  // Join queue
  const handleJoinQueue = async (queueId) => {
    try {
      setJoiningQueueId(queueId);
      setError("");
      setSuccess("");

      await joinQueue(queueId);

      setSuccess("You have successfully joined the queue!");

      await loadDashboard(false);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to join the queue. Please try again."
      );
    } finally {
      setJoiningQueueId(null);
    }
  };

  // Cancel token
  const handleCancelToken = async () => {
    if (!activeToken?._id) return;

    const confirmed = window.confirm(
      "Are you sure you want to cancel your token? This action cannot be undone."
    );

    if (!confirmed) return;

    try {
      setCancelling(true);
      setError("");
      setSuccess("");

      await cancelToken(activeToken._id);

      const message = "Your token has been cancelled successfully.";

      setSuccess(message);

      showBrowserNotification(
        "QueueLess - Token Cancelled",
        message
      );

      await loadDashboard(false);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to cancel your token. Please try again."
      );
    } finally {
      setCancelling(false);
    }
  };

  // Format date
  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Format status
  const formatStatus = (status) => {
    if (!status) return "Unknown";

    return status.charAt(0) + status.slice(1).toLowerCase();
  };

  // Loading screen
  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 text-green-600 animate-spin mx-auto mb-3" />
          <p className="text-gray-600">
            Loading your dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
  <div className="w-full min-h-screen bg-gray-50 px-4 py-8 sm:px-8">
  <div className="w-full space-y-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm text-green-700 font-semibold mb-2">
              CUSTOMER DASHBOARD
            </p>

            <h1 className="text-3xl font-bold text-gray-900">
              Welcome, {user?.fullName || user?.name || "User"}!
            </h1>

            <p className="text-gray-500 mt-2">
              Manage your tokens and track your queue status.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/customer/history"
              className="inline-flex items-center gap-2 rounded-xl border border-green-200 bg-white px-5 py-3 font-semibold text-green-700 transition hover:bg-green-50"
            >
              <History size={18} />
              View Token History
            </Link>

            <button
              onClick={() => loadDashboard(false)}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 transition disabled:opacity-60"
            >
              <RefreshCw
                size={17}
                className={refreshing ? "animate-spin" : ""}
              />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* Error notification */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            <AlertCircle size={20} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Success notification */}
        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-700">
            <CheckCircle size={20} className="mt-0.5 shrink-0" />
            <p className="flex-1">{success}</p>

            <button
              onClick={() => setSuccess("")}
              aria-label="Dismiss notification"
              className="text-green-700 hover:text-green-900"
            >
              <XCircle size={18} />
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-3">

          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">
                  Active Token
                </p>

                <h2 className="text-3xl font-bold text-gray-900 mt-2">
                  {activeToken ? activeToken.tokenNumber : "0"}
                </h2>
              </div>

              <div className="p-3 bg-green-50 rounded-xl">
                <Ticket className="text-green-600" size={25} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">
                  People Ahead
                </p>

                <h2 className="text-3xl font-bold text-gray-900 mt-2">
                  {activeToken
                    ? Math.max(0, Number(activeToken.position || 1) - 1)
                    : "0"}
                </h2>
              </div>

              <div className="p-3 bg-blue-50 rounded-xl">
                <Users className="text-blue-600" size={25} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">
                  Estimated Wait
                </p>

                <h2 className="text-3xl font-bold text-gray-900 mt-2">
                  {activeToken
                    ? `${activeToken.estimatedWaitingTime || 0} min`
                    : "0 min"}
                </h2>
              </div>

              <div className="p-3 bg-orange-50 rounded-xl">
                <Clock className="text-orange-500" size={25} />
              </div>
            </div>
          </div>

        </div>

        {/* Active Token */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                Your Active Token
              </h2>

              <p className="text-gray-500 text-sm mt-1">
                Keep track of your current queue.
              </p>
            </div>

            <span className="w-fit px-3 py-1 rounded-full text-sm font-medium bg-green-50 text-green-700">
              {activeToken
                ? formatStatus(activeToken.status)
                : "No active token"}
            </span>
          </div>

          {activeToken ? (
            <div className="rounded-xl bg-green-50/70 border border-green-100 p-5 sm:p-6">

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">

                <div>
                  <p className="text-sm text-gray-500">
                    Token Number
                  </p>

                  <p className="text-3xl font-bold text-green-700 mt-2">
                    {activeToken.tokenNumber || "N/A"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">
                    Queue
                  </p>

                  <p className="text-lg font-semibold text-gray-900 mt-2">
                    {activeToken.queue?.name || "Queue"}
                  </p>

                  <p className="text-sm text-gray-500">
                    {activeToken.queue?.queueCode || ""}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">
                    People Ahead
                  </p>

                  <p className="text-2xl font-bold text-gray-900 mt-2">
                    {Math.max(
                      0,
                      Number(activeToken.position || 1) - 1
                    )}
                  </p>
                </div>

              </div>

              <div className="flex flex-col sm:flex-row gap-3 mt-7">

                <Link
                  to={`/customer/track/${activeToken._id}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700 transition"
                >
                  Track Token
                  <ArrowRight size={17} />
                </Link>

                {activeToken.status === "WAITING" && (
                  <button
                    onClick={handleCancelToken}
                    disabled={cancelling}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-red-200 bg-white text-red-600 font-semibold hover:bg-red-50 transition disabled:opacity-60"
                  >
                    <XCircle size={17} />

                    {cancelling
                      ? "Cancelling..."
                      : "Cancel Token"}
                  </button>
                )}

              </div>
            </div>
          ) : (
            <div className="text-center py-10 rounded-xl bg-gray-50">

              <Ticket
                size={38}
                className="mx-auto text-gray-300 mb-3"
              />

              <h3 className="font-semibold text-gray-800">
                No active token
              </h3>

              <p className="text-sm text-gray-500 mt-2">
                Join an available queue below to get started.
              </p>

            </div>
          )}

        </section>

        {/* Available Queues */}
        <section>

          <div className="mb-5">
            <h2 className="text-xl font-bold text-gray-900">
              Available Queues
            </h2>

            <p className="text-gray-500 text-sm mt-1">
              Choose a queue and join it to receive your token.
            </p>
          </div>

          {availableQueues.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">

              <Activity
                className="mx-auto text-gray-300 mb-3"
                size={35}
              />

              <p className="font-medium text-gray-700">
                No active queues are available right now.
              </p>

              <p className="text-sm text-gray-500 mt-2">
                Please check again later.
              </p>

            </div>
          ) : (
            <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2">

              {availableQueues.map((queue) => {
                const isFull =
                  Number(queue.availableCapacity || 0) <= 0;

                return (
                  <div
                    key={queue._id}
                    className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6"
                  >

                    <div className="flex items-start justify-between gap-3">

                      <div>
                        <h3 className="text-lg font-bold text-gray-900">
                          {queue.name}
                        </h3>

                        <p className="text-sm text-green-700 font-medium mt-1">
                          {queue.queueCode}
                        </p>
                      </div>

                      <span className="px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-semibold">
                        Active
                      </span>

                    </div>

                    <p className="text-sm text-gray-500 mt-4">
                      {queue.description ||
                        "Join this queue for service."}
                    </p>

                    <div className="grid grid-cols-2 gap-4 mt-6">

                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-500">
                          Waiting
                        </p>

                        <p className="font-bold text-gray-900 mt-1">
                          {queue.waitingCount ?? 0}
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-500">
                          Available Slots
                        </p>

                        <p className="font-bold text-gray-900 mt-1">
                          {queue.availableCapacity ?? 0}
                        </p>
                      </div>

                    </div>

                    <p className="text-sm text-gray-500 mt-4">
                      Average service time:{" "}

                      <span className="font-semibold text-gray-800">
                        {queue.averageServiceTime ?? "N/A"} min
                      </span>
                    </p>

                    <button
                      onClick={() => handleJoinQueue(queue._id)}
                      disabled={
                        Boolean(activeToken) ||
                        isFull ||
                        joiningQueueId !== null
                      }
                      className="w-full mt-5 py-3 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700 transition disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      {joiningQueueId === queue._id
                        ? "Joining..."
                        : activeToken
                          ? "Already in a Queue"
                          : isFull
                            ? "Queue Full"
                            : "Join Queue"}
                    </button>

                  </div>
                );
              })}

            </div>
          )}

        </section>

        {/* Recent Activity */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">

          <div className="mb-6">
            <h2 className="text-xl font-bold text-gray-900">
              Recent Activity
            </h2>

            <p className="text-gray-500 text-sm mt-1">
              Your latest token activity.
            </p>
          </div>

          {recentActivity.length === 0 ? (
            <p className="text-center text-gray-500 py-8">
              No recent activity found.
            </p>
          ) : (
            <div className="space-y-4">

              {recentActivity.map((token) => (
                <div
                  key={token._id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-100 pb-4 last:border-0 last:pb-0"
                >

                  <div className="flex items-center gap-3">

                    <div className="p-3 rounded-xl bg-gray-50">
                      <CalendarDays
                        className="text-gray-500"
                        size={20}
                      />
                    </div>

                    <div>
                      <p className="font-semibold text-gray-900">
                        {token.queue?.name || "Queue"} —{" "}
                        {token.tokenNumber || "Token"}
                      </p>

                      <p className="text-sm text-gray-500 mt-1">
                        {formatDate(token.joinedAt)}
                      </p>
                    </div>

                  </div>

                  <span
                    className={`w-fit px-3 py-1 rounded-full text-xs font-semibold ${
                      token.status === "COMPLETED"
                        ? "bg-green-50 text-green-700"
                        : token.status === "CANCELLED" ||
                            token.status === "SKIPPED"
                          ? "bg-red-50 text-red-700"
                          : "bg-orange-50 text-orange-700"
                    }`}
                  >
                    {formatStatus(token.status)}
                  </span>

                </div>
              ))}

            </div>
          )}

        </section>

      </div>
    </div>
  );
}

export default CustomerDashboard;

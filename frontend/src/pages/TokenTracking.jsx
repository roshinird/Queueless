
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  Ticket,
  Users,
  Clock,
  CheckCircle,
  CircleDot,
  ArrowLeft,
  RefreshCw,
  CalendarDays,
  XCircle,
  Wifi,
  WifiOff,
  Bell,
} from "lucide-react";

import {
  getTokenDetails,
  cancelToken,
} from "../services/customerService";

import { connectSocket } from "../services/socketService";

import {
  showBrowserNotification,
} from "../services/notificationService";

const statusStyles = {
  WAITING: {
    label: "Waiting",
    color: "text-orange-700",
    background: "bg-orange-100",
    progress: 25,
  },
  PROCESSING: {
    label: "Now Serving",
    color: "text-blue-700",
    background: "bg-blue-100",
    progress: 65,
  },
  COMPLETED: {
    label: "Completed",
    color: "text-green-700",
    background: "bg-green-100",
    progress: 100,
  },
  CANCELLED: {
    label: "Cancelled",
    color: "text-red-700",
    background: "bg-red-100",
    progress: 0,
  },
  SKIPPED: {
    label: "Skipped",
    color: "text-gray-700",
    background: "bg-gray-100",
    progress: 0,
  },
};

export default function TokenTracking() {
  const { tokenId } = useParams();

  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);

  // Load token details
  const loadTokenDetails = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await getTokenDetails(tokenId);

      setToken(response.token || response.data?.token);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load token details."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tokenId]);

  useEffect(() => {
    loadTokenDetails();
  }, [loadTokenDetails]);

  // Customer notification
  const notifyCustomer = useCallback((title, message) => {
    setSuccess(message);
    showBrowserNotification(title, message);
  }, []);

  // Socket.IO real-time updates
  useEffect(() => {
    const socket = connectSocket();

    if (!socket) {
      setSocketConnected(false);
      return;
    }

    const queueId = token?.queue?._id;

    const joinQueueRoom = () => {
      setSocketConnected(true);

      if (queueId) {
        socket.emit("queue:join", { queueId });
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleConnectionError = (err) => {
      console.error("Socket connection error:", err.message);
      setSocketConnected(false);
    };

    const matchesCurrentToken = (data) => {
      const eventTokenId =
        data?.token?._id ||
        data?.tokenId ||
        data?._id;

      return String(eventTokenId) === String(tokenId);
    };

    const handleProcessing = (data) => {
      if (!matchesCurrentToken(data)) return;

      notifyCustomer(
        "QueueLess - Your Turn!",
        "Your turn has arrived. Please proceed for your service."
      );

      loadTokenDetails(true);
    };

    const handleCompleted = (data) => {
      if (!matchesCurrentToken(data)) return;

      notifyCustomer(
        "QueueLess - Service Completed",
        "Your service has been completed. Thank you for using QueueLess!"
      );

      loadTokenDetails(true);
    };

    const handleSkipped = (data) => {
      if (!matchesCurrentToken(data)) return;

      notifyCustomer(
        "QueueLess - Token Skipped",
        "Your token was skipped. Please contact the queue administrator."
      );

      loadTokenDetails(true);
    };

    const handleCancelled = (data) => {
      if (!matchesCurrentToken(data)) return;

      notifyCustomer(
        "QueueLess - Token Cancelled",
        "Your queue token has been cancelled."
      );

      loadTokenDetails(true);
    };

    const handlePositionUpdate = (data) => {
      if (!matchesCurrentToken(data)) return;

      setToken((previousToken) => {
        if (!previousToken) return previousToken;

        const oldPosition = previousToken.position;
        const newPosition = data.position ?? oldPosition;

        if (
          oldPosition !== undefined &&
          Number(newPosition) !== Number(oldPosition) &&
          data.status === "WAITING"
        ) {
          notifyCustomer(
            "QueueLess - Position Updated",
            `Your queue position is now ${newPosition}.`
          );
        }

        return {
          ...previousToken,
          status: data.status || previousToken.status,
          position: newPosition,
          estimatedWaitingTime:
            data.estimatedWaitingTime ??
            previousToken.estimatedWaitingTime,
        };
      });
    };

    socket.on("connect", joinQueueRoom);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectionError);

    socket.on("token:processing", handleProcessing);
    socket.on("token:completed", handleCompleted);
    socket.on("token:cancelled", handleCancelled);
    socket.on("queue:position_updated", handlePositionUpdate);

    if (socket.connected) {
      joinQueueRoom();
    }

    return () => {
      socket.off("connect", joinQueueRoom);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectionError);

      socket.off("token:processing", handleProcessing);
      socket.off("token:completed", handleCompleted);
      socket.off("token:cancelled", handleCancelled);
      socket.off("queue:position_updated", handlePositionUpdate);

      if (queueId) {
        socket.emit("queue:leave", { queueId });
      }
    };
  }, [
    tokenId,
    token?.queue?._id,
    loadTokenDetails,
    notifyCustomer,
  ]);

  // Automatic refresh every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadTokenDetails(true);
    }, 10000);

    return () => clearInterval(interval);
  }, [loadTokenDetails]);

  // Cancel token
  const handleCancelToken = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this token?"
    );

    if (!confirmed) return;

    try {
      setCancelling(true);
      setError("");
      setSuccess("");

      await cancelToken(tokenId);

      notifyCustomer(
        "QueueLess - Token Cancelled",
        "Your token has been cancelled successfully."
      );

      await loadTokenDetails(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to cancel your token."
      );
    } finally {
      setCancelling(false);
    }
  };

  // Format date
  const formatDate = (date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Loading screen
  if (loading) {
    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center bg-gray-50">
        <div className="text-center">
          <RefreshCw
            size={35}
            className="mx-auto mb-4 animate-spin text-green-600"
          />
          <p className="text-gray-600">
            Loading your token details...
          </p>
        </div>
      </div>
    );
  }

  // Error screen
  if (error && !token) {
    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <XCircle
            size={40}
            className="mx-auto mb-4 text-red-500"
          />

          <h2 className="text-xl font-bold text-gray-900">
            Unable to load token
          </h2>

          <p className="mt-2 text-gray-500">{error}</p>

          <button
            onClick={() => loadTokenDetails()}
            className="mt-6 rounded-xl bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!token) return null;

  const status =
    statusStyles[token.status] || statusStyles.WAITING;

  const peopleAhead =
    token.status === "WAITING"
      ? Math.max(0, Number(token.position || 1) - 1)
      : 0;

  const estimatedTime =
    token.status === "WAITING" ||
    token.status === "PROCESSING"
      ? Math.max(
          0,
          Math.round(token.estimatedWaitingTime || 0)
        )
      : 0;

  const canCancel = token.status === "WAITING";

  return (
    <div className="min-h-screen w-full max-w-none bg-gray-50 px-4 py-8 sm:px-8 lg:px-10">

      {/* Full-width content wrapper */}
      <div className="w-full max-w-none space-y-8">

        {/* Back navigation */}
        <Link
          to="/customer/dashboard"
          className="inline-flex items-center gap-2 font-medium text-green-700 hover:text-green-800"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        {/* Heading and actions */}
        <div className="flex w-full flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Track Your Token
            </h1>

            <p className="mt-2 text-gray-500">
              Follow your queue progress and stay updated.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
                socketConnected
                  ? "bg-green-100 text-green-700"
                  : "bg-gray-200 text-gray-600"
              }`}
            >
              {socketConnected ? (
                <Wifi size={16} />
              ) : (
                <WifiOff size={16} />
              )}

              {socketConnected
                ? "Live connected"
                : "Live disconnected"}
            </span>

            <button
              onClick={() => loadTokenDetails(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="w-full rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Success notification */}
        {success && (
          <div className="flex w-full items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <Bell size={20} className="mt-0.5 shrink-0" />

            <div className="flex-1">
              <p className="font-semibold">
                QueueLess Notification
              </p>

              <p className="mt-1 text-sm">{success}</p>
            </div>

            <button
              onClick={() => setSuccess("")}
              aria-label="Dismiss notification"
              className="text-green-700 hover:text-green-900"
            >
              <XCircle size={18} />
            </button>
          </div>
        )}

        {/* Main token card */}
        <div className="w-full rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8 lg:p-10">

          {/* Token heading */}
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-gray-500">
                YOUR TOKEN NUMBER
              </p>

              <h2 className="mt-2 text-5xl font-bold text-green-700">
                #{token.tokenNumber}
              </h2>

              <p className="mt-3 text-lg font-semibold text-gray-800">
                {token.queue?.name || "Queue"}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                Queue Code: {token.queue?.queueCode || "N/A"}
              </p>
            </div>

            <span
              className={`inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${status.color} ${status.background}`}
            >
              <CircleDot size={17} />
              {status.label}
            </span>
          </div>

          {/* Progress */}
          <div className="mt-9 w-full">
            <div className="mb-3 flex justify-between text-sm font-medium">
              <span className="text-gray-700">
                Queue Progress
              </span>

              <span className="text-green-700">
                {status.progress}%
              </span>
            </div>

            <div className="h-3 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-green-500 transition-all duration-500"
                style={{ width: `${status.progress}%` }}
              />
            </div>
          </div>

          {/* Statistics */}
          <div className="mt-8 grid w-full grid-cols-1 gap-5 sm:grid-cols-2">

            <div className="w-full rounded-2xl bg-orange-50 p-6">
              <Users
                className="mb-3 text-orange-600"
                size={25}
              />

              <p className="text-sm text-gray-500">
                People Ahead
              </p>

              <p className="mt-1 text-2xl font-bold text-gray-900">
                {peopleAhead}
              </p>
            </div>

            <div className="w-full rounded-2xl bg-blue-50 p-6">
              <Clock
                className="mb-3 text-blue-600"
                size={25}
              />

              <p className="text-sm text-gray-500">
                Estimated Waiting Time
              </p>

              <p className="mt-1 text-2xl font-bold text-gray-900">
                {estimatedTime} minutes
              </p>
            </div>

          </div>

          {/* Status message */}
          <div className="mt-8 w-full rounded-2xl border border-green-100 bg-green-50 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle
                size={22}
                className="mt-0.5 shrink-0 text-green-600"
              />

              <div>
                <h3 className="font-semibold text-gray-900">
                  {token.status === "WAITING" &&
                    "You're in the queue!"}

                  {token.status === "PROCESSING" &&
                    "Your turn has arrived!"}

                  {token.status === "COMPLETED" &&
                    "Your service is completed!"}

                  {token.status === "CANCELLED" &&
                    "Your token has been cancelled."}

                  {token.status === "SKIPPED" &&
                    "Your token was skipped."}
                </h3>

                <p className="mt-1 text-sm text-gray-600">
                  {token.status === "WAITING" &&
                    "Please wait for your turn. Your queue position will update automatically."}

                  {token.status === "PROCESSING" &&
                    "Please proceed for your service."}

                  {token.status === "COMPLETED" &&
                    "Thank you for using QueueLess!"}

                  {token.status === "CANCELLED" &&
                    "You are no longer in this queue."}

                  {token.status === "SKIPPED" &&
                    "Please contact the queue administrator if you need assistance."}
                </p>
              </div>
            </div>
          </div>

          {/* Token information */}
          <div className="mt-8 w-full border-t border-gray-100 pt-6">
            <h3 className="mb-5 text-lg font-semibold text-gray-900">
              Token Information
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-gray-500">
                  <CalendarDays
                    className="mr-2 inline"
                    size={16}
                  />
                  Joined At
                </span>

                <span className="text-right text-sm font-medium text-gray-800">
                  {formatDate(token.joinedAt)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-gray-500">
                  <Ticket
                    className="mr-2 inline"
                    size={16}
                  />
                  Token ID
                </span>

                <span className="max-w-[55%] break-all text-right text-xs font-medium text-gray-700">
                  {token._id}
                </span>
              </div>
            </div>
          </div>

          {/* Cancel token */}
          {canCancel && (
            <div className="mt-8 border-t border-gray-100 pt-6">
              <button
                onClick={handleCancelToken}
                disabled={cancelling}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-3 font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <XCircle size={18} />

                {cancelling
                  ? "Cancelling..."
                  : "Cancel My Token"}
              </button>
            </div>
          )}

        </div>

        {/* Live update information */}
        <p className="w-full text-center text-sm text-gray-500">
          {socketConnected
            ? "Your queue position and token status are being updated in real time."
            : "Live updates are unavailable. Automatic refresh is still enabled."}
        </p>

      </div>
    </div>
  );
}


import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  History,
  Ticket,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
  CalendarDays,
} from "lucide-react";

import { getTokenHistory } from "../services/customerService";

const statusStyles = {
  COMPLETED: {
    color: "text-green-700",
    background: "bg-green-100",
    icon: CheckCircle,
    label: "Completed",
  },
  CANCELLED: {
    color: "text-red-700",
    background: "bg-red-100",
    icon: XCircle,
    label: "Cancelled",
  },
  SKIPPED: {
    color: "text-orange-700",
    background: "bg-orange-100",
    icon: AlertCircle,
    label: "Skipped",
  },
  WAITING: {
    color: "text-yellow-700",
    background: "bg-yellow-100",
    icon: Clock,
    label: "Waiting",
  },
  PROCESSING: {
    color: "text-blue-700",
    background: "bg-blue-100",
    icon: Clock,
    label: "Processing",
  },
};

export default function TokenHistory() {
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);

  const loadHistory = async (pageNumber = page, isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await getTokenHistory(pageNumber, 10);

      setTokens(response.tokens || response.data?.tokens || []);

      setPagination(
        response.pagination ||
        response.data?.pagination ||
        null
      );

      setPage(pageNumber);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load your token history."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHistory(1);
  }, []);

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatus = (status) => {
    return statusStyles[status] || {
      color: "text-gray-700",
      background: "bg-gray-100",
      icon: AlertCircle,
      label: status || "Unknown",
    };
  };

  const totalPages = pagination?.totalPages || 1;

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10 sm:px-8 lg:px-16">
      <div className="mx-auto w-full max-w-9xl">

        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <Link
              to="/customer/dashboard"
              className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-green-700 hover:text-green-800"
            >
              <ArrowLeft size={17} />
              Back to Dashboard
            </Link>

            <h1 className="flex items-center gap-3 text-3xl font-bold text-gray-900">
              <History className="text-green-600" size={30} />
              Token History
            </h1>

            <p className="mt-2 text-gray-500">
              View all your previous queue visits and token activity.
            </p>
          </div>

          <button
            onClick={() => loadHistory(page, true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 font-medium text-gray-700 shadow-sm transition hover:bg-gray-100 disabled:opacity-60"
          >
            <RefreshCw
              size={17}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* History count */}
        <div className="mb-6 rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-green-100 p-3 text-green-700">
              <Ticket size={25} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Tokens on this page
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {tokens.length}
              </p>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="rounded-2xl bg-white p-12 text-center shadow-sm">
            <RefreshCw
              className="mx-auto mb-4 animate-spin text-green-600"
              size={30}
            />
            <p className="text-gray-500">
              Loading your token history...
            </p>
          </div>
        ) : tokens.length === 0 && !error ? (
          <div className="rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-50 text-green-600">
              <History size={30} />
            </div>

            <h2 className="text-xl font-semibold text-gray-900">
              No token history yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-gray-500">
              Your previous queue visits will appear here once you start using QueueLess.
            </p>

            <Link
              to="/customer/dashboard"
              className="mt-6 inline-flex rounded-xl bg-green-600 px-6 py-3 font-semibold text-white transition hover:bg-green-700"
            >
              Explore Queues
            </Link>
          </div>
        ) : (
          <>
            {/* Token list */}
            <div className="space-y-4">
              {tokens.map((token) => {
                const status = getStatus(token.status);
                const StatusIcon = status.icon;

                return (
                  <div
                    key={token._id}
                    className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6"
                  >
                    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">

                      <div className="flex items-start gap-4">
                        <div className="rounded-xl bg-green-50 p-3 text-green-700">
                          <Ticket size={24} />
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-gray-900">
                            {token.queue?.name || "Queue"}
                          </h3>

                          <p className="mt-1 text-sm text-gray-500">
                            Queue Code:{" "}
                            <span className="font-semibold text-gray-700">
                              {token.queue?.queueCode || "N/A"}
                            </span>
                          </p>

                          <p className="mt-2 text-sm font-medium text-gray-700">
                            Token Number:{" "}
                            {token.tokenNumber || "N/A"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 sm:items-end">
                        <span
                          className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${status.background} ${status.color}`}
                        >
                          <StatusIcon size={15} />
                          {status.label}
                        </span>

                        <p className="flex items-center gap-2 text-sm text-gray-500">
                          <CalendarDays size={15} />
                          {formatDate(token.joinedAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-4">
                <button
                  onClick={() => loadHistory(page - 1)}
                  disabled={page <= 1 || loading}
                  className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <span className="text-sm font-medium text-gray-600">
                  Page {page} of {totalPages}
                </span>

                <button
                  onClick={() => loadHistory(page + 1)}
                  disabled={page >= totalPages || loading}
                  className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

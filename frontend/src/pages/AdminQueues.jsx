
import { useEffect, useState } from "react";

import {
  Plus,
  RefreshCw,
  Pause,
  Play,
  XCircle,
  Trash2,
  Edit,
  Layers,
  Clock,
  Users,
  AlertCircle,
  CheckCircle,
} from "lucide-react";

import {
  getAdminQueues,
  createQueue,
  updateQueue,
  pauseQueue,
  resumeQueue,
  closeQueue,
  activateQueue,
  clearQueue,
} from "../services/queueService";

const initialFormData = {
  name: "",
  description: "",
  queueCode: "",
  averageServiceTime: 5,
  maxQueueCapacity: 100,
};

export default function AdminQueues() {
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingQueue, setEditingQueue] = useState(null);

  const [formData, setFormData] = useState(initialFormData);

  // Load admin queues
  const loadQueues = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getAdminQueues();

      const queueList = Array.isArray(response)
        ? response
        : response.queues || response.data?.queues || [];

      setQueues(queueList);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load queues."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueues();
  }, []);

  // Reset form
  const resetForm = () => {
    setFormData(initialFormData);
    setEditingQueue(null);
    setShowForm(false);
  };

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Create or update queue
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      // IMPORTANT: These field names match the backend controller.
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        queueCode: formData.queueCode.trim().toUpperCase(),
        averageServiceTime: Number(formData.averageServiceTime),
        maxQueueCapacity: Number(formData.maxQueueCapacity),
      };

      if (
        !payload.name ||
        !payload.queueCode ||
        !Number.isFinite(payload.averageServiceTime) ||
        !Number.isFinite(payload.maxQueueCapacity) ||
        payload.averageServiceTime < 1 ||
        payload.maxQueueCapacity < 1
      ) {
        setError("Please enter valid queue details.");
        return;
      }

      if (editingQueue) {
        await updateQueue(editingQueue._id, payload);
        setSuccess("Queue updated successfully.");
      } else {
        await createQueue(payload);
        setSuccess("Queue created successfully.");
      }

      resetForm();
      await loadQueues();
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        err.message ||
        "Unable to save queue.";

      setError(message);
    } finally {
      setSaving(false);
    }
  };

  // Edit queue
  const handleEdit = (queue) => {
    setEditingQueue(queue);

    setFormData({
      name: queue.name || "",
      description: queue.description || "",
      queueCode: queue.queueCode || "",
      averageServiceTime: queue.averageServiceTime ?? 5,
      maxQueueCapacity: queue.maxQueueCapacity ?? 100,
    });

    setShowForm(true);
    setError("");
    setSuccess("");
  };

  // Queue actions
  const handleAction = async (action, queueId, message) => {
    try {
      setActionLoading(queueId);
      setError("");
      setSuccess("");

      await action(queueId);

      setSuccess(message);
      await loadQueues();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to complete the action."
      );
    } finally {
      setActionLoading("");
    }
  };

  // Status styles
  const getStatusStyle = (status) => {
    switch (status) {
      case "active":
        return "bg-green-100 text-green-700";

      case "paused":
        return "bg-yellow-100 text-yellow-700";

      case "closed":
        return "bg-red-100 text-red-700";

      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8 sm:px-8">
      <div className="w-full max-w-none space-y-8">

        {/* Header */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-green-600">
              Admin Panel
            </p>

            <h1 className="mt-2 text-3xl font-bold text-gray-900">
              Queue Management
            </h1>

            <p className="mt-2 text-gray-500">
              Create and manage your digital queues.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={loadQueues}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
            >
              <RefreshCw size={17} />
              Refresh
            </button>

            <button
              onClick={() => {
                resetForm();
                setShowForm(true);
                setError("");
                setSuccess("");
              }}
              className="flex items-center gap-2 rounded-xl bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-700"
            >
              <Plus size={18} />
              Create Queue
            </button>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            <AlertCircle size={20} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Success message */}
        {success && (
          <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-700">
            <CheckCircle size={20} />
            <p>{success}</p>
          </div>
        )}

        {/* Create / Edit Form */}
        {showForm && (
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-7 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {editingQueue ? "Edit Queue" : "Create New Queue"}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Enter the details below.
                </p>
              </div>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <XCircle size={22} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">

              {/* Queue Name */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Queue Name
                </label>

                <input
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="Example: General Consultation"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
                />
              </div>

              {/* Queue Code */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Queue Code
                </label>

                <input
                  name="queueCode"
                  value={formData.queueCode}
                  onChange={handleChange}
                  required
                  placeholder="Example: GEN001"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 uppercase outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
                />

                <p className="mt-2 text-xs text-gray-500">
                  Enter a unique code for this queue.
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Description
                </label>

                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Describe the service provided by this queue."
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
                />
              </div>

              {/* Numeric Fields */}
              <div className="grid gap-5 sm:grid-cols-2">

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Average Service Time (minutes)
                  </label>

                  <input
                    type="number"
                    name="averageServiceTime"
                    min="1"
                    value={formData.averageServiceTime}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Maximum Queue Capacity
                  </label>

                  <input
                    type="number"
                    name="maxQueueCapacity"
                    min="1"
                    value={formData.maxQueueCapacity}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editingQueue
                    ? "Update Queue"
                    : "Create Queue"}
                </button>

                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-gray-200 px-6 py-3 font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Queue List */}
        <section>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">
              Your Queues
            </h2>

            <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-700">
              {queues.length} Queues
            </span>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-white p-12 text-center text-gray-500 shadow-sm">
              Loading queues...
            </div>
          ) : queues.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
              <Layers size={42} className="mx-auto text-gray-300" />

              <h3 className="mt-4 text-lg font-semibold text-gray-800">
                No queues created yet
              </h3>

              <p className="mt-2 text-gray-500">
                Create your first queue to start managing customers.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {queues.map((queue) => (
                <div
                  key={queue._id}
                  className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
                >
                  {/* Queue Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">
                        {queue.name}
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        {queue.description || "No description provided"}
                      </p>

                      {queue.queueCode && (
                        <p className="mt-2 text-xs font-semibold text-green-700">
                          Code: {queue.queueCode}
                        </p>
                      )}
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(
                        queue.status
                      )}`}
                    >
                      {queue.status || "Unknown"}
                    </span>
                  </div>

                  {/* Queue Information */}
                  <div className="my-6 grid grid-cols-2 gap-4">
                    <div className="rounded-xl bg-gray-50 p-4">
                      <div className="flex items-center gap-2 text-gray-500">
                        <Users size={17} />
                        <span className="text-xs">Maximum Capacity</span>
                      </div>

                      <p className="mt-2 text-xl font-bold text-gray-900">
                        {queue.maxQueueCapacity ?? "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-gray-50 p-4">
                      <div className="flex items-center gap-2 text-gray-500">
                        <Clock size={17} />
                        <span className="text-xs">Service Time</span>
                      </div>

                      <p className="mt-2 text-xl font-bold text-gray-900">
                        {queue.averageServiceTime ?? "—"} min
                      </p>
                    </div>
                  </div>

                  {/* Queue Actions */}
                  <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-5">

                    <button
                      disabled={!!actionLoading}
                      onClick={() => handleEdit(queue)}
                      className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      <Edit size={15} />
                      Edit
                    </button>

                    {queue.status === "active" && (
                      <button
                        disabled={!!actionLoading}
                        onClick={() =>
                          handleAction(
                            pauseQueue,
                            queue._id,
                            "Queue paused successfully."
                          )
                        }
                        className="flex items-center gap-2 rounded-lg bg-yellow-50 px-3 py-2 text-sm font-semibold text-yellow-700 hover:bg-yellow-100 disabled:opacity-50"
                      >
                        <Pause size={15} />
                        Pause
                      </button>
                    )}

                    {queue.status === "paused" && (
                      <button
                        disabled={!!actionLoading}
                        onClick={() =>
                          handleAction(
                            resumeQueue,
                            queue._id,
                            "Queue resumed successfully."
                          )
                        }
                        className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm font-semibold text-green-700 hover:bg-green-100 disabled:opacity-50"
                      >
                        <Play size={15} />
                        Resume
                      </button>
                    )}

                    {queue.status !== "closed" && (
                      <button
                        disabled={!!actionLoading}
                        onClick={() => {
                          if (window.confirm("Are you sure you want to close this queue?")) {
                            handleAction(
                              closeQueue,
                              queue._id,
                              "Queue closed successfully."
                            );
                          }
                        }}
                        className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        <XCircle size={15} />
                        Close
                      </button>
                    )}

                    {queue.status === "closed" && (
                      <button
                        disabled={!!actionLoading}
                        onClick={() =>
                          handleAction(
                            activateQueue,
                            queue._id,
                            "Queue activated successfully."
                          )
                        }
                        className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                      >
                        <Play size={15} />
                        Activate
                      </button>
                    )}

                    <button
                      disabled={!!actionLoading}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Clear this queue? This action cannot be undone."
                          )
                        ) {
                          handleAction(
                            clearQueue,
                            queue._id,
                            "Queue cleared successfully."
                          );
                        }
                      }}
                      className="flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={15} />
                      Clear
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

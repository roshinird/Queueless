
export const isNotificationSupported = () => {
  return "Notification" in window;
};

export const getNotificationPermission = () => {
  if (!isNotificationSupported()) {
    return "unsupported";
  }

  return Notification.permission;
};

export const requestNotificationPermission = async () => {
  if (!isNotificationSupported()) {
    return "unsupported";
  }

  if (Notification.permission === "granted") {
    return "granted";
  }

  if (Notification.permission === "denied") {
    return "denied";
  }

  return await Notification.requestPermission();
};

export const showBrowserNotification = (title, message) => {
  if (!isNotificationSupported()) return;

  if (Notification.permission !== "granted") return;

  const notification = new Notification(title, {
    body: message,
    tag: "queueless-notification",
  });

  notification.onclick = () => {
    window.focus();
    notification.close();
  };
};

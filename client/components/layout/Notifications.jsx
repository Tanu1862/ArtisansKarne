import React, { useState } from "react";
import { FiBell } from "react-icons/fi";
import { toast } from "react-hot-toast";

import useAuth from "../../hooks/useAuth.js";
import useApiRequest from "../../hooks/useApiRequest.js";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/notificationService.js";

export default function Notifications() {
  const { authenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const state = useApiRequest(
    (signal) => getNotifications({ signal }),
    {
      dependencyKey: String(authenticated),
      errorMessage: "Unable to load notifications.",
      immediate: authenticated,
    },
  );
  const items = Array.isArray(state.data?.notifications)
    ? state.data.notifications
    : [];

  const unread = items.filter((item) => !item.isRead).length;

  const handleReadAll = async () => {
    try {
      await markAllNotificationsRead();
      await state.execute();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to update notifications.");
    }
  };

  const handleNotificationClick = async (item) => {
    if (item.isRead) {
      return;
    }

    try {
      await markNotificationRead(item._id);
      await state.execute();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to update notification.");
    }
  };

  if (!authenticated) {
    return null;
  }

  return (
    <div className="notification-wrap">
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((current) => !current)}
      >
        <FiBell />
        {unread > 0 && <b>{unread}</b>}
      </button>

      {open && (
        <div className="notification-menu">
          <div>
            <strong>Notifications</strong>

            <button type="button" onClick={handleReadAll}>
              Read all
            </button>
          </div>

          {state.loading ? <p>Loading notifications…</p> : state.error ? (
            <button type="button" onClick={state.retry}>Retry notifications</button>
          ) : items.length > 0 ? (
            items.slice(0, 6).map((item) => (
              <button
                type="button"
                className={!item.isRead ? "unread" : ""}
                key={item._id}
                onClick={() => handleNotificationClick(item)}
              >
                <b>{item.title}</b>
                <small>{item.message}</small>
              </button>
            ))
          ) : (
            <p>No notifications yet.</p>
          )}
        </div>
      )}
    </div>
  );
}

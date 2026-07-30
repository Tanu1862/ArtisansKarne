import React from "react";

import Empty from "../components/common/Empty.jsx";
import Loading from "../components/common/Loading.jsx";
import useApiRequest from "../hooks/useApiRequest.js";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notificationService.js";

export default function NotificationsPage() {
  const state = useApiRequest(
    (signal) => getNotifications({ signal }),
    { errorMessage: "Unable to load notifications." },
  );
  const items = Array.isArray(state.data?.notifications)
    ? state.data.notifications
    : [];

  if (state.loading) return <Loading text="Loading notifications…" />;
  if (state.error) return <Empty title="Notifications unavailable" text={state.error} action="Retry" onAction={state.retry} />;
  if (!items.length) return <Empty title="No notifications yet" text="Account updates will appear here." action="Retry" onAction={state.retry} />;

  return <section className="panel">
    <div className="panel-title"><h1>Notifications</h1><button className="button" onClick={async () => { await markAllNotificationsRead(); state.execute(); }}>Mark all read</button></div>
    {items.map((item) => <button className={`notification-row ${item.isRead ? "" : "unread"}`} key={item._id} onClick={async () => { if (!item.isRead) { await markNotificationRead(item._id); state.execute(); } }}>
      <b>{item.title}</b><span>{item.message}</span><small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small>
    </button>)}
  </section>;
}

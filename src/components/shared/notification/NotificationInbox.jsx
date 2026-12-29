import React from "react";
import { useAuth } from "@/context/AuthContext";
import AdminNotification from "@/features/adminDashborad/pages/AdminNotification";
import NotificationPage from "@/features/StudentDashboard/pages/NotificationPage";

export default function NotificationInbox() {
  const { user } = useAuth();
  return ["admin", "moderator", "management"].includes(user?.role) ? (
    <AdminNotification />
  ) : (
    <NotificationPage />
  );
}

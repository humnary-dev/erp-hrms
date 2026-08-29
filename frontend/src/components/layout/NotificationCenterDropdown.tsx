"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  ExternalLink,
  Sliders,
  UserPlus,
  UserCheck,
  UserX,
  AlertOctagon,
  CreditCard,
  FileText,
  Clock,
  Sparkles,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import {
  useNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useNotificationSummaryQuery,
} from "@/hooks/useNotifications";
import { NotificationItemDTO } from "@/lib/api/types";
import { useUserRole } from "@/hooks/useUserRole";
import { canViewEmployeeAuditLog } from "@/lib/rbac";

interface NotificationCenterDropdownProps {
  onOpenRulesModal?: () => void;
}

function getEventIcon(eventName: string) {
  switch (eventName) {
    case "EMPLOYEE_CREATED":
      return <UserPlus className="w-4 h-4 text-emerald-500" />;
    case "EMPLOYEE_UPDATED":
    case "EMPLOYEE_POSITION_CHANGED":
    case "EMPLOYEE_CODE_CHANGED":
      return <FileText className="w-4 h-4 text-blue-500" />;
    case "EMPLOYEE_TERMINATED":
      return <UserX className="w-4 h-4 text-rose-500" />;
    case "EMPLOYEE_REINSTATED":
      return <UserCheck className="w-4 h-4 text-teal-500" />;
    case "BANK_ACCOUNT_CHANGED":
      return <CreditCard className="w-4 h-4 text-amber-500" />;
    case "DISCIPLINARY_RECORD_CREATED":
    case "DISCIPLINARY_RECORD_RESOLVED":
      return <AlertOctagon className="w-4 h-4 text-orange-500" />;
    default:
      return <Sparkles className="w-4 h-4 text-blue-500" />;
  }
}

function formatRelativeTime(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString();
  } catch {
    return dateStr;
  }
}

export default function NotificationCenterDropdown({
  onOpenRulesModal,
}: NotificationCenterDropdownProps) {
  const router = useRouter();
  const { themeConfig } = useThemeConfig();
  const role = useUserRole();
  const canManageRules = role === "HR_ADMIN" || role === "SYSTEM_ADMIN";

  const [isOpen, setIsOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useNotificationsQuery({
    unread_only: unreadOnly,
    page: 1,
    page_size: 25,
  });

  const markReadMutation = useMarkNotificationReadMutation();
  const markAllReadMutation = useMarkAllNotificationsReadMutation();
  const { data: summaryData } = useNotificationSummaryQuery();

  const notifications = data?.items || [];
  const unreadCount = data?.unread_count || 0;
  const summaryItems = summaryData?.items || [];

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleNotificationClick = (item: NotificationItemDTO) => {
    if (!item.read_at) {
      markReadMutation.mutate(item.id);
    }
    if (item.aggregate_id) {
      setIsOpen(false);
      let url = `/workforce/employees/${item.aggregate_id}`;
      if (item.event_name === "EMPLOYEE_UPDATED" && canViewEmployeeAuditLog(role)) {
        url += "?tab=audit";
      }
      router.push(url);
    }
  };

  const handleSummaryClick = (path: string, query?: string) => {
    setIsOpen(false);
    router.push(query ? `${path}?${query}` : path);
  };

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors relative cursor-pointer"
        title="In-App Notifications"
        aria-label="In-App Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            className={`min-w-4 h-4 px-1 rounded-full ${themeConfig.bgButton} text-white text-[9px] font-bold flex items-center justify-center absolute -top-1.5 -right-1.5 ring-2 ring-white dark:ring-slate-900 shadow-xs animate-pulse`}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[80vh]">
          {/* Popover Header */}
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-blue-500" /> Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={markAllReadMutation.isPending}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              {canManageRules && onOpenRulesModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenRulesModal();
                  }}
                  className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                  title="Configure Notification Routing Rules"
                >
                  <Sliders className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {summaryItems.length > 0 && (
            <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-900 space-y-1.5">
              <p className="text-[10px] font-mono uppercase text-slate-400 tracking-wide">Qualifying items</p>
              <div className="flex flex-wrap gap-1.5">
                {summaryItems.map((item) => (
                  <button
                    key={item.notification_type}
                    type="button"
                    onClick={() => handleSummaryClick(item.deep_link_path, item.deep_link_query)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    {item.label} ({item.count})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filter Tabs */}
          <div className="px-3 pt-2 pb-1 border-b border-slate-100 dark:border-slate-900 flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setUnreadOnly(false)}
              className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer ${
                !unreadOnly
                  ? `${themeConfig.bgSoft} ${themeConfig.textAccent} font-semibold`
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setUnreadOnly(true)}
              className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer ${
                unreadOnly
                  ? `${themeConfig.bgSoft} ${themeConfig.textAccent} font-semibold`
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Unread only ({unreadCount})
            </button>
          </div>

          {/* Notifications List */}
          <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-900 flex-1 max-h-[380px]">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-400 font-mono">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center justify-center text-slate-400">
                <Bell className="w-8 h-8 opacity-30 mb-2" />
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {unreadOnly ? "No unread notifications" : "No notifications yet"}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Transactions routed to your role will appear here.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = !item.read_at;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleNotificationClick(item)}
                    className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                      isUnread
                        ? "bg-blue-50/40 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        : "hover:bg-slate-50 dark:hover:bg-slate-900/60"
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0 mt-0.5">
                      {getEventIcon(item.event_name)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <h4
                          className={`text-xs truncate ${
                            isUnread
                              ? "font-bold text-slate-900 dark:text-slate-100"
                              : "font-medium text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {item.title}
                        </h4>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap flex items-center gap-1 font-mono">
                          <Clock className="w-2.5 h-2.5" />
                          {formatRelativeTime(item.created_at)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.body}
                      </p>

                      {item.aggregate_id && (
                        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                          <span>View employee</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </div>
                      )}
                    </div>

                    {isUnread && (
                      <span className={`w-2 h-2 rounded-full ${themeConfig.dotColor} shrink-0 mt-1.5 ring-2 ring-white dark:ring-slate-900`} />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          {canManageRules && onOpenRulesModal && (
            <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-500 font-mono">Role Routing Center</span>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenRulesModal();
                }}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Sliders className="w-3 h-3" /> Routing Rules
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

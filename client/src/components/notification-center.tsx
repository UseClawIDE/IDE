import { useState, useEffect, useCallback } from "react";
import { Bell, AlertTriangle, CheckCircle2, Link2, X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Notification {
  id: string;
  type: "error" | "success" | "connection";
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
}

const SAMPLE_NOTIFICATIONS: Omit<Notification, "id" | "timestamp" | "read">[] = [
  {
    type: "error",
    title: "Agent Runtime Error",
    message: "Agent 'Trading Bot' encountered an unhandled exception during execution.",
  },
  {
    type: "success",
    title: "Task Completed",
    message: "Data analysis task finished successfully with 142 records processed.",
  },
  {
    type: "connection",
    title: "Channel Connected",
    message: "Telegram channel successfully linked to 'Support Agent'.",
  },
  {
    type: "success",
    title: "Deployment Complete",
    message: "Agent 'Customer Support' deployed to production environment.",
  },
  {
    type: "error",
    title: "API Rate Limit",
    message: "OpenAI API rate limit reached. Requests queued for retry.",
  },
  {
    type: "connection",
    title: "Discord Integration",
    message: "Discord bot connected to server 'ClawIDE Community'.",
  },
  {
    type: "success",
    title: "Skill Graph Updated",
    message: "3 new skills added to agent 'Data Analyst' successfully.",
  },
  {
    type: "error",
    title: "Memory Threshold",
    message: "Agent 'Trading Bot' memory usage exceeded 85% threshold.",
  },
];

function generateNotifications(): Notification[] {
  const now = Date.now();
  const count = 4 + Math.floor(Math.random() * 3);
  const shuffled = [...SAMPLE_NOTIFICATIONS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((n, i) => ({
    ...n,
    id: `notif-${i}-${now}`,
    timestamp: new Date(now - i * (5 + Math.random() * 25) * 60000),
    read: i >= 2,
  }));
}

function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function NotificationIcon({ type }: { type: Notification["type"] }) {
  switch (type) {
    case "error":
      return (
        <div className="flex items-center justify-center w-8 h-8 rounded-md bg-red-500/10 shrink-0">
          <AlertTriangle className="w-4 h-4 text-red-400" />
        </div>
      );
    case "success":
      return (
        <div className="flex items-center justify-center w-8 h-8 rounded-md bg-emerald-500/10 shrink-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        </div>
      );
    case "connection":
      return (
        <div className="flex items-center justify-center w-8 h-8 rounded-md bg-blue-500/10 shrink-0">
          <Link2 className="w-4 h-4 text-blue-400" />
        </div>
      );
  }
}

export function NotificationCenter() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setNotifications(generateNotifications());
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="relative"
          data-testid="button-notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-red-600 text-[10px] font-semibold text-white px-1 animate-scale-in"
              data-testid="badge-notification-count"
            >
              {unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[360px] p-0 border-white/[0.07] bg-popover"
        data-testid="dropdown-notifications"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium" data-testid="text-notifications-title">
              Notifications
            </span>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {unreadCount} new
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="text-xs text-muted-foreground h-7"
                onClick={markAllRead}
                data-testid="button-mark-all-read"
              >
                Mark all read
              </Button>
            )}
            {notifications.length > 0 && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={clearAll}
                data-testid="button-clear-notifications"
              >
                <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
              </Button>
            )}
          </div>
        </div>

        <ScrollArea className="max-h-[380px]">
          {notifications.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center py-10 text-muted-foreground"
              data-testid="text-no-notifications"
            >
              <Bell className="w-8 h-8 mb-2 opacity-30" />
              <span className="text-sm">No notifications</span>
            </div>
          ) : (
            <div className="py-1">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`group flex items-start gap-3 px-4 py-3 transition-colors cursor-pointer hover-elevate ${
                    !notification.read ? "bg-white/[0.02]" : ""
                  }`}
                  onClick={() => markAsRead(notification.id)}
                  data-testid={`notification-item-${notification.id}`}
                >
                  <NotificationIcon type={notification.type} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-medium truncate ${
                          notification.read ? "text-muted-foreground" : "text-foreground"
                        }`}
                        data-testid={`text-notification-title-${notification.id}`}
                      >
                        {notification.title}
                      </span>
                      {!notification.read && (
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                      )}
                    </div>
                    <p
                      className="text-xs text-muted-foreground mt-0.5 line-clamp-2"
                      data-testid={`text-notification-message-${notification.id}`}
                    >
                      {notification.message}
                    </p>
                    <span className="text-[11px] text-muted-foreground/60 mt-1 block">
                      {formatTimeAgo(notification.timestamp)}
                    </span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      dismissNotification(notification.id);
                    }}
                    data-testid={`button-dismiss-notification-${notification.id}`}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from './AuthContext';
import api from '@/api/axiosInstance';
import toast from 'react-hot-toast';
import { getMyNotifications, markNotificationsAsSeen, markSingleAsRead } from '@/api/notification';

const NotificationContext = createContext();

export const useNotification = () => {
    return useContext(NotificationContext);
};

export const NotificationProvider = ({ children }) => {
    const { user } = useAuth();
    const { i18n } = useTranslation();
    const account = user?._id || user?.id;
    const synced = React.useRef(null);
    const current = React.useRef(account);
    current.current = account;
    useEffect(()=>{
        setNotifications([]);
        setUnreadCount(0);
        synced.current=null;
        const update = lng=>{
            if(!account||synced.current!==account||!["ur","en"].includes(lng))return;
            api.patch("/notifications/language",{language:lng}).catch(()=>toast.error("Language preference could not be saved"));
        };
        i18n.on("languageChanged",update);
        return ()=>i18n.off("languageChanged",update);
    },[account,i18n]);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);

    const fetchNotifications = useCallback(async (isSilent = false) => {
        if (!user) {
            setNotifications([]);
            setUnreadCount(0);
            setLoading(false);
            return;
        }

        if (!isSilent) setLoading(true);

        try {
            const res = await getMyNotifications();
            if (current.current!==account) return;
            if (res.data && res.data.success && res.data.data) {
                if(account && synced.current!==account){
                    const saved=res.data.data.language||"en";
                    if(i18n.language!==saved)await i18n.changeLanguage(saved);
                    if(current.current!==account)return;
                    synced.current=account;
                }
                setNotifications(res.data.data.notifications || []);
                setUnreadCount(res.data.data.unreadCount || 0);
            }
        } catch (error) {
            console.error("Failed to fetch notifications:", error);
        } finally {
            if (!isSilent) setLoading(false);
        }
    }, [user,account,i18n]);

    // Handle marking all as seen
    const markAllSeen = useCallback(async () => {
        try {
            await markNotificationsAsSeen();
            setUnreadCount(0);
            setNotifications(prev => prev.map(n => ({ ...n, isUnread: false })));
        } catch (error) {
            console.error("Failed to mark notifications as seen:", error);
        }
    }, []);

    // Handle marking single notification as read
    const markAsRead = useCallback(async (notificationId) => {
        try {
            await markSingleAsRead(notificationId);
            setNotifications(prev => prev.map(n => 
                n.id === notificationId ? { ...n, isUnread: false } : n
            ));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error("Failed to mark single notification as read:", error);
        }
    }, []);

    // Trigger initial fetch, 15s interval polling, and window focus sync
    useEffect(() => {
        if (!user || user.role==="guest") return;

        // Initial fetch
        fetchNotifications(false);

        // Background polling every 15 seconds
        const intervalId = setInterval(() => {
            fetchNotifications(true);
        }, 15000);

        // Re-sync immediately when tab receives focus
        const handleFocus = () => {
            fetchNotifications(true);
        };
        window.addEventListener('focus', handleFocus);

        return () => {
            clearInterval(intervalId);
            window.removeEventListener('focus', handleFocus);
        };
    }, [user, fetchNotifications]);

    const isUrdu = i18n?.language?.toLowerCase().startsWith('ur');
    const localizedNotifications = useMemo(() => {
        return notifications.map((n) => ({
            ...n,
            title: isUrdu ? (n.titleUr || n.title) : n.title,
            message: isUrdu ? (n.messageUr || n.message) : n.message,
        }));
    }, [notifications, isUrdu]);

    const value = {
        notifications: localizedNotifications,
        unreadCount,
        loading,
        fetchNotifications,
        markAllSeen,
        markAsRead
    };

    return (
        <NotificationContext.Provider value={value}>
            {children}
        </NotificationContext.Provider>
    );
};

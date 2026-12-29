import InboxTools from '@/components/shared/notification/InboxTools';
import Navbar from '@/components/layouts/NavBar';
import Sidebar from '@/components/layouts/SideBar';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import Notification from '@/components/shared/notification/Notification';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { useNotification } from '@/context/NotificationContext';
import { BellOff, Lock } from 'lucide-react';

const NotificationSkeleton = () => {
    return (
        <div className="flex flex-col gap-4 sm:gap-6 animate-pulse">
            {/* Section 1 Skeleton */}
            <div className="flex flex-col">
                <div className="h-3.5 bg-gray-200 rounded w-20 sm:w-24 mb-3 mx-1"></div>
                {[
                    { w: 'w-[85%]', t: 'w-14' },
                    { w: 'w-[75%]', t: 'w-14' },
                    { w: 'w-[90%]', t: 'w-14' },
                    { w: 'w-[70%]', t: 'w-14' },
                    { w: 'w-[65%]', t: 'w-14' },
                ].map((item, idx) => (
                    <div key={idx} className="flex justify-between items-start sm:items-center p-2.5 sm:p-4 border-b border-gray-100">
                        <div className="flex-1 flex items-start sm:items-center gap-2.5 sm:gap-4 min-w-0">
                            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-200 shrink-0 mt-0.5 sm:mt-0"></div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 flex-1 min-w-0 pr-2 sm:pr-4">
                                <div className={`h-3.5 sm:h-4 bg-gray-200 rounded ${item.w} max-w-full`}></div>
                                <div className="sm:hidden h-2.5 bg-gray-200 rounded w-16 mt-0.5"></div>
                            </div>
                        </div>
                        <div className={`hidden sm:block h-3 bg-gray-200 rounded ${item.t} shrink-0 ml-4`}></div>
                    </div>
                ))}
            </div>

            {/* Section 2 Skeleton */}
            <div className="flex flex-col">
                <div className="h-3.5 bg-gray-200 rounded w-16 sm:w-20 mb-3 mx-1"></div>
                {[
                    { w: 'w-[80%]', t: 'w-16' },
                    { w: 'w-[92%]', t: 'w-16' },
                    { w: 'w-[68%]', t: 'w-16' },
                    { w: 'w-[74%]', t: 'w-16' },
                    { w: 'w-[82%]', t: 'w-16' },
                ].map((item, idx) => (
                    <div key={idx} className="flex justify-between items-start sm:items-center p-2.5 sm:p-4 border-b border-gray-100">
                        <div className="flex-1 flex items-start sm:items-center gap-2.5 sm:gap-4 min-w-0">
                            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-200 shrink-0 mt-0.5 sm:mt-0"></div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 flex-1 min-w-0 pr-2 sm:pr-4">
                                <div className={`h-3.5 sm:h-4 bg-gray-200 rounded ${item.w} max-w-full`}></div>
                                <div className="sm:hidden h-2.5 bg-gray-200 rounded w-16 mt-0.5"></div>
                            </div>
                        </div>
                        <div className={`hidden sm:block h-3 bg-gray-200 rounded ${item.t} shrink-0 ml-4`}></div>
                    </div>
                ))}
            </div>
        </div>
    );
};

const NotificationPage = () => {
    const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
    const { notifications, loading, markAsRead } = useNotification();
    const { user } = useAuth();
    const navigate = useNavigate();
    const { t } = useTranslation();

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    const translateMessage = (msg) => {
        if (!msg) return "";
        const cleanMsg = msg.trim().replace(/\s+/g, ' ');
        
        const courseMatch = cleanMsg.match(/^A new course "(.*?)" has been launched, check out now!$/i);
        if (courseMatch) return t("course_launched_msg", { courseName: t(courseMatch[1], courseMatch[1]), defaultValue: cleanMsg });
        
        const eventMatch = cleanMsg.match(/^There is a new event "(.*?)" happening, check it out!$/i);
        if (eventMatch) return t("event_happening_msg", { eventName: t(eventMatch[1], eventMatch[1]), defaultValue: cleanMsg });

        const haltDateMatch = cleanMsg.match(/^The event "(.*?)" scheduled on (.*?) has been put on halt$/i);
        if (haltDateMatch) return t("event_halted_date", { eventName: t(haltDateMatch[1], haltDateMatch[1]), date: haltDateMatch[2], defaultValue: cleanMsg });

        const renameMatch = cleanMsg.match(/^The event "(.*?)" has been renamed to "(.*?)"$/i);
        if (renameMatch) return t("event_renamed", { oldName: t(renameMatch[1], renameMatch[1]), newName: t(renameMatch[2], renameMatch[2]), defaultValue: cleanMsg });

        const modMatch = cleanMsg.match(/^"(.*?)" has been renamed\/shifted to (.*?) \/ modified!$/i);
        if (modMatch) return t("event_modified", { eventName: t(modMatch[1], modMatch[1]), date: modMatch[2], defaultValue: cleanMsg });

        const cancelMatch = cleanMsg.match(/^"(.*?)" has been canceled!$/i);
        if (cancelMatch) return t("event_canceled", { eventName: t(cancelMatch[1], cancelMatch[1]), defaultValue: cleanMsg });
        
        return t(cleanMsg, msg);
    };

    const groupNotificationsByDate = (notifs) => {
        const today = [];
        const yesterday = [];
        const earlier = [];

        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterdayStart = new Date(todayStart);
        yesterdayStart.setDate(yesterdayStart.getDate() - 1);

        notifs.forEach((item) => {
            let category = 'earlier';

            if (item.createdAt) {
                const date = new Date(item.createdAt);
                if (date >= todayStart) {
                    category = 'today';
                } else if (date >= yesterdayStart) {
                    category = 'yesterday';
                } else {
                    category = 'earlier';
                }
            } else if (item.time) {
                const timeLower = item.time.toLowerCase();
                if (timeLower.includes('just now') || timeLower.includes('minute') || timeLower.includes('hour')) {
                    category = 'today';
                } else if (timeLower.includes('1 day') || timeLower.includes('yesterday')) {
                    category = 'yesterday';
                } else {
                    category = 'earlier';
                }
            }

            if (category === 'today') today.push(item);
            else if (category === 'yesterday') yesterday.push(item);
            else earlier.push(item);
        });

        return { today, yesterday, earlier };
    };

    const handleNotificationClick = async (notification) => {
        try {
            if (notification.isUnread) {
                await markAsRead(notification.id);
            }

            if (notification.title !== "Welcome Aboard" && notification.link) {
                navigate(notification.link);
            }
        } catch (error) {
            console.error("Error marking notification as read:", error);
            if (notification.title !== "Welcome Aboard" && notification.link) {
                navigate(notification.link);
            }
        }
    };

    return (
        // Changed h-screen to min-h-screen for better mobile compatibility
        <div className="min-h-screen w-full flex items-center justify-center bg-[#F8F9FA]">
            {/* Added relative and overflow-hidden to prevent layout shifts */}
            <div className="relative w-full max-w-[1920px] flex flex-col h-screen overflow-hidden gap-2 sm:gap-4">

                <Navbar onMenuClick={toggleSidebar} />

                <div className='flex flex-col lg:flex-row px-2.5 sm:px-4 gap-2 sm:gap-4 flex-1 overflow-hidden relative pb-2.5 sm:pb-4'>

                    {/* Overlay for mobile sidebar */}
                    {isSidebarOpen && (
                        <div
                            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-30 lg:hidden"
                            onClick={() => setIsSidebarOpen(false)}
                        />
                    )}

                    <Sidebar
                        onClose={() => setIsSidebarOpen(false)}
                        className={`
                            transition-transform duration-300 ease-in-out z-40
                            lg:translate-x-0 lg:static lg:block
                            fixed left-0 top-0 shadow-2xl
                            ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
                        `}
                    />

                    {/* The Main Scrollable Area */}
                    <main className="flex-1 overflow-y-auto no-scrollbar bg-white rounded-xl sm:rounded-2xl border border-gray-100 p-3.5 sm:p-6 shadow-sm">
                        <div className="mb-4 sm:mb-8">
                            <h2 className="text-lg sm:text-2xl md:text-3xl font-bold text-gray-900 mb-0.5 sm:mb-1">
                                {t('notifications', 'Notifications')}
                            </h2>
                            <p className="text-gray-400 text-xs sm:text-sm md:text-base">
                                {t('notifications_list', 'Notifications List')}
                            </p>
                        </div>

                        <InboxTools />
                        <div className="flex flex-col">
                            {loading ? (
                                <NotificationSkeleton />
                            ) : user?.role === 'guest' ? (
                                <div className="flex flex-col items-center justify-center py-20 gap-3 border-2 border-dashed border-gray-100 rounded-2xl">
                                    <div className="w-16 h-16 bg-[#F3E8FF] rounded-full flex items-center justify-center mb-2 border-4 border-[#F3E8FF]">
                                        <Lock className="w-8 h-8 text-[#B666E7]" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900">Feature Locked</h3>
                                    <p className="text-gray-500 font-medium text-center max-w-sm">
                                        You are currently browsing as a guest. Please create an account or sign in to unlock notifications.
                                    </p>
                                    <button
                                        onClick={() => navigate('/login')}
                                        className="mt-4 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#3758EE] to-[#B666E7] text-white font-bold text-sm shadow-lg shadow-purple-500/20 hover:opacity-90 active:scale-95 transition-all"
                                    >
                                        Sign In / Create Account
                                    </button>
                                </div>
                            ) : notifications.length > 0 ? (
                                (() => {
                                    const { today, yesterday, earlier } = groupNotificationsByDate(notifications);
                                    return (
                                        <div className="flex flex-col gap-4 sm:gap-6">
                                            {today.length > 0 && (
                                                <div className="flex flex-col">
                                                    <h3 className="text-[11px] sm:text-xs md:text-sm font-bold text-gray-400 uppercase tracking-wider mb-1.5 sm:mb-2 px-1">
                                                        {t('today', 'Today')}
                                                    </h3>
                                                    {today.map((notification) => (
                                                        <Notification
                                                            key={notification.id}
                                                            isUnread={notification.isUnread}
                                                            title={notification.title}
                                                            message={translateMessage(notification.message)}
                                                            time={notification.time}
                                                            onClick={() => handleNotificationClick(notification)}
                                                            className={notification.title !== "Welcome Aboard" && notification.link ? "cursor-pointer" : ""}
                                                        />
                                                    ))}
                                                </div>
                                            )}

                                            {yesterday.length > 0 && (
                                                <div className="flex flex-col">
                                                    <h3 className="text-[11px] sm:text-xs md:text-sm font-bold text-gray-400 uppercase tracking-wider mb-1.5 sm:mb-2 px-1">
                                                        {t('yesterday', 'Yesterday')}
                                                    </h3>
                                                    {yesterday.map((notification) => (
                                                        <Notification
                                                            key={notification.id}
                                                            isUnread={notification.isUnread}
                                                            title={notification.title}
                                                            message={translateMessage(notification.message)}
                                                            time={notification.time}
                                                            onClick={() => handleNotificationClick(notification)}
                                                            className={notification.title !== "Welcome Aboard" && notification.link ? "cursor-pointer" : ""}
                                                        />
                                                    ))}
                                                </div>
                                            )}

                                            {earlier.length > 0 && (
                                                <div className="flex flex-col">
                                                    <h3 className="text-[11px] sm:text-xs md:text-sm font-bold text-gray-400 uppercase tracking-wider mb-1.5 sm:mb-2 px-1">
                                                        {t('earlier', 'Earlier')}
                                                    </h3>
                                                    {earlier.map((notification) => (
                                                        <Notification
                                                            key={notification.id}
                                                            isUnread={notification.isUnread}
                                                            title={notification.title}
                                                            message={translateMessage(notification.message)}
                                                            time={notification.time}
                                                            onClick={() => handleNotificationClick(notification)}
                                                            className={notification.title !== "Welcome Aboard" && notification.link ? "cursor-pointer" : ""}
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()
                            ) : (
                                <div className="flex flex-col items-center justify-center py-20 gap-3 border-2 border-dashed border-gray-100 rounded-2xl">
                                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center">
                                        <BellOff className="w-8 h-8 text-gray-300" />
                                    </div>
                                    <p className="text-gray-400 font-medium">{t('no_notifications', 'No notifications yet')}</p>
                                </div>
                            )}
                        </div>
                    </main>
                </div>
            </div>

            {/* Inlining the style is fine, but ensure it's not conflicting with Tailwind */}
            <style dangerouslySetInnerHTML={{
                __html: `
                .no-scrollbar::-webkit-scrollbar { display: none; }
                .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
            `}} />
        </div>
    );
};

export default NotificationPage;
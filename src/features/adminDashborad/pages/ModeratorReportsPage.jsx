import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import Sidebar from '@/components/layouts/SideBar';
import Navbar from '@/components/layouts/NavBar';
import GradiantButton from '@/components/ui/buttons/GradiantButton';
import { CustomPagination } from '@/components/ui/Pagination';
import { Search, Calendar as CalendarIcon, MoreVertical, X, ChevronDown, Loader } from 'lucide-react';
import { BiFilterAlt } from 'react-icons/bi';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import HoursSpentCard from '@/components/shared/HoursSpentCard';
import MetricCard from '@/components/shared/MetricCard';
import OverviewCard from '@/components/shared/OverviewCard';
import PerformanceCard from '@/components/shared/PerformanceCard';
import axiosInstance from '@/api/axiosInstance';

import { useAuth } from '@/context/AuthContext';

const ModeratorReportsPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
    const [loading, setLoading] = useState(false);

    // API Data State
    const [moderators, setModerators] = useState([]);
    const [totalModerators, setTotalModerators] = useState({ count: 0, trend: '+2.7%' });
    const [overview, setOverview] = useState({ successRate: '0%', inProgress: '0', activeStatus: 'Active' });
    const [performance, setPerformance] = useState({ percentage: 0, trendingUp: 0 });
    const [pagination, setPagination] = useState({ page: 1, limit: 5, total: 0, totalPages: 0 });

    // Filter State (unified across top and table)
    const [filterStatus, setFilterStatus] = useState('');
    const [filterFrom, setFilterFrom] = useState('');
    const [filterTo, setFilterTo] = useState('');

    // Table Filter State
    const [tableSearch, setTableSearch] = useState('');
    const [tableSearchType, setTableSearchType] = useState('NAME');
    const [isTableFilterOpen, setIsTableFilterOpen] = useState(false);

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    // Session Activity Data (Line Chart)
    const [sessionData, setSessionData] = useState([
        { day: 'Mon', value: 0 },
        { day: 'Tue', value: 0 },
        { day: 'Wed', value: 0 },
        { day: 'Thu', value: 0 },
        { day: 'Fri', value: 0 },
        { day: 'Sat', value: 0 },
        { day: 'Sun', value: 0 },
    ]);

    // Fetch report data from API
    const fetchReport = useCallback(async (page = 1, customParams = {}) => {
        setLoading(true);
        try {
            const currentStatus = customParams.status !== undefined ? customParams.status : filterStatus;
            const currentFrom = customParams.from !== undefined ? customParams.from : filterFrom;
            const currentTo = customParams.to !== undefined ? customParams.to : filterTo;
            const currentSearch = customParams.search !== undefined ? customParams.search : tableSearch;
            const currentSearchType = customParams.searchType !== undefined ? customParams.searchType : tableSearchType;

            const params = new URLSearchParams();
            params.append('page', page);
            params.append('limit', 5);

            if (user?.role === 'moderator' && user?.gender) {
                params.append('gender', user.gender);
            }

            if (currentStatus) params.append('status', currentStatus);
            if (currentFrom) params.append('from', currentFrom);
            if (currentTo) params.append('to', currentTo);
            if (currentSearch && currentSearch.trim()) {
                params.append('search', currentSearch.trim());
                params.append('searchType', currentSearchType);
            }

            const res = await axiosInstance.get(`/admin/reports/moderators?${params.toString()}`);
            const data = res.data.data;

            setModerators(data.moderatorsList || []);
            setTotalModerators(data.totalModerators || { count: 0, trend: '+2.7%' });
            setOverview(data.overview || { successRate: '0%', inProgress: '0', activeStatus: 'Active' });
            setPerformance(data.overallPerformance || { percentage: 0, trendingUp: 0 });
            setPagination(data.pagination || { page: 1, limit: 5, total: 0, totalPages: 0 });
            if (data.sessionActivity) {
                setSessionData(data.sessionActivity);
            }
        } catch (err) {
            console.error('Failed to fetch moderators report:', err);
        } finally {
            setLoading(false);
        }
    }, [filterStatus, filterFrom, filterTo, tableSearch, tableSearchType, user]);

    // Initial mount and real-time search effect
    const isFirstMount = useRef(true);
    useEffect(() => {
        if (isFirstMount.current) {
            isFirstMount.current = false;
            fetchReport(1);
            return;
        }
        const timer = setTimeout(() => {
            fetchReport(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [fetchReport, tableSearch, tableSearchType]);

    const handleStatusChange = (val) => {
        setFilterStatus(val);
        fetchReport(1, { status: val });
    };

    const handleFromChange = (val) => {
        setFilterFrom(val);
        fetchReport(1, { from: val });
    };

    const handleToChange = (val) => {
        setFilterTo(val);
        fetchReport(1, { to: val });
    };

    // Top filter handlers
    const handleTopSearch = () => {
        setIsFilterDropdownOpen(false);
        fetchReport(1, {
            status: filterStatus,
            from: filterFrom,
            to: filterTo,
            search: tableSearch,
            searchType: tableSearchType
        });
    };

    const handleTopClear = () => {
        setFilterStatus('');
        setFilterFrom('');
        setFilterTo('');
        setTableSearch('');
        setIsFilterDropdownOpen(false);
        setIsTableFilterOpen(false);
        fetchReport(1, { status: '', from: '', to: '', search: '' });
    };

    // Table filter handlers
    const handleTableSearch = () => fetchReport(1);
    const handleTableClear = () => {
        handleTopClear();
    };

    // Client-side filtering memo
    const filteredModerators = useMemo(() => {
        return (moderators || []).filter(mod => {
            // 1. Status Filter: strictly match Active vs Inactive
            if (filterStatus === 'active' && (mod.status || '').toLowerCase() !== 'active') {
                return false;
            }
            if (filterStatus === 'inactive' && (mod.status || '').toLowerCase() === 'active') {
                return false;
            }

            // 2. Date Filter
            if (filterFrom || filterTo) {
                const dateVal = mod.lastLogin || mod.joiningDate;
                if (!dateVal) return false;
                const d = new Date(dateVal);
                if (isNaN(d.getTime())) return false;
                const modDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                if (filterFrom && modDateStr < filterFrom) return false;
                if (filterTo && modDateStr > filterTo) return false;
            }

            // 3. Search Filter
            if (tableSearch && tableSearch.trim()) {
                const q = tableSearch.trim().toLowerCase();
                if (tableSearchType === 'NAME') {
                    const name = (mod.name || '').toLowerCase();
                    const qWords = q.split(/\s+/).filter(Boolean);
                    const matches = qWords.every(word => name.includes(word));
                    if (!matches) return false;
                } else if (tableSearchType === 'EMAIL') {
                    const email = (mod.email || '').toLowerCase();
                    if (!email.includes(q)) return false;
                } else if (tableSearchType === 'PHONE') {
                    const phone = (mod.phone || '').replace(/\D/g, '');
                    const qPhone = q.replace(/\D/g, '');
                    if (qPhone && !phone.includes(qPhone)) return false;
                }
            }

            return true;
        });
    }, [moderators, filterStatus, filterFrom, filterTo, tableSearch, tableSearchType]);

    // Pagination
    const goToPage = (page) => {
        if (page >= 1 && page <= pagination.totalPages) fetchReport(page);
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        const d = new Date(dateStr);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${String(d.getDate()).padStart(2, '0')}-${months[d.getMonth()]}-${d.getFullYear()}`;
    };

    return (
        <div className="h-screen w-screen flex items-center justify-center font-sans">
            <div className="relative w-full max-w-[1920px] max-h-[1680px] mx-auto flex flex-col bg-[#F8F9FA] h-screen overflow-hidden gap-2 sm:gap-4">
                <Navbar onMenuClick={toggleSidebar} />

                <div className='flex flex-col lg:flex-row px-2 sm:px-4 gap-3 sm:gap-4 flex-1 overflow-hidden relative min-h-0 pb-2 sm:pb-4'>

                    {isSidebarOpen && (
                        <div
                            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-30 lg:hidden"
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
                    `} />

                    <main className="flex-1 min-w-0 overflow-y-auto no-scrollbar pb-6 sm:pb-10 min-h-0">
                        <div className="py-2 sm:py-4 px-1 sm:px-2">
                            {/* Header */}
                            <div className="mb-4 sm:mb-6">
                                <h2 className="text-[18px] sm:text-[22px] md:text-[24px] font-bold text-gray-900 mb-0.5 sm:mb-1">{t("moderators_reports", "Moderators Reports")}</h2>
                                <p className="text-gray-500 text-xs sm:text-sm md:text-[16px]">{t("manage_moderators_reports", "Manage All Your Moderators Reports")}</p>
                            </div>

                            {/* Top Filters */}
                            <div className="flex flex-wrap items-end justify-between xl:justify-start gap-2.5 sm:gap-4 mb-4 sm:mb-6 relative w-full">
                                <div className="hidden xl:flex flex-wrap gap-3 2xl:gap-4 items-end flex-1 w-full">
                                    <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
                                        <span className="text-xs font-bold text-gray-400 uppercase">{t("status_upper", "STATUS")}</span>
                                        <select value={filterStatus} onChange={(e) => handleStatusChange(e.target.value)} className="w-full h-[42px] pl-3.5 pr-8 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500 transition-colors cursor-pointer">
                                            <option value="">{t("all_moderators_filter", "All Moderators")}</option>
                                            <option value="active">{t("active_moderators", "Active Moderators")}</option>
                                            <option value="inactive">{t("inactive_moderators", "Inactive Moderators")}</option>
                                        </select>
                                    </div>
                                    <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
                                        <span className="text-xs font-bold text-gray-400 uppercase">{t("from_upper", "FROM")}</span>
                                        <div className="relative w-full">
                                            <input type="date" value={filterFrom} onChange={(e) => handleFromChange(e.target.value)} className="w-full h-[42px] pl-3.5 pr-10 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500 transition-colors" />
                                            <CalendarIcon className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
                                        <span className="text-xs font-bold text-gray-400 uppercase">{t("to_upper", "TO")}</span>
                                        <div className="relative w-full">
                                            <input type="date" value={filterTo} onChange={(e) => handleToChange(e.target.value)} className="w-full h-[42px] pl-3.5 pr-10 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500 transition-colors" />
                                            <CalendarIcon className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between xl:justify-start gap-2 w-full xl:w-auto">
                                    <div className="flex gap-2 flex-1 sm:flex-initial">
                                        <GradiantButton className="h-[38px] sm:h-[42px] px-3.5 sm:px-6 rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center flex-1 sm:flex-initial" onClick={handleTopSearch}>
                                            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 shrink-0" />
                                            <span>Search</span>
                                        </GradiantButton>
                                        <button className="h-[38px] sm:h-[42px] px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-medium text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 flex items-center justify-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap flex-1 sm:flex-initial" onClick={handleTopClear}>
                                            <BiFilterAlt className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                            <span>Clear Filter</span>
                                        </button>
                                    </div>

                                    <button type="button" onClick={() => setIsFilterDropdownOpen(!isFilterDropdownOpen)} className="xl:hidden h-[38px] w-[38px] sm:h-[42px] sm:w-[42px] shrink-0 flex items-center justify-center border border-gray-200 rounded-lg bg-white hover:bg-gray-50 transition-colors">
                                        <MoreVertical className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600" />
                                    </button>
                                </div>

                                {isFilterDropdownOpen && (
                                    <>
                                        <div className="fixed inset-0 z-40" onClick={() => setIsFilterDropdownOpen(false)} />
                                        <div className="xl:hidden absolute top-full right-0 mt-2 w-[calc(100vw-2rem)] max-w-[280px] max-h-[80vh] overflow-y-auto p-3.5 sm:p-4 bg-white border border-gray-200 rounded-xl shadow-xl z-50 flex flex-col gap-3 sm:gap-4">
                                            <div className="flex flex-col gap-1 w-full">
                                                <span className="text-xs font-bold text-gray-400 uppercase">{t("status_upper", "STATUS")}</span>
                                                <select value={filterStatus} onChange={(e) => handleStatusChange(e.target.value)} className="w-full pl-3.5 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500 transition-colors cursor-pointer">
                                                    <option value="">{t("all_moderators_filter", "All Moderators")}</option>
                                                    <option value="active">{t("active_moderators", "Active Moderators")}</option>
                                                    <option value="inactive">{t("inactive_moderators", "Inactive Moderators")}</option>
                                                </select>
                                            </div>
                                            <div className="flex flex-col gap-1 w-full">
                                                <span className="text-xs font-bold text-gray-400 uppercase">{t("from_upper", "FROM")}</span>
                                                <div className="relative">
                                                    <input type="date" value={filterFrom} onChange={(e) => handleFromChange(e.target.value)} className="w-full pl-3.5 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500 transition-colors" />
                                                    <CalendarIcon className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                                </div>
                                            </div>
                                            <div className="flex flex-col gap-1 w-full">
                                                <span className="text-xs font-bold text-gray-400 uppercase">{t("to_upper", "TO")}</span>
                                                <div className="relative">
                                                    <input type="date" value={filterTo} onChange={(e) => handleToChange(e.target.value)} className="w-full pl-3.5 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-none focus:border-blue-500 transition-colors" />
                                                    <CalendarIcon className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Stats & Charts Row 1 */}
                            <div className="flex flex-col xl:flex-row gap-3.5 sm:gap-5 xl:gap-6 w-full pb-4">
                                <div className="w-full flex flex-col gap-3.5 sm:gap-5 xl:gap-6 justify-between flex-1 min-w-0">
                                    <div className="w-full">
                                        <MetricCard
                                            title={t("total_moderator", "Total Moderator")}
                                            value={String(totalModerators.count)}
                                            trendValue={totalModerators.trend?.replace('+', '') || "2.7%"}
                                            trendLabel={t("improvement_from_last_week", "Improvement From last Week")}
                                            className="w-full min-h-[116px] sm:h-[140px] h-auto p-3 sm:p-4 gap-2 sm:gap-4"
                                        />
                                    </div>
                                    <div className="w-full">
                                        <OverviewCard
                                            className="w-full max-w-full shadow-sm"
                                            statsOverride={{
                                                col1: { value: overview.successRate, label: t("success_rate", "Success Rate"), color: "#22C55E" },
                                                col2: { value: overview.inProgress, label: t("in_progress", "In-progress"), color: "#3758EE" },
                                                col3: { value: overview.activeStatus, label: t("status", "Status"), color: "#A855F7" },
                                            }}
                                        />
                                    </div>
                                </div>
                                <PerformanceCard
                                    className="shadow-sm w-full xl:w-[40%] 2xl:w-[35%] min-w-0 p-4 sm:p-5 xl:p-6"
                                    name={t("overall_performance", "Overall Performance")}
                                    percentageOverride={performance.percentage}
                                    trendOverride={performance.trendingUp}
                                />
                            </div>

                            {/* Charts Row 2 */}
                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 sm:gap-5 xl:gap-6 mb-5 sm:mb-8 w-full">
                                <div className="bg-white p-3.5 sm:p-5 xl:p-6 rounded-xl sm:rounded-2xl xl:rounded-[24px] shadow-sm border border-gray-100 min-h-[260px] sm:min-h-[320px] xl:min-h-[350px] min-w-0 flex flex-col">
                                    <h3 className="text-base sm:text-lg text-gray-900 font-semibold sm:font-medium mb-3 sm:mb-6">{t("session_activity", "Session Activity")}</h3>
                                    <div className="h-[200px] sm:h-[230px] xl:h-[250px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <LineChart data={sessionData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                                <CartesianGrid strokeDasharray="3 3" vertical={true} horizontal={true} stroke="#E5E7EB" />
                                                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} dy={10} />
                                                <YAxis width={36} axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} />
                                                <Tooltip />
                                                <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: "#3b82f6", strokeWidth: 2, stroke: "#fff" }} />
                                            </LineChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                                <HoursSpentCard name={t("moderator_performance", "Moderator Performance")} />
                            </div>

                            {/* Moderators List Table */}
                            <div className="bg-white rounded-xl sm:rounded-2xl xl:rounded-[24px] p-3 sm:p-5 xl:p-6 shadow-sm border border-gray-100 mb-6 sm:mb-8 flex flex-col flex-1 min-h-[450px] sm:min-h-[550px]">
                                <div className="mb-3 sm:mb-5 xl:mb-6">
                                    <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-1">{t("moderators_list", "Moderators List")}</h3>
                                </div>

                                {/* Filters - Desktop */}
                                <div className="hidden xl:flex flex-row items-end gap-3 2xl:gap-4 mb-6">
                                    <div className='flex-1 flex gap-1.5 flex-col min-w-0'>
                                        <p className="text-xs text-gray-400 font-medium tracking-wide">{t("advanced_search", "ADVANCED SEARCH")}</p>
                                        <div className="h-[42px] flex relative bg-gray-50 border border-gray-200 rounded-xl transition-all duration-200 group focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                            <input
                                                type="text"
                                                placeholder={tableSearchType === "NAME" ? t("search_by_name", "Search by name") : tableSearchType === "EMAIL" ? t("search_by_email", "Search by email") : t("search_by_phone", "Search by phone")}
                                                className="w-full min-w-0 pl-9 pr-2 bg-transparent text-sm focus:outline-none"
                                                value={tableSearch}
                                                onChange={(e) => setTableSearch(e.target.value)}
                                                onKeyDown={(e) => e.key === 'Enter' && handleTableSearch()}
                                            />
                                            <div className="flex items-center p-1 gap-1.5 border-l border-gray-200 shrink-0">
                                                <button
                                                    onClick={() => {
                                                        if (tableSearchType !== 'PHONE') {
                                                            setTableSearchType('PHONE');
                                                            setTableSearch('');
                                                        } else if (tableSearch.trim()) {
                                                            handleTableSearch();
                                                        }
                                                    }}
                                                    className={`px-3 py-1.5 text-[10px] whitespace-nowrap font-bold rounded-lg transition-all duration-200 ${tableSearchType === 'PHONE' ? 'bg-gradient-to-r from-[#4E60FF] to-[#A269FF] text-white shadow-md' : 'bg-[#D6D9FF] text-white hover:bg-[#A8B1FF]'}`}
                                                >
                                                    PHONE#
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (tableSearchType !== 'NAME') {
                                                            setTableSearchType('NAME');
                                                            setTableSearch('');
                                                        } else if (tableSearch.trim()) {
                                                            handleTableSearch();
                                                        }
                                                    }}
                                                    className={`px-3 py-1.5 text-[10px] whitespace-nowrap font-bold rounded-lg transition-all duration-200 ${tableSearchType === 'NAME' ? 'bg-gradient-to-r from-[#4E60FF] to-[#A269FF] text-white shadow-md' : 'bg-[#D6D9FF] text-white hover:bg-[#A8B1FF]'}`}
                                                >
                                                    NAME
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (tableSearchType !== 'EMAIL') {
                                                            setTableSearchType('EMAIL');
                                                            setTableSearch('');
                                                        } else if (tableSearch.trim()) {
                                                            handleTableSearch();
                                                        }
                                                    }}
                                                    className={`px-3 py-1.5 text-[10px] whitespace-nowrap font-bold rounded-lg transition-all duration-200 ${tableSearchType === 'EMAIL' ? 'bg-gradient-to-r from-[#4E60FF] to-[#A269FF] text-white shadow-md' : 'bg-[#D6D9FF] text-white hover:bg-[#A8B1FF]'}`}
                                                >
                                                    EMAIL
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <span className="text-xs font-bold text-gray-400 uppercase">{t("from", "From")}</span>
                                        <input
                                            type="date"
                                            className="h-[42px] px-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-600 focus:outline-none"
                                            value={filterFrom}
                                            onChange={(e) => handleFromChange(e.target.value)}
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <span className="text-xs font-bold text-gray-400 uppercase">{t("to", "To")}</span>
                                        <input
                                            type="date"
                                            className="h-[42px] px-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-600 focus:outline-none"
                                            value={filterTo}
                                            onChange={(e) => handleToChange(e.target.value)}
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <span className="text-xs font-bold text-gray-400 uppercase">{t("status", "Status")}</span>
                                        <div className="relative">
                                            <select
                                                value={filterStatus}
                                                onChange={(e) => handleStatusChange(e.target.value)}
                                                className="h-[42px] w-full pl-3.5 pr-9 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-600 focus:outline-none appearance-none cursor-pointer"
                                            >
                                                <option value="">{t("select", "Select")}</option>
                                                <option value="active">{t("active", "Active")}</option>
                                                <option value="inactive">{t("inactive", "Inactive")}</option>
                                            </select>
                                            <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                        </div>
                                    </div>

                                    <button
                                        onClick={handleTableClear}
                                        className="flex items-center gap-2 px-4 h-[42px] bg-gray-200 text-gray-600 font-bold text-sm rounded-xl hover:bg-gray-300 transition-colors whitespace-nowrap"
                                    >
                                        <BiFilterAlt className="w-4 h-4" />
                                        {t("clear", "Clear")}
                                    </button>
                                </div>

                                {/* Filters - Responsive (Mobile Only) */}
                                <div className="flex xl:hidden flex-col gap-3 sm:gap-5 mb-5 sm:mb-7 relative">
                                    <div className='flex flex-col gap-2.5 sm:gap-3.5'>
                                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">{t("advanced_search", "ADVANCED SEARCH")}</p>
                                        <div className="flex items-center justify-end gap-2.5 sm:gap-3">
                                            <button
                                                onClick={handleTableClear}
                                                className="flex-1 h-10 sm:h-11 flex items-center justify-center gap-2 px-3 sm:px-4 bg-white border border-gray-200 text-gray-600 font-bold text-xs sm:text-sm rounded-xl shadow-sm hover:bg-gray-50 transition-colors"
                                            >
                                                <BiFilterAlt className="w-4 h-4" />
                                                {t("clear_filter", "Clear Filter")}
                                            </button>
                                            <div className="relative">
                                                <button
                                                    onClick={() => setIsTableFilterOpen(!isTableFilterOpen)}
                                                    className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl border border-gray-200 transition-all ${isTableFilterOpen ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-400'}`}
                                                >
                                                    {isTableFilterOpen ? <X size={18} /> : <MoreVertical size={18} />}
                                                </button>

                                                {isTableFilterOpen && (
                                                    <>
                                                        <div
                                                            className="fixed inset-0 z-40"
                                                            onClick={() => setIsTableFilterOpen(false)}
                                                        />
                                                        <div className="absolute right-0 top-full mt-2 w-[calc(100vw-3rem)] max-w-[280px] max-h-[75vh] overflow-y-auto bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-gray-100 p-4 sm:p-5 z-[50]">
                                                            <div className="space-y-4">
                                                                <div>
                                                                    <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{t("status", "Status")}</label>
                                                                    <div className="relative">
                                                                        <select
                                                                            value={filterStatus}
                                                                            onChange={(e) => handleStatusChange(e.target.value)}
                                                                            className="w-full pl-3.5 pr-9 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none appearance-none cursor-pointer font-medium"
                                                                        >
                                                                            <option value="">{t("select", "Select")}</option>
                                                                            <option value="active">{t("active", "Active")}</option>
                                                                            <option value="inactive">{t("inactive", "Inactive")}</option>
                                                                        </select>
                                                                        <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{t("from", "From")}</label>
                                                                    <input
                                                                        type="date"
                                                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none font-medium"
                                                                        value={filterFrom}
                                                                        onChange={(e) => handleFromChange(e.target.value)}
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{t("to", "To")}</label>
                                                                    <input
                                                                        type="date"
                                                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none font-medium"
                                                                        value={filterTo}
                                                                        onChange={(e) => handleToChange(e.target.value)}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Advanced Search Segment UI as per request */}
                                    <div className='flex flex-col gap-3'>
                                        <div className="flex flex-col bg-white border border-[#4E60FF] rounded-xl transition-all duration-200 shadow-sm overflow-hidden">
                                            <div className="flex items-center px-3 sm:px-4 py-2 sm:py-2.5 border-b border-gray-100">
                                                <Search className="text-gray-400 w-4 h-4 sm:w-5 sm:h-5 mr-2.5 sm:mr-3 shrink-0" />
                                                <input
                                                    type="text"
                                                    placeholder={tableSearchType === "NAME" ? t("search_by_name", "Search by name") : tableSearchType === "EMAIL" ? t("search_by_email", "Search by email") : t("search_by_phone", "Search by phone")}
                                                    className="w-full min-w-0 bg-transparent text-sm sm:text-[15px] font-medium text-gray-700 focus:outline-none placeholder:text-gray-300"
                                                    value={tableSearch}
                                                    onChange={(e) => setTableSearch(e.target.value)}
                                                    onKeyDown={(e) => e.key === 'Enter' && handleTableSearch()}
                                                />
                                            </div>
                                            <div className="flex items-center p-1.5 sm:p-2 gap-1.5 sm:gap-2 bg-[#F8FAFF]">
                                                <button
                                                    onClick={() => {
                                                        if (tableSearchType !== 'PHONE') {
                                                            setTableSearchType('PHONE');
                                                            setTableSearch('');
                                                        } else if (tableSearch.trim()) {
                                                            handleTableSearch();
                                                        }
                                                    }}
                                                    className={`flex-1 py-2 sm:py-2.5 text-[10px] sm:text-[11px] font-bold rounded-lg transition-all duration-200 ${tableSearchType === 'PHONE' ? 'bg-[#4E60FF] text-white shadow-lg shadow-blue-500/20' : 'bg-[#D6D9FF] text-white'}`}
                                                >
                                                    PHONE#
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (tableSearchType !== 'NAME') {
                                                            setTableSearchType('NAME');
                                                            setTableSearch('');
                                                        } else if (tableSearch.trim()) {
                                                            handleTableSearch();
                                                        }
                                                    }}
                                                    className={`flex-1 py-2 sm:py-2.5 text-[10px] sm:text-[11px] font-bold rounded-lg transition-all duration-200 ${tableSearchType === 'NAME' ? 'bg-[#4E60FF] text-white shadow-lg shadow-blue-500/20' : 'bg-[#D6D9FF] text-white'}`}
                                                >
                                                    NAME
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (tableSearchType !== 'EMAIL') {
                                                            setTableSearchType('EMAIL');
                                                            setTableSearch('');
                                                        } else if (tableSearch.trim()) {
                                                            handleTableSearch();
                                                        }
                                                    }}
                                                    className={`flex-1 py-2 sm:py-2.5 text-[10px] sm:text-[11px] font-bold rounded-lg transition-all duration-200 ${tableSearchType === 'EMAIL' ? 'bg-[#4E60FF] text-white shadow-lg shadow-blue-500/20' : 'bg-[#D6D9FF] text-white'}`}
                                                >
                                                    EMAIL
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="flex items-center justify-center py-16 sm:py-24">
                                        <Loader className="w-8 h-8 sm:w-10 sm:h-10 text-[#3758EE] animate-spin" />
                                    </div>
                                ) : filteredModerators.length === 0 ? (
                                    <div className="flex items-center justify-center py-12 sm:py-16">
                                        <span className="text-gray-400 text-sm">{t("no_moderators_found", "No moderators found")}</span>
                                    </div>
                                ) : (
                                    <>
                                        <div className="overflow-x-auto custom-scrollbar-thin flex-1 mb-3 sm:mb-4">
                                            <table className="w-full min-w-[680px] sm:min-w-[800px] xl:min-w-full">
                                                <thead>
                                                    <tr className="border-b border-gray-100">
                                                        <th className={`text-left font-bold text-xs sm:text-[13px] text-gray-800 pb-2.5 sm:pb-3 xl:pb-4 pl-3 sm:pl-4 pr-2 sm:pr-3 whitespace-nowrap ${user?.role === 'management' ? 'w-[18%]' : 'w-[15%]'}`}>{t("name", "Name")}</th>
                                                        <th className={`text-left font-bold text-xs sm:text-[13px] text-gray-800 pb-2.5 sm:pb-3 xl:pb-4 px-2 sm:px-3 whitespace-nowrap ${user?.role === 'management' ? 'w-[22%]' : 'w-[20%]'}`}>{t("contact", "Contact")}</th>
                                                        <th className={`text-center font-bold text-xs sm:text-[13px] text-gray-800 pb-2.5 sm:pb-3 xl:pb-4 px-2 sm:px-3 whitespace-nowrap ${user?.role === 'management' ? 'w-[18%]' : 'w-[15%]'}`}>{t("manage_batchs", "Manage Batch's")}</th>
                                                        <th className={`text-center font-bold text-xs sm:text-[13px] text-gray-800 pb-2.5 sm:pb-3 xl:pb-4 px-2 sm:px-3 whitespace-nowrap ${user?.role === 'management' ? 'w-[14%]' : 'w-[10%]'}`}>{t("progress", "Progress")}</th>
                                                        <th className={`text-center font-bold text-xs sm:text-[13px] text-gray-800 pb-2.5 sm:pb-3 xl:pb-4 px-2 sm:px-3 whitespace-nowrap ${user?.role === 'management' ? 'w-[14%]' : 'w-[12%]'}`}>{t("last_login", "Last Login")}</th>
                                                        <th className={`text-center font-bold text-xs sm:text-[13px] text-gray-800 pb-2.5 sm:pb-3 xl:pb-4 px-2 sm:px-3 whitespace-nowrap ${user?.role === 'management' ? 'w-[14%]' : 'w-[10%]'}`}>{t("status", "Status")}</th>
                                                        {user?.role !== 'management' && (
                                                            <th className="text-center font-bold text-xs sm:text-[13px] text-gray-800 pb-2.5 sm:pb-3 xl:pb-4 px-2 sm:px-3 whitespace-nowrap w-[13%]">{t("action", "Action")}</th>
                                                        )}
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-50">
                                                    {filteredModerators.map((moderator) => (
                                                        <tr key={moderator.id} className="hover:bg-gray-50/50 transition-colors">
                                                            <td className="py-2 sm:py-3 xl:py-4 pl-3 sm:pl-4 pr-2 sm:pr-3">
                                                                <span className="text-xs sm:text-[13px] xl:text-[14px] font-medium text-gray-700 block max-w-[140px] sm:max-w-[180px] truncate">{t(moderator.name?.trim(), moderator.name)}</span>
                                                            </td>
                                                            <td className="py-2 sm:py-3 xl:py-4 px-2 sm:px-3">
                                                                <div className="flex flex-col">
                                                                    <span className="text-xs sm:text-[13px] text-gray-600 block max-w-[170px] sm:max-w-[210px] truncate">{moderator.email}</span>
                                                                    <span className="text-[11px] sm:text-[13px] text-gray-500 whitespace-nowrap">{moderator.phone}</span>
                                                                </div>
                                                            </td>
                                                            <td className="py-2 sm:py-3 xl:py-4 px-2 sm:px-3 text-center">
                                                                <div className="flex flex-col gap-0.5 sm:gap-1 items-center">
                                                                    {(moderator.batches || []).slice(0, 3).map((batch, idx) => (
                                                                        <span key={idx} className="text-[11px] sm:text-[12px] text-blue-500 underline cursor-pointer hover:text-blue-700 truncate max-w-[140px]">
                                                                            {t(batch?.trim(), batch)}
                                                                        </span>
                                                                    ))}
                                                                    {moderator.batches?.length > 3 && (
                                                                        <span className="text-[10px] sm:text-[11px] text-gray-400 font-medium mt-0.5">
                                                                            + {moderator.batches.length - 3} {t("more", "more")}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="py-2 sm:py-3 xl:py-4 px-2 sm:px-3 text-center">
                                                                <span className="text-xs sm:text-[13px] xl:text-[14px] font-medium text-gray-700 whitespace-nowrap">{moderator.progress}</span>
                                                            </td>
                                                            <td className="py-2 sm:py-3 xl:py-4 px-2 sm:px-3 text-center">
                                                                <span className="text-xs sm:text-[13px] xl:text-[14px] font-medium text-gray-700 whitespace-nowrap">{formatDate(moderator.lastLogin)}</span>
                                                            </td>
                                                            <td className="py-2 sm:py-3 xl:py-4 px-2 sm:px-3 text-center">
                                                                <span className={`text-xs sm:text-[13px] px-2 py-0.5 sm:py-1 rounded-full whitespace-nowrap ${moderator.status === 'Active' ? 'text-[#00C896]' : 'text-red-500'}`}>
                                                                    {t(moderator.status?.trim().toLowerCase(), moderator.status)}
                                                                </span>
                                                            </td>
                                                            {user?.role !== 'management' && (
                                                                <td className="py-2 sm:py-3 xl:py-4 px-2 sm:px-3">
                                                                    <div className="flex justify-center items-center w-full">
                                                                        <GradiantButton className="text-[11px] sm:text-[12px] px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-lg shadow-none font-medium bg-[#6366F1] mx-auto w-max whitespace-nowrap" onClick={() => navigate(`/moderator-details/${moderator.id}`)}>
                                                                            {t("view_profile", "View Profile")}
                                                                        </GradiantButton>
                                                                    </div>
                                                                </td>
                                                            )}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                        {/* Pagination */}
                                        {pagination.totalPages > 1 && (
                                            <div className="flex justify-center sm:justify-end items-center mt-auto pt-2">
                                                <CustomPagination
                                                    currentPage={pagination.page}
                                                    totalPages={pagination.totalPages}
                                                    onPageChange={goToPage}
                                                />
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </main>

                    <style dangerouslySetInnerHTML={{
                        __html: `
                        .no-scrollbar::-webkit-scrollbar { display: none; }
                        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
                    `}} />
                </div>
            </div >
        </div >
    );
};

export default ModeratorReportsPage;

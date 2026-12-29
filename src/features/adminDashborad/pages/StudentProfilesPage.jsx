import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Sidebar from '@/components/layouts/SideBar';
import Navbar from '@/components/layouts/NavBar';
import GradiantButton from '@/components/ui/buttons/GradiantButton';
import PhoneInput from '@/components/ui/inputs/PhoneInput';
import StatsCard from '../components/StatsCard';
import ChartStatsCard from '../components/ChartStatsCard';
import { Search, Plus, ChevronDown, MoreVertical, X, Eye, EyeOff, Loader } from 'lucide-react';
import { BiFilterAlt } from 'react-icons/bi';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getStudentProfiles, adminCreateStudent } from '@/api/user';
import { checkUsername, checkEmail } from '@/api/auth';
import { useAuth } from '@/context/AuthContext';
import {
    PaginationItem,
    PaginationLink,
    CustomPagination
} from "@/components/ui/Pagination";
import { useUnsavedWarning } from '@/hooks/useUnsavedWarning';
import UnsavedChangesModal from '@/components/shared/UnsavedChangesModal';

const StudentProfilesPage = ({ genderFilter: propGenderFilter = "All" }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const genderFilter = (user?.role === 'moderator' && user?.gender) ? user.gender : propGenderFilter;
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const digestDate = user?.role === "admin" ? params.get("enrolled") : null;
    const cutoff = digestDate ? params.get("until") : null;
    const digestFrom = digestDate ? params.get("from") : null;
    const [searchType, setSearchType] = useState('NAME'); // 'NAME' or 'PHONE'
    const [students, setStudents] = useState([]);
    const [statsData, setStatsData] = useState({
        totalRegistered: 0,
        active: 0,
        inactive: 0,
        pending: 0
    });

    // Pagination & Loading
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    // Add Student Modal State
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [newStudent, setNewStudent] = useState({
        firstname: '',
        lastname: '',
        username: '',
        email: '',
        phone: '',
        password: '',
        gender: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [usernameError, setUsernameError] = useState('');
    const [emailError, setEmailError] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const resetStudentForm = () => {
        setNewStudent({
            firstname: '',
            lastname: '',
            username: '',
            email: '',
            phone: '',
            password: '',
            gender: ''
        });
        setFormError('');
        setPasswordError('');
        setUsernameError('');
        setEmailError('');
        setShowPassword(false);
        setIsAddModalOpen(false);
    };

    const isAddStudentDirty = isAddModalOpen && Boolean(
        newStudent.firstname?.trim() ||
        newStudent.lastname?.trim() ||
        newStudent.username?.trim() ||
        newStudent.email?.trim() ||
        newStudent.phone?.trim() ||
        newStudent.password?.trim() ||
        newStudent.gender?.trim()
    );
    const { showModal, handleLeave, handleStay, handleAttemptClose } = useUnsavedWarning(
        isAddStudentDirty,
        resetStudentForm,
        { isOpen: isAddModalOpen }
    );

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    const fetchStudentsData = async (pageToFetch = currentPage) => {
        try {
            setIsLoading(true);
            const res = await getStudentProfiles(pageToFetch, 10, searchText, statusFilter, genderFilter, fromDate, toDate, searchType, digestDate, cutoff, digestFrom);
            if (res?.data) {
                setStudents(res.data.students || []);
                setTotalPages(res.data.totalPages || 1);
                setStatsData(res.data.stats || {
                    totalRegistered: 0,
                    active: 0,
                    inactive: 0,
                    pending: 0
                });
            } else {
                setStudents([]);
            }
        } catch (error) {
            console.error("Failed to fetch students data:", error);
            setStudents([]);
        } finally {
            setIsLoading(false);
        }
    };

    const filteredStudents = useMemo(() => {
        if (!searchText || !searchText.trim()) return students;
        const cleanTerm = searchText.trim().toLowerCase();
        return (students || []).filter(student => {
            if (searchType === 'PHONE') {
                const cleanDigits = cleanTerm.replace(/\D/g, "");
                const phoneDigits = (student.phone || "").replace(/\D/g, "");
                return (student.phone || "").toLowerCase().includes(cleanTerm) || (cleanDigits && phoneDigits.includes(cleanDigits));
            } else if (searchType === 'EMAIL') {
                return (student.email || "").toLowerCase().includes(cleanTerm);
            } else {
                const name = (student.name || "").toLowerCase();
                const directMatch = name.includes(cleanTerm);
                const tokens = cleanTerm.split(/\s+/).filter(Boolean);
                const tokensMatch = tokens.length > 1 && tokens.every(t => name.includes(t));
                const emailMatch = (student.email || "").toLowerCase().includes(cleanTerm);
                const cleanDigits = cleanTerm.replace(/\D/g, "");
                const phoneDigits = (student.phone || "").replace(/\D/g, "");
                const phoneMatch = (student.phone || "").toLowerCase().includes(cleanTerm) || (cleanDigits && cleanDigits.length >= 3 && phoneDigits.includes(cleanDigits));
                return directMatch || tokensMatch || emailMatch || phoneMatch;
            }
        });
    }, [students, searchText, searchType]);

    useEffect(() => {
        setCurrentPage(1);
        setStatusFilter("");
        fetchStudentsData(1);
    }, [genderFilter, digestDate, cutoff, digestFrom]);

    useEffect(() => {
        fetchStudentsData(currentPage);
    }, [currentPage, statusFilter, fromDate, toDate]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (currentPage !== 1) {
                setCurrentPage(1);
            } else {
                fetchStudentsData(1);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [searchText, searchType]);

    useEffect(() => {
        if (!isAddModalOpen) return;
        if (!newStudent.username || newStudent.username.trim().length === 0) {
            setUsernameError('');
            return;
        }
        const delayDebounceFn = setTimeout(async () => {
            try {
                const res = await checkUsername(newStudent.username.trim());
                if (!res.data?.data?.available) {
                    setUsernameError('this username is already exist');
                } else {
                    setUsernameError('');
                }
            } catch (err) {
                console.error(err);
            }
        }, 300);

        return () => clearTimeout(delayDebounceFn);
    }, [newStudent.username, isAddModalOpen]);

    useEffect(() => {
        if (!isAddModalOpen) return;
        if (!newStudent.email || newStudent.email.trim().length === 0) {
            setEmailError('');
            return;
        }
        const delayDebounceFn = setTimeout(async () => {
            try {
                const res = await checkEmail(newStudent.email.trim());
                if (!res.data?.data?.available) {
                    setEmailError('this email is already exist');
                } else {
                    setEmailError('');
                }
            } catch (err) {
                console.error(err);
            }
        }, 300);

        return () => clearTimeout(delayDebounceFn);
    }, [newStudent.email, isAddModalOpen]);

    const handleSearchClick = () => {
        if (currentPage !== 1) {
            setCurrentPage(1);
        } else {
            fetchStudentsData(1);
        }
    };

    const handleSearchKeyDown = (e) => {
        if (e.key === 'Enter') {
            handleSearchClick();
        }
    };

    const handleSearchChange = (val) => {
        if (searchType === 'PHONE') {
            const numericValue = val.replace(/[^0-9+]/g, '');
            setSearchText(numericValue);
        } else {
            setSearchText(val);
        }
    };

    const handleAddStudent = async (e) => {
        e.preventDefault();
        setFormError('');
        setPasswordError('');

        if (newStudent.username) {
            if (newStudent.username.includes(' ')) {
                setUsernameError('Username cannot contain spaces.');
                return;
            }
            if (newStudent.username.length < 4) {
                setUsernameError('Username must be at least 4 characters long.');
                return;
            }
        }

        const rawDigits = (newStudent.phone || '').replace(/\D/g, '');
        if (!newStudent.phone || rawDigits.length < 10) {
            setFormError('Please enter a valid phone number.');
            return;
        }

        if (newStudent.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newStudent.email)) {
            setFormError('Please enter a valid email address.');
            return;
        }

        if (newStudent.password.length < 8) {
            setPasswordError('Password must be at least 8 characters long.');
            return;
        }
        if (!/[A-Z]/.test(newStudent.password)) {
            setPasswordError('Password must contain at least one uppercase letter.');
            return;
        }
        if (!/[!@#$%^&*(),.?":{}|<>]/.test(newStudent.password)) {
            setPasswordError('Password must contain at least one special symbol.');
            return;
        }

        if (usernameError || emailError) {
            return;
        }

        setIsSubmitting(true);
        try {
            await adminCreateStudent(newStudent);
            setIsAddModalOpen(false);
            setNewStudent({
                firstname: '',
                lastname: '',
                username: '',
                email: '',
                phone: '',
                password: '',
                gender: ''
            });
            setUsernameError('');
            setEmailError('');
            fetchStudentsData();
        } catch (err) {
            const errorMsg = err.response?.data?.message || 'Failed to add student';
            const lowerMsg = errorMsg.toLowerCase();
            if (lowerMsg.includes('username')) {
                setUsernameError('this username is already exist');
            } else if (lowerMsg.includes('email')) {
                setEmailError('this email is already exist');
            } else {
                setFormError(errorMsg);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const activeCount = students.filter(s => s.status === 'Active').length;
    const inactiveCount = students.filter(s => s.status === 'Inactive').length;
    const pendingCount = students.filter(s => s.status === 'Pending').length;

    const stats = [
        {
            title: `Total ${genderFilter === 'All' ? '' : genderFilter + ' '}${t('students', 'Students')}`,
            value: (statsData?.totalRegistered || 0).toString(),
            trend: statsData?.trends?.total?.value ?? "0%",
            trendDirection: statsData?.trends?.total?.direction ?? "up",
            trendText: t("vs_last_month", "vs last month"),
            type: ""
        },
        {
            title: t("active_students", "Active Students"),
            value: (statsData?.active || 0).toString(),
            trend: statsData?.trends?.active?.value ?? "0%",
            trendDirection: statsData?.trends?.active?.direction ?? "up",
            trendText: t("vs_last_month", "vs last month"),
            type: "Active"
        },
        {
            title: t("inactive_students", "Inactive Students"),
            value: (statsData?.inactive || 0).toString(),
            trend: statsData?.trends?.inactive?.value ?? "0%",
            trendDirection: statsData?.trends?.inactive?.direction ?? "up",
            trendText: t("vs_last_month", "vs last month"),
            type: "In-active"
        },
        {
            title: `Pending ${genderFilter === 'All' ? '' : genderFilter + ' '}${t('students', 'Students')}`,
            value: (statsData?.pending || 0).toString(),
            trend: statsData?.trends?.pending?.value ?? "0%",
            trendDirection: statsData?.trends?.pending?.direction ?? "up",
            trendText: t("vs_last_month", "vs last month"),
            isGray: true,
            type: "Pending"
        },
    ];

    return (
        <div className="h-screen w-screen flex items-center justify-center font-sans">
            <div className="relative w-full max-w-[1920px] max-h-[1680px] mx-auto flex flex-col bg-[#F8F9FA] h-screen overflow-hidden gap-3 sm:gap-4">
                <Navbar onMenuClick={toggleSidebar} />
                {digestDate && cutoff && (
                    <div className="mx-4 flex items-center justify-between gap-2 rounded-lg bg-teal-50 px-4 py-2 text-sm text-teal-900">
                        <span>Enrollment digest · {digestDate}{digestFrom ? " · includes late enrollments from yesterday" : ""}</span>
                        <button type="button" className="font-semibold underline" onClick={() => navigate("/student-profiles/all")}>
                            Show all students
                        </button>
                    </div>
                )}

                <div className='flex flex-col lg:flex-row px-2 sm:px-4 gap-3 sm:gap-4 flex-1 overflow-hidden relative pb-2 sm:pb-4'>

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

                    <main className="flex-1 min-w-0 overflow-y-auto no-scrollbar pb-6 sm:pb-10">
                        <div className="py-2 sm:py-4 px-1 sm:px-2">
                            {/* Header */}
                            <div className="flex justify-between items-start mb-4 sm:mb-6 xl:mb-8 gap-2 sm:gap-4">
                                <div>
                                    <h2 className="text-lg sm:text-[20px] md:text-[24px] font-bold text-gray-900 mb-0.5 sm:mb-1">{genderFilter === 'All' ? 'Students' : `${genderFilter} Students`}</h2>
                                    <p className="text-gray-400 sm:text-gray-500 text-xs sm:text-[14px] md:text-[16px]">Manage All Your {genderFilter === 'All' ? '' : `${genderFilter} `}Students</p>
                                </div>
                                {user?.role !== 'moderator' && (
                                    <GradiantButton
                                        onClick={() => setIsAddModalOpen(true)}
                                        className="w-9 h-9 sm:w-auto sm:px-5 sm:py-2.5 bg-[#3758EE] text-white font-medium rounded-xl sm:rounded-lg hover:bg-blue-700 shadow-md sm:shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0"
                                    >
                                        <div className="flex items-center justify-center">
                                            <Plus size={18} strokeWidth={2.5} className="sm:bg-white sm:text-[#3758EE] sm:rounded-full sm:p-0.5" />
                                        </div>
                                        <span className="hidden sm:block text-xs sm:text-sm font-semibold">{t('add_new_students', 'Add New Students')}</span>
                                    </GradiantButton>
                                )}
                            </div>

                            {/* 4 Basic Stats Grid (Always shown) */}
                            <div className="flex xl:grid xl:grid-cols-4 gap-3 sm:gap-4 xl:gap-6 overflow-x-auto pb-3 pt-1 scroll-smooth custom-scrollbar-thin xl:overflow-visible mb-4 sm:mb-6 xl:mb-8">
                                {stats.map((stat, index) => (
                                    <StatsCard
                                        key={index}
                                        {...stat}
                                        trendColor={stat.trendDirection === 'down' ? 'text-red-500' : 'text-green-500'}
                                        iconColor={stat.trendDirection === 'down' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}
                                        onClick={() => {
                                             setStatusFilter(stat.type);
                                             setCurrentPage(1);
                                        }}
                                        className={statusFilter === stat.type ? "border-2 border-blue-500 shadow-sm h-[120px] sm:h-[135px] w-[230px] sm:w-[260px] min-w-[230px] sm:min-w-[260px] shrink-0 xl:w-auto xl:min-w-0 xl:shrink" : "h-[120px] sm:h-[135px] w-[230px] sm:w-[260px] min-w-[230px] sm:min-w-[260px] shrink-0 xl:w-auto xl:min-w-0 xl:shrink"}
                                    />
                                ))}
                            </div>

                            {/* 2 Chart Stats Grid (Shown only for All Students) */}
                            {genderFilter === 'All' && (() => {
                                const showMale = user?.role !== 'moderator' || statsData?.moderatorBatchGenders?.includes('Male');
                                const showFemale = user?.role !== 'moderator' || statsData?.moderatorBatchGenders?.includes('Female');
                                if (!showMale && !showFemale) return null;

                                return (
                                    <div className={`grid grid-cols-1 ${showMale && showFemale ? 'md:grid-cols-2' : ''} gap-4 sm:gap-6 mb-4 sm:mb-6 xl:mb-8`}>
                                        {showMale && (
                                            <ChartStatsCard
                                                title={t("male_students", "Total Male Students")}
                                                total={statsData?.genderBreakdown?.male?.total || 0}
                                                active={statsData?.genderBreakdown?.male?.active || 0}
                                                inactive={statsData?.genderBreakdown?.male?.inactive || 0}
                                                trend={statsData?.genderBreakdown?.male?.trend?.value ?? "0%"}
                                                trendDirection={statsData?.genderBreakdown?.male?.trend?.direction ?? "up"}
                                                trendText={t("vs_last_month", "vs last month")}
                                                activePct={statsData?.genderBreakdown?.male?.activePct}
                                                inactivePct={statsData?.genderBreakdown?.male?.inactivePct}
                                                color="#00C896"
                                            />
                                        )}
                                        {showFemale && (
                                            <ChartStatsCard
                                                title={t("female_students", "Total Female Students")}
                                                total={statsData?.genderBreakdown?.female?.total || 0}
                                                active={statsData?.genderBreakdown?.female?.active || 0}
                                                inactive={statsData?.genderBreakdown?.female?.inactive || 0}
                                                trend={statsData?.genderBreakdown?.female?.trend?.value ?? "0%"}
                                                trendDirection={statsData?.genderBreakdown?.female?.trend?.direction ?? "up"}
                                                trendText={t("vs_last_month", "vs last month")}
                                                activePct={statsData?.genderBreakdown?.female?.activePct}
                                                inactivePct={statsData?.genderBreakdown?.female?.inactivePct}
                                                color="#00C896"
                                            />
                                        )}
                                    </div>
                                );
                            })()}

                            {/* Main Content Card */}
                            <div className="bg-white rounded-xl sm:rounded-2xl xl:rounded-[24px] p-3 sm:p-5 xl:p-6 shadow-sm border border-gray-100 flex flex-col flex-1 min-h-[500px]">
                                <div className="mb-3 sm:mb-6 flex justify-between items-center">
                                    <h3 className="text-base sm:text-lg font-bold text-gray-900">{t("students_list", "Students List")}</h3>
                                    <button
                                        onClick={fetchStudentsData}
                                        className="text-xs sm:text-sm font-medium text-blue-600 hover:text-blue-800 flex items-center gap-1"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={isLoading ? "animate-spin" : ""}><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></svg>
                                        {t("refresh", "Refresh")}
                                    </button>
                                </div>

                                {/* Filters - Desktop */}
                                <div className="hidden xl:flex flex-row items-end gap-6 mb-8">
                                    <div className='flex-1 flex gap-2 flex-col'>
                                        <p className="text-xs text-gray-400 font-bold tracking-wide">{t("advanced_search", "ADVANCED SEARCH")}</p>
                                        <div className="flex items-center bg-white border border-gray-200 rounded-md p-1 transition-all duration-200 group focus-within:ring-1 focus-within:ring-blue-500/50 focus-within:border-blue-500 h-[42px]">
                                            <Search className="text-gray-400 w-[18px] h-[18px] ml-2 mr-2 shrink-0" />
                                            <input
                                                type="text"
                                                placeholder={searchType === "NAME" ? t("search_by_name", "Search by name") : searchType === "PHONE" ? t("search_by_phone", "Search by phone") : t("search_by_email", "Search by email")}
                                                className="flex-1 bg-transparent text-[13px] text-gray-700 placeholder:text-gray-400 focus:outline-none min-w-0"
                                                value={searchText}
                                                onChange={(e) => handleSearchChange(e.target.value)}
                                                onKeyDown={handleSearchKeyDown}
                                            />
                                            <div className="flex items-center gap-1.5 shrink-0 mr-1">
                                                <button
                                                    onClick={() => {
                                                        if (searchType !== 'PHONE') {
                                                            setSearchType('PHONE');
                                                            setSearchText('');
                                                        } else if (searchText.trim()) {
                                                            handleSearchClick();
                                                        }
                                                    }}
                                                    className={`px-4 py-2 text-[11px] whitespace-nowrap font-bold rounded-md transition-all duration-200 tracking-wide ${searchType === 'PHONE' ? 'bg-gradient-to-r from-[#6366F1] to-[#A855F7] text-white shadow-sm' : 'bg-[#C2C9FF] text-white hover:bg-[#A8B1FF]'}`}
                                                >
                                                    PHONE#
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (searchType !== 'NAME') {
                                                            setSearchType('NAME');
                                                            setSearchText('');
                                                        } else if (searchText.trim()) {
                                                            handleSearchClick();
                                                        }
                                                    }}
                                                    className={`px-4 py-2 text-[11px] whitespace-nowrap font-bold rounded-md transition-all duration-200 tracking-wide ${searchType === 'NAME' ? 'bg-gradient-to-r from-[#6366F1] to-[#A855F7] text-white shadow-sm' : 'bg-[#C2C9FF] text-white hover:bg-[#A8B1FF]'}`}
                                                >
                                                    NAME
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (searchType !== 'EMAIL') {
                                                            setSearchType('EMAIL');
                                                            setSearchText('');
                                                        } else if (searchText.trim()) {
                                                            handleSearchClick();
                                                        }
                                                    }}
                                                    className={`px-4 py-2 text-[11px] whitespace-nowrap font-bold rounded-md transition-all duration-200 tracking-wide ${searchType === 'EMAIL' ? 'bg-gradient-to-r from-[#6366F1] to-[#A855F7] text-white shadow-sm' : 'bg-[#C2C9FF] text-white hover:bg-[#A8B1FF]'}`}
                                                >
                                                    EMAIL
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{t("from", "From")}</span>
                                        <input
                                            type="date"
                                            className="px-3 bg-white border border-gray-200 rounded-md text-[13px] text-gray-600 focus:outline-none focus:ring-1 focus:ring-blue-500 w-[150px] h-[42px]"
                                            value={fromDate}
                                            onChange={(e) => setFromDate(e.target.value)}
                                        />
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{t("to", "To")}</span>
                                        <input
                                            type="date"
                                            className="px-3 bg-white border border-gray-200 rounded-md text-[13px] text-gray-600 focus:outline-none focus:ring-1 focus:ring-blue-500 w-[150px] h-[42px]"
                                            value={toDate}
                                            onChange={(e) => setToDate(e.target.value)}
                                        />
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{t("status", "Status")}</span>
                                        <div className="relative w-[150px]">
                                            <select
                                                value={statusFilter}
                                                onChange={(e) => setStatusFilter(e.target.value)}
                                                className="w-full px-3 h-[42px] bg-white border border-gray-200 rounded-md text-[13px] text-gray-600 focus:outline-none focus:ring-1 focus:ring-blue-500 appearance-none cursor-pointer"
                                            >
                                                <option value="">{t("all_statuses", "All Statuses")}</option>
                                                <option value="Active">{t("active", "Active")}</option>
                                                <option value="In-active">{t("in_active", "In-active")}</option>
                                                <option value="Pending">{t("pending", "Pending")}</option>
                                                <option value="Deleted">{t("deleted", "Deleted")}</option>
                                            </select>
                                            <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => {
                                            setSearchText("");
                                            setStatusFilter("");
                                            setFromDate("");
                                            setToDate("");
                                            setCurrentPage(1);
                                        }}
                                        className="flex items-center gap-2 px-4 h-[42px] bg-[#E2E4E9] text-[#6A6F78] font-bold text-[13px] rounded-md hover:bg-gray-300 transition-colors whitespace-nowrap ml-auto"
                                    >
                                        <BiFilterAlt className="w-4 h-4" />
                                        {t("clear_filter", "Clear Filter")}
                                    </button>
                                </div>

                                {/* Filters - Responsive (Mobile Only) */}
                                <div className="flex xl:hidden flex-col gap-3 sm:gap-4 mb-4 sm:mb-6 relative">
                                    <div className='flex flex-col gap-3'>
                                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">{t("advanced_search", "ADVANCED SEARCH")}</p>
                                        <div className="flex items-center justify-end gap-2.5">
                                            <button
                                                onClick={() => {
                                                    setSearchText("");
                                                    setStatusFilter("");
                                                    setFromDate("");
                                                    setToDate("");
                                                    setCurrentPage(1);
                                                }}
                                                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-white border border-gray-200 text-gray-600 font-bold text-xs sm:text-sm rounded-xl shadow-xs hover:bg-gray-50 transition-colors"
                                            >
                                                <BiFilterAlt className="w-4 h-4" />
                                                {t("clear_filter", "Clear Filter")}
                                            </button>
                                            <div className="relative">
                                                <button
                                                    onClick={() => setIsFilterOpen(!isFilterOpen)}
                                                    className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-gray-200 transition-all ${isFilterOpen ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-400'}`}
                                                >
                                                    {isFilterOpen ? <X size={18} /> : <MoreVertical size={18} />}
                                                </button>

                                                {isFilterOpen && (
                                                    <div className="absolute right-0 top-full mt-2 w-[260px] sm:w-[280px] bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-gray-100 p-4 sm:p-5 z-[50]">
                                                        <div className="space-y-4">
                                                            <div>
                                                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{t("status", "Status")}</label>
                                                                <div className="relative">
                                                                    <select
                                                                        value={statusFilter}
                                                                        onChange={(e) => setStatusFilter(e.target.value)}
                                                                        className="w-full pl-3 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-700 focus:outline-none appearance-none cursor-pointer font-medium"
                                                                    >
                                                                        <option value="">{t("all_statuses", "All Statuses")}</option>
                                                                        <option value="Active">{t("active", "Active")}</option>
                                                                        <option value="In-active">{t("inactive", "Inactive")}</option>
                                                                        <option value="Pending">{t("pending", "Pending")}</option>
                                                                        <option value="Deleted">{t("deleted", "Deleted")}</option>
                                                                    </select>
                                                                    <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{t("from", "From")}</label>
                                                                <input
                                                                    type="date"
                                                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-700 focus:outline-none font-medium"
                                                                    value={fromDate}
                                                                    onChange={(e) => setFromDate(e.target.value)}
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{t("to", "To")}</label>
                                                                <input
                                                                    type="date"
                                                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-700 focus:outline-none font-medium"
                                                                    value={toDate}
                                                                    onChange={(e) => setToDate(e.target.value)}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Advanced Search Segment UI as per request */}
                                    <div className='flex flex-col gap-2'>
                                        <div className="flex flex-col bg-white border border-[#4E60FF] rounded-xl transition-all duration-200 shadow-xs overflow-hidden">
                                            <div className="flex items-center px-3 py-2 border-b border-gray-100">
                                                <Search className="text-gray-400 w-4 h-4 mr-2 shrink-0" />
                                                <input
                                                    type="text"
                                                    placeholder={searchType === "NAME" ? t("search_by_name", "Search by name") : searchType === "PHONE" ? t("search_by_phone", "Search by phone") : t("search_by_email", "Search by email")}
                                                    className="w-full bg-transparent text-xs sm:text-sm font-medium text-gray-700 focus:outline-none placeholder:text-gray-300"
                                                    value={searchText}
                                                    onChange={(e) => handleSearchChange(e.target.value)}
                                                    onKeyDown={handleSearchKeyDown}
                                                />
                                            </div>
                                            <div className="flex items-center p-1.5 gap-1.5 bg-[#F8FAFF]">
                                                <button
                                                    onClick={() => {
                                                        if (searchType !== 'PHONE') {
                                                            setSearchType('PHONE');
                                                            setSearchText('');
                                                        } else if (searchText.trim()) {
                                                            handleSearchClick();
                                                        }
                                                    }}
                                                    className={`flex-1 py-1.5 text-[10px] sm:text-[11px] font-[900] rounded-lg transition-all duration-200 ${searchType === 'PHONE' ? 'bg-gradient-to-r from-[#6366F1] to-[#A855F7] text-white shadow-xs' : 'bg-[#D6D9FF] text-white'}`}
                                                >
                                                    PHONE#
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (searchType !== 'NAME') {
                                                            setSearchType('NAME');
                                                            setSearchText('');
                                                        } else if (searchText.trim()) {
                                                            handleSearchClick();
                                                        }
                                                    }}
                                                    className={`flex-1 py-1.5 text-[10px] sm:text-[11px] font-[900] rounded-lg transition-all duration-200 ${searchType === 'NAME' ? 'bg-gradient-to-r from-[#6366F1] to-[#A855F7] text-white shadow-xs' : 'bg-[#D6D9FF] text-white'}`}
                                                >
                                                    NAME
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (searchType !== 'EMAIL') {
                                                            setSearchType('EMAIL');
                                                            setSearchText('');
                                                        } else if (searchText.trim()) {
                                                            handleSearchClick();
                                                        }
                                                    }}
                                                    className={`flex-1 py-1.5 text-[10px] sm:text-[11px] font-[900] rounded-lg transition-all duration-200 ${searchType === 'EMAIL' ? 'bg-gradient-to-r from-[#6366F1] to-[#A855F7] text-white shadow-xs' : 'bg-[#D6D9FF] text-white'}`}
                                                >
                                                    EMAIL
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Students Table */}
                                <div className="overflow-x-auto relative flex-1 min-h-[400px] custom-scrollbar-thin">
                                    {isLoading && (
                                        <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center">
                                            <Loader className="w-10 h-10 text-[#3758EE] animate-spin" />
                                        </div>
                                    )}
                                    <table className="w-full min-w-[760px] xl:min-w-full border-separate border-spacing-y-1 sm:border-spacing-y-2 xl:border-spacing-y-[10px]">
                                        <thead>
                                            <tr>
                                                <th className="text-center font-bold text-xs sm:text-[13px] xl:text-[14px] text-gray-700 pb-1.5 sm:pb-2 px-2 sm:px-3">Categories</th>
                                                <th className="text-center font-bold text-xs sm:text-[13px] xl:text-[14px] text-gray-700 pb-1.5 sm:pb-2 px-2 sm:px-3">{t("name", "Name")}</th>
                                                <th className="text-center font-bold text-xs sm:text-[13px] xl:text-[14px] text-gray-700 pb-1.5 sm:pb-2 px-2 sm:px-3">{t("contact", "Contact")}</th>
                                                <th className="text-center font-bold text-xs sm:text-[13px] xl:text-[14px] text-gray-700 pb-1.5 sm:pb-2 px-2 sm:px-3">{t("enrollments", "Enrollments")}</th>
                                                <th className="text-center font-bold text-xs sm:text-[13px] xl:text-[14px] text-gray-700 pb-1.5 sm:pb-2 px-2 sm:px-3">{t("progress", "Progress")}</th>
                                                <th className="text-center font-bold text-xs sm:text-[13px] xl:text-[14px] text-gray-700 pb-1.5 sm:pb-2 px-2 sm:px-3">{t("last_login", "Last Login")}</th>
                                                <th className="text-center font-bold text-xs sm:text-[13px] xl:text-[14px] text-gray-700 pb-1.5 sm:pb-2 px-2 sm:px-3">{t("status", "Status")}</th>
                                                {user?.role !== 'management' && (
                                                    <th className="text-center font-bold text-xs sm:text-[13px] xl:text-[14px] text-gray-700 pb-1.5 sm:pb-2 px-2 sm:px-3">{t("action", "Action")}</th>
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredStudents.length === 0 ? (
                                                !isLoading && (
                                                    <tr>
                                                        <td colSpan={user?.role === 'management' ? 7 : 8} className="py-20 text-center bg-[#F8F9FA] rounded-xl">
                                                            <div className="flex flex-col items-center gap-2 text-gray-400">
                                                                <Search size={48} className="opacity-20" />
                                                                <p className="font-medium text-[16px]">{t("no_students_matching", "No students found matching your criteria")}</p>
                                                                <button
                                                                    onClick={() => { setSearchText(""); setStatusFilter(""); fetchStudentsData(1); }}
                                                                    className="text-blue-500 text-sm font-bold hover:underline"
                                                                >
                                                                    {t("clear_all_filters", "Clear all filters")}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )
                                            ) : (
                                                filteredStudents.map((student) => (
                                                    <tr key={student.id} className="bg-[#F8F9FA] transition-colors group">
                                                        <td className="py-2 sm:py-2.5 xl:py-4 px-2 sm:px-3 rounded-l-xl text-center">
                                                            <span className="text-xs sm:text-[13px] xl:text-[14px] text-gray-800">
                                                                {localStorage.getItem(`studentCategory_${student.id}`) || "-"}
                                                            </span>
                                                        </td>
                                                        <td className="py-2 sm:py-2.5 xl:py-4 px-2 sm:px-3 text-center">
                                                            <span 
                                                                className="text-xs sm:text-[13px] xl:text-[14px] font-medium text-gray-800 block max-w-[130px] sm:max-w-[140px] truncate mx-auto"
                                                                title={student.name}
                                                            >
                                                                {t(student.name?.trim().replace(/\s+/g, ' '), student.name)}
                                                            </span>
                                                        </td>
                                                        <td className="py-2 sm:py-2.5 xl:py-4 px-2 sm:px-3 text-center">
                                                            <div className="flex flex-col items-center justify-center gap-0.5">
                                                                <span 
                                                                    className="text-[11px] sm:text-xs xl:text-[13px] text-gray-800 leading-tight block max-w-[140px] sm:max-w-[160px] truncate mx-auto"
                                                                    title={student.email}
                                                                >
                                                                    {student.email}
                                                                </span>
                                                                <span 
                                                                    className="text-[11px] sm:text-xs xl:text-[13px] text-gray-500 block max-w-[120px] sm:max-w-[130px] truncate mx-auto"
                                                                    title={student.phone}
                                                                >
                                                                    {student.phone}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="py-2 sm:py-2.5 xl:py-4 px-2 sm:px-3 text-center">
                                                            <div className="flex flex-col items-center justify-center">
                                                                {!student.enrollments || student.enrollments.length === 0 ? (
                                                                    <span className="text-gray-400 text-[11px] sm:text-xs xl:text-[13px]">Not Enrolled</span>
                                                                ) : (
                                                                    <>
                                                                        {student.enrollments.slice(0, 3).map((course, idx) => {
                                                                            const rawTitle = course.title || course.name || course;
                                                                            const fullTitle = rawTitle === "new" ? t("new_badge", "new") : t(rawTitle, rawTitle);
                                                                            const words = String(fullTitle).trim().split(/\s+/);
                                                                            const displayTitle = words.length > 2 ? `${words.slice(0, 2).join(' ')}...` : fullTitle;
                                                                            return (
                                                                                <span 
                                                                                    key={idx} 
                                                                                    title={fullTitle}
                                                                                    className="text-[11px] sm:text-xs xl:text-[13px] text-[#6366F1] underline cursor-pointer hover:text-blue-800 decoration-1 underline-offset-2 block max-w-[130px] sm:max-w-[150px] truncate mx-auto"
                                                                                >
                                                                                    {displayTitle}
                                                                                </span>
                                                                            );
                                                                        })}
                                                                        {student.enrollments.length > 3 && (
                                                                            <span className="text-[10px] sm:text-[11px] text-gray-400 font-medium mt-0.5">
                                                                                {t('more_count', { count: student.enrollments.length - 3, defaultValue: '+ {{count}} more' })}
                                                                            </span>
                                                                        )}
                                                                    </>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="py-2 sm:py-2.5 xl:py-4 px-2 sm:px-3 text-center">
                                                            <span className="text-xs sm:text-[13px] xl:text-[14px] text-gray-800">{student.progress || '0%'}</span>
                                                        </td>
                                                        <td className="py-2 sm:py-2.5 xl:py-4 px-2 sm:px-3 text-center">
                                                            <span className="text-xs sm:text-[13px] xl:text-[14px] text-gray-800">{student.lastLogin || '-'}</span>
                                                        </td>
                                                        <td className={`py-2 sm:py-2.5 xl:py-4 px-2 sm:px-3 text-center ${user?.role === 'management' ? 'rounded-r-xl' : ''}`}>
                                                            <span className={`text-xs sm:text-[13px] xl:text-[14px] font-medium ${student.status === 'Active' ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
                                                                {student.status === 'In-active' ? 'In-active' : student.status}
                                                            </span>
                                                        </td>
                                                        {user?.role !== 'management' && (
                                                            <td className="py-2 sm:py-2.5 xl:py-4 px-2 sm:px-3 text-center rounded-r-xl">
                                                                <div className="flex justify-center items-center w-full">
                                                                    <button
                                                                        onClick={() => navigate(`/admin/student-details/${student.id}`)}
                                                                        className="inline-flex items-center px-2.5 py-1 xl:px-4 xl:py-2 bg-gradient-to-r from-[#6366F1] to-[#A855F7] text-white text-[11px] sm:text-xs xl:text-[13px] font-medium rounded-md hover:opacity-90 transition-all shadow-sm whitespace-nowrap"
                                                                    >
                                                                        View Profile
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        )}
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="flex justify-end items-center mt-auto mb-2">
                                        <CustomPagination 
                                            currentPage={currentPage} 
                                            totalPages={totalPages} 
                                            onPageChange={(p) => { if (!isLoading) setCurrentPage(p); }} 
                                        />
                                    </div>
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
            </div>

            {/* Add Student Modal */}
            {user?.role !== 'moderator' && isAddModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={handleAttemptClose}>
                    <div className="bg-white rounded-[24px] w-full max-w-[500px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300" onClick={(e) => e.stopPropagation()}>
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-blue-50 to-indigo-50">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">Add New Student</h3>
                                <p className="text-sm text-gray-500">Create a new student profile</p>
                            </div>
                            <button
                                type="button"
                                onClick={handleAttemptClose}
                                className="p-2 hover:bg-white rounded-full transition-colors text-gray-400 hover:text-gray-600"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleAddStudent} className="p-6 space-y-4">
                            {formError && (
                                <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100 flex items-center gap-2">
                                    <X size={16} className="bg-red-500 text-white rounded-full p-0.5" />
                                    {formError}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">First Name</label>
                                    <input
                                        required
                                        type="text"
                                        placeholder="Enter First Name"
                                        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                        value={newStudent.firstname}
                                        onChange={(e) => setNewStudent({ ...newStudent, firstname: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Last Name</label>
                                    <input
                                        type="text"
                                        placeholder="Enter Last Name"
                                        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                        value={newStudent.lastname}
                                        onChange={(e) => setNewStudent({ ...newStudent, lastname: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Username</label>
                                <input
                                    required
                                    type="text"
                                    placeholder="Enter Username"
                                    className={`w-full px-4 py-2.5 bg-gray-50 border ${usernameError ? 'border-red-500 text-red-600' : 'border-gray-200'} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all`}
                                    value={newStudent.username}
                                    onChange={(e) => {
                                        setUsernameError('');
                                        setNewStudent({ ...newStudent, username: e.target.value.toLowerCase().replace(/\s+/g, '') });
                                    }}
                                />
                                {usernameError && (
                                    <p className="text-red-500 text-[13px] mt-1 text-left">{usernameError}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Gender</label>
                                <select
                                    required
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                    value={newStudent.gender || ""}
                                    onChange={(e) => setNewStudent({ ...newStudent, gender: e.target.value })}
                                >
                                    <option value="" disabled>Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email Address</label>
                                <input
                                    required
                                    type="email"
                                    placeholder="Enter Email Address"
                                    className={`w-full px-4 py-2.5 bg-gray-50 border ${emailError ? 'border-red-500 text-red-600' : 'border-gray-200'} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all`}
                                    value={newStudent.email}
                                    onChange={(e) => {
                                        setEmailError('');
                                        setNewStudent({ ...newStudent, email: e.target.value.toLowerCase() });
                                    }}
                                />
                                {emailError && (
                                    <p className="text-red-500 text-[13px] mt-1 text-left">{emailError}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Phone Number</label>
                                <PhoneInput
                                    name="phone"
                                    value={newStudent.phone}
                                    onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })}
                                    label={null}
                                    containerClassName="w-full relative"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Password</label>
                                <div className="relative">
                                    <input
                                        required
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter Password"
                                        className={`w-full px-4 py-2.5 bg-gray-50 border ${passwordError ? 'border-red-500 text-red-600' : 'border-gray-200'} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all pr-12`}
                                        value={newStudent.password}
                                        onChange={(e) => {
                                            setPasswordError('');
                                            setNewStudent({ ...newStudent, password: e.target.value });
                                        }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1"
                                    >
                                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                                {passwordError && (
                                    <p className="text-red-500 text-[13px] mt-1 text-left">{passwordError}</p>
                                )}
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={handleAttemptClose}
                                    className="flex-1 py-3 px-4 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    disabled={isSubmitting || Boolean(usernameError || emailError)}
                                    type="submit"
                                    className="flex-[2] py-3 px-4 bg-gradient-to-r from-[#4E60FF] to-[#A269FF] text-white font-bold rounded-xl hover:opacity-90 transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isSubmitting ? (
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <Plus size={18} className="bg-white text-blue-600 rounded-full p-0.5" />
                                            Create Student
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Unsaved Changes Warning Modal */}
            <UnsavedChangesModal
                isOpen={showModal}
                onProceed={handleLeave}
                onCancel={handleStay}
            />
        </div>
    );
};

export default StudentProfilesPage;

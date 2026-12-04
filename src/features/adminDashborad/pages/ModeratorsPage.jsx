import React, { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import Sidebar from '@/components/layouts/SideBar';
import Navbar from '@/components/layouts/NavBar';
import GradiantButton from '@/components/ui/buttons/GradiantButton';
import PhoneInput from '@/components/ui/inputs/PhoneInput';
import StatsCard from '../components/StatsCard';
import GenderStatsCard from '../components/GenderStatsCard';
import UserCard from '../components/UserCard';
import { Search, Plus, ChevronDown, MoreVertical, X, Loader, Eye, EyeOff, LayoutGrid } from 'lucide-react';
import { BiFilterAlt } from 'react-icons/bi';
import { useNavigate } from 'react-router-dom';
import { getModeratorProfiles, adminCreateModerator, getAllUsers } from '@/api/user';
import { checkUsername, checkEmail } from '@/api/auth';
import AssignModeratorModal from '../components/student/AssignModeratorModal';
import {
    PaginationItem,
    PaginationLink,
    CustomPagination
} from "@/components/ui/Pagination";
import { useUnsavedWarning } from '@/hooks/useUnsavedWarning';
import UnsavedChangesModal from '@/components/shared/UnsavedChangesModal';

const ModeratorsPage = ({ genderFilter = "All" }) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const navigate = useNavigate();
    const [searchType, setSearchType] = useState('NAME'); // 'NAME' or 'PHONE'
    const [moderators, setModerators] = useState([]);
    const [statsData, setStatsData] = useState({
        totalModerators: 0,
        activeModerators: 0,
        inactiveModerators: 0,
        moderatorsInPool: 0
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
    const filterDropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (filterDropdownRef.current && !filterDropdownRef.current.contains(event.target)) {
                setIsFilterOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Add Moderator Modal State
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [newModerator, setNewModerator] = useState({
        firstname: '',
        lastname: '',
        username: '',
        email: '',
        phone: '',
        password: '',
        gender: '',
        role: 'moderator',
        assignedFeatures: []
    });
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [usernameError, setUsernameError] = useState('');
    const [emailError, setEmailError] = useState('');

    const resetModeratorForm = () => {
        setNewModerator({
            firstname: '',
            lastname: '',
            username: '',
            email: '',
            phone: '',
            password: '',
            gender: '',
            role: 'moderator',
            assignedFeatures: []
        });
        setFormError('');
        setPasswordError('');
        setUsernameError('');
        setEmailError('');
        setShowPassword(false);
        setIsAddModalOpen(false);
    };

    const isAddModeratorDirty = isAddModalOpen && Boolean(
        newModerator.firstname?.trim() ||
        newModerator.lastname?.trim() ||
        newModerator.username?.trim() ||
        newModerator.email?.trim() ||
        newModerator.phone?.trim() ||
        newModerator.password?.trim() ||
        newModerator.gender?.trim()
    );
    const { showModal, handleLeave, handleStay, handleAttemptClose } = useUnsavedWarning(
        isAddModeratorDirty,
        resetModeratorForm,
        { isOpen: isAddModalOpen }
    );

    useEffect(() => {
        if (!isAddModalOpen) return;
        if (!newModerator.username || newModerator.username.trim().length === 0) {
            setUsernameError('');
            return;
        }
        const delayDebounceFn = setTimeout(async () => {
            try {
                const res = await checkUsername(newModerator.username.trim());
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
    }, [newModerator.username, isAddModalOpen]);

    useEffect(() => {
        if (!isAddModalOpen) return;
        if (!newModerator.email || newModerator.email.trim().length === 0) {
            setEmailError('');
            return;
        }
        const delayDebounceFn = setTimeout(async () => {
            try {
                const res = await checkEmail(newModerator.email.trim());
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
    }, [newModerator.email, isAddModalOpen]);

    const availableFeatures = [
        "Calendar",
        "Courses Management",
        "Student Profiles",
        "Batches",
        "Management",
        "Student Reports",
        "Moderator Reports",
        "Course Reports"
    ];

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    const fetchModeratorsData = async () => {
        try {
            setIsLoading(true);
            const res = await getModeratorProfiles(currentPage, 6, searchText, statusFilter, genderFilter, fromDate, toDate, searchType);
            if (res?.data) {
                setModerators(res.data.moderators || []);
                setTotalPages(res.data.totalPages || 1);
                setStatsData(res.data.stats || {
                    totalModerators: 0,
                    activeModerators: 0,
                    inactiveModerators: 0,
                    moderatorsInPool: 0
                });
            }
        } catch (error) {
            console.error("Failed to fetch moderators:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        setCurrentPage(1);
        setStatusFilter("");
        fetchModeratorsData();
    }, [genderFilter]);

    useEffect(() => {
        fetchModeratorsData();
    }, [currentPage, statusFilter, fromDate, toDate]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (currentPage !== 1) {
                setCurrentPage(1);
            } else {
                fetchModeratorsData();
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [searchText, searchType]);

    const handleSearchClick = () => {
        setCurrentPage(1);
        fetchModeratorsData();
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

    const handleFeatureToggle = (feature) => {
        setNewModerator(prev => {
            const features = prev.assignedFeatures.includes(feature)
                ? prev.assignedFeatures.filter(f => f !== feature)
                : [...prev.assignedFeatures, feature];
            return { ...prev, assignedFeatures: features };
        });
    };

    const handleAddModerator = async (e) => {
        e.preventDefault();
        setFormError('');
        setPasswordError('');

        if (newModerator.username && newModerator.username.includes(' ')) {
            setUsernameError('Username cannot contain spaces.');
            return;
        }

        const rawDigits = (newModerator.phone || '').replace(/\D/g, '');
        if (!newModerator.phone || rawDigits.length < 10) {
            setFormError('Please enter a valid phone number.');
            return;
        }

        if (newModerator.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newModerator.email)) {
            setEmailError('Please enter a valid email address.');
            return;
        }

        if (newModerator.password.length < 8) {
            setPasswordError('Password must be at least 8 characters long.');
            return;
        }
        if (!/[A-Z]/.test(newModerator.password)) {
            setPasswordError('Password must contain at least one uppercase letter.');
            return;
        }
        if (!/[!@#$%^&*(),.?":{}|<>]/.test(newModerator.password)) {
            setPasswordError('Password must contain at least one special symbol.');
            return;
        }

        let hasError = false;

        // Perform instant API check on Submit
        try {
            if (newModerator.username) {
                const uRes = await checkUsername(newModerator.username.trim());
                if (!uRes.data?.data?.available) {
                    setUsernameError('this username is already exist');
                    hasError = true;
                } else {
                    setUsernameError('');
                }
            }
            if (newModerator.email) {
                const eRes = await checkEmail(newModerator.email.trim());
                if (!eRes.data?.data?.available) {
                    setEmailError('this email is already exist');
                    hasError = true;
                } else {
                    setEmailError('');
                }
            }
        } catch (err) {
            console.error(err);
        }

        if (hasError || usernameError || emailError) {
            return;
        }

        setIsAddModalOpen(false);
        setIsAssignModalOpen(true);
    };

    const handleFinalCreate = async (data) => {
        setIsSubmitting(true);
        setFormError('');
        try {
            const moderatorData = {
                ...newModerator,
                role: data.selectedRole || 'moderator',
                moderatorTier: data.moderatorTier,
                assignedFeatures: data.features
            };
            await adminCreateModerator(moderatorData);
            toast.success("Moderator created successfully!");
            setIsAssignModalOpen(false);
            setNewModerator({
                firstname: '',
                lastname: '',
                username: '',
                email: '',
                phone: '',
                password: '',
                gender: '',
                role: 'moderator',
                assignedFeatures: []
            });
            setUsernameError('');
            setEmailError('');
            fetchModeratorsData();
        } catch (err) {
            const errorMsg = err.response?.data?.message || 'Failed to add moderator';
            const lowerMsg = errorMsg.toLowerCase();
            if (lowerMsg.includes('username')) {
                setUsernameError('this username is already exist');
                setFormError('');
                setIsAssignModalOpen(false);
                setIsAddModalOpen(true);
            } else if (lowerMsg.includes('email')) {
                setEmailError('this email is already exist');
                setFormError('');
                setIsAssignModalOpen(false);
                setIsAddModalOpen(true);
            } else {
                setFormError(errorMsg);
                toast.error(errorMsg);
                setIsAssignModalOpen(false);
                setIsAddModalOpen(true);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const activeCount = moderators.filter(m => m.status === 'active' || m.status === undefined).length;
    const inactiveCount = moderators.filter(m => m.status === 'in-active').length;
    const poolCount = moderators.filter(m => m.status === 'pending').length;

    const stats = [
        { title: `Total ${genderFilter === 'All' ? '' : genderFilter + ' '}Moderators`, value: (statsData?.totalModerators || 0).toString(), trend: "2.4%", trendDirection: "up", trendText: "vs last month", type: "" },
        { title: "Active Moderators", value: (statsData?.activeModerators || 0).toString(), trend: "2.4%", trendDirection: "up", trendText: "vs last month", type: "Active" },
        { title: "Inactive Moderators", value: (statsData?.inactiveModerators || 0).toString(), trend: "2.4%", trendDirection: "down", trendText: "vs last month", type: "Inactive" },
        { title: "Moderators in Pool", value: (statsData?.moderatorsInPool || 0).toString(), trend: "2.4%", trendDirection: "up", trendText: "vs last month", type: "Pool" },
    ];

    return (
        <div className="h-screen w-screen flex items-center justify-center font-sans">
            <div className="relative w-full max-w-[1920px] max-h-[1680px] mx-auto flex flex-col bg-[#F8F9FA] h-screen overflow-hidden gap-3 sm:gap-4">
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
                            <div className="flex justify-between items-start mb-4 sm:mb-6 xl:mb-8 gap-2 sm:gap-4">
                                <div className="min-w-0">
                                    <h2 className="text-lg sm:text-[20px] md:text-[24px] font-bold text-gray-900 mb-0.5 sm:mb-1 truncate">{genderFilter === 'All' ? 'Moderators' : `${genderFilter} Moderators`}</h2>
                                    <p className="text-gray-400 sm:text-gray-500 text-xs sm:text-[14px] md:text-[16px]">Manage All Your {genderFilter === 'All' ? '' : `${genderFilter} `}Moderators</p>
                                </div>
                                <GradiantButton
                                    onClick={() => {
                                        setIsAddModalOpen(true);
                                        setModalStep(1);
                                    }}
                                    className="w-9 h-9 sm:w-auto sm:px-5 sm:py-2.5 bg-[#3758EE] text-white font-medium rounded-xl sm:rounded-lg hover:bg-blue-700 shadow-md sm:shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0"
                                >
                                    <div className="flex items-center justify-center">
                                        <Plus size={18} strokeWidth={2.5} className="sm:bg-white sm:text-[#3758EE] sm:rounded-full sm:p-0.5" />
                                    </div>
                                    <span className="hidden sm:block text-xs sm:text-sm font-semibold">Add New Moderator</span>
                                </GradiantButton>
                            </div>

                            {/* Stats Grid */}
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
                                        className={statusFilter === stat.type ? "border-2 border-blue-500 shadow-sm h-[115px] sm:h-[135px] w-[220px] sm:w-[260px] min-w-[220px] sm:min-w-[260px] shrink-0 xl:w-auto xl:min-w-0 xl:shrink" : "h-[115px] sm:h-[135px] w-[220px] sm:w-[260px] min-w-[220px] sm:min-w-[260px] shrink-0 xl:w-auto xl:min-w-0 xl:shrink"}
                                    />
                                ))}
                            </div>

                            {/* Gender Stats Grid */}
                            {genderFilter === 'All' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-5 xl:gap-6 mb-4 sm:mb-6 xl:mb-8">
                                    <GenderStatsCard
                                        title="Total Male Moderators"
                                        value={statsData?.totalMale || 0}
                                        trend="2.4%"
                                        trendDirection="up"
                                        activeCount={statsData?.activeMale || 0}
                                        activeTrend="15"
                                        activeTrendDirection="down"
                                        inactiveCount={statsData?.inactiveMale || 0}
                                        inactiveTrend="21"
                                        inactiveTrendDirection="up"
                                    />
                                    <GenderStatsCard
                                        title="Total Female Moderators"
                                        value={statsData?.totalFemale || 0}
                                        trend="2.4%"
                                        trendDirection="up"
                                        activeCount={statsData?.activeFemale || 0}
                                        activeTrend="15"
                                        activeTrendDirection="down"
                                        inactiveCount={statsData?.inactiveFemale || 0}
                                        inactiveTrend="21"
                                        inactiveTrendDirection="up"
                                    />
                                </div>
                            )}

                           {/* Moderators Grid/List */}
                            <div className="bg-white rounded-xl sm:rounded-2xl xl:rounded-[24px] p-3 sm:p-5 xl:p-6 shadow-sm border border-gray-100 flex flex-col flex-1 min-h-[500px] relative">
                                {/* Header Controls */}{isLoading && (
                                    <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center rounded-xl sm:rounded-[24px]">
                                        <Loader className="w-10 h-10 text-[#3758EE] animate-spin" />
                                    </div>
                                )}

                                <div className="mb-3 sm:mb-5 flex justify-between items-center">
                                    <h3 className="text-base sm:text-lg font-bold text-gray-900">Moderator List</h3>
                                </div>

                                {/* Filters */}
                                {/* Filters - Desktop */}
                                <div className="hidden xl:flex flex-row items-end gap-4 mb-6">
                                    <div className='flex-1 flex gap-2 flex-col'>
                                        <p className="text-xs text-gray-400 font-medium tracking-wide">ADVANCED SEARCH</p>
                                        <div className="flex relative bg-gray-50 border border-gray-200 rounded transition-all duration-200 group focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
                                            <input
                                                type="text"
                                                placeholder={`Search by ${searchType.toLowerCase()}`}
                                                className="w-full pl-10 pr-4 py-2.5 bg-transparent text-sm focus:outline-none"
                                                value={searchText}
                                                onChange={(e) => handleSearchChange(e.target.value)}
                                                onKeyDown={handleSearchKeyDown}
                                            />
                                            <div className="flex items-center p-1 gap-2 border-l border-gray-200 ml-2 shrink-0">
                                                <button
                                                    onClick={() => {
                                                        if (searchType !== 'PHONE') {
                                                            setSearchType('PHONE');
                                                            setSearchText('');
                                                        } else if (searchText.trim()) {
                                                            handleSearchClick();
                                                        }
                                                    }}
                                                    className={`px-3 sm:px-4 py-2 text-[10px] whitespace-nowrap font-bold rounded-lg transition-all duration-200 ${searchType === 'PHONE' ? 'bg-gradient-to-r from-[#4E60FF] to-[#A269FF] text-white shadow-md' : 'bg-[#D6D9FF] text-white'}`}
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
                                                    className={`px-3 sm:px-4 py-2 text-[10px] whitespace-nowrap font-bold rounded-lg transition-all duration-200 ${searchType === 'NAME' ? 'bg-gradient-to-r from-[#4E60FF] to-[#A269FF] text-white shadow-md' : 'bg-[#D6D9FF] text-white'}`}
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
                                                    className={`px-3 sm:px-4 py-2 text-[10px] whitespace-nowrap font-bold rounded-lg transition-all duration-200 ${searchType === 'EMAIL' ? 'bg-gradient-to-r from-[#4E60FF] to-[#A269FF] text-white shadow-md' : 'bg-[#D6D9FF] text-white'}`}
                                                >
                                                    EMAIL
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <span className="text-xs font-bold text-gray-400 uppercase">From</span>
                                        <input
                                            type="date"
                                            className="pl-4 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded text-sm text-gray-600 focus:outline-none"
                                            value={fromDate}
                                            onChange={(e) => setFromDate(e.target.value)}
                                        />
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <span className="text-xs font-bold text-gray-400 uppercase">To</span>
                                        <input
                                            type="date"
                                            className="pl-4 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded text-sm text-gray-600 focus:outline-none"
                                            value={toDate}
                                            onChange={(e) => setToDate(e.target.value)}
                                        />
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <span className="text-xs font-bold text-gray-400 uppercase">Status</span>
                                        <div className="relative">
                                            <select
                                                value={statusFilter}
                                                onChange={(e) => setStatusFilter(e.target.value)}
                                                className="w-full pl-4 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded text-sm text-gray-600 focus:outline-none appearance-none cursor-pointer"
                                            >
                                                <option value="">All Statuses</option>
                                                <option value="Active">Active</option>
                                                <option value="Inactive">Inactive</option>
                                                <option value="Pool">Pool</option>
                                                <option value="Deleted">Deleted</option>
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
                                        className="flex items-center gap-2 px-4 h-10 self-end bg-gray-200 text-gray-500 font-bold text-sm rounded hover:bg-gray-300 transition-colors whitespace-nowrap"
                                    >
                                        <BiFilterAlt className="w-4 h-4" />
                                        Clear
                                    </button>
                                </div>

                                {/* Filters - Responsive (Mobile Only) */}
                                <div className="flex xl:hidden flex-col gap-3 sm:gap-4 mb-4 sm:mb-6 relative">
                                    <div className='flex flex-col gap-2 sm:gap-3'>
                                        <p className="text-[11px] sm:text-xs text-gray-400 font-bold uppercase tracking-wider">ADVANCED SEARCH</p>
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => {
                                                    setSearchText("");
                                                    setStatusFilter("");
                                                    setFromDate("");
                                                    setToDate("");
                                                    setCurrentPage(1);
                                                }}
                                                className="flex-1 flex items-center justify-center gap-2 px-3 h-10 sm:h-11 bg-white border border-gray-200 text-gray-600 font-bold text-xs sm:text-sm rounded-xl shadow-xs hover:bg-gray-50 transition-colors"
                                            >
                                                <BiFilterAlt className="w-4 h-4" />
                                                Clear Filter
                                            </button>
                                            <div className="relative" ref={filterDropdownRef}>
                                                <button
                                                    onClick={() => setIsFilterOpen(!isFilterOpen)}
                                                    className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl border border-gray-200 transition-all shrink-0 ${isFilterOpen ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-400 hover:bg-gray-50'}`}
                                                >
                                                    {isFilterOpen ? <X size={18} /> : <MoreVertical size={18} />}
                                                </button>

                                                {isFilterOpen && (
                                                    <div className="absolute right-0 top-full mt-2 w-[250px] sm:w-[280px] bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-gray-100 p-4 sm:p-5 z-[50]">
                                                        <div className="space-y-4">
                                                            <div>
                                                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">Status</label>
                                                                <div className="relative">
                                                                    <select
                                                                        value={statusFilter}
                                                                        onChange={(e) => setStatusFilter(e.target.value)}
                                                                        className="w-full pl-3 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-700 focus:outline-none appearance-none cursor-pointer font-medium"
                                                                    >
                                                                        <option value="">All Statuses</option>
                                                                        <option value="Active">Active</option>
                                                                        <option value="Inactive">Inactive</option>
                                                                        <option value="Pool">Pool</option>
                                                                        <option value="Deleted">Deleted</option>
                                                                    </select>
                                                                    <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">From</label>
                                                                <input
                                                                    type="date"
                                                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-700 focus:outline-none font-medium"
                                                                    value={fromDate}
                                                                    onChange={(e) => setFromDate(e.target.value)}
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">To</label>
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
                                                    placeholder={`Search by ${searchType.toLowerCase()}`}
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
                                                    className={`flex-1 py-2 text-[10px] sm:text-[11px] font-[900] rounded-lg transition-all duration-200 ${searchType === 'PHONE' ? 'bg-[#4E60FF] text-white shadow-xs' : 'bg-[#D6D9FF] text-white'}`}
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
                                                    className={`flex-1 py-2 text-[10px] sm:text-[11px] font-[900] rounded-lg transition-all duration-200 ${searchType === 'NAME' ? 'bg-[#6366F1] text-white shadow-xs' : 'bg-[#D6D9FF] text-white'}`}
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
                                                    className={`flex-1 py-2 text-[10px] sm:text-[11px] font-[900] rounded-lg transition-all duration-200 ${searchType === 'EMAIL' ? 'bg-[#4E60FF] text-white shadow-xs' : 'bg-[#D6D9FF] text-white'}`}
                                                >
                                                    EMAIL
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Moderators Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5 xl:gap-6 justify-items-center">
                                    {moderators.length === 0 ? (
                                        !isLoading && (
                                            <div className="col-span-full py-16 sm:py-20 text-center">
                                                <div className="flex flex-col items-center gap-2 text-gray-400">
                                                    <Search size={42} className="opacity-20" />
                                                    <p className="font-medium text-sm sm:text-base">No moderators found matching your criteria</p>
                                                    <button
                                                        onClick={() => { setSearchText(""); setStatusFilter(""); fetchModeratorsData(); }}
                                                        className="text-blue-500 text-xs sm:text-sm font-bold hover:underline"
                                                    >
                                                        Clear all filters
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    ) : (
                                        moderators.map((mod) => (
                                            <UserCard
                                                key={mod.id}
                                                name={mod.name}
                                                id={mod.id}
                                                image={mod.profileImageUrl}
                                                status={mod.status === 'Deleted' || mod.isDeleted ? "deleted" : (mod.isActive ? "online" : "offline")}
                                                gender={mod.gender}
                                                email={mod.email}
                                                phone={mod.phone}
                                                joiningDate={new Date(mod.joiningDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-')}
                                                performance={mod.assignedBatches > 0 ? `${mod.assignedBatches} Groups` : "No Groups"}
                                                onViewClick={() => navigate(`/moderator-details/${mod.id}`)}
                                            />
                                        ))
                                    )}
                                </div>

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="flex justify-center sm:justify-end items-center mt-4 sm:mt-6 xl:mt-auto mb-1">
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

            {/* Add Moderator Modal - Step 1 */}
            {isAddModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={handleAttemptClose}>
                    <div className="bg-white rounded-[24px] w-full max-w-[550px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
                        <div className="p-4 sm:p-6 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-blue-50 to-indigo-50 shrink-0">
                            <div>
                                <h3 className="text-lg sm:text-xl font-bold text-gray-900">Add New Moderator</h3>
                                <p className="text-xs sm:text-sm text-gray-500">Step 1: Basic Information</p>
                            </div>
                            <button
                                type="button"
                                onClick={handleAttemptClose}
                                className="p-2 hover:bg-white rounded-full transition-colors text-gray-400 hover:text-gray-600"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleAddModerator} className="flex flex-col flex-1 overflow-hidden min-h-0">
                            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
                                {formError && (
                                    <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100 flex items-center gap-2">
                                        <X size={16} className="bg-red-500 text-white rounded-full p-0.5" />
                                        {formError}
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider">First Name</label>
                                        <input
                                            required
                                            type="text"
                                            placeholder="Enter First Name"
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                                            value={newModerator.firstname}
                                            onChange={(e) => setNewModerator({ ...newModerator, firstname: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider">Last Name</label>
                                        <input
                                            type="text"
                                            placeholder="Enter Last Name"
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                                            value={newModerator.lastname}
                                            onChange={(e) => setNewModerator({ ...newModerator, lastname: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider">Username</label>
                                    <input
                                        required
                                        type="text"
                                        placeholder="Enter Username"
                                        className={`w-full px-4 py-2.5 bg-gray-50 border ${usernameError ? 'border-red-500 text-red-600' : 'border-gray-200'} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm`}
                                        value={newModerator.username}
                                        onChange={(e) => {
                                            setUsernameError('');
                                            setNewModerator({ ...newModerator, username: e.target.value.toLowerCase().replace(/\s+/g, '') });
                                        }}
                                    />
                                    {usernameError && (
                                        <p className="text-red-500 text-[13px] mt-1 text-left">{usernameError}</p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider">Email Address</label>
                                    <input
                                        required
                                        type="email"
                                        placeholder="Enter Email Address"
                                        className={`w-full px-4 py-2.5 bg-gray-50 border ${emailError ? 'border-red-500 text-red-600' : 'border-gray-200'} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm`}
                                        value={newModerator.email}
                                        onChange={(e) => {
                                            setEmailError('');
                                            setNewModerator({ ...newModerator, email: e.target.value.toLowerCase() });
                                        }}
                                    />
                                    {emailError && (
                                        <p className="text-red-500 text-[13px] mt-1 text-left">{emailError}</p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider">Phone Number</label>
                                    <PhoneInput
                                        name="phone"
                                        value={newModerator.phone}
                                        onChange={(e) => setNewModerator({ ...newModerator, phone: e.target.value })}
                                        label={null}
                                        containerClassName="w-full relative"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider">Password</label>
                                    <div className="relative">
                                        <input
                                            required
                                            type={showPassword ? "text" : "password"}
                                            placeholder="Enter Password"
                                            className={`w-full px-4 py-2.5 bg-gray-50 border ${passwordError ? 'border-red-500 text-red-600' : 'border-gray-200'} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all pr-12 text-sm`}
                                            value={newModerator.password}
                                            onChange={(e) => {
                                                setPasswordError('');
                                                setNewModerator({ ...newModerator, password: e.target.value });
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

                                <div className="space-y-1.5">
                                    <label className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider">Gender</label>
                                    <div className="relative">
                                        <select
                                            required
                                            value={newModerator.gender}
                                            onChange={(e) => setNewModerator({ ...newModerator, gender: e.target.value })}
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all appearance-none cursor-pointer text-sm"
                                        >
                                            <option value="" disabled>Select Gender</option>
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                        </select>
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 sm:p-6 border-t border-gray-100 flex gap-3 shrink-0 bg-white">
                                <button
                                    type="button"
                                    onClick={handleAttemptClose}
                                    className="flex-1 py-2.5 sm:py-3 px-4 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200 transition-colors text-sm sm:text-base"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={Boolean(usernameError || emailError)}
                                    className="flex-[2] py-2.5 sm:py-3 px-4 bg-gradient-to-r from-[#4E60FF] to-[#A269FF] text-white font-bold rounded-xl hover:opacity-90 transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                                >
                                    Next
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Step 2: Assign Moderator Modal (Shared Component) */}
            <AssignModeratorModal
                isOpen={isAssignModalOpen}
                onClose={() => setIsAssignModalOpen(false)}
                onSave={handleFinalCreate}
            />

            {/* Unsaved Changes Warning Modal */}
            <UnsavedChangesModal
                isOpen={showModal}
                onProceed={handleLeave}
                onCancel={handleStay}
            />
        </div>
    );
};

export default ModeratorsPage;

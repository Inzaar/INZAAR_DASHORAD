import React, { useEffect, useRef, useState } from "react";
import Sidebar from "@/components/layouts/SideBar";
import Navbar from "@/components/layouts/NavBar";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getUserProfileById, assignUserRole, deleteUser, restoreUser } from "@/api/user";
import { RiDeleteBin6Fill, RiAlertFill, RiInformationFill } from "react-icons/ri";
import toast from "react-hot-toast";
import GradiantButton from "@/components/ui/buttons/GradiantButton";
import deactivate from "@/assets/images/deactivate.png";
import ModeratorProfileComponent from "../components/moderator/ModeratorProfileComponent";
import StudentPerformance from "../components/student/StudentPerformance";
import WithdrawalHistory from "../components/student/WithdrawalHistory";
import StudentCourseDashboard from "../components/student/StudentCourseDashboard";
import StudentCertificates from "../components/student/StudentCertificates";
import StudentSubmissions from "../components/student/StudentSubmissions";
import AssignModeratorModal from "../components/student/AssignModeratorModal";
import { BsThreeDotsVertical, BsChatDotsFill } from "react-icons/bs";
import { FaWhatsapp } from "react-icons/fa";

const StudentDetailsPage = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const { id } = useParams();
    const [profileData, setProfileData] = useState(null);
    const [, setLoading] = useState(true);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');
    const [activeTab, setActiveTab] = useState(() => {
        if (tabParam && ['Profile', 'Performance', 'Courses', 'Certificates', 'Submissions'].includes(tabParam)) {
            return tabParam;
        }
        return 'Profile';
    });
    useEffect(() => {
        if (tabParam && ['Profile','Performance','Courses','Certificates','Submissions'].includes(tabParam)) setActiveTab(tabParam);
        else if (searchParams.get('courseId') && searchParams.get('lectureId')) setActiveTab('Courses');
    }, [tabParam, searchParams]);
    const { user } = useAuth();
    useEffect(() => {
        setActiveTab(tabParam && ['Profile','Performance','Courses','Certificates','Submissions'].includes(tabParam) ? tabParam : 'Profile');
    }, [id, tabParam]);
    const [open, setOpen] = useState(false);
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [isIncompleteCourseModalOpen, setIsIncompleteCourseModalOpen] = useState(false);
    const [isModerator, setIsModerator] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState(() => {
        return localStorage.getItem(`studentCategory_${id}`) || "";
    });
    const dropdownRef = useRef(null);

    useEffect(() => {
        if (selectedCategory) {
            localStorage.setItem(`studentCategory_${id}`, selectedCategory);
        } else {
            localStorage.removeItem(`studentCategory_${id}`);
        }
    }, [selectedCategory, id]);

    // outside click close for dropdown
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        const fetchProfileData = async () => {
            try {
                setLoading(true);
                setProfileData(null);
                const res = await getUserProfileById(id);
                if (res?.data) {
                    setProfileData(res.data);
                }
            } catch (error) {
                console.error("Error fetching student profile data:", error);
            } finally {
                setLoading(false);
            }
        };
        if (id) fetchProfileData();
    }, [id]);

    useEffect(() => {
        if (profileData?.user) {
            setIsModerator(profileData.user.role === 'moderator' || profileData.user.role === 'admin');
        }
    }, [profileData]);

    const handleDeactivate = async () => {
        try {
            await deleteUser(id);
            toast.success("Student deactivated successfully!");
            // Re-fetch to update isDeleted status
            const res = await getUserProfileById(id);
            if (res?.data) setProfileData(res.data);
        } catch (err) {
            toast.error("Failed to deactivate student");
            console.error(err);
        }
    };

    const handleRestore = async () => {
        try {
            await restoreUser(id);
            toast.success("Student restored successfully!");
            // Re-fetch to update isDeleted status
            const res = await getUserProfileById(id);
            if (res?.data) setProfileData(res.data);
        } catch (err) {
            toast.error("Failed to restore student");
            console.error(err);
        }
    };

    const handleSwitchAsModeratorClick = () => {
        if (profileData?.user?.isDeleted) return;

        if (!isModerator) {
            console.log("data ...................", profileData?.enrolledCourses);
            const enrolledCourses = profileData?.enrolledCourses || [];
            const requiredCourse = enrolledCourses.find(c =>
                c.customCourseId && c.customCourseId.startsWith("QKMI")
            );

            const isCourseCompleted = requiredCourse && (
                requiredCourse.isCompleted ||
                (requiredCourse.totalLectures > 0 && requiredCourse.completedLecturesCount >= requiredCourse.totalLectures)
            );

            if (!isCourseCompleted) {
                setIsIncompleteCourseModalOpen(true);
                return;
            }
        }

        setIsAssignModalOpen(true);
    };

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    if (!user) {
        navigate("/login");
        return null;
    }

    const tabs = ["Profile", "Performance", "Courses", "Certificates", "Submissions"];

    return (
        <div className="h-screen w-screen flex items-center justify-center">
            <div className="relative w-full max-w-[1920px] max-h-[1680px] mx-auto flex flex-col bg-[#F8F9FA] font-sans text-slate-800 h-screen overflow-hidden gap-4">
                <Navbar onMenuClick={toggleSidebar} />

                <div className="flex flex-col lg:flex-row px-2 sm:px-4 gap-4 flex-1 overflow-hidden relative pb-4">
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
                            ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}
                        `}
                    />

                    <main className="flex-1 overflow-y-auto no-scrollbar scrollbar-hide" style={{ msOverflowStyle: "none", scrollbarWidth: "none" }}>
                        <div className="py-2 sm:py-4 px-1 sm:px-0 sm:pr-2">
                            <div className="bg-white shadow-sm rounded-xl p-3 sm:p-5">
                                {/* Header Title and Back Button */}
                                <div className="flex flex-row items-center justify-between gap-3 mb-4 flex-wrap">
                                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                                        <h1 className="text-base sm:text-2xl font-bold text-gray-800 flex items-center gap-2">
                                            Profile
                                            {selectedCategory && (
                                                <span className="px-2.5 py-0.5 rounded-md bg-blue-100 text-[#3758EE] text-xs sm:text-sm font-semibold">
                                                    {selectedCategory}
                                                </span>
                                            )}
                                        </h1>
                                    </div>
                                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                                        <button
                                            onClick={() => {
                                                if (profileData?.user?.phone) {
                                                    const phone = profileData.user.phone.replace(/\D/g, '');
                                                    window.open(`https://wa.me/${phone}`, '_blank');
                                                } else {
                                                    toast.error("Phone number not available");
                                                }
                                            }}
                                            className="flex items-center gap-1.5 sm:gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white px-3 sm:px-5 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-medium transition-colors shadow-sm"
                                        >
                                            <span>WhatsApp</span> <FaWhatsapp size={14} className="sm:w-[15px] sm:h-[15px]" />
                                        </button>
                                        <button
                                            onClick={() => navigate(-1)}
                                            className="flex items-center justify-center bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] hover:from-[#7C3AED] hover:to-[#4F46E5] text-white px-3 sm:px-5 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-medium shadow-sm transition-all"
                                        >
                                            Back to list
                                        </button>
                                    </div>
                                </div>

                                {/* Tabs and Actions Bar */}
                                <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 border-b border-gray-100 pb-3 sm:pb-4 mb-4">
                                    <div className="flex items-center bg-gray-100 rounded-lg p-1 w-full xl:w-auto shrink-0 overflow-x-auto no-scrollbar scrollbar-hide py-1">
                                        {tabs.map((tab) => (
                                            <button
                                                key={tab}
                                                onClick={() => setActiveTab(tab)}
                                                className={`px-2.5 min-[360px]:px-3 sm:px-4 py-1 sm:py-1.5 text-xs sm:text-sm font-medium transition-all whitespace-nowrap rounded-md shrink-0 ${activeTab === tab
                                                    ? 'bg-white text-gray-800 shadow-sm'
                                                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
                                                    }`}
                                            >
                                                {tab}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="flex items-center justify-between xl:justify-end gap-2.5 sm:gap-3.5 w-full xl:w-auto">
                                        <span className="text-xs sm:text-sm text-gray-500 font-medium whitespace-nowrap">
                                            Joining: <span className="text-gray-800 font-semibold">{profileData?.user?.createdAt ? new Date(profileData.user.createdAt).toLocaleDateString() : '10/04/2025'}</span>
                                        </span>

                                        <div className="flex items-center gap-2 sm:gap-3">
                                            {user?.role === 'admin' && (
                                                <select
                                                    value={selectedCategory}
                                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                                    className="px-2.5 sm:px-3 py-1 sm:py-1.5 border border-gray-200 rounded-md text-xs sm:text-sm text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#3758EE] focus:border-[#3758EE] bg-white transition-colors cursor-pointer w-28 sm:w-36"
                                                >
                                                    <option value="" disabled>Set Category</option>
                                                    <option value="A">Category A</option>
                                                    <option value="B">Category B</option>
                                                    <option value="C">Category C</option>
                                                    <option value="D">Category D</option>
                                                </select>
                                            )}

                                            {/* Direct action buttons on 2xl+ */}
                                            <div className="hidden 2xl:flex items-center gap-3">
                                                {!profileData?.user?.isDeleted ? (
                                                    <button
                                                        onClick={() => setIsDeleteModalOpen(true)}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs sm:text-sm font-medium transition-all shadow-xs"
                                                    >
                                                        <img src={deactivate} alt="Deactivate" className="w-3.5 h-3.5 object-contain" />
                                                        Deactivate
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => setIsRestoreModalOpen(true)}
                                                        className="bg-gradient-to-r from-[#FF4E4E] to-[#E52222] hover:opacity-90 text-white px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition flex items-center justify-center gap-1.5 shadow-sm shadow-red-500/30"
                                                    >
                                                        <RiDeleteBin6Fill className="rotate-180" size={14} /> Restore
                                                    </button>
                                                )}

                                                {user?.role === 'admin' && (
                                                    <div className="flex items-center gap-2">
                                                        <span className={`text-xs sm:text-sm font-medium whitespace-nowrap ${profileData?.user?.isDeleted ? 'text-gray-400' : 'text-gray-600'}`}>
                                                            Switch as Moderator
                                                        </span>
                                                        <label className={`relative inline-flex items-center ${profileData?.user?.isDeleted ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} scale-85`}>
                                                            <input
                                                                type="checkbox"
                                                                className="sr-only peer"
                                                                checked={isModerator}
                                                                disabled={profileData?.user?.isDeleted}
                                                                onChange={() => {
                                                                    handleSwitchAsModeratorClick();
                                                                }}
                                                            />
                                                            <div className="w-10 h-5.5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-[#3758EE]"></div>
                                                        </label>
                                                    </div>
                                                )}
                                            </div>

                                            {/* 3-dot actions — visible on screens < 2xl */}
                                            <div ref={dropdownRef} className="relative 2xl:hidden">
                                                <button
                                                    onClick={() => setOpen(!open)}
                                                    className="p-1.5 sm:p-2 rounded-md hover:bg-gray-100 text-gray-500 transition-colors"
                                                    aria-label="More actions"
                                                >
                                                    <BsThreeDotsVertical size={18} className="sm:w-5 sm:h-5 text-gray-600" />
                                                </button>
                                                {open && (
                                                    <div className="absolute right-0 top-full mt-1 w-56 bg-white border border-gray-100 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in duration-200 origin-top-right">
                                                        {/* Navigation Section — hidden on md+ since tabs show outside */}
                                                        <div className="md:hidden mb-2 pb-2 border-b border-gray-100">
                                                            <p className="px-4 py-1 text-[11px] font-bold text-gray-400 uppercase tracking-widest">Navigation</p>
                                                            {tabs.map((tab) => (
                                                                <button
                                                                    key={tab}
                                                                    onClick={() => {
                                                                        setActiveTab(tab);
                                                                        setOpen(false);
                                                                    }}
                                                                    className={`flex items-center w-full px-4 py-2.5 text-sm font-medium rounded-md transition-colors ${activeTab === tab
                                                                        ? 'bg-blue-50 text-[#3758EE]'
                                                                        : 'text-gray-600 hover:bg-gray-50'
                                                                        }`}
                                                                >
                                                                    {tab}
                                                                </button>
                                                            ))}
                                                        </div>

                                                        {/* Actions Section */}
                                                        <p className="px-4 py-1 text-[11px] font-bold text-gray-400 uppercase tracking-widest">Actions</p>
                                                        {!profileData?.user?.isDeleted ? (
                                                            <button
                                                                onClick={() => { setIsDeleteModalOpen(true); setOpen(false); }}
                                                                className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 rounded-md transition-colors text-left font-sans"
                                                            >
                                                                <img src={deactivate} alt="Deactivate" className="w-4 h-4 object-contain opacity-70" />
                                                                Deactivate Profile
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => { setIsRestoreModalOpen(true); setOpen(false); }}
                                                                className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors text-left font-sans"
                                                            >
                                                                <RiDeleteBin6Fill className="w-4 h-4 rotate-180" /> Restore Profile
                                                            </button>
                                                        )}
                                                        {user?.role === 'admin' && (
                                                            <div className={`flex items-center justify-between px-4 py-3 text-sm font-medium rounded-md transition-colors ${profileData?.user?.isDeleted ? 'text-gray-400 hover:bg-transparent' : 'text-gray-600 hover:bg-gray-50'}`}>
                                                                <span>Switch as Moderator</span>
                                                                <label className={`relative inline-flex items-center ${profileData?.user?.isDeleted ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} scale-[0.8]`}>
                                                                    <input
                                                                        type="checkbox"
                                                                        className="sr-only peer"
                                                                        checked={isModerator}
                                                                        disabled={profileData?.user?.isDeleted}
                                                                        onChange={() => {
                                                                            handleSwitchAsModeratorClick();
                                                                        }}
                                                                    />
                                                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#3758EE]"></div>
                                                                </label>
                                                            </div>
                                                        )}
                                                        <button
                                                            onClick={() => {
                                                                if (profileData?.user?.phone) {
                                                                    const phone = profileData.user.phone.replace(/\D/g, '');
                                                                    window.open(`https://wa.me/${phone}`, '_blank');
                                                                    setOpen(false);
                                                                } else {
                                                                    toast.error("Phone number not available");
                                                                }
                                                            }}
                                                            className="flex items-center justify-between w-full px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 rounded-md transition-colors text-left font-sans"
                                                        >
                                                            WhatsApp <FaWhatsapp size={16} className="text-[#25D366]" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Content Area */}
                                {activeTab === "Profile" ? (
                                    <ModeratorProfileComponent profileData={profileData} setProfileData={setProfileData} type="student" />
                                ) : activeTab === "Performance" ? (
                                    <StudentPerformance profileData={profileData} />
                                ) : activeTab === "Courses" ? (
                                    <>
                                      <WithdrawalHistory courses={profileData?.withdrawnCourses} />
                                      {(profileData?.enrolledCourses?.length > 0 || !profileData?.withdrawnCourses?.length) &&
                                        <StudentCourseDashboard key={id} profileData={profileData} />}
                                    </>
                                ) : activeTab === "Certificates" ? (
                                    <StudentCertificates profileData={profileData} />
                                ) : activeTab === "Submissions" ? (
                                    <StudentSubmissions profileData={profileData} />
                                ) : (
                                    <div className="min-h-[400px] flex items-center justify-center text-gray-400 bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
                                        {activeTab} Content (Coming Soon)
                                    </div>
                                )}

                                <AssignModeratorModal
                                    isOpen={isAssignModalOpen}
                                    initialTier={profileData?.user?.role === 'moderator' ? profileData?.user?.moderatorTier : ''}
                                    assignedFeatures={profileData?.user?.assignedFeatures || []}
                                    onClose={() => setIsAssignModalOpen(false)}
                                    onSave={async (data) => {
                                        try {
                                            await assignUserRole(id, {
                                                role: data.selectedRole || "moderator",
                                                moderatorTier: data.moderatorTier,
                                                assignedFeatures: data.features
                                            });
                                            toast.success("Moderator assigned successfully!");
                                            setIsAssignModalOpen(false);
                                            // Re-fetch to update state
                                            const res = await getUserProfileById(id);
                                            if (res?.data) {
                                                setProfileData(res.data);
                                            }
                                        } catch (err) {
                                            toast.error(err?.response?.data?.message || "Failed to assign moderator");
                                            console.error(err);
                                        }
                                    }}
                                />

                                {/* Deactivate/Delete Confirmation Modal */}
                                {isDeleteModalOpen && (
                                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 font-sans text-left">
                                        <div className="bg-white w-full max-w-[450px] flex flex-col rounded-[24px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
                                            <div className="flex items-center gap-3 px-8 py-6 border-b border-gray-50 flex-shrink-0">
                                                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center shadow-sm">
                                                    <RiDeleteBin6Fill className="text-red-600 w-5 h-5" />
                                                </div>
                                                <h2 className="text-[22px] font-bold text-gray-800">Confirm Deactivation</h2>
                                            </div>
                                            <div className="px-8 py-6 flex-1 text-gray-600 text-sm">
                                                Are you sure you want to deactivate <span className="font-bold">{profileData?.user?.firstname} {profileData?.user?.lastname}</span>?
                                                This will soft-delete their profile and disable their active roles.
                                            </div>
                                            <div className="px-8 py-5 flex flex-col sm:flex-row justify-between items-center gap-4 border-t border-gray-50 flex-shrink-0 bg-white">
                                                <button onClick={() => setIsDeleteModalOpen(false)} className="w-full sm:w-auto px-10 py-3 bg-[#F5F5F5] text-gray-600 rounded-[12px] font-bold text-sm hover:bg-gray-200 transition-all active:scale-95">
                                                    No, Cancel
                                                </button>
                                                <button onClick={() => { setIsDeleteModalOpen(false); handleDeactivate(); }} className="w-full sm:w-auto px-10 py-3 bg-gradient-to-r from-[#FF4E4E] to-[#E52222] text-white rounded-[12px] font-bold text-sm shadow-lg shadow-red-500/30 hover:opacity-90 transition-all active:scale-95">
                                                    Yes, Deactivate
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Restore Confirmation Modal */}
                                {isRestoreModalOpen && (
                                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 font-sans text-left">
                                        <div className="bg-white w-full max-w-[450px] flex flex-col rounded-[24px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
                                            <div className="flex items-center gap-3 px-8 py-6 border-b border-gray-50 flex-shrink-0">
                                                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center shadow-sm">
                                                    <RiDeleteBin6Fill className="text-[#E52222] w-5 h-5 rotate-180" />
                                                </div>
                                                <h2 className="text-[22px] font-bold text-gray-800">Confirm Restoration</h2>
                                            </div>
                                            <div className="px-8 py-6 flex-1 text-gray-600 text-sm">
                                                Are you sure you want to restore <span className="font-bold">{profileData?.user?.firstname} {profileData?.user?.lastname}</span>?
                                                This will make the student active and visible in the general lists again.
                                            </div>
                                            <div className="px-8 py-5 flex flex-col sm:flex-row justify-between items-center gap-4 border-t border-gray-50 flex-shrink-0 bg-white">
                                                <button onClick={() => setIsRestoreModalOpen(false)} className="w-full sm:w-auto px-10 py-3 bg-[#F5F5F5] text-gray-600 rounded-[12px] font-bold text-sm hover:bg-gray-200 transition-all active:scale-95">
                                                    No, Cancel
                                                </button>
                                                <button onClick={() => { setIsRestoreModalOpen(false); handleRestore(); }} className="w-full sm:w-auto px-10 py-3 bg-gradient-to-r from-[#FF4E4E] to-[#E52222] text-white rounded-[12px] font-bold text-sm shadow-lg shadow-red-500/30 hover:opacity-90 transition-all active:scale-95">
                                                    Yes, Restore
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                                {/* Incomplete Required Course Warning Modal */}
                                {isIncompleteCourseModalOpen && (
                                    <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 font-sans text-left">
                                        <div className="bg-white w-full max-w-[460px] flex flex-col rounded-[24px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                                            <div className="pt-8 pb-4 px-6 flex flex-col items-center text-center">
                                                <div className="w-16 h-16 bg-amber-50 border border-amber-100 rounded-2xl flex items-center justify-center text-amber-500 mb-4 shadow-sm">
                                                    <RiAlertFill className="w-8 h-8 text-amber-500" />
                                                </div>
                                                <h3 className="text-xl font-extrabold text-gray-800 tracking-tight">
                                                    Course Completion Required
                                                </h3>
                                                <p className="text-gray-500 text-sm mt-2 leading-relaxed px-2">
                                                    To switch this student to a Moderator, completing the course <span className="font-bold text-gray-800 bg-amber-50 text-amber-800 px-2 py-0.5 rounded border border-amber-200/60 inline-block my-1">"Quran ka Matlob Insaan"</span> is mandatory.
                                                </p>
                                                <div className="mt-4 p-3.5 bg-red-50/80 border border-red-100 rounded-xl text-left w-full flex items-start gap-2.5">
                                                    <RiInformationFill className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                                                    <p className="text-xs text-red-700 font-medium leading-normal">
                                                        This student has not completed this course yet and cannot be assigned as a moderator.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="px-6 pb-6 pt-2 flex items-center justify-center">
                                                <button
                                                    onClick={() => setIsIncompleteCourseModalOpen(false)}
                                                    className="w-full bg-[#3758EE] hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl transition-all shadow-md shadow-blue-500/20 active:scale-[0.98] text-sm"
                                                >
                                                    Understood
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </main>
                </div>
                <style dangerouslySetInnerHTML={{
                    __html: `
                        .no-scrollbar::-webkit-scrollbar { display: none; }
                        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
                    `
                }} />
            </div>
        </div>
    );
};

export default StudentDetailsPage;

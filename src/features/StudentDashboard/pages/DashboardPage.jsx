import React, { useEffect, useRef, useState } from 'react';
import Sidebar from '@/components/layouts/SideBar';
import { Calendar18 } from '@/components/shared/Calender';
import HoursSpentCard from '@/components/shared/HoursSpentCard';
import LectureCard from '@/components/shared/LectureCard';
import GradiantButton from '@/components/ui/buttons/GradiantButton';
import Navbar from '@/components/layouts/NavBar';
import StatusTable from '@/components/ui/statusTable/StatusTable';
import Analytics from '../components/Analytics';
import EnrolledCourse from '../components/EnrolledCourse';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { getUserProfile } from '@/api/dashboards';
import { Loader } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const DashboardPage = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isLectureDropdownOpen, setIsLectureDropdownOpen] = useState(false);
    const [selectedLectureFilter, setSelectedLectureFilter] = useState("");
    const lectureDropdownRef = useRef(null);
    const lecturesContainerRef = useRef(null);
    const ongoingCardRef = useRef(null);
    const [userData, setUserData] = useState(null);
    const [loading, setLoading] = useState(true);
    // const userId = localStorage.getItem('userId');
    // const firstName = localStorage.getItem('firstName');
    const [userCourses, setUserCourses] = useState([]);

    const enrolledCoursesList = userCourses?.enrolledCourses || [];
    const totalCompleted = enrolledCoursesList.reduce((sum, course) => sum + Math.min(course.completedLecturesCount || course.completedLectures || 0, course.totalLectures || 0), 0);
    const totalLectures = enrolledCoursesList.reduce((sum, course) => sum + (course.totalLectures || 0), 0);
    const progressPercentage = userCourses?.stats?.overallProgress !== undefined
        ? Math.min(100, Math.max(0, userCourses.stats.overallProgress))
        : (totalLectures > 0 ? Math.min(100, Math.round((totalCompleted / totalLectures) * 100)) : 0);

    // useEffect(() => {
    //     const fetchUserProfile = async () => {
    //         setLoading(true);
    //         try {
    //             const res = await login({ "email": "johndoe@example.com", "password": "Password123!" });
    //             console.log(res.data.data.user);
    //             setUserData(res.data.data.user);
    //         } catch (error) {
    //             console.log(error);
    //         } finally {
    //             setLoading(false);
    //         }
    //     }
    //     fetchUserProfile();
    // }, [])

    const { user } = useAuth();
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => {
        if (!user) {
            navigate('/login');
            return;
        }

        if (user.role === 'guest') {
            setUserCourses({ enrolledCourses: [] });
            setUserData(user);
            setLoading(false);
            return;
        }

        const fetchStudentDashboard = async () => {
            setLoading(true);
            try {
                const res = await getUserProfile();
                setUserCourses(res.data.data);
                setUserData(res.data.data.user);
                // console.log("userCourses", userCourses)
            } catch (error) {
                console.log(error);
                if (error.response && error.response.status === 401) {
                    navigate('/login');
                }
            } finally {
                setLoading(false);
            }
        }
        fetchStudentDashboard();
    }, [user, navigate])

    // Extract valid course objects for dropdown to prevent identical name conflicts
    const lectureOptions = React.useMemo(() => userCourses?.enrolledCourses?.map(c => ({ _id: c._id, title: c.title })) || [], [userCourses?.enrolledCourses]);
    // Set default selection when courses load
    useEffect(() => {
        if (lectureOptions.length > 0 && !selectedLectureFilter) {
            setSelectedLectureFilter(lectureOptions[0]._id);
        }
    }, [lectureOptions, selectedLectureFilter, userCourses]); // Run when userCourses updates

    // Close dropdown on click outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (lectureDropdownRef.current && !lectureDropdownRef.current.contains(event.target)) {
                setIsLectureDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Find the selected course data by its unique _id
    const selectedCourseData = userCourses?.enrolledCourses?.find(course =>
        course._id === selectedLectureFilter
    );

    const ongoingProgressPercentage = selectedCourseData?.progress !== undefined
        ? Math.min(100, Math.max(0, selectedCourseData.progress))
        : (selectedCourseData && selectedCourseData.totalLectures > 0
            ? Math.min(100, Math.round((Math.min(selectedCourseData.completedLecturesCount || selectedCourseData.completedLectures || 0, selectedCourseData.totalLectures) / selectedCourseData.totalLectures) * 100))
            : 0);

    const processedLectures = React.useMemo(() => {
        const rawLectures = selectedCourseData?.lectures || [];
        if (!rawLectures || rawLectures.length === 0) return [];
        let previousCompleted = true;
        return rawLectures.map((lecture, index) => {
            const prog = typeof lecture.lectureProgress === 'string'
                ? parseInt(lecture.lectureProgress) || 0
                : (lecture.progress || 0);
            const isCompleted = !!lecture.isCompleted || prog >= ((typeof selectedCourseData?.unlockCriteria === 'number') ? selectedCourseData.unlockCriteria : 90);

            let isLocked = false;
            if (index > 0) {
                if (!previousCompleted && prog === 0 && !isCompleted) {
                    isLocked = true;
                }
            }

            previousCompleted = isCompleted;

            return {
                ...lecture,
                isLocked,
                isCompleted
            };
        });
    }, [selectedCourseData]);

    const ongoingIndex = React.useMemo(() => {
        if (!processedLectures || processedLectures.length === 0) return 0;

        // 1. First priority: any lecture partially in-progress
        const inProgressIdx = processedLectures.findIndex(l => {
            const prog = typeof l.lectureProgress === 'string'
                ? parseInt(l.lectureProgress) || 0
                : (l.progress || 0);
            return !l.isCompleted && prog > 0;
        });
        if (inProgressIdx !== -1) return inProgressIdx;

        // 2. Second priority: first unlocked lecture that is not completed
        const firstIncompleteIdx = processedLectures.findIndex(l => !l.isCompleted && !l.isLocked);
        if (firstIncompleteIdx !== -1) return firstIncompleteIdx;

        // 3. Fallback: first uncompleted lecture
        const anyIncompleteIdx = processedLectures.findIndex(l => !l.isCompleted);
        if (anyIncompleteIdx !== -1) return anyIncompleteIdx;

        return 0;
    }, [processedLectures]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (ongoingCardRef.current && lecturesContainerRef.current) {
                const isRtl = document.documentElement.dir === 'rtl';
                if (isRtl) {
                    ongoingCardRef.current.scrollIntoView({
                        behavior: 'smooth',
                        inline: 'start',
                        block: 'nearest'
                    });
                } else {
                    const container = lecturesContainerRef.current;
                    const card = ongoingCardRef.current;
                    container.scrollTo({
                        left: card.offsetLeft,
                        behavior: 'smooth'
                    });
                }
            }
        }, 150);
        return () => clearTimeout(timer);
    }, [selectedLectureFilter, ongoingIndex]);

    const filteredLectures = processedLectures;
    const toggleSidebar = () => {
        setIsSidebarOpen(!isSidebarOpen);
    };

    // Removed global loading to show fetching state inside components as requested
    // if (loading) {
    //     return (
    //         <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#F8F9FA]">
    //             <Loader className="w-10 h-10 text-[#3758EE] animate-spin mb-4" />
    //             <p className="text-[#6A6F78] font-medium animate-pulse">Loading dashboard...</p>
    //         </div>
    //     );
    // }

    return (
        <div className="h-screen w-screen flex items-center justify-center">
            <div className="relative w-full max-w-[1920px] max-h-[1680px] mx-auto flex flex-col bg-[#F8F9FA] font-sans text-slate-800 h-screen overflow-hidden gap-2 sm:gap-4">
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

                    <main className="flex-1 min-w-0 min-h-0 overflow-y-auto no-scrollbar scrollbar-hide" style={{
                        msOverflowStyle: 'none',
                        scrollbarWidth: 'none'
                    }}>
                        <div className="pt-2 sm:pt-4 pb-4 px-1 sm:px-2">
                            <div className="flex justify-between items-start mb-3 sm:mb-6 md:mb-8 gap-2 sm:gap-4 w-full">
                                <div className="min-w-0 flex-1">
                                    <h2 className="text-[15px] min-[430px]:text-[19px] min-[641px]:text-2xl font-bold text-gray-900 mb-0.5 sm:mb-1 leading-tight pt-1 sm:pt-2 pb-0.5 sm:pb-1 flex items-center gap-1.5 flex-wrap">
                                        <span className="truncate">{t('welcome_user', 'Welcome, ')} {t(userData?.firstname || userData?.name || user?.firstname || user?.name || 'User')}</span>
                                        <span>👋🏻</span>
                                    </h2>
                                    <p className="text-gray-500 text-xs min-[430px]:text-sm min-[641px]:text-base leading-relaxed">
                                        {t('lets_learn_something_new_today', "Let's learn something new today!")}
                                    </p>
                                </div>
                                <GradiantButton onClick={() => navigate('/courses')} className="max-[600px]:hidden shrink-0 px-5 sm:px-6 py-2.5 bg-[#3758EE] text-white font-medium rounded-lg hover:bg-blue-700 shadow-lg shadow-blue-500/30 whitespace-nowrap">
                                    {t('enroll_new_course', 'Enroll New Course')}
                                </GradiantButton>
                                <div className="relative group max-[600px]:inline-flex hidden shrink-0">
                                    <GradiantButton
                                        onClick={() => navigate('/courses')}
                                        className="items-center justify-center text-2xl w-9 h-9 p-0 bg-[#3758EE] text-white font-medium rounded-lg hover:bg-blue-700 shadow-lg shadow-blue-500/30"
                                    >
                                        +
                                    </GradiantButton>
                                    {/* Hover White Tooltip / Toaster on bottom */}
                                    <div className="absolute top-full right-0 mt-2 pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-200 z-50 transform -translate-y-1 group-hover:translate-y-0">
                                        <div className="bg-white text-gray-800 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap flex items-center relative border border-gray-200">
                                            <div className="absolute -top-1 right-3 w-2 h-2 bg-white border-t border-l border-gray-200 rotate-45"></div>
                                            <span className="relative z-10">{t('enroll_new_course', 'Enroll New Course')}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="gap-3.5 sm:gap-6">
                                <div className="flex flex-col gap-3.5 sm:gap-6">
                                    <Analytics userCourses={userCourses} name={t('performance_overview', 'Performance Overview')} percentageOverride={progressPercentage} />

                                    <div className='flex flex-col min-[768px]:flex-row w-full gap-3.5 sm:gap-5 xl:gap-6 min-w-0'>
                                        <div className="w-full min-[768px]:flex-1 min-w-0 bg-white rounded-xl sm:rounded-lg flex flex-col p-3 sm:p-4 shadow-sm">
                                            <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-3 sm:mb-4 leading-snug">{t("enrolled_courses", "Enrolled Courses")}</h3>
                                            <EnrolledCourse userCourses={userCourses?.enrolledCourses} loading={loading} />
                                        </div>
                                        <div className="hidden min-[768px]:flex min-[768px]:w-[270px] lg:w-[260px] xl:w-[290px] shrink-0 flex-col">
                                            <Calendar18 className="w-full h-full flex-1" />
                                        </div>
                                    </div>

                                    <div className="flex flex-col min-[900px]:flex-row gap-3.5 sm:gap-5 xl:gap-6 w-full min-w-0">
                                        <HoursSpentCard className="w-full shadow-sm min-[900px]:flex-1 min-w-0" userCourses={userCourses} name={t('hours_spent', 'Hours Spent')} />

                                        {/* Mobile Calendar - Visible only below 768px */}
                                        <div className="min-[768px]:hidden w-full bg-white rounded-xl shadow-sm">
                                            <Calendar18 className="w-full h-auto min-h-[310px] sm:min-h-[340px]" />
                                        </div>

                                        <div className="w-full min-[900px]:w-[46%] xl:w-[44%] min-[1400px]:w-[48%] shrink-0 min-w-0 flex flex-col gap-3 sm:gap-5 bg-white rounded-xl sm:rounded-lg p-3 sm:p-4 shadow-sm">
                                            <div className="flex justify-between items-center gap-2 min-w-0">
                                                <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-snug shrink-0">{t("ongoing_lectures", "Ongoing Lectures")}</h3>
                                                <div className="relative z-20 min-w-0 flex-1 flex justify-end" ref={lectureDropdownRef}>
                                                    <button
                                                        onClick={() => setIsLectureDropdownOpen(!isLectureDropdownOpen)}
                                                        className="flex items-center gap-1.5 sm:gap-2 bg-gray-100/80 rounded-lg px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-sm text-xs sm:text-sm text-gray-700 hover:bg-gray-100 transition-colors w-full max-w-[160px] sm:max-w-[210px] min-w-0 justify-between"
                                                    >
                                                        <span className="truncate flex-1 text-left">
                                                            {t(selectedCourseData?.title, selectedCourseData?.title) || t('select_course', 'Select Course')}
                                                        </span>
                                                        <svg
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            width="14"
                                                            height="14"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="2"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform duration-200 ${isLectureDropdownOpen ? 'rotate-180' : ''}`}
                                                        >
                                                            <path d="m6 9 6 6 6-6" />
                                                        </svg>
                                                    </button>

                                                    {isLectureDropdownOpen && (
                                                        <div className="absolute top-full mt-1 right-0 w-[calc(100vw-3rem)] max-w-[260px] bg-white rounded-lg shadow-xl border border-gray-100 py-1 animate-in fade-in zoom-in-95 duration-100 z-50 max-h-[300px] overflow-y-auto no-scrollbar">
                                                            {lectureOptions.length > 0 ? (
                                                                lectureOptions.map((option) => (
                                                                    <button
                                                                        key={option._id}
                                                                        onClick={() => {
                                                                            setSelectedLectureFilter(option._id);
                                                                            setIsLectureDropdownOpen(false);
                                                                        }}
                                                                        className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 transition-colors ${selectedLectureFilter === option._id ? 'text-blue-600 font-medium bg-blue-50' : 'text-gray-700'}`}
                                                                    >
                                                                        {t(option.title, option.title)}
                                                                    </button>
                                                                ))
                                                            ) : (
                                                                loading ? (
                                                                    <div className="flex justify-center p-4">
                                                                        <Loader className="w-8 h-8 text-[#3758EE] animate-spin" />
                                                                    </div>
                                                                ) : (
                                                                    <div className="px-3 py-2 text-sm text-gray-400">{t('no_courses_found', 'No courses found')}</div>
                                                                )
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div ref={lecturesContainerRef} className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 no-scrollbar relative" style={{ scrollbarWidth: 'none' }}>
                                                {loading ? (
                                                    <div className="flex gap-3 sm:gap-4 overflow-hidden w-full">
                                                        {[1, 2, 3].map((item) => (
                                                            <div
                                                                key={item}
                                                                className="w-[220px] min-[380px]:w-[240px] sm:w-[273px] h-[130px] min-[380px]:h-[142px] sm:h-[161px] rounded-[16px] sm:rounded-[20px] md:rounded-[23px] bg-gray-200/90 p-2.5 min-[380px]:p-3 sm:p-4 flex flex-col justify-between shrink-0 animate-pulse border border-gray-100"
                                                            >
                                                                <div className="flex justify-between items-start gap-2">
                                                                    <div className="flex flex-col gap-1.5 w-3/4">
                                                                        <div className="h-3.5 sm:h-4 bg-gray-300 rounded w-full"></div>
                                                                        <div className="h-2.5 sm:h-3 bg-gray-300 rounded w-1/2"></div>
                                                                        <div className="h-2.5 sm:h-3 bg-gray-300 rounded w-1/3"></div>
                                                                    </div>
                                                                    <div className="w-6 h-6 min-[380px]:w-7 min-[380px]:h-7 sm:w-8 sm:h-8 rounded-full bg-gray-300 shrink-0"></div>
                                                                </div>
                                                                <div className="flex justify-center mt-auto">
                                                                    <div className="h-6 sm:h-7 w-20 sm:w-28 bg-gray-300 rounded-lg"></div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : filteredLectures.length > 0 ? (
                                                    filteredLectures.map((lecture, index) => (
                                                        <div
                                                            key={lecture._id || index}
                                                            ref={index === ongoingIndex ? ongoingCardRef : null}
                                                            className="shrink-0"
                                                        >
                                                            <LectureCard
                                                                title={lecture.name || lecture.title}
                                                                image={selectedCourseData?.thumbnail}
                                                                lecture={String(lecture.lectureNo).padStart(2, '0')}
                                                                date={lecture.date}
                                                                isLocked={lecture.isLocked}
                                                                className="shadow-sm"
                                                                onClick={() => {
                                                                    if (!lecture.isLocked) {
                                                                        navigate(`/course-view?id=${selectedCourseData._id}&lectureId=${lecture._id}`);
                                                                    }
                                                                }}
                                                            />
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="w-full h-[160px] text-center py-8 text-gray-500 flex items-center justify-center">
                                                        {t('no_ongoing_lectures_found', 'No ongoing lectures found')}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="w-full h-1.5 sm:h-2 bg-gray-100 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-300 ease-in-out ${loading ? 'bg-gray-200 animate-pulse w-full' : 'bg-[#A892FF]'}`}
                                                    style={!loading ? { width: `${ongoingProgressPercentage}%` } : undefined}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <StatusTable userCourses={userCourses} loading={loading} />
                        </div>

                    </main>
                </div >

                <style dangerouslySetInnerHTML={{
                    __html: `
                    .no-scrollbar::-webkit-scrollbar {
                        display: none;
                    }
                    .no-scrollbar {
                        -ms-overflow-style: none;
                        scrollbar-width: none;
                    }
                `}} />
            </div >
        </div >
    );
};

export default DashboardPage;
import { useTranslation } from 'react-i18next';
import React, { useState, useEffect, useRef } from 'react';
import MetricCard from '@/components/shared/MetricCard';
import OverviewCard from '@/components/shared/OverviewCard';
import PerformanceCard from '@/components/shared/PerformanceCard';
import HoursSpentCard from '@/components/shared/HoursSpentCard';
import GradiantButton from '@/components/ui/buttons/GradiantButton';
import { CustomPagination } from '@/components/ui/Pagination';
import { Search, ChevronDown, ChevronLeft, ChevronRight, MoreVertical, X, MoreHorizontal, Edit2, Trash2, Smile, Square, CheckSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import CoursesPage from '../../../../assets/images/coursespage.jpg';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getStudentCourseStats } from '@/api/user';
import { getComments, createComment, updateComment, deleteComment, reactToComment } from '@/api/comments';
import { commentDate } from '@/lib/commentDate';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';

const StudentCourseDashboard = ({ profileData }) => {
    const { t } = useTranslation();

    const { id: userId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const enrolledCourses = profileData?.enrolledCourses || [];

    const location = useLocation();
    const searchParams = new URLSearchParams(location.search);
    const targetCourseId = searchParams.get('courseId');
    const targetLectureId = searchParams.get('lectureId');
    const targetCommentId = searchParams.get('commentId');
    const explicitEnrollmentId = searchParams.get('enrollmentId');
    const targetBatchId = searchParams.get('batchId');
    const courseMatches = enrolledCourses.filter(course => String(course.courseId?._id || course.courseId || course.course?._id || course.course || course.id) === targetCourseId);
    const targetEnrollmentId = explicitEnrollmentId || (targetBatchId
        ? courseMatches.find(course => String(course.batchId?._id || course.batchId) === targetBatchId)?.id
        : courseMatches.length === 1 ? courseMatches[0].id : null);
    const ambiguousTarget = !!targetLectureId && !targetEnrollmentId && courseMatches.length > 1;
    const [selectedEnrollmentId, setSelectedEnrollmentId] = useState(targetEnrollmentId || (ambiguousTarget ? '' : enrolledCourses[0]?.id || ''));
    const openedTarget = useRef('');
    const courseRequest = useRef(0);
    const loadedEnrollment = useRef('');
    const commentRequest = useRef(0);
    const [selectedCourseData, setSelectedCourseData] = useState(null);
    const commentsRequest = useRef(0);
    const targetEnrollmentParam = searchParams.get("enrollmentId");
    useEffect(() => {
        const target = targetEnrollmentParam || targetEnrollmentId;
        if (target) setSelectedEnrollmentId(target);
    }, [targetEnrollmentParam, targetEnrollmentId]);
    const [loading, setLoading] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);

    const [isCommentsModalOpen, setIsCommentsModalOpen] = useState(false);
    const [selectedLectureForComments, setSelectedLectureForComments] = useState(null);
    const [lectureComments, setLectureComments] = useState([]);
    const [legacyCommentsOmitted, setLegacyCommentsOmitted] = useState(false);
    const [lastViewedCommentsTime, setLastViewedCommentsTime] = useState(null);
    const [loadingComments, setLoadingComments] = useState(false);
    const [newCommentText, setNewCommentText] = useState("");
    const [editingCommentId, setEditingCommentId] = useState(null);
    const [editingText, setEditingText] = useState("");
    const [activeReactionPopup, setActiveReactionPopup] = useState(null);
    const [commentToDelete, setCommentToDelete] = useState(null);

    const EMOJIS = ['👍', '❤️', '😂', '🔥', '🤔'];

    // Selection mode state
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedComments, setSelectedComments] = useState([]);

    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleEditComment = async (commentId) => {
        if (!editingText.trim()) return;
        try {
            const res = await updateComment(commentId, { content: editingText });
            if (res?.data?.data) {
                setLectureComments(prev => prev.map(c => c._id === commentId ? res.data.data : c));
                setEditingCommentId(null);
                setEditingText("");
            }
        } catch {
            toast.error("Failed to update comment");
        }
    };

    const handleDeleteComment = (commentId) => {
        setCommentToDelete(commentId);
    };

    const confirmDeleteComment = async () => {
        if (!commentToDelete) return;
        try {
            await deleteComment(commentToDelete);
            setLectureComments(prev => prev.filter(c => c._id !== commentToDelete));
            toast.success("Comment deleted");
        } catch (error) {
            console.error(error);
            toast.error("Failed to delete comment");
        } finally {
            setCommentToDelete(null);
        }
    };

    const handleBulkDelete = async () => {
        if (selectedComments.length === 0) return;

        try {
            await Promise.all(selectedComments.map(id => deleteComment(id)));
            setLectureComments(prev => prev.filter(c => !selectedComments.includes(c._id)));
            setSelectedComments([]);
            setIsSelectionMode(false);
            toast.success(`${selectedComments.length} comments deleted successfully`);
        } catch (error) {
            console.error("Failed to delete comments:", error);
            toast.error('Failed to delete some comments');
        }
    };

    const handleToggleCommentSelection = (commentId) => {
        setSelectedComments(prev =>
            prev.includes(commentId) ? prev.filter(id => id !== commentId) : [...prev, commentId]
        );
    };

    const handleReactToComment = async (commentId, emoji) => {
        try {
            const res = await reactToComment(commentId, emoji);
            if (res?.data?.data) {
                setLectureComments(prev => prev.map(c => c._id === commentId ? res.data.data : c));
            }
            setActiveReactionPopup(null);
        } catch {
            toast.error("Failed to add reaction");
        }
    };

    const handleAddComment = async (e) => {
        if ((e.type === 'click' || e.key === 'Enter') && newCommentText.trim()) {
            const lectureId = selectedLectureForComments?.id || selectedLectureForComments?._id;
            if (!lectureId) {
                toast.error("Lecture ID not found.");
                return;
            }
            try {
                const res = await createComment({ lectureId, studentId: userId, enrollmentId: selectedEnrollmentId, content: newCommentText });
                if (res?.data?.data) {
                    setLectureComments([...lectureComments, res.data.data]);
                    setNewCommentText("");

                } else {
                    toast.error("Failed to post comment");
                }
            } catch (error) {
                console.error("Error saving comment:", error);
                toast.error(error?.response?.data?.message || "Failed to post comment");
            }
        }
    };

    const handleViewComments = React.useCallback(async (lecture) => {
        const request = ++commentRequest.current;
        setSelectedLectureForComments(lecture);
        setIsCommentsModalOpen(true);
        setLoadingComments(true);
        setLectureComments([]);
        setLegacyCommentsOmitted(false);
        try {
            const res = await getComments(lecture.id || lecture._id, userId, selectedEnrollmentId);
            if (res?.data?.data) {
                if (request !== commentRequest.current) return;
                const comments = res.data.data;
                setLegacyCommentsOmitted(!!res.data.legacyCommentsOmitted);
                setLectureComments(comments);

                // Track last viewed time for unread messages style
                const storedTime = localStorage.getItem('lastViewedComments_' + lecture.id);
                if (storedTime) {
                    setLastViewedCommentsTime(new Date(storedTime).getTime());
                } else if (comments.length > 0) {
                    setLastViewedCommentsTime(Date.now());
                }

                // Update to current time so next refresh shows new ones as unread
                localStorage.setItem('lastViewedComments_' + lecture.id, new Date().toISOString());
            }
        } catch (error) {
            console.error("Error fetching comments:", error);
            if(request === commentsRequest.current)setLectureComments([]);
        } finally {
            if (request === commentRequest.current) setLoadingComments(false);
        }
    }, [selectedEnrollmentId, userId]);

    const firstEnrollmentId = enrolledCourses[0]?.id || '';
    useEffect(() => {
        setSelectedEnrollmentId(current => targetEnrollmentId || (ambiguousTarget ? '' : current || firstEnrollmentId));
    }, [targetEnrollmentId, firstEnrollmentId, ambiguousTarget]);

    useEffect(() => {
        if (!userId || !selectedEnrollmentId) return;
        const request = ++courseRequest.current;
        let cancelled = false;
        const pendingComments = commentRequest;
        loadedEnrollment.current = '';
        commentRequest.current++;
        setIsCommentsModalOpen(false);
        setLectureComments([]);
        setNewCommentText('');
        setCurrentPage(1);
        setLoading(true);
        setSelectedCourseData(null);
        getStudentCourseStats(userId, selectedEnrollmentId).then(res => {
            if (!cancelled && request === courseRequest.current) {
                loadedEnrollment.current = selectedEnrollmentId;
                setSelectedCourseData(res.data);
            }
        }).catch(error => toast.error(error.response?.data?.message || 'Could not load this enrollment'))
          .finally(() => { if (request === courseRequest.current) setLoading(false); });
        return () => { cancelled = true; pendingComments.current++; };
    }, [userId, selectedEnrollmentId]);

    useEffect(() => {
        const key = [userId,selectedEnrollmentId,targetLectureId,targetCommentId].join(':');
        if (!targetLectureId || !selectedCourseData || loadedEnrollment.current !== selectedEnrollmentId || openedTarget.current === key) return;
        if (targetEnrollmentId && String(selectedEnrollmentId) !== String(targetEnrollmentId)) return;
        const lecture = (selectedCourseData.lectures || []).find(item => String(item.id || item._id) === targetLectureId);
        if (lecture) { openedTarget.current = key; handleViewComments({...lecture,id:lecture.id || lecture._id}); }
    }, [userId, selectedEnrollmentId, selectedCourseData, targetLectureId, targetCommentId, targetEnrollmentId, handleViewComments]);

    useEffect(() => {
        if (!isCommentsModalOpen || !targetCommentId || !lectureComments.some(item => item._id === targetCommentId)) return;
        const frame = requestAnimationFrame(() => {
            const node = document.getElementById('staff-comment-' + targetCommentId);
            if (node) { node.scrollIntoView({block:'center'}); node.focus({preventScroll:true}); }
        });
        return () => cancelAnimationFrame(frame);
    }, [isCommentsModalOpen, lectureComments, targetCommentId]);

    const currentCourse = enrolledCourses.find(c => c.id === selectedEnrollmentId) || (ambiguousTarget ? {} : enrolledCourses[0]) || {};
    const stats = selectedCourseData?.stats || {
        progress: "0%",
        quizScore: "0%",
        lecturesCompleted: 0,
        timeSpent: "0h 0m",
        overallPerformance: 0,
        improvement: "0%"
    };
    const rawLectures = selectedCourseData?.lectures || [];
    const lectures = rawLectures.reduce((acc, l) => {
        acc.push({ ...l, type: 'Lecture', id: l.id || l._id });
        return acc;
    }, []);

    const itemsPerPage = 5;
    const totalPages = Math.ceil(lectures.length / itemsPerPage);
    const paginatedLectures = lectures.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
    const displayLecturesCompleted = lectures.length > 0
        ? Math.min(Number(stats.lecturesCompleted) || 0, lectures.length)
        : (Number(stats.lecturesCompleted) || 0);

    const userCoursesData = {
        hoursSpent: selectedCourseData?.hoursSpent || { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0 },
        stats: { totalEnrolled: stats.progress, improvement: stats.improvement }
    };

    return (
        <div className="flex flex-col gap-6 font-sans py-2 relative">
            {loading && (
                <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-50 flex items-center justify-center rounded-xl">
                    <div className="w-10 h-10 border-4 border-[#6366F1] border-t-transparent rounded-full animate-spin"></div>
                </div>
            )}

            {/* Header: Course Selection */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5 sm:gap-4 py-1 sm:py-2">
                <h2 className="text-sm sm:text-lg md:text-[20px] font-bold text-gray-900 truncate max-w-full">{selectedCourseData?.courseTitle || currentCourse.title || "No Course Selected"}</h2>
                <div className="relative inline-block w-full sm:w-auto shrink-0" ref={dropdownRef}>
                    <button
                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 sm:gap-3 sm:px-4 sm:py-2 bg-[#6366F1] text-white rounded-lg text-xs sm:text-sm font-medium w-full sm:w-[280px] md:w-[320px] hover:bg-blue-600 transition-all shadow-sm group"
                    >
                        <span className="truncate">{selectedCourseData?.courseTitle || "Select Course"}</span>
                        <ChevronDown size={16} className={cn("transition-transform duration-200 shrink-0", isDropdownOpen && "rotate-180")} />
                    </button>

                    {isDropdownOpen && (
                        <div className="absolute right-0 mt-2 w-full sm:w-[320px] bg-white border border-gray-100 rounded-xl shadow-2xl z-50 py-2 animate-in fade-in zoom-in duration-200">
                            {enrolledCourses.length > 0 ? enrolledCourses.map((course) => (
                                <button
                                    key={course.id}
                                    onClick={() => {
                                        setSelectedEnrollmentId(course.id);
                                        setIsDropdownOpen(false);
                                    }}
                                    className={cn(
                                        "w-full text-left px-4 py-2.5 text-xs sm:text-sm transition-colors hover:bg-gray-50 flex items-center gap-3",
                                        selectedEnrollmentId === course.id ? "text-[#6366F1] font-bold bg-blue-50/50" : "text-gray-600 font-medium"
                                    )}
                                >
                                    <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", selectedEnrollmentId === course.id ? "bg-[#6366F1]" : "bg-gray-200")} />
                                    <span className="truncate">{course.title} ({course.groupName})</span>
                                </button>
                            )) : (
                                <div className="px-4 py-3 text-xs sm:text-sm text-gray-400 italic">No courses found.</div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Row 1: Progress+Overview (left) | Performance (right) */}
            <div className="flex flex-col xl:flex-row gap-4 sm:gap-6">
                <div className="w-full flex flex-col gap-4 sm:gap-6 justify-between flex-1 min-w-0">
                    <div className="w-full">
                        <MetricCard
                            title="Progress"
                            value={stats.progress}
                            trendValue={stats.improvement}
                            trendLabel="Improvement From last Week"
                            className="w-full"
                        />
                    </div>

                    <div className="w-full">
                        <OverviewCard
                            className="w-full max-w-full shadow-sm"
                            statsOverride={{
                                col1: {
                                    value: stats.quizScore || "0%",
                                    label: "Quiz Score",
                                    shortLabel: "Quiz Score",
                                    color: "#22C55E"
                                },
                                col2: {
                                    value: displayLecturesCompleted.toString(),
                                    label: "Lectures Completed",
                                    shortLabel: "Lectures",
                                    color: "#3758EE"
                                },
                                col3: {
                                    value: stats.timeSpent || "0h 0m",
                                    label: "Time Spent Last week",
                                    shortLabel: "Time Spent",
                                    color: "#B666E7"
                                }
                            }}
                        />
                    </div>
                </div>

                <PerformanceCard
                    name="Overall Performance"
                    percentageOverride={parseInt(stats.progress) || 0}
                    trendOverride={stats.improvement?.replace('%', '')}
                    className="shadow-sm w-full xl:w-[400px] shrink-0"
                />
            </div>

            {/* Row 2: Hours Spent (left) | Student Info (right) */}
            <div className="flex flex-col xl:flex-row gap-4 sm:gap-6">
                <div className="flex-1 min-w-0">
                    <HoursSpentCard
                        name="Hours Spent"
                        userCourses={userCoursesData}
                        className="h-full border rounded-xl sm:rounded-[16px] shadow-sm"
                    />
                </div>

                <div className="w-full xl:w-[400px] shrink-0 bg-white border border-[#EAEDF2] rounded-xl sm:rounded-[16px] p-4 sm:p-6 shadow-sm relative min-w-0 flex flex-col justify-between">
                    <div className="absolute top-4 right-4 text-gray-400 cursor-pointer">
                        <MoreVertical size={20} />
                    </div>

                    {selectedCourseData?.moderator ? (
                        <>
                            <div className="flex items-start gap-3 sm:gap-4 mb-4">
                                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full overflow-hidden p-0.5 shrink-0 border-2 border-blue-100">
                                    <img
                                        src={selectedCourseData.moderator.profileImageUrl || CoursesPage}
                                        alt="moderator"
                                        className="w-full h-full rounded-full object-cover"
                                    />
                                </div>
                                <div className="flex flex-col min-w-0 pr-6">
                                    <h4 className="text-sm sm:text-[16px] font-bold text-gray-900 truncate">
                                        {selectedCourseData.moderator.name}
                                    </h4>
                                    <span className="text-gray-400 text-xs sm:text-sm">#{selectedCourseData.moderator.id?.slice(-6) || 'N/A'}</span>
                                </div>
                            </div>

                            <div className="bg-blue-50/50 rounded-xl p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3 mb-4">
                                <div className="flex justify-between items-center text-[10px] sm:text-[11px]">
                                    <span className="text-blue-600 font-bold uppercase tracking-tight">Course Moderator</span>
                                    <span className="text-blue-800 font-bold">Joining Date</span>
                                </div>
                                <div className="flex justify-between items-center text-[11px] sm:text-[12px] font-bold">
                                    <span className="text-blue-900 truncate pr-2">Active Official</span>
                                    <span className="text-blue-900">
                                        {selectedCourseData.moderator.joiningDate ? new Date(selectedCourseData.moderator.joiningDate).toLocaleDateString() : "N/A"}
                                    </span>
                                </div>
                                <div className="flex flex-col gap-1 mt-1.5 sm:mt-2 min-w-0 border-t border-blue-100/50 pt-2">
                                    <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-blue-600 font-medium min-w-0">
                                        <span className="truncate">{selectedCourseData.moderator.email || "No email available"}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-blue-600 font-medium">
                                        <span>{selectedCourseData.moderator.phone || "No phone available"}</span>
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 sm:gap-4 py-6 sm:py-8">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gray-50 flex items-center justify-center border-2 border-dashed border-gray-200">
                                <Search className="text-gray-300" size={28} />
                            </div>
                            <div className="flex flex-col gap-1">
                                <h4 className="text-sm sm:text-base text-gray-900 font-bold">No Moderator Found</h4>
                                <p className="text-[11px] sm:text-xs text-gray-400 max-w-[200px]">There is no instructor assigned to this course batch yet.</p>
                            </div>
                        </div>
                    )}

                    <div className="flex justify-center mt-auto pt-2">
                        <GradiantButton
                            disabled={!selectedCourseData?.moderator}
                            onClick={() => selectedCourseData?.moderator?.id && navigate(`/moderator-details/${selectedCourseData.moderator.id}`, { state: { moderator: selectedCourseData.moderator } })}
                            className={cn(
                                "w-full py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all uppercase tracking-wide",
                                selectedCourseData?.moderator
                                    ? "bg-[#6366F1] text-white shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40"
                                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                            )}
                        >
                            View Profile
                        </GradiantButton>
                    </div>
                </div>
            </div>

            {/* Bottom Section: Lecture List Table */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden mb-6 mt-2">
                <div className="p-3.5 sm:p-5 border-b border-gray-100">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1 sm:gap-4">
                        <div>
                            <h3 className="text-base sm:text-lg font-bold text-gray-900">Lecture List</h3>
                            <p className="text-xs text-gray-400 mt-0.5">View performance for each lecture</p>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto custom-scrollbar-thin">
                    <table className="w-full min-w-[700px] xl:min-w-full text-left border-collapse">
                        <thead className="bg-[#FCFCFD] border-b border-gray-100 sticky top-0 z-10">
                            <tr className="text-[10px] sm:text-[11px] xl:text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <th className="px-2.5 sm:px-3.5 xl:px-4 py-2.5 sm:py-3.5 text-center w-14">Lecture No</th>
                                <th className="px-2.5 sm:px-3.5 xl:px-5 py-2.5 sm:py-3.5 min-w-[160px] sm:min-w-[200px]">Title</th>
                                <th className="px-2 sm:px-3 xl:px-4 py-2.5 sm:py-3.5 text-center whitespace-nowrap">Progress & Score</th>
                                <th className="px-2 sm:px-3 xl:px-4 py-2.5 sm:py-3.5 text-center whitespace-nowrap">Date</th>
                                <th className="px-2 sm:px-3 xl:px-4 py-2.5 sm:py-3.5 text-center">{t("status", "Status")}</th>
                                <th className="px-2 sm:px-3 xl:px-4 py-2.5 sm:py-3.5 text-center">Comments</th>
                                <th className="px-2 sm:px-3 xl:px-4 py-2.5 sm:py-3.5 text-center">{t("action", "Action")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {paginatedLectures.length > 0 ? paginatedLectures.map((lecture, i) => (
                                <tr key={i} className="text-[11px] min-[360px]:text-xs sm:text-[13px] xl:text-sm text-gray-600 hover:bg-gray-50/50 transition-colors">
                                    <td className="px-2.5 sm:px-3.5 xl:px-4 py-2 sm:py-2.5 xl:py-3.5 font-medium text-gray-900 text-center whitespace-nowrap">{lecture.no}</td>
                                    <td className="px-2.5 sm:px-3.5 xl:px-5 py-2 sm:py-2.5 xl:py-3.5 font-medium text-gray-800">
                                        <div className="max-w-[180px] sm:max-w-xs xl:max-w-md line-clamp-2 leading-snug" title={lecture.title}>
                                            {lecture.title}
                                        </div>
                                        {lecture.type !== 'Lecture' && (
                                            <span className="mt-1 inline-block text-[9px] sm:text-[10px] uppercase bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">
                                                {lecture.type}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-2 sm:px-3 xl:px-4 py-2 sm:py-2.5 xl:py-3.5 text-center whitespace-nowrap">
                                        <span className="text-[#3758EE] font-bold">{lecture.progress}</span>
                                    </td>
                                    <td className="px-2 sm:px-3 xl:px-4 py-2 sm:py-2.5 xl:py-3.5 text-center text-gray-500 whitespace-nowrap">{lecture.date}</td>
                                    <td className="px-2 sm:px-3 xl:px-4 py-2 sm:py-2.5 xl:py-3.5 text-center whitespace-nowrap">
                                        <span className={cn(
                                            "inline-flex px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold",
                                            lecture.status === 'Completed' ? 'text-emerald-500 bg-emerald-50' : 'text-blue-500 bg-blue-50'
                                        )}>
                                            {lecture.status}
                                        </span>
                                    </td>
                                    <td className="px-2 sm:px-3 xl:px-4 py-2 sm:py-2.5 xl:py-3.5 text-center whitespace-nowrap">
                                        <button
                                            className="text-[#3758EE] underline font-medium text-[11px] sm:text-xs hover:text-blue-800 transition-colors"
                                            onClick={() => handleViewComments(lecture)}
                                        >
                                            View Comments
                                        </button>
                                    </td>
                                    <td className="px-2 sm:px-3 xl:px-4 py-2 sm:py-2.5 xl:py-3.5 text-center whitespace-nowrap">
                                        <GradiantButton
                                            className="bg-[#3758EE] text-white text-[10px] sm:text-[11px] font-bold px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-md hover:bg-blue-600 transition-colors shadow-xs"
                                            onClick={() => navigate(`/admin-course-play?id=${currentCourse?.courseId}&userId=${userId}&lectureId=${lecture.id}`)}
                                        >
                                            View Detail
                                        </GradiantButton>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan="7" className="py-8 text-center text-gray-400 italic text-xs sm:text-sm">No lectures available for this course.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                {totalPages > 1 && (
                    <div className="flex justify-end items-center p-3 sm:p-4 border-t border-gray-100 w-full overflow-x-auto">
                        <CustomPagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={(p) => setCurrentPage(p)}
                        />
                    </div>
                )}
            </div>

            {isCommentsModalOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                    <div role="dialog" aria-modal="true" aria-label="Lecture Comments" className="bg-white w-full max-w-2xl rounded-[24px] shadow-2xl flex flex-col max-h-[80vh] overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center p-6 border-b border-gray-100">
                            {isSelectionMode ? (
                                <div className="flex items-center gap-3 w-full bg-blue-50/50 p-2 rounded-xl border border-blue-100">
                                    <button onClick={() => { setIsSelectionMode(false); setSelectedComments([]); }} className="p-1.5 text-gray-500 hover:bg-gray-200 rounded-full transition-colors">
                                        <X size={18} />
                                    </button>
                                    <span className="font-medium text-blue-700">{selectedComments.length} Selected</span>
                                    <div className="flex-1"></div>
                                    <button
                                        onClick={() => {
                                            if (window.confirm(`Delete ${selectedComments.length} comments?`)) {
                                                handleBulkDelete();
                                            }
                                        }}
                                        disabled={selectedComments.length === 0}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-50 text-sm font-medium"
                                    >
                                        <Trash2 size={16} /> Delete
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-900">Lecture Comments</h3>
                                        {legacyCommentsOmitted && <p className="text-xs text-amber-700">Older messages could not be matched to this batch. Contact support if you need the previous conversation.</p>}
                                        <p className="text-sm text-gray-500 mt-1">{selectedLectureForComments?.title}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => setIsSelectionMode(true)}
                                            className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors"
                                        >
                                            Select
                                        </button>
                                        <button aria-label="Close chat" onClick={() => setIsCommentsModalOpen(false)} className="text-gray-400 hover:text-gray-600 bg-gray-50 hover:bg-gray-100 p-2 rounded-full transition-colors">
                                            <X size={20} />
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                        <div className="p-6 pb-12 overflow-y-auto flex-1 bg-[#F8F9FA] custom-scrollbar-thin flex flex-col">
                            {loadingComments ? (
                                <div className="flex justify-center items-center h-32 flex-1">
                                    <div className="w-8 h-8 border-4 border-[#3758EE] border-t-transparent rounded-full animate-spin"></div>
                                </div>
                            ) : lectureComments && lectureComments.length > 0 ? (
                                <div className="flex flex-col gap-4 flex-1">
                                    {lectureComments.map((comment, index) => {
                                        const senderIdStr = String(comment.senderId?._id || comment.senderId?.id || comment.senderId);
                                        const isStudent = senderIdStr === String(userId);
                                        const isMe = senderIdStr === String(user?._id || user?.id);
                                        const canEdit = isMe || user?.role === 'admin';
                                        const isSelected = selectedComments.includes(comment._id);

                                        const commentTime = new Date(comment.createdAt).getTime();
                                        const isUnread = lastViewedCommentsTime && commentTime > lastViewedCommentsTime && !isMe;
                                        let showUnreadDivider = false;

                                        if (isUnread) {
                                            const prevComment = index > 0 ? lectureComments[index - 1] : null;
                                            const prevCommentTime = prevComment ? new Date(prevComment.createdAt).getTime() : 0;
                                            const prevSenderStr = prevComment ? String(prevComment.senderId?._id || prevComment.senderId?.id || prevComment.senderId) : null;

                                            if (!prevComment || prevCommentTime <= lastViewedCommentsTime || prevSenderStr === String(user?._id || user?.id)) {
                                                showUnreadDivider = true;
                                            }
                                        }

                                        return (
                                            <React.Fragment key={comment._id}>
                                                {showUnreadDivider && (
                                                    <div className="flex items-center gap-3 my-3 opacity-90">
                                                        <div className="flex-1 h-px bg-green-500/30"></div>
                                                        <span className="text-[10px] font-bold text-green-600 uppercase bg-green-50 px-2 py-0.5 rounded-full border border-green-200 shadow-sm">
                                                            {lectureComments.length - index} Unread Message{lectureComments.length - index > 1 ? 's' : ''}
                                                        </span>
                                                        <div className="flex-1 h-px bg-green-500/30"></div>
                                                    </div>
                                                )}
                                                <div className={cn("relative flex items-center gap-3 w-full group hover:z-[100]", !isMe ? "justify-start" : "justify-end")}>
                                                    {isSelectionMode && !isMe && (
                                                        <button onClick={() => handleToggleCommentSelection(comment._id)} className="text-gray-400 hover:text-blue-600 transition-colors shrink-0">
                                                            {isSelected ? <CheckSquare size={20} className="text-blue-600" /> : <Square size={20} />}
                                                        </button>
                                                    )}
                                                    <div id={"staff-comment-" + comment._id} tabIndex={-1} data-comment-id={comment._id} className={cn("flex flex-col max-w-[90%]", !isMe ? "items-start" : "items-end")}>
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                {(!isSelectionMode && isMe) && (
                                                                    <>
                                                                        <div className="relative">
                                                                            <button onClick={() => setActiveReactionPopup(activeReactionPopup === comment._id ? null : comment._id)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                                <Smile size={14} />
                                                                            </button>
                                                                            {activeReactionPopup === comment._id && (
                                                                                <div className="absolute top-full right-0 mt-1 bg-white border border-gray-100 shadow-xl rounded-full px-2 py-1 flex items-center gap-1 z-10">
                                                                                    {EMOJIS.map(emoji => (
                                                                                        <button key={emoji} onClick={() => handleReactToComment(comment._id, emoji)} className="text-lg hover:scale-125 transition-transform px-1">
                                                                                            {emoji}
                                                                                        </button>
                                                                                    ))}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                        {canEdit && (
                                                                            <button onClick={() => { setEditingCommentId(comment._id); setEditingText(comment.content); }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                                <Edit2 size={14} />
                                                                            </button>
                                                                        )}
                                                                        <button onClick={() => handleDeleteComment(comment._id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                            <Trash2 size={14} />
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className={cn("px-4 py-2.5 rounded-2xl shadow-sm flex flex-col gap-0.5 relative", !isMe ? "bg-white border border-gray-200 rounded-bl-none" : "bg-[#3758EE] text-white rounded-br-none")}>
                                                            <div className="flex items-center justify-between gap-4">
                                                                <span className="font-bold text-xs opacity-90">
                                                                    {comment.senderId?.firstname} {comment.senderId?.lastname}
                                                                    {!isStudent && <span className="text-[9px] font-bold uppercase bg-white/20 px-2 py-0.5 rounded-full ml-2">{comment.senderId?.role}</span>}
                                                                    {isStudent && <span className="text-[9px] font-bold uppercase bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full ml-2">Student</span>}
                                                                </span>
                                                                <span className="text-[10px] opacity-70 font-medium whitespace-nowrap">{commentDate(comment.createdAt)}</span>
                                                            </div>

                                                            {editingCommentId === comment._id ? (
                                                                <div className="mt-2 flex flex-col gap-2">
                                                                    <textarea
                                                                        className="w-full text-sm text-gray-800 p-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none min-h-[60px]"
                                                                        value={editingText}
                                                                        onChange={(e) => setEditingText(e.target.value)}
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                                                e.preventDefault();
                                                                                handleEditComment(comment._id);
                                                                            } else if (e.key === 'Escape') {
                                                                                setEditingCommentId(null);
                                                                            }
                                                                        }}
                                                                        autoFocus
                                                                    />
                                                                </div>
                                                            ) : (
                                                                <p className="text-sm leading-relaxed mt-1">{comment.content}</p>
                                                            )}

                                                            {comment.reactions && comment.reactions.length > 0 && (
                                                                <div className={cn("absolute -bottom-3 flex items-center gap-1", !isMe ? "right-2" : "left-2")}>
                                                                    <div className="bg-white border border-gray-100 shadow-sm rounded-full px-2 py-0.5 text-[10px] flex items-center gap-1">
                                                                        {Array.from(new Set(comment.reactions.map(r => r.emoji))).map(e => (
                                                                            <span key={e}>{e}</span>
                                                                        ))}
                                                                        <span className="text-gray-500 font-bold ml-0.5">{comment.reactions.length}</span>
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity mt-1">
                                                            {(!isSelectionMode && !isMe) && (
                                                                <>
                                                                    <div className="relative">
                                                                        <button onClick={() => setActiveReactionPopup(activeReactionPopup === comment._id ? null : comment._id)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                            <Smile size={14} />
                                                                        </button>
                                                                        {activeReactionPopup === comment._id && (
                                                                            <div className="absolute top-full left-0 mt-1 bg-white border border-gray-100 shadow-xl rounded-full px-2 py-1 flex items-center gap-1 z-10">
                                                                                {EMOJIS.map(emoji => (
                                                                                    <button key={emoji} onClick={() => handleReactToComment(comment._id, emoji)} className="text-lg hover:scale-125 transition-transform px-1">
                                                                                        {emoji}
                                                                                    </button>
                                                                                ))}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    {canEdit && (
                                                                        <button onClick={() => { setEditingCommentId(comment._id); setEditingText(comment.content); }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                            <Edit2 size={14} />
                                                                        </button>
                                                                    )}
                                                                    <button onClick={() => handleDeleteComment(comment._id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {isSelectionMode && isMe && (
                                                        <button onClick={() => handleToggleCommentSelection(comment._id)} className="text-gray-400 hover:text-blue-600 transition-colors shrink-0">
                                                            {isSelected ? <CheckSquare size={20} className="text-blue-600" /> : <Square size={20} />}
                                                        </button>
                                                    )}
                                                </div>
                                            </React.Fragment>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center h-40 text-gray-400 flex-1">
                                    <p className="italic font-medium">No comments found for this lecture.</p>
                                </div>
                            )}
                        </div>
                        <div className="p-4 bg-white border-t border-gray-100">
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder={t('add_reply_placeholder', 'Write a reply... (Press Enter to post)')}
                                    value={newCommentText}
                                    onChange={(e) => setNewCommentText(e.target.value)}
                                    onKeyDown={handleAddComment}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all pl-4 pr-12"
                                />
                                <button
                                    onClick={handleAddComment}
                                    disabled={!newCommentText.trim()}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#3758EE] hover:text-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    title="Send Reply"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {commentToDelete && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 font-sans text-left">
                    <div className="bg-white w-full max-w-[450px] flex flex-col rounded-[24px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
                        <div className="flex items-center gap-3 px-8 py-6 border-b border-gray-50 flex-shrink-0">
                            <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center shadow-sm">
                                <Trash2 className="text-red-600 w-5 h-5" />
                            </div>
                            <h2 className="text-[22px] font-bold text-gray-800">Confirm Deletion</h2>
                        </div>
                        <div className="px-8 py-6 flex-1 text-gray-600 text-sm">
                            Are you sure you want to delete this comment? This action cannot be undone.
                        </div>
                        <div className="px-8 py-5 flex flex-col sm:flex-row justify-between items-center gap-4 border-t border-gray-50 flex-shrink-0 bg-white">
                            <button onClick={() => setCommentToDelete(null)} className="w-full sm:w-auto px-10 py-3 bg-[#F5F5F5] text-gray-600 rounded-[12px] font-bold text-sm hover:bg-gray-200 transition-all active:scale-95">
                                No, Cancel
                            </button>
                            <button onClick={confirmDeleteComment} className="w-full sm:w-auto px-10 py-3 bg-gradient-to-r from-[#FF4E4E] to-[#E52222] text-white rounded-[12px] font-bold text-sm shadow-lg shadow-red-500/30 hover:opacity-90 transition-all active:scale-95">
                                Yes, Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style dangerouslySetInnerHTML={{
                __html: `
                .no-scrollbar::-webkit-scrollbar { display: none; }
                .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
                .custom-scrollbar-thin::-webkit-scrollbar { width: 5px; height: 5px; }
                .custom-scrollbar-thin::-webkit-scrollbar-track { background: #f1f1f1; border-radius: 10px; }
                .custom-scrollbar-thin::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 10px; }
                .custom-scrollbar-thin::-webkit-scrollbar-thumb:hover { background: #9ca3af; }
            `}} />
        </div>
    );
};

export default StudentCourseDashboard;

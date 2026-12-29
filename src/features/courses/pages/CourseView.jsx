import React, { useEffect, useState, useRef } from "react";
import toast from "react-hot-toast";
import api from "@/api/axiosInstance";
import Navbar from "@/components/layouts/NavBar";
import StatusTable from "@/components/ui/statusTable/StatusTable";
import Analytics from "@/features/StudentDashboard/components/Analytics";
import Sidebar from "@/components/layouts/SideBar";
import { useNavigate, useLocation } from "react-router-dom";
import GradiantButton from "@/components/ui/buttons/GradiantButton";
import YouTube from "react-youtube";
import { getCourseById, getAdminCourseById, getEnrolledCoursesByUserId, updateLectureProgress, saveCertificate, uploadVideo, uploadAudio } from "@/api/course";
import { createNotification } from "@/api/notification";
import { getLectureById, updateLecture } from "@/api/lecture";
import { useAuth } from "@/context/AuthContext";
import { Loader, GraduationCap, Trash2, Edit2, Check, CheckCircle, X, Loader2, ChevronDown, ChevronLeft, ChevronRight, Lock, Upload, FileText, Volume2, VolumeX, Download, Plus, Smile, MoreHorizontal, MoreVertical, Square, CheckSquare, Award, Play, Pause, FileQuestion, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { FaWhatsapp } from "react-icons/fa";
import CertificateCard from "../components/CertificateCard";
import AdminLectureList from "../components/AdminLectureList";
import LectureListTable from "../components/LectureListTable";
import LectureQuizAssessment from "../components/LectureQuizAssessment";
import QuizStartOverlay from "../components/QuizStartOverlay";
import AssignmentStartOverlay from "../components/AssignmentStartOverlay";
import { getLectureNotes, createLectureNote, updateLectureNote, deleteLectureNote } from "@/api/lectureNotes";
import { getComments, createComment, updateComment, deleteComment, reactToComment } from "@/api/comments";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import fallbackImg from "@/assets/images/coursespage.jpg";
import instructorImg from "@/assets/images/instructor.png";
import { useTranslation } from "react-i18next";
import CreateQuiz from "@/features/adminDashborad/components/CreateQuiz";
import CreateAssignment from "@/features/adminDashborad/components/CreateAssignment";

// Hoisted Helper Functions
const formatTime = (seconds) => {
    if (!seconds) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const extractYouTubeId = (url) => {
    if (!url) return null;
    const trimmed = url.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(
        /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    );
    return match ? match[1] : null;
};

const formatResourceUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    if (url.startsWith('/')) {
        const apiBase = import.meta.env.VITE_API_BASE_URL || '';
        const serverOrigin = apiBase ? apiBase.replace(/\/api\/v1\/?$/, '') : 'https://inzaar.duckdns.org';
        return `${serverOrigin}${url}`;
    }
    return url;
};

const isImageUrl = (url) => {
    if (!url || typeof url !== 'string') return false;
    const clean = url.split('?')[0].toLowerCase();
    return clean.endsWith('.jpg') || clean.endsWith('.jpeg') || clean.endsWith('.png') || clean.endsWith('.webp') || clean.endsWith('.gif') || clean.endsWith('.svg');
};
const fmtDate = (d) =>
    d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-') : 'N/A';

const formatAssignmentDueDate = (assignment, course) => {
    // 1. If computedDueDate or dueDate is a valid date (string or Date) and not the fallback phrase
    const candidateDate = assignment?.computedDueDate || assignment?.dueDate;
    if (candidateDate && candidateDate !== 'See course details' && !isNaN(new Date(candidateDate).getTime())) {
        return fmtDate(candidateDate);
    }
    // 2. If setDueDate is true and maxDays is provided (e.g. '1-Day', '3-Days', '1-Week')
    if (assignment?.setDueDate && assignment?.maxDays) {
        const match = String(assignment.maxDays).trim().match(/^(\d+)\s*(day|week|month)?/i);
        const val = match ? parseInt(match[1], 10) : 1;
        const unit = match && match[2] ? match[2].toLowerCase() : 'day';
        const days = unit.startsWith('week') ? val * 7 : (unit.startsWith('month') ? val * 30 : val);
        const base = new Date(course?.batchStartDate || course?.startDate || course?.releaseDate || Date.now());
        if (!isNaN(base.getTime())) {
            const calculated = new Date(base);
            calculated.setDate(calculated.getDate() + days);
            return fmtDate(calculated);
        }
    }
    // 3. Fall back to batch end date
    if (course?.batchEndDate && !isNaN(new Date(course.batchEndDate).getTime())) {
        return fmtDate(course.batchEndDate);
    }
    // 4. Fall back to course end date
    if (course?.endDate && !isNaN(new Date(course.endDate).getTime())) {
        return fmtDate(course.endDate);
    }
    // 5. Fall back to 30 days after start or current date
    const fallbackBase = new Date(course?.batchStartDate || course?.releaseDate || Date.now());
    if (!isNaN(fallbackBase.getTime())) {
        const calculated = new Date(fallbackBase);
        calculated.setDate(calculated.getDate() + 30);
        return fmtDate(calculated);
    }
    return fmtDate(new Date());
};

const getPdfEmbedUrl = (url) => {
    if (!url) return '';
    const formattedUrl = formatResourceUrl(url);
    if (formattedUrl.includes('drive.google.com')) {
        const matchD = formattedUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
        const fileId = matchD ? matchD[1] : (formattedUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/)?.[1]);
        if (fileId) {
            return `https://drive.google.com/file/d/${fileId}/preview`;
        }
    }
    return formattedUrl;
};

const getAudioSrc = (url) => {
    if (!url) return '';
    if (url.includes('drive.google.com') || url.includes('drive.usercontent.google.com')) {
        const matchD = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
        const matchId = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
        const fileId = matchD ? matchD[1] : (matchId ? matchId[1] : null);
        if (fileId) {
            return `https://drive.usercontent.google.com/download?id=${fileId}&export=download`;
        }
    }
    return url;
};

const CourseView = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { t } = useTranslation();

    // Consolidate All State at the Top
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [userCourses, setUserCourses] = useState([]);
    const [courseData, setCourseData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showCongrats, setShowCongrats] = useState(false);
    const [certData, setCertData] = useState(null);
    const [generatingCert, setGeneratingCert] = useState(false);
    const [currentLecture, setCurrentLecture] = useState(null);
    const [shouldAutoplay, setShouldAutoplay] = useState(false);
    const [progress, setProgress] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isHovering, setIsHovering] = useState(false);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [volume, setVolume] = useState(100);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showAudioMenu, setShowAudioMenu] = useState(false);
    const [showPdfMenu, setShowPdfMenu] = useState(false);
    const [activeAudioUrl, setActiveAudioUrl] = useState(null);
    const [activePdfUrl, setActivePdfUrl] = useState(null);
    const isPdfModalHistoryPushedRef = useRef(false);
    const [pdfLoading, setPdfLoading] = useState(true);
    const [pdfError, setPdfError] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const [isEditingQuiz, setIsEditingQuiz] = useState(false);
    const [isEditingAssignment, setIsEditingAssignment] = useState(false);
    const [audioError, setAudioError] = useState(false);
    const [expandedSections, setExpandedSections] = useState({});
    const [hasPlaybackStarted, setHasPlaybackStarted] = useState(false);
    const [isVideoBuffering, setIsVideoBuffering] = useState(false);
    const [thumbnailSrc, setThumbnailSrc] = useState('');

    useEffect(() => {
        setHasPlaybackStarted(false);
        setIsVideoBuffering(shouldAutoplay);
        if (currentLecture) {
            const src = currentLecture.thumbnail || (currentLecture.videoId ? `https://img.youtube.com/vi/${currentLecture.videoId}/maxresdefault.jpg` : (courseData?.thumbnail || fallbackImg));
            setThumbnailSrc(src);
        }
    }, [currentLecture?.id, currentLecture?._id, currentLecture?.videoId, currentLecture?.thumbnail, courseData?.thumbnail]);

    useEffect(() => {
        if (shouldAutoplay && !hasPlaybackStarted) {
            setIsVideoBuffering(true);
        }
    }, [shouldAutoplay]);

    useEffect(() => {
        if (activePdfUrl) {
            setPdfLoading(true);
            setPdfError(false);
            setDownloadingPdf(false);
            if (!isPdfModalHistoryPushedRef.current) {
                window.history.pushState({ ...(window.history.state || {}), pdfModalOpen: true }, '', window.location.href);
                isPdfModalHistoryPushedRef.current = true;
            }

            const cleanTargetUrl = formatResourceUrl(activePdfUrl);
            if (cleanTargetUrl.includes('drive.google.com')) {
                setPdfLoading(false);
                return;
            }

            let isCancelled = false;
            const controller = new AbortController();

            const checkResource = async () => {
                const isLocalUrl = cleanTargetUrl.includes('localhost') || cleanTargetUrl.includes('127.0.0.1');
                const isRunningLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
                if (isLocalUrl && !isRunningLocal) {
                    setPdfError(true);
                    setPdfLoading(false);
                    return;
                }

                try {
                    let res = await fetch(cleanTargetUrl, { method: 'HEAD', signal: controller.signal });
                    if (res.status === 405) {
                        res = await fetch(cleanTargetUrl, { signal: controller.signal });
                    }
                    if (!isCancelled) {
                        const contentType = res.headers.get('content-type') || '';
                        if (!res.ok || contentType.includes('text/html')) {
                            setPdfError(true);
                        }
                        setPdfLoading(false);
                    }
                } catch (err) {
                    if (!isCancelled && err.name !== 'AbortError') {
                        try {
                            const fallbackRes = await fetch(cleanTargetUrl, { signal: controller.signal });
                            if (!isCancelled) {
                                const contentType = fallbackRes.headers.get('content-type') || '';
                                if (!fallbackRes.ok || contentType.includes('text/html')) {
                                    setPdfError(true);
                                }
                                setPdfLoading(false);
                            }
                        } catch (fallbackErr) {
                            if (!isCancelled && fallbackErr.name !== 'AbortError') {
                                setPdfError(true);
                                setPdfLoading(false);
                            }
                        }
                    }
                }
            };

            checkResource();

            return () => {
                isCancelled = true;
                controller.abort();
            };
        } else {
            setPdfError(false);
        }
    }, [activePdfUrl]);

    useEffect(() => {
        const handlePopState = () => {
            if (isPdfModalHistoryPushedRef.current) {
                isPdfModalHistoryPushedRef.current = false;
                setActivePdfUrl(null);
                setPdfError(false);
                setDownloadingPdf(false);
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => {
            window.removeEventListener('popstate', handlePopState);
        };
    }, []);

    const [notes, setNotes] = useState([]);
    const [newNote, setNewNote] = useState("");
    const [editingNoteId, setEditingNoteId] = useState(null);
    const [editingText, setEditingText] = useState("");
    const [justAddedNoteId, setJustAddedNoteId] = useState(null);

    const [lectureComments, setLectureComments] = useState([]);
    const commentFocusKey = useRef("");
    const [newCommentText, setNewCommentText] = useState("");
    const [editingCommentId, setEditingCommentId] = useState(null);
    const [editingCommentText, setEditingCommentText] = useState("");

    // Selection mode state
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedComments, setSelectedComments] = useState([]);
    const [activeReactionPopup, setActiveReactionPopup] = useState(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [lastViewedCommentsTime, setLastViewedCommentsTime] = useState(null);

    const commentsScrollRef = useRef(null);
    const [unreadCount, setUnreadCount] = useState(0);
    const isAtBottomRef = useRef(true);
    const prevCommentsLengthRef = useRef(0);
    const initialLoadRef = useRef(true);

    const handleCommentsScroll = () => {
        if (!commentsScrollRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = commentsScrollRef.current;
        const atBottom = scrollHeight - scrollTop - clientHeight < 50;
        isAtBottomRef.current = atBottom;
        if (atBottom && unreadCount > 0) {
            setUnreadCount(0);
        }
    };

    const scrollToBottom = () => {
        if (commentsScrollRef.current) {
            commentsScrollRef.current.scrollTop = commentsScrollRef.current.scrollHeight;
            setUnreadCount(0);
        }
    };

    const EMOJIS = ['👍', '❤️', '😂', '🔥', '🤔'];

    const handleEditComment = async (commentId) => {
        if (!editingCommentText.trim()) return;
        try {
            const res = await updateComment(commentId, { content: editingCommentText });
            if (res?.data?.data) {
                setLectureComments(prev => prev.map(c => c._id === commentId ? res.data.data : c));
                setEditingCommentId(null);
                setEditingCommentText("");
            }
        } catch (error) {
            toast.error("Failed to update comment");
        }
    };

    const handleDeleteComment = (commentId) => {
        setIsSelectionMode(true);
        setSelectedComments([commentId]);
    };

    const confirmDeleteComments = async () => {
        if (selectedComments.length === 0) {
            setIsDeleteModalOpen(false);
            return;
        }

        try {
            await Promise.all(selectedComments.map(id => deleteComment(id)));
            setLectureComments(prev => prev.filter(c => !selectedComments.includes(c._id)));
            toast.success(
                selectedComments.length > 1
                    ? `${selectedComments.length} comments deleted successfully`
                    : "Comment deleted"
            );
            setSelectedComments([]);
            setIsSelectionMode(false);
        } catch (error) {
            console.error("Failed to delete comments:", error);
            toast.error(t('failed_delete_comment', 'Failed to delete comment'));
        } finally {
            setIsDeleteModalOpen(false);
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
        } catch (error) {
            toast.error("Failed to add reaction");
        }
    };

    useEffect(() => {
        let cancelled=false;
        setLectureComments([]);
        const fetchLectureComments = async () => {
            const lectureId = currentLecture?.id || currentLecture?._id;
            if (!lectureId) return;
            try {
                const res = await getComments(lectureId,undefined,enrollmentId || courseData?.enrollmentId);
                if(cancelled)return;
                const comments = res.data.data;
                setLectureComments(comments);

                // Track last viewed time for unread messages style
                const storedTime = localStorage.getItem('lastViewedComments_' + lectureId);
                if (storedTime) {
                    setLastViewedCommentsTime(new Date(storedTime).getTime());
                } else if (comments.length > 0) {
                    setLastViewedCommentsTime(Date.now());
                }

                // Update to current time so next refresh shows new ones as unread
                localStorage.setItem('lastViewedComments_' + lectureId, new Date().toISOString());
            } catch (error) {
                console.error("Error fetching comments:", error);
            }
        };
        fetchLectureComments();
        return ()=>{cancelled=true;};
    }, [currentLecture?.id || currentLecture?._id, new URLSearchParams(location.search).get("enrollmentId")]);

    useEffect(() => {
        const requested=new URLSearchParams(window.location.search).get("commentId");
        if(requested && lectureComments.some(c=>c._id===requested))return;
        if (initialLoadRef.current && lectureComments.length > 0) {
            initialLoadRef.current = false;
            prevCommentsLengthRef.current = lectureComments.length;
            setTimeout(() => {
                if (commentsScrollRef.current) {
                    commentsScrollRef.current.scrollTop = commentsScrollRef.current.scrollHeight;
                }
            }, 100);
            return;
        }

        if (!initialLoadRef.current && lectureComments.length > prevCommentsLengthRef.current) {
            const newCount = lectureComments.length - prevCommentsLengthRef.current;
            if (!isAtBottomRef.current) {
                setUnreadCount(prev => prev + newCount);
            } else {
                setTimeout(() => {
                    if (commentsScrollRef.current) {
                        commentsScrollRef.current.scrollTop = commentsScrollRef.current.scrollHeight;
                    }
                }, 100);
            }
        }
        prevCommentsLengthRef.current = lectureComments.length;
    }, [lectureComments]);

    useEffect(() => {
        initialLoadRef.current = true;
        setUnreadCount(0);
        isAtBottomRef.current = true;
    }, [currentLecture?.id || currentLecture?._id]);

    const handleAddComment = async (e) => {
        if ((e.type === 'click' || e.key === 'Enter') && newCommentText.trim()) {
            const lectureId = currentLecture?.id || currentLecture?._id;
            if (!lectureId) {
                toast.error("Lecture ID not found.");
                return;
            }
            try {
                const res = await createComment({ lectureId, enrollmentId: enrollmentId || courseData?.enrollmentId, content: newCommentText });
                if (res?.data?.data) {
                    setLectureComments([...lectureComments, res.data.data]);
                    setNewCommentText("");

                } else {
                    toast.error("Failed to post comment - empty response");
                }
            } catch (error) {
                console.error("Error saving comment:", error);
                toast.error(error?.response?.data?.message || "Failed to post comment");
            }
        }
    };


    useEffect(() => {
        if (justAddedNoteId) {
            const element = document.getElementById(`note-${justAddedNoteId}`);
            if (element) {
                element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                setJustAddedNoteId(null);
            }
        }
    }, [notes, justAddedNoteId]);

    // Delete Confirmation Logic
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [reminderData, setReminderData] = useState(null);
    const [noteToDelete, setNoteToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Edit Lecture Logic
    const [isEditLectureModalOpen, setIsEditLectureModalOpen] = useState(false);
    const [isSavingLecture, setIsSavingLecture] = useState(false);
    const [loadingLecture, setLoadingLecture] = useState(false);
    const [isLectureMediaUploading, setIsLectureMediaUploading] = useState(false);
    const [isAudioUploading, setIsAudioUploading] = useState(false);
    const [isPdfUploading, setIsPdfUploading] = useState(false);
    const [isAdminMenuOpen, setIsAdminMenuOpen] = useState(false);
    const [leaving,setLeaving]=useState(false);
    const [confirmLeave,setConfirmLeave]=useState(false);
    const leaveCourse=async()=>{
        setLeaving(true);
        try{
            await api.delete("/enrollments/"+courseData.enrollmentId);
            navigate("/enrolled-courses",{replace:true});
            toast.success("You left the course");
        }catch(e){toast.error(e.response?.data?.message || "Could not leave this course")}
        finally{setLeaving(false);setConfirmLeave(false)}
    };
    const [isCourseActionsMenuOpen, setIsCourseActionsMenuOpen] = useState(false);
    const [newAudioLink, setNewAudioLink] = useState("");
    const [newAudioTitle, setNewAudioTitle] = useState("");
    const [newPdfLink, setNewPdfLink] = useState("");
    const [newPdfTitle, setNewPdfTitle] = useState("");
    const [editLectureData, setEditLectureData] = useState({
        id: "",
        title: "",
        type: "Lecture",
        videoUrl: "",
        audioUrl: [],
        pdfUrl: [],
    });

    // Refs
    const certCardRef = useRef(null);
    const playerRef = useRef(null);
    const containerRef = useRef(null);
    const lastReportedRef = useRef(0);
    const maxWatchedMapRef = useRef({});
    const prevPlaybackTimeRef = useRef(0);
    const completedIdsRef = useRef(new Set()); // For unlocking NEXT lecture
    const fullyCompletedIdsRef = useRef(new Set()); // For unlocking CURRENT lecture's quizzes/assignments/certificate
    const adminMenuRef = useRef(null);
    const courseActionsMenuRef = useRef(null);
    const lectureMediaInputRef = useRef(null);
    const audioInputRef = useRef(null);
    const pdfInputRef = useRef(null);
    const videoSectionRef = useRef(null);
    const isUpdatingProgressRef = useRef(false);
    const initialStartTimeRef = useRef({});
    const activeLectureIdRef = useRef(null);
    const audioRef = useRef(null);
    const resourceAudioRef = useRef(null);

    const isAdminView = location.pathname.startsWith('/admin');
    const searchParams = new URLSearchParams(location.search || window.location.search);
    const courseId = searchParams.get("id");
    const enrollmentId = searchParams.get("enrollmentId");
    const targetLectureId = searchParams.get("lectureId");
    const targetCommentId = searchParams.get("commentId");
    useEffect(()=>{
        const key=[location.key,courseId,enrollmentId,targetLectureId,targetCommentId].join(":");
        if(!targetCommentId || commentFocusKey.current===key ||
           !lectureComments.some(c=>c._id===targetCommentId) ||
           (targetLectureId && String(currentLecture?.id||currentLecture?._id)!==targetLectureId))return;
        const frame=requestAnimationFrame(()=>{
            const element=document.getElementById("comment-"+targetCommentId);
            if(element){
                element.scrollIntoView({block:"center"});
                element.focus({preventScroll:true});
                commentFocusKey.current=key;
            }
        });
        return ()=>cancelAnimationFrame(frame);
    },[location.key,courseId,enrollmentId,targetLectureId,targetCommentId,lectureComments,currentLecture?.id,currentLecture?._id]);
    const userId = searchParams.get("userId");
    const isQuizView = currentLecture?.type === 'Quiz';
    const isNonVideoView = currentLecture?.type === 'Quiz' || currentLecture?.type === 'Assignment';
    const canEdit = (user?.role === 'admin' || (user?.role === 'moderator' && user?.assignedFeatures?.some(f => ['Courses Management', 'Course Management', 'Courses'].includes(f)))) && isAdminView;
    const hideSidebarAndCards = (isEditingAssignment || isEditingQuiz) && isAdminView;
    const isModeratorViewingStudent = isAdminView && !!userId;
    const [lockedLectureModalOpen, setLockedLectureModalOpen] = useState(false);
    const [fallbackLecture, setFallbackLecture] = useState(null);

    // Effects
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (adminMenuRef.current && !adminMenuRef.current.contains(event.target)) {
                setIsAdminMenuOpen(false);
            }
            if (courseActionsMenuRef.current && !courseActionsMenuRef.current.contains(event.target)) {
                setIsCourseActionsMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const renderLectureItem = (lecture, index) => {
        const displayNo = lecture.lectureId || (typeof lecture.lectureNo === 'string' && lecture.lectureNo.startsWith('#')
            ? lecture.lectureNo
            : String(lecture.lectureNo || index + 1).padStart(2, '0'));
        const q = lecture.quizzes || [];
        const a = lecture.assignments || [];

        const isCurrentLecture = Boolean(
            (currentLecture?.id && (currentLecture.id === lecture.id || currentLecture.id === lecture._id)) ||
            (currentLecture?._id && (currentLecture._id === lecture.id || currentLecture._id === lecture._id))
        );

        const isAudioLecture = lecture.type === 'Audio' ||
            lecture.mediaType?.toLowerCase() === 'audio' ||
            (!lecture.videoId && Boolean(
                (Array.isArray(lecture.audioUrl) && lecture.audioUrl.length > 0) ||
                (typeof lecture.audioUrl === 'string' && lecture.audioUrl.trim() !== '') ||
                !lecture.videoUrl ||
                lecture.videoUrl.trim() === '' ||
                lecture.videoUrl.includes('drive.google.com')
            ));

        return (
            <React.Fragment key={lecture.id}>
                {/* Main Lecture Card */}
                <div
                    id={`playlist-lecture-${lecture.id || lecture._id}`}
                    onClick={() => {
                        if (!lecture.isLocked) {
                            if (lecture.type === 'Assignment') {
                                handleOpenAssignment(lecture);
                            } else {
                                setShouldAutoplay(false);
                                setCurrentLecture(lecture);
                            }
                        } else if (!isAdminView) {
                            toast.error("This lecture is locked. Please complete previous lectures, quizzes, and assignments to unlock it.");
                        }
                    }}
                    className={`
                        relative bg-white p-2 rounded-xl border transition-all cursor-pointer group shrink-0 snap-start
                        w-[260px] sm:w-[300px] lg:w-full flex flex-col
                        ${isCurrentLecture
                            ? 'border-blue-500 shadow-md ring-1 ring-blue-500'
                            : 'border-gray-200 hover:border-blue-300 hover:shadow-sm'
                        }
                        ${lecture.isLocked ? 'opacity-70 cursor-not-allowed' : ''}
                        ${lecture.type === 'Quiz' ? 'border-dashed border-purple-300 bg-purple-50/10' : ''}
                        ${lecture.type === 'Assignment' ? 'border-dashed border-orange-300 bg-orange-50/10' : ''}
                    `}
                >
                    {isAudioLecture ? (
                        <div className="relative w-full aspect-video lg:aspect-auto lg:h-[84px] rounded-lg overflow-hidden group flex flex-col bg-gradient-to-r from-[#8B9CF1] to-[#B9A0EF] transition-all">
                            {/* Minimal White Shadow Overlay like Navbar */}
                            <div className="absolute inset-0 bg-gradient-to-b from-white/30 via-white/10 to-transparent pointer-events-none" />

                            {/* Content Container */}
                            <div className="absolute top-0 left-0 p-3 pr-11 w-full h-full text-white flex flex-col justify-center z-20 pointer-events-none">
                                <div className="flex justify-between items-start">
                                    <h4 className={`font-bold text-[14px] leading-tight mb-1 drop-shadow-sm line-clamp-2 ${isCurrentLecture ? 'text-white font-extrabold' : 'text-white'}`}>
                                        {lecture.title}
                                    </h4>
                                </div>
                                <div className="text-[10px] text-white/90 drop-shadow-sm mt-0.5 opacity-90">
                                    {t('lecture', 'Lecture')}:{displayNo}
                                </div>
                                <div className="text-[10px] text-white/90 drop-shadow-sm opacity-90">
                                    {t('date', 'Date')}: {new Date(lecture.date || new Date()).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-')}
                                </div>
                            </div>

                            {lecture.isLocked ? (
                                <div className="absolute inset-0 flex items-center justify-center z-10">
                                    <div className="bg-black/50 p-2.5 rounded-full backdrop-blur-sm">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                                    </div>
                                </div>
                            ) : (
                                <div className={`absolute inset-0 flex items-center justify-center z-10 pointer-events-none ${isCurrentLecture ? 'opacity-0' : 'opacity-80'}`}>
                                    <div className="bg-white/20 p-2.5 rounded-full backdrop-blur-md shadow-sm group-hover:scale-110 transition-transform">
                                        <Volume2 className="w-5 h-5 text-white" />
                                    </div>
                                </div>
                            )}

                            {/* Instructor Profile Picture in Top Corner */}
                            <div className="absolute top-2 right-2 z-20">
                                <img
                                    src={instructorImg}
                                    alt="Instructor"
                                    className="w-7 h-7 rounded-full border-2 border-white shadow-md bg-white"
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="relative w-full aspect-video rounded-lg overflow-hidden group flex flex-col">
                            <div className={`relative w-full h-full overflow-hidden shrink-0`}>
                                <img
                                    src={lecture.thumbnail || (lecture.videoId ? `https://img.youtube.com/vi/${lecture.videoId}/maxresdefault.jpg` : (courseData?.thumbnail || fallbackImg))}
                                    alt={lecture.title}
                                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/20 group-hover:bg-black/40 transition-colors" />
                                <div className="absolute top-0 left-0 p-3 w-full h-full text-white flex flex-col z-20 pointer-events-none">
                                    <div className="flex justify-between items-start">
                                        <h4 className={`font-bold text-[14px] leading-tight mb-1 drop-shadow-md line-clamp-2 ${isCurrentLecture ? 'text-blue-300' : 'text-white'}`}>
                                            {lecture.title}
                                        </h4>
                                    </div>
                                    <div className="text-[10px] text-gray-200 drop-shadow-md mt-0.5 opacity-90">
                                        {t('lecture', 'Lecture')}:{displayNo}
                                    </div>
                                    <div className="text-[10px] text-gray-200 drop-shadow-md opacity-90">
                                        {t('date', 'Date')}: {new Date(lecture.date || new Date()).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-')}
                                    </div>
                                </div>
                                {lecture.isLocked ? (
                                    <div className="absolute inset-0 flex items-center justify-center z-10">
                                        <div className="bg-black/50 p-3 rounded-full backdrop-blur-sm mt-3">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                                        </div>
                                    </div>
                                ) : lecture.type === 'Assignment' ? (
                                    <div className={`absolute inset-0 flex items-center justify-center z-10 ${isCurrentLecture ? 'opacity-0' : 'opacity-100'}`}>
                                        <div className="bg-orange-500/30 p-2.5 rounded-full backdrop-blur-md shadow-lg group-hover:scale-110 transition-transform mt-3">
                                            <span className="text-white text-lg">📋</span>
                                        </div>
                                    </div>
                                ) : lecture.type === 'Quiz' ? (
                                    <div className={`absolute inset-0 flex items-center justify-center z-10 ${isCurrentLecture ? 'opacity-0' : 'opacity-100'}`}>
                                        <div className="bg-purple-600/30 p-2.5 rounded-full backdrop-blur-md shadow-lg group-hover:scale-110 transition-transform mt-3">
                                            <GraduationCap className="text-white w-5 h-5" />
                                        </div>
                                    </div>
                                ) : (
                                    <div className={`absolute inset-0 flex items-center justify-center z-10 ${isCurrentLecture ? 'opacity-0' : 'opacity-100'}`}>
                                        <div className="bg-white/30 p-2.5 rounded-full backdrop-blur-md shadow-lg group-hover:scale-110 transition-transform mt-3">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                                        </div>
                                    </div>
                                )}
                                <div className="absolute top-2 right-2 z-20">
                                    <img
                                        src={instructorImg}
                                        alt="Instructor"
                                        className="w-7 h-7 rounded-full border-2 border-white shadow-md bg-white"
                                    />
                                </div>
                            </div>
                        </div>
                    )}
                    {isCurrentLecture && (
                        <div className="absolute right-0 top-4 bottom-4 w-1 bg-blue-600 rounded-l-full" />
                    )}
                    {lecture.isCompleted && !isCurrentLecture && (
                        <div className="absolute top-2 left-2 bg-green-500 rounded-full p-0.5 shadow-sm z-30">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-white"><polyline points="20 6 9 17 4 12" /></svg>
                        </div>
                    )}

                </div>

                {/* Quizzes Boxes */}
                {q.map((quiz, qIdx) => (
                    <div
                        key={`q-${quiz._id || quiz.id}-${qIdx}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (quiz.isLocked && !isAdminView) {
                                const isAudio = currentLecture?.type === 'Audio' || currentLecture?.audioUrl?.length > 0;
                                toast.error(`Please complete the ${isAudio ? 'audio' : 'video'} lecture first to unlock this quiz.`);
                                return;
                            }
                            handleOpenQuiz(quiz, lecture);
                        }}
                        className={`relative bg-white p-3 rounded-xl border border-gray-100 hover:border-purple-300 shadow-sm hover:shadow-md transition-all cursor-pointer group shrink-0 snap-start w-[240px] sm:w-[280px] lg:w-full flex items-center gap-3 ${quiz.isLocked ? 'opacity-70' : ''}`}
                    >
                        <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center shrink-0 border border-purple-100">
                            <GraduationCap className="text-purple-600 w-5 h-5 group-hover:scale-110 transition-transform" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h5 className="text-[13px] font-bold text-gray-800 truncate leading-tight group-hover:text-purple-700 transition-colors">{quiz.title}</h5>
                            <p className="text-[11px] text-gray-500 font-medium">{t('quiz', 'Quiz')}</p>
                        </div>
                        {quiz.isLocked && !isAdminView ? (
                            <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-500"><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                            </div>
                        ) : quiz.isCompleted ? (
                            <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                                <Check className="text-green-600 w-3.5 h-3.5" />
                            </div>
                        ) : (
                            <div className="w-6 h-6 rounded-full bg-gray-50 flex items-center justify-center shrink-0 group-hover:bg-purple-50 transition-colors">
                                <ChevronRight className="text-gray-400 group-hover:text-purple-500 w-4 h-4" />
                            </div>
                        )}
                    </div>
                ))}

                {/* Assignments Boxes */}
                {a.map((assignment, aIdx) => (
                    <div
                        key={`a-${assignment._id || assignment.id}-${aIdx}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (assignment.isLocked && !isAdminView) {
                                const isAudio = currentLecture?.type === 'Audio' || currentLecture?.audioUrl?.length > 0;
                                toast.error(`Please complete the ${isAudio ? 'audio' : 'video'} lecture first to unlock this assignment.`);
                                return;
                            }
                            handleOpenSpecificAssignment(lecture, assignment);
                        }}
                        className={`relative bg-white p-3 rounded-xl border border-gray-100 hover:border-orange-300 shadow-sm hover:shadow-md transition-all cursor-pointer group shrink-0 snap-start w-[240px] sm:w-[280px] lg:w-full flex items-center gap-3 ${assignment.isLocked ? 'opacity-70' : ''}`}
                    >
                        <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center shrink-0 border border-orange-100">
                            <FileText className="text-orange-600 w-5 h-5 group-hover:scale-110 transition-transform" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h5 className="text-[13px] font-bold text-gray-800 truncate leading-tight group-hover:text-orange-700 transition-colors">{assignment.title}</h5>
                            <p className="text-[11px] text-gray-500 font-medium">{t('assignment', 'Assignment')}</p>
                        </div>
                        {assignment.isLocked && !isAdminView ? (
                            <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-500"><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                            </div>
                        ) : assignment.isCompleted ? (
                            <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                                <Check className="text-green-600 w-3.5 h-3.5" />
                            </div>
                        ) : (
                            <div className="w-6 h-6 rounded-full bg-gray-50 flex items-center justify-center shrink-0 group-hover:bg-orange-50 transition-colors">
                                <ChevronRight className="text-gray-400 group-hover:text-orange-500 w-4 h-4" />
                            </div>
                        )}
                    </div>
                ))}
            </React.Fragment>
        )
    };

    useEffect(() => {
        if (user?.role === 'admin') return;
        const fetchUserCourses = async () => {
            try {
                const res = await getEnrolledCoursesByUserId();
                setUserCourses(res.data?.data || []);
            } catch (error) {
                console.log(error);
            }
        };
        fetchUserCourses();
    }, [user?.role]);

    useEffect(() => {
        if (!courseId) return;
        const fetchCourse = async () => {
            setLoading(true);
            try {
                const res = (isAdminView && !userId)
                    ? await getAdminCourseById(courseId)
                    : await getCourseById(courseId, userId, enrollmentId);
                const data = res.data.data;
                setCourseData(data);

                if (data.certificateUrl) {
                    setCertData({
                        certUrl: data.certificateUrl,
                        studentName: (user?.firstname && user?.lastname) ? `${user.firstname} ${user.lastname}`.trim() : (user?.name?.trim() || `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Student'),
                        courseName: data.title || 'Course',
                        templateUrl: data.certificateTemplate || null,
                        studentId: data.studentId || user?.studentId || 'N/A',
                        batchId: data.batchIdString || 'N/A',
                        fromDate: data.batchStartDate ? fmtDate(data.batchStartDate) : 'N/A',
                        toDate: data.batchEndDate ? fmtDate(data.batchEndDate) : 'N/A'
                    });
                } else {
                    setCertData(null);
                }

                const rawLectures = data.lecturePlaylist || data.lectures || [];
                const normalizedLecs = rawLectures.reduce((acc, l) => {
                    acc.push({
                        ...l,
                        id: l.id || l._id,
                        type: l.type || (l.status === 'Quiz' ? 'Quiz' : 'Lecture'),
                        pdfUrl: Array.isArray(l.pdfUrl) ? l.pdfUrl : (l.pdfUrl ? [l.pdfUrl] : []),
                        audioUrl: Array.isArray(l.audioUrl) ? l.audioUrl : (l.audioUrl ? [l.audioUrl] : []),
                    });
                    if (l.quizzes && l.quizzes.length > 0) {
                        l.quizzes.forEach(q => {
                            acc.push({ ...q, id: q.id || q._id, type: 'Quiz', quizId: q.id || q._id });
                        });
                    }
                    if (l.assignments && l.assignments.length > 0) {
                        l.assignments.forEach(a => {
                            acc.push({ ...a, id: a.id || a._id, type: 'Assignment' });
                        });
                    }
                    return acc;
                }, []);
                const videoLecs = normalizedLecs.filter(l => l.type !== 'Quiz');

                const storageKey = `active_lecture_${courseId}${enrollmentId ? `_${enrollmentId}` : ''}`;
                const savedLectureId = typeof window !== 'undefined' ? localStorage.getItem(storageKey) : null;

                const targetLec = targetLectureId ? normalizedLecs.find(l => String(l.id) === String(targetLectureId) || String(l._id) === String(targetLectureId)) : null;
                const savedLec = savedLectureId ? normalizedLecs.find(l => String(l.id) === String(savedLectureId) || String(l._id) === String(savedLectureId)) : null;
                const ongoingLecId = data.ongoingLecture ? (data.ongoingLecture.id || data.ongoingLecture._id) : null;
                const ongoingLec = ongoingLecId ? (normalizedLecs.find(l => String(l.id) === String(ongoingLecId) || String(l._id) === String(ongoingLecId)) || data.ongoingLecture) : null;

                const isTargetLocked = !isAdminView && targetLec && targetLec.isLocked;
                const unlockedFallback = [savedLec, ongoingLec, videoLecs[0], normalizedLecs[0]].find(l => l && !l.isLocked) || null;
                if (isTargetLocked) {
                    setFallbackLecture(unlockedFallback);
                    setLockedLectureModalOpen(true);
                }

                const rawStart = isTargetLocked
                    ? unlockedFallback
                    : (targetLec || savedLec || ongoingLec || videoLecs[0] || normalizedLecs[0] || null);

                if (rawStart) {
                    setCurrentLecture({
                        ...rawStart,
                        id: rawStart.id || rawStart._id,
                        watchedPercentage: rawStart.watchedPercentage || (typeof rawStart.progress === 'string' ? parseInt(rawStart.progress) : (rawStart.progress || 0)),
                        lastWatchedTime: rawStart.lastWatchedTime || 0,
                        videoId: rawStart.videoId || extractYouTubeId(rawStart.videoUrl),
                        type: rawStart.type || (rawStart.status === 'Quiz' ? 'Quiz' : 'Lecture'),
                        pdfUrl: Array.isArray(rawStart.pdfUrl) ? rawStart.pdfUrl : (rawStart.pdfUrl ? [rawStart.pdfUrl] : []),
                        audioUrl: Array.isArray(rawStart.audioUrl) ? rawStart.audioUrl : (rawStart.audioUrl ? [rawStart.audioUrl] : []),
                    });
                }
            } catch (error) {
                console.log(error);
                if (error.response?.status === 401) navigate("/login");
            } finally {
                setLoading(false);
            }
        };
        fetchCourse(courseId);
    }, [courseId, enrollmentId, location.search, location.key]);

    // Persist current active lecture to URL query and localStorage so it survives page refresh
    useEffect(() => {
        const lectureId = currentLecture?.id || currentLecture?._id;
        if (lectureId && courseId) {
            try {
                const params = new URLSearchParams(window.location.search);
                if (params.get('lectureId') !== String(lectureId)) {
                    params.set('lectureId', String(lectureId));
                    const newUrl = `${window.location.pathname}?${params.toString()}`;
                    window.history.replaceState(null, '', newUrl);
                }
            } catch (err) {
                console.warn("Could not sync lectureId to URL:", err);
            }

            try {
                const storageKey = `active_lecture_${courseId}${enrollmentId ? `_${enrollmentId}` : ''}`;
                localStorage.setItem(storageKey, String(lectureId));
            } catch (err) {
                console.warn("Could not sync lectureId to localStorage:", err);
            }
        }
    }, [currentLecture?.id, currentLecture?._id, courseId, enrollmentId]);

    useEffect(() => {
        const fetchAllNotes = async () => {
            if (!courseData) return;
            const preloadedNotes = courseData.lectureNotes || courseData.notes;
            if (Array.isArray(preloadedNotes)) {
                setNotes(preloadedNotes.map(n => ({
                    id: n._id || n.id,
                    lectureId: n.lectureId?._id || n.lectureId,
                    timestamp: n.timestamp || formatTime(n.videoTime),
                    text: n.text ?? n.content,
                    videoTime: n.videoTime
                })));
                return;
            }
            const lecs = courseData.lecturePlaylist || courseData.lectures || [];
            if (lecs.length === 0) return;

            try {
                // Fetch notes for all lectures to populate the table's "Comments" column
                const notesPromises = lecs.map(l => getLectureNotes(l.id || l._id));
                const results = await Promise.all(notesPromises);
                const allNotes = results.flatMap((res, idx) => res.data.data.map(n => ({
                    id: n._id,
                    lectureId: lecs[idx].id || lecs[idx]._id,
                    timestamp: formatTime(n.videoTime),
                    text: n.content,
                    videoTime: n.videoTime
                })));
                setNotes(allNotes);
            } catch (error) {
                console.error("Error fetching all notes:", error);
            }
        };
        fetchAllNotes();
    }, [courseData?.courseId || courseData?._id, user?.role]);

    // Build lectures list from API data
    const rawLecturesList = courseData?.lecturePlaylist || courseData?.lectures || [];
    const lectures = rawLecturesList.map(l => {
        const displayLecId = l.lectureId || (typeof l.lectureNo === 'string' && l.lectureNo.startsWith('#') ? l.lectureNo : `#${String(l.lectureNo).padStart(2, '0')}`);
        return {
            id: l._id || l.id,
            title: l.title,
            section: l.section,
            lectureId: displayLecId,
            lectureNo: displayLecId,
            date: l.date,
            watchedPercentage: l.watchedPercentage || (typeof l.progress === 'string' ? parseInt(l.progress) : (l.progress || 0)),
            videoId: l.videoId || extractYouTubeId(l.videoUrl),
            isLocked: user?.role === 'admin' ? false : l.isLocked,
            isCompleted: l.isCompleted,
            videoUrl: l.videoUrl,
            audioUrl: l.audioUrl,
            pdfUrl: l.pdfUrl,
            status: l.status,
            type: l.type || (l.status === 'Quiz' ? 'Quiz' : 'Lecture'),
            mediaType: l.mediaType,
            quizId: l.quizId || null,
            quizzes: l.quizzes || [],
            assignments: l.assignments || [],
        };
    }) || [];

    const groupedLectures = React.useMemo(() => {
        const groups = [];
        const sectionMap = {};
        let currentStandaloneGroup = null;

        lectures.forEach((lecture, idx) => {
            const sec = (lecture.section || "").trim();

            if (sec) {
                currentStandaloneGroup = null;
                if (!sectionMap[sec]) {
                    const newGroup = {
                        type: 'section',
                        sectionName: sec,
                        id: `sec-${sec}`,
                        isExplicitSection: true,
                        lectures: []
                    };
                    sectionMap[sec] = newGroup;
                    groups.push(newGroup);
                }
                sectionMap[sec].lectures.push(lecture);
            } else if ((lecture.type === 'Quiz' || lecture.type === 'Assignment' || lecture.status === 'Quiz') && groups.length > 0 && groups[groups.length - 1].type === 'section') {
                groups[groups.length - 1].lectures.push(lecture);
            } else {
                if (!currentStandaloneGroup) {
                    currentStandaloneGroup = {
                        type: 'standalone_group',
                        id: `standalone-${idx}`,
                        isExplicitSection: false,
                        lectures: []
                    };
                    groups.push(currentStandaloneGroup);
                }
                currentStandaloneGroup.lectures.push(lecture);
            }
        });

        return groups;
    }, [lectures]);

    const navigableItems = React.useMemo(() => {
        const items = [];
        groupedLectures.forEach((group) => {
            (group.lectures || []).forEach((lecture) => {
                items.push({ kind: 'lecture', item: lecture, parentLecture: lecture });
                (lecture.quizzes || []).forEach((quiz) => {
                    items.push({ kind: 'quiz', item: quiz, parentLecture: lecture });
                });
                (lecture.assignments || []).forEach((assignment) => {
                    items.push({ kind: 'assignment', item: assignment, parentLecture: lecture });
                });
            });
        });
        return items;
    }, [groupedLectures]);

    const currentNavIndex = React.useMemo(() => {
        if (!currentLecture || navigableItems.length === 0) return -1;
        const curId = currentLecture.id || currentLecture._id;
        return navigableItems.findIndex(
            (entry) => entry.kind === 'lecture' && (entry.item.id === curId || entry.item._id === curId)
        );
    }, [navigableItems, currentLecture]);

    const prevItem = currentNavIndex > 0 ? navigableItems[currentNavIndex - 1] : null;
    const nextItem = currentNavIndex >= 0 && currentNavIndex < navigableItems.length - 1 ? navigableItems[currentNavIndex + 1] : null;

    useEffect(() => {
        if (currentLecture && groupedLectures.length > 0) {
            const activeGroup = groupedLectures.find(g =>
                g.type === 'section' &&
                g.lectures?.some(l => l.id === currentLecture.id || l._id === currentLecture.id || l.id === currentLecture._id || l._id === currentLecture._id)
            );
            if (activeGroup && !expandedSections[activeGroup.id]) {
                setExpandedSections(prev => ({ ...prev, [activeGroup.id]: true }));
            }
        }
    }, [currentLecture, groupedLectures]);

    useEffect(() => {
        if (currentLecture) {
            const id = currentLecture.id || currentLecture._id;
            const el = document.getElementById(`playlist-lecture-${id}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
            }
        }
    }, [currentLecture?.id, currentLecture?._id]);

    const toggleSection = (id) => {
        setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const unlockPercent = (typeof courseData?.unlockCriteria === 'number') ? courseData.unlockCriteria : 70;

    const allVideoLecturesWatched = lectures.length > 0 && lectures.every(l => l.isCompleted);

    const isCourseCompleted = Boolean(courseData?.isCompleted);
    const allLecturesCompleted = Boolean(isCourseCompleted);
    const certificateUrl = certData?.certUrl || courseData?.certificateUrl;

    const hasModerator = Boolean(
        courseData?.hasAssignedModerator ||
        courseData?.assignedModeratorPhone ||
        courseData?.assignedModerator ||
        courseData?.limitId?.assignedModerator
    );
    const moderatorPhone = courseData?.assignedModeratorPhone ||
        courseData?.assignedModerator?.phone ||
        courseData?.limitId?.assignedModerator?.phone;

    const handleWhatsAppClick = () => {
        if (!hasModerator) return;
        if (moderatorPhone) {
            const phone = String(moderatorPhone).replace(/\D/g, '');
            if (phone) {
                window.open(`https://wa.me/${phone}`, '_blank');
                return;
            }
        }
        toast.error("Moderator phone number is not available");
    };

    // Helpers for mutual exclusivity between main player (audio/video) and resource audio
    const pauseResourceAudio = () => {
        if (resourceAudioRef.current) {
            resourceAudioRef.current.pause();
        }
    };

    const pauseMainPlayer = () => {
        if (audioRef.current) {
            audioRef.current.pause();
        }
        if (playerRef.current && typeof playerRef.current.pauseVideo === 'function') {
            try {
                playerRef.current.pauseVideo();
            } catch (err) {
                console.warn("Error pausing main video:", err);
            }
        }
        setIsPlaying(false);
    };

    // Player Handlers
    const onPlayerReady = (event) => {
        playerRef.current = event.target;
        setDuration(event.target.getDuration());
        setVolume(event.target.getVolume());
        if (shouldAutoplay) {
            pauseResourceAudio();
            if (currentLecture?.lastWatchedTime > 0) {
                event.target.seekTo(currentLecture.lastWatchedTime, true);
            }
            event.target.playVideo();
            setShouldAutoplay(false);
        }
    };

    const handlePlayOverlayClick = () => {
        pauseResourceAudio();
        setIsVideoBuffering(true);
        if (playerRef.current && typeof playerRef.current.playVideo === 'function') {
            try {
                if (currentLecture?.lastWatchedTime > 0) {
                    playerRef.current.seekTo(currentLecture.lastWatchedTime, true);
                }
                playerRef.current.playVideo();
            } catch (err) {
                console.error("Error playing video:", err);
            }
        } else {
            setShouldAutoplay(true);
        }
    };

    const handleOpenSpecificAssignment = (lecture, assignment) => {
        if (isAdminView) {
            const courseIdToUse = courseId || courseData?._id || courseData?.id;
            const assignmentIdToUse = assignment.id || assignment._id;
            const lectureIdToUse = lecture.id || lecture._id;
            const returnPath = encodeURIComponent(window.location.pathname + window.location.search);
            navigate(`/admin-add-course?edit=true&id=${courseIdToUse}&openAssignmentId=${assignmentIdToUse}&lectureId=${lectureIdToUse}&returnTo=${returnPath}`);
            return;
        }

        const dueDateFormatted = formatAssignmentDueDate(assignment, courseData);
        const humanId = assignment.assignmentId || (assignment.number && String(assignment.number).includes('-A') ? assignment.number : null) || `${lecture.lectureId || `#${String(lecture.lectureNo || 1).padStart(2, '0')}`}-A01`;
        const mappedAssignmentObj = {
            id: assignment.id || assignment._id,
            assignmentId: humanId,
            courseId: courseId || courseData?._id || courseData?.id,
            number: humanId,
            title: assignment.title,
            description: assignment.instructions || `Submit your assignment for ${assignment.title}.`,
            instructions: assignment.instructions || 'Please complete and upload your assignment file.',
            dueDate: dueDateFormatted,
            status: assignment.isCompleted ? 'Submitted' : 'Not submitted',
            acceptedFormats: (Array.isArray(assignment.acceptedTypes) && assignment.acceptedTypes.length > 0)
                ? (assignment.acceptedTypes.filter(t => !t.toLowerCase().includes('image') && !t.toLowerCase().includes('jpg') && !t.toLowerCase().includes('png')).join(', ') || 'PDF, DOC / DOCX')
                : (assignment.acceptedFormats ? assignment.acceptedFormats.split(',').map(t => t.trim()).filter(t => !t.toLowerCase().includes('image') && !t.toLowerCase().includes('jpg') && !t.toLowerCase().includes('png')).join(', ') || 'PDF, DOC / DOCX' : 'PDF, DOC / DOCX'),
            attempts: assignment.maxAttempts || '3',
            maxAttempts: assignment.maxAttempts || '3',
            attemptCount: typeof assignment.attemptCount === 'number' ? assignment.attemptCount : (assignment.isCompleted ? 1 : 0),
            isAttemptsExhausted: Boolean(assignment.isAttemptsExhausted ?? (assignment.isCompleted && parseInt(assignment.maxAttempts || "3", 10)+(assignment.extraAttempts||0) <= (assignment.attemptCount || 1))),
            maxFileSizeMB: parseInt(assignment.maxFileSize) || 25,
            pdfUrl: assignment.referenceFileUrl ? [assignment.referenceFileUrl] : (assignment.pdfUrl || []),
            isCompleted: assignment.isCompleted || false,
            isLate: assignment.isLate || false,
            computedDueDate: assignment.computedDueDate || dueDateFormatted,
            batchEndDate: courseData?.batchEndDate,
            extraAttempts: assignment.extraAttempts || 0,
            extendedDueDate: assignment.extendedDueDate || null,
            allowLateSubmission: !!assignment.allowLateSubmission,
            extensionRequest: assignment.extensionRequest || null
        };

        if (assignment.isCompleted) {
            navigate('/assignment-submitted', {
                state: {
                    assignment: mappedAssignmentObj,
                    fileName: assignment.submittedFileName || (assignment.submittedFileUrl ? assignment.submittedFileUrl.split('/').pop() : 'assignment_document.pdf'),
                    fileUrl: assignment.submittedFileUrl,
                    status: assignment.submissionStatus || 'Submitted',
                    score: assignment.score,
                    totalScore: assignment.totalScore || 100,
                    feedback: assignment.feedback,
                    isLate: assignment.isLate || false,
                    isAttemptsExhausted: mappedAssignmentObj.isAttemptsExhausted,
                    submittedAt: assignment.submittedAt ? new Date(assignment.submittedAt).toLocaleString() : new Date().toLocaleString(),
                    returnUrl: (window.location.pathname.replace(/^\/app/, '') || '/course-view') + window.location.search,
                    isAdminView,
                    enrollmentId
                }
            });
            return;
        }

        navigate('/assignment', {
            state: {
                returnUrl: (window.location.pathname.replace(/^\/app/, '') || '/course-view') + window.location.search,
                isAdminView,
                assignment: mappedAssignmentObj,
                enrollmentId
            }
        });
    };

    const openedFocus = React.useRef("");
    useEffect(()=>{
        const params=new URLSearchParams(location.search);
        const focus=params.get("focus");
        if(!focus || loading || !courseData || !currentLecture || openedFocus.current===location.key)return;
        if(targetLectureId && String(currentLecture._id||currentLecture.id)!==targetLectureId)return;
        openedFocus.current=location.key;
        if(focus==="assignment"||focus==="feedback"){
            const item=currentLecture.assignments?.find(a=>[a._id,a.id,a.assignmentId].includes(params.get("assignmentId")));
            if(item){
                params.delete("focus");params.delete("assignmentId");
                window.history.replaceState(window.history.state,"",window.location.pathname+"?"+params);
                handleOpenSpecificAssignment(currentLecture,item);
            }
        }else if(focus!=="comments" || !params.has("commentId")){
            requestAnimationFrame(()=>document.getElementById("notice-"+focus)?.scrollIntoView({block:"center"}));
        }
    },[location.key,location.search,courseData,currentLecture,loading,targetLectureId]);
    const handleOpenAssignment = (lecture) => {
        if (isAdminView) {
            if (userId) {
                // Moderator viewing a student
                if (!lecture.isCompleted) {
                    setReminderData({ type: 'Assignment', title: lecture.title });
                    return;
                }
                // If completed, let it fall through to show the submitted assignment
            } else {
                setCurrentLecture(lecture);
                setIsEditingAssignment(true);
                return;
            }
        }

        const dueDateFormatted = formatAssignmentDueDate(lecture, courseData);
        const humanId = lecture.assignmentId || (lecture.assignments && lecture.assignments[0]?.assignmentId) || (lecture.lectureNo && String(lecture.lectureNo).includes('-A') ? lecture.lectureNo : null) || `${lecture.lectureId || `#${String(lecture.lectureNo || 1).padStart(2, '0')}`}-A01`;
        const mappedAssignmentObj = {
            id: lecture.id || lecture._id,
            assignmentId: humanId,
            courseId: courseId || courseData?._id || courseData?.id,
            number: humanId,
            title: lecture.title,
            description: `Submit your assignment for ${lecture.title}.`,
            instructions: lecture.instructions || 'Please complete and upload your assignment file.',
            dueDate: dueDateFormatted,
            status: lecture.isCompleted ? 'Submitted' : 'Not submitted',
            acceptedFormats: (Array.isArray(lecture.acceptedTypes) && lecture.acceptedTypes.length > 0)
                ? (lecture.acceptedTypes.filter(t => !t.toLowerCase().includes('image') && !t.toLowerCase().includes('jpg') && !t.toLowerCase().includes('png')).join(', ') || 'PDF, DOC / DOCX')
                : (lecture.acceptedFormats ? lecture.acceptedFormats.split(',').map(t => t.trim()).filter(t => !t.toLowerCase().includes('image') && !t.toLowerCase().includes('jpg') && !t.toLowerCase().includes('png')).join(', ') || 'PDF, DOC / DOCX' : 'PDF, DOC / DOCX'),
            attempts: lecture.maxAttempts || '3',
            maxAttempts: lecture.maxAttempts || '3',
            attemptCount: typeof lecture.attemptCount === 'number' ? lecture.attemptCount : (lecture.isCompleted ? 1 : 0),
            isAttemptsExhausted: Boolean(lecture.isAttemptsExhausted || (lecture.isCompleted && parseInt(lecture.maxAttempts || '3', 10) <= (lecture.attemptCount || 1))),
            maxFileSizeMB: parseInt(lecture.maxFileSize) || 25,
            pdfUrl: lecture.referenceFileUrl ? [lecture.referenceFileUrl] : (lecture.pdfUrl || []),
            isCompleted: lecture.isCompleted || false,
            isLate: lecture.isLate || false,
            computedDueDate: lecture.computedDueDate || dueDateFormatted,
            batchEndDate: courseData?.batchEndDate,
            extraAttempts: lecture.extraAttempts || 0,
            extendedDueDate: lecture.extendedDueDate || null,
            allowLateSubmission: !!lecture.allowLateSubmission,
            extensionRequest: lecture.extensionRequest || null
        };

        if (lecture.isCompleted) {
            navigate('/assignment-submitted', {
                state: {
                    assignment: mappedAssignmentObj,
                    fileName: lecture.submittedFileName || (lecture.submittedFileUrl ? lecture.submittedFileUrl.split('/').pop() : 'assignment_document.pdf'),
                    fileUrl: lecture.submittedFileUrl,
                    status: lecture.submissionStatus || 'Submitted',
                    score: lecture.score,
                    totalScore: lecture.totalScore || 100,
                    feedback: lecture.feedback,
                    isLate: lecture.isLate || false,
                    isAttemptsExhausted: mappedAssignmentObj.isAttemptsExhausted,
                    submittedAt: lecture.submittedAt ? new Date(lecture.submittedAt).toLocaleString() : new Date().toLocaleString(),
                    returnUrl: (window.location.pathname.replace(/^\/app/, '') || '/course-view') + window.location.search,
                    isAdminView,
                    enrollmentId
                }
            });
            return;
        }

        navigate('/assignment', {
            state: {
                returnUrl: (window.location.pathname.replace(/^\/app/, '') || '/course-view') + window.location.search,
                isAdminView,
                assignment: mappedAssignmentObj,
                enrollmentId
            }
        });
    };

    const handleOpenQuiz = (quizObj, parentLecture = currentLecture) => {
        if (isAdminView) {
            if (userId) {
                if (quizObj.isCompleted) {
                    const cleanParams = new URLSearchParams(window.location.search);
                    cleanParams.delete('returnPath');
                    cleanParams.delete('lectureId');
                    const cleanSearch = cleanParams.toString() ? '?' + cleanParams.toString() : '';
                    const currentPath = window.location.pathname.replace(/^\/app/, '') || '/course-view';
                    const returnPath = encodeURIComponent(currentPath + cleanSearch);
                    const targetQuizId = [quizObj.quizId, quizObj._id, quizObj.id].find(id => /^[a-f0-9]{24}$/i.test(id)) || encodeURIComponent(quizObj.quizId || quizObj.id);
                    navigate(`/quiz-take/${targetQuizId}?courseId=${courseId}&returnPath=${returnPath}&admin=true&viewStudent=true`, {
                        state: {
                            result: {
                                score: quizObj.rawScore || quizObj.score,
                                percentage: quizObj.percentage || 0,
                                totalPossibleScore: quizObj.totalPossibleScore || 100,
                                isPassed: quizObj.isPassed || false,
                                attemptNumber: 1
                            },
                            viewStudent: true
                        }
                    });
                } else {
                    setReminderData({ type: 'Quiz', title: quizObj.title });
                }
            } else {
                setCurrentLecture(parentLecture || quizObj);
                setIsEditingQuiz(true);
            }
            return;
        }

        const lecId = parentLecture?.id || parentLecture?._id || currentLecture?.id || currentLecture?._id;
        const searchParamsObj = new URLSearchParams(window.location.search);
        if (courseId) {
            searchParamsObj.set('id', courseId);
            searchParamsObj.set('courseId', courseId);
        }
        if (lecId) {
            searchParamsObj.set('lectureId', lecId);
        }
        searchParamsObj.delete('returnPath');
        const currentPath = window.location.pathname.replace(/^\/app/, '') || '/course-view';
        const returnPath = encodeURIComponent(`${currentPath}?${searchParamsObj.toString()}`);
        searchParamsObj.set('returnPath', returnPath);

        const targetQuizId = [quizObj.quizId, quizObj._id, quizObj.id].find(id => /^[a-f0-9]{24}$/i.test(id)) || encodeURIComponent(quizObj.quizId || quizObj.id);
        navigate(`/quiz-take/${targetQuizId}?${searchParamsObj.toString()}`);
    };

    const handleNavigateItem = (target) => {
        if (!target) return;
        const { kind, item, parentLecture } = target;

        if (item.isLocked && !isAdminView) {
            if (kind === 'quiz' || kind === 'assignment') {
                const isAudio = parentLecture?.type === 'Audio' || parentLecture?.audioUrl?.length > 0;
                toast.error(`Please complete the ${isAudio ? 'audio' : 'video'} lecture first to unlock this ${kind}.`);
            } else {
                toast.error("This lecture is locked. Please complete previous lectures, quizzes, and assignments to unlock it.");
            }
            return;
        }

        pauseMainPlayer();
        pauseResourceAudio();

        if (kind === 'quiz') {
            handleOpenQuiz(item, parentLecture);
            return;
        }

        if (kind === 'assignment') {
            handleOpenSpecificAssignment(parentLecture, item);
            return;
        }

        if (item.type === 'Quiz') {
            handleOpenQuiz(item, item);
            return;
        }

        if (item.type === 'Assignment') {
            handleOpenAssignment(item);
            return;
        }

        setShouldAutoplay(false);
        setCurrentLecture(item);
    };

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    const togglePlay = () => {
        if (playerRef.current) {
            if (isPlaying) playerRef.current.pauseVideo();
            else playerRef.current.playVideo();
        }
    };

    const handleSeek = (e) => {
        const time = parseFloat(e.target.value);
        setCurrentTime(time);
        playerRef.current.seekTo(time);
    };

    const toggleMute = () => {
        if (playerRef.current) {
            if (isMuted) {
                playerRef.current.unMute();
                setIsMuted(false);
            } else {
                playerRef.current.mute();
                setIsMuted(true);
            }
        }
    };

    const handleVolumeChange = (e) => {
        const newVolume = parseInt(e.target.value);
        setVolume(newVolume);
        playerRef.current.setVolume(newVolume);
        setIsMuted(newVolume === 0);
    };

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            containerRef.current.requestFullscreen();
            setIsFullscreen(true);
        } else {
            document.exitFullscreen();
            setIsFullscreen(false);
        }
    };

    const handleMarkComplete = async () => {
        const lectureId = currentLecture?.id || currentLecture?._id;
        const cid = courseId || courseData?.courseId || courseData?._id || courseData?.id;
        if (lectureId && cid && !isAdminView) {
            try {
                toast.loading("Marking as complete...", { id: "markComplete" });
                await updateLectureProgress(cid, {
                    lectureId,
                    watchedPercentage: 100,
                    lastWatchedTime: Math.max(Math.floor(duration || 100), 100),
                    timeSpentDelta: 60,
                    enrollmentId
                });
                toast.success("Completed! Unlocking...", { id: "markComplete" });

                // Unlock local state instantly
                setProgress(100);
                if (maxWatchedMapRef && maxWatchedMapRef.current) {
                    maxWatchedMapRef.current[lectureId] = 100;
                }

                setCourseData(prev => {
                    if (!prev) return prev;
                    const playlist = prev.lecturePlaylist || prev.lectures || [];
                    const idx = playlist.findIndex(l => (l.id === lectureId || l._id === lectureId));
                    const currentL = playlist[idx];
                    const unQuizzes = (currentL?.quizzes || []).map(q => ({ ...q, isLocked: false }));
                    const unAssignments = (currentL?.assignments || []).map(a => ({ ...a, isLocked: false }));
                    const allQuizzesDone = unQuizzes.length === 0 || unQuizzes.every(q => q.isCompleted);
                    const allAssignmentsDone = unAssignments.length === 0 || unAssignments.every(a => a.isCompleted);
                    const canUnlockNext = allQuizzesDone && allAssignmentsDone;

                    const unlockedPlaylist = playlist.map((l, i) => {
                        if ((l.id || l._id) === lectureId) {
                            return { ...l, watchedPercentage: 100, progress: 100, isCompleted: canUnlockNext, quizzes: unQuizzes, assignments: unAssignments };
                        }
                        if (i === idx + 1 && l.isLocked && canUnlockNext) {
                            return { ...l, isLocked: false, status: "Unlocked", action: "Watch Now" };
                        }
                        return l;
                    });
                    return { ...prev, lecturePlaylist: unlockedPlaylist, lectures: unlockedPlaylist };
                });
            } catch (error) {
                console.error("Failed to mark complete", error);
                toast.error("Error marking complete", { id: "markComplete" });
            }
        } else {
            toast.success("Mock completion (Admin View)");
            setProgress(100);
            if (maxWatchedMapRef && maxWatchedMapRef.current) {
                maxWatchedMapRef.current[lectureId] = 100;
            }
        }
    };

    useEffect(() => {
        const lectureId = currentLecture?.id || currentLecture?._id;
        if (!lectureId) return;

        // Reset player reference and playback tracking ONLY when switching to a DIFFERENT lecture
        if (activeLectureIdRef.current !== lectureId) {
            activeLectureIdRef.current = lectureId;
            setAudioError(false);
            playerRef.current = null;
            setIsPlaying(false);
            setHasPlaybackStarted(false);
            setIsVideoBuffering(shouldAutoplay);
            setCurrentTime(currentLecture?.lastWatchedTime || 0);
            setDuration(0);
            prevPlaybackTimeRef.current = currentLecture?.lastWatchedTime || 0;

            const lectureInPlaylist = courseData?.lecturePlaylist?.find(l => (l.id === lectureId || l._id === lectureId));
            const playlistProgress = lectureInPlaylist?.watchedPercentage || 0;
            const currentProgress = currentLecture?.watchedPercentage || (typeof currentLecture?.progress === 'string' ? parseInt(currentLecture.progress) : (currentLecture?.progress || 0)) || 0;
            const storedMax = maxWatchedMapRef.current[lectureId] || 0;

            const initialProgress = Math.max(playlistProgress, currentProgress, storedMax);
            maxWatchedMapRef.current[lectureId] = initialProgress;
            setProgress(initialProgress);
            lastReportedRef.current = 0;
        }

        if (currentLecture?.type === 'Quiz') {
            return;
        }
        const interval = setInterval(() => {
            if (playerRef.current && playerRef.current.getCurrentTime) {
                // Prevent ghost progress: ensure player actually belongs to the current lecture
                let isValidPlayer = true;
                if (playerRef.current.getVideoData) {
                    const videoData = playerRef.current.getVideoData();
                    if (videoData && videoData.video_id === 'audio-lecture') {
                        isValidPlayer = true;
                    } else {
                        const expectedId = currentLecture?.videoId || (currentLecture?.videoUrl ? extractYouTubeId(currentLecture.videoUrl) : null);
                        if (expectedId) {
                            // For video lectures, player video_id must match expected YouTube ID
                            if (videoData && videoData.video_id && videoData.video_id !== expectedId) {
                                isValidPlayer = false;
                            }
                        } else {
                            // For audio lectures, player MUST be an audio-lecture player, not a lingering YouTube video player
                            if (videoData && videoData.video_id !== 'audio-lecture') {
                                isValidPlayer = false;
                            }
                        }
                    }
                }
                if (!isValidPlayer) return;

                const cur = playerRef.current.getCurrentTime();
                const dur = playerRef.current.getDuration();
                setCurrentTime(cur);
                setDuration(dur);
                if (dur > 0 && dur !== Infinity) {
                    let percent = (cur / dur) * 100;
                    if (playerRef.current.isEnded?.()) {
                        percent = 100;
                    }
                    const roundedPercent = Math.min(100, Math.round(percent));
                    const prevMax = maxWatchedMapRef.current[lectureId] || 0;
                    const newMaxPercent = Math.max(prevMax, roundedPercent);
                    maxWatchedMapRef.current[lectureId] = newMaxPercent;
                    setProgress(Math.round(newMaxPercent));
                    const now = Date.now();

                    const effectiveCourseId = courseId || courseData?.courseId || courseData?._id || courseData?.id;
                    // Allow anyone to record progress, EXCEPT if admin is viewing a student's progress
                    if (lectureId && effectiveCourseId && (percent > 0 || playerRef.current.isEnded?.()) && now - lastReportedRef.current >= 1000) {
                        if (isAdminView && userId) {
                            // Do not record progress when moderator plays video for a student
                        } else {
                            if (isUpdatingProgressRef.current) return;
                            isUpdatingProgressRef.current = true;
                            lastReportedRef.current = now;
                            let calculatedPercent = Math.min(Math.round(percent), 100);
                            if (calculatedPercent >= 95) calculatedPercent = 100; // Auto-complete near the end

                            let finalPercent = Math.max(Math.round(maxWatchedMapRef.current[lectureId] || 0), calculatedPercent);
                            if (finalPercent >= 95) finalPercent = 100;

                            let timeSpentDelta = 0;
                            const diff = cur - prevPlaybackTimeRef.current;
                            // Only record if positive and realistic (e.g., normal playback)
                            if (diff >= 1 && diff <= 4) {
                                const secondsPassed = Math.floor(diff);
                                timeSpentDelta = secondsPassed;
                                prevPlaybackTimeRef.current += secondsPassed;
                            } else if (diff < 0 || diff > 4) {
                                prevPlaybackTimeRef.current = cur;
                            }

                            updateLectureProgress(effectiveCourseId, {
                                lectureId,
                                watchedPercentage: finalPercent,
                                lastWatchedTime: Math.floor(cur),
                                timeSpentDelta,
                                enrollmentId
                            }).then(async (data) => {
                                maxWatchedMapRef.current[lectureId] = Math.max(maxWatchedMapRef.current[lectureId] || 0, finalPercent);

                                const unlockPercent = (typeof courseData?.unlockCriteria === 'number') ? courseData.unlockCriteria : 70;

                                setCurrentLecture(prev => {
                                    if (!prev) return prev;
                                    if (prev.id === lectureId || prev._id === lectureId) {
                                        const unQuizzes = (prev.quizzes || []).map(q => ({ ...q, isLocked: finalPercent >= unlockPercent ? false : q.isLocked }));
                                        const unAssignments = (prev.assignments || []).map(a => ({ ...a, isLocked: finalPercent >= unlockPercent ? false : a.isLocked }));
                                        return {
                                            ...prev,
                                            watchedPercentage: Math.max(prev.watchedPercentage || 0, finalPercent),
                                            quizzes: unQuizzes,
                                            assignments: unAssignments
                                        };
                                    }
                                    return prev;
                                });

                                // Unlock CURRENT lecture's quizzes/assignments AND unlock NEXT lecture when all requirements are met
                                if (finalPercent >= unlockPercent && (!completedIdsRef.current.has(lectureId) || !fullyCompletedIdsRef.current.has(lectureId))) {
                                    completedIdsRef.current.add(lectureId);
                                    setCourseData(prev => {
                                        if (!prev) return prev;
                                        const idx = prev.lecturePlaylist.findIndex(l => l.id === lectureId || l._id === lectureId);
                                        const currentL = prev.lecturePlaylist[idx];
                                        const unQuizzes = (currentL?.quizzes || []).map(q => ({ ...q, isLocked: false }));
                                        const unAssignments = (currentL?.assignments || []).map(a => ({ ...a, isLocked: false }));
                                        const allQuizzesDone = unQuizzes.length === 0 || unQuizzes.every(q => q.isCompleted);
                                        const allAssignmentsDone = unAssignments.length === 0 || unAssignments.every(a => a.isCompleted);
                                        const canUnlockNext = allQuizzesDone && allAssignmentsDone;

                                        if (canUnlockNext) {
                                            fullyCompletedIdsRef.current.add(lectureId);
                                        }

                                        const wasAlreadyCompleted = prev.lecturePlaylist[idx]?.isCompleted;
                                        const newTotal = (prev.totalTimeSpent || 0) + timeSpentDelta;
                                        const totalHours = Math.floor(newTotal / 3600);
                                        const totalMins = Math.floor((newTotal % 3600) / 60);
                                        const formattedTime = `${totalHours}h ${totalMins}m`;
                                        return {
                                            ...prev,
                                            timeSpentLastWeek: data?.timeSpentLastWeek || formattedTime,
                                            totalTimeSpent: data?.totalTimeSpent || newTotal,
                                            isCompleted: data?.courseCompleted ?? prev.isCompleted,
                                            progress: data?.progress !== undefined ? data.progress : prev.progress,
                                            overallPerformance: {
                                                ...prev.overallPerformance,
                                                percentage: data?.progress !== undefined ? data.progress : prev.overallPerformance?.percentage
                                            },
                                            lectureCompleted: wasAlreadyCompleted ? prev.lectureCompleted : (prev.lectureCompleted || 0) + (canUnlockNext ? 1 : 0),
                                            lecturePlaylist: prev.lecturePlaylist.map((l, i) => {
                                                if (l._id === lectureId || l.id === lectureId) {
                                                    return {
                                                        ...l,
                                                        isCompleted: canUnlockNext,
                                                        watchedPercentage: Math.max(l.watchedPercentage || 0, finalPercent),
                                                        lastWatchedTime: Math.floor(cur),
                                                        quizzes: unQuizzes,
                                                        assignments: unAssignments
                                                    };
                                                }
                                                // Unlock next lecture immediately ONLY IF current lecture has no pending quizzes/assignments
                                                if (i === idx + 1 && l.isLocked && canUnlockNext) {
                                                    return { ...l, isLocked: false, status: "Unlocked", action: "Watch Now" };
                                                }
                                                return l;
                                            }),
                                        };
                                    });
                                } else if (!fullyCompletedIdsRef.current.has(lectureId)) {
                                    // Update watchedPercentage only
                                    setCourseData(prev => {
                                        if (!prev || !prev.lecturePlaylist) return prev;
                                        const newTotal = (prev.totalTimeSpent || 0) + timeSpentDelta;
                                        const totalHours = Math.floor(newTotal / 3600);
                                        const totalMins = Math.floor((newTotal % 3600) / 60);
                                        const formattedTime = `${totalHours}h ${totalMins}m`;
                                        return {
                                            ...prev,
                                            timeSpentLastWeek: data?.timeSpentLastWeek || formattedTime,
                                            totalTimeSpent: data?.totalTimeSpent || newTotal,
                                            isCompleted: data?.courseCompleted ?? prev.isCompleted,
                                            progress: data?.progress !== undefined ? data.progress : prev.progress,
                                            overallPerformance: {
                                                ...prev.overallPerformance,
                                                percentage: data?.progress !== undefined ? data.progress : prev.overallPerformance?.percentage
                                            },
                                            lecturePlaylist: prev.lecturePlaylist.map(l => {
                                                if (l._id === lectureId || l.id === lectureId) {
                                                    return {
                                                        ...l,
                                                        watchedPercentage: Math.max(l.watchedPercentage || 0, finalPercent),
                                                        lastWatchedTime: Math.floor(cur)
                                                    };
                                                }
                                                return l;
                                            })
                                        };
                                    });
                                }

                                if (data?.certificateGenerated && !generatingCert) {
                                    setGeneratingCert(true);
                                    try {
                                        const fmtDate = (d) =>
                                            d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-') : 'N/A';

                                        const newCertData = {
                                            studentName: (user?.firstname && user?.lastname) ? `${user.firstname} ${user.lastname}`.trim() : (user?.name?.trim() || `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Student'),
                                            courseName: data.certificate?.courseTitle || courseData?.title || 'Course',
                                            completedAt: data.certificate?.completedAt,
                                            templateUrl: data.certificate?.certificateTemplate || courseData?.certificateFile || courseData?.certificateTemplate || null,
                                            studentId: user?.studentId || courseData?.studentId || 'N/A',
                                            batchId: courseData?.batchIdString || 'N/A',
                                            fromDate: courseData?.batchStartDate ? fmtDate(courseData.batchStartDate) : 'N/A',
                                            toDate: courseData?.batchEndDate ? fmtDate(courseData.batchEndDate) : 'N/A'
                                        };

                                        console.log("Certificate Data Sent from API in CourseView:", newCertData);

                                        if (newCertData.templateUrl) {
                                            await new Promise((resolve) => {
                                                const preImg = new Image();
                                                preImg.crossOrigin = 'anonymous';
                                                preImg.onload = resolve;
                                                preImg.onerror = resolve;
                                                preImg.src = newCertData.templateUrl;
                                            });
                                        }

                                        setCertData(newCertData);
                                        await new Promise(r => setTimeout(r, 400));
                                        const { toBlob } = await import('html-to-image');
                                        const blob = await toBlob(certCardRef.current, { pixelRatio: 2, cacheBust: true });
                                        if (blob) {
                                            const { uploadImage } = await import('@/api/course');
                                            const uploaded = await uploadImage(new File([blob], 'certificate.png', { type: 'image/png' }));
                                            await saveCertificate(courseId, uploaded.url, enrollmentId);
                                            setCertData(prev => ({ ...prev, certUrl: uploaded.url }));
                                        }
                                    } catch (e) {
                                        console.warn('Certificate generation/upload failed:', e);
                                    } finally {
                                        setGeneratingCert(false);
                                        setShowCongrats(true);
                                    }
                                }
                            }).catch(err => console.warn('Progress update failed:', err))
                                .finally(() => {
                                    isUpdatingProgressRef.current = false;
                                });
                        }
                    }
                }
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [currentLecture?.id || currentLecture?._id]);

    // Note Handlers
    const handleAddNote = async (e) => {
        if (e.key === 'Enter' && newNote.trim()) {
            const lectureId = currentLecture?.id || currentLecture?._id;
            if (!lectureId) return;
            const time = Math.floor(currentTime);
            try {
                const res = await createLectureNote({ lectureId, content: newNote, videoTime: time });
                const saved = res.data.data;
                setNotes([...notes, {
                    id: saved._id,
                    lectureId: saved.lectureId, // Include lectureId for correct filtering
                    timestamp: formatTime(saved.videoTime),
                    text: saved.content,
                    videoTime: saved.videoTime
                }].sort((a, b) => a.videoTime - b.videoTime));
                setNewNote("");
                setJustAddedNoteId(saved._id);
            } catch (error) {
                console.error("Error saving note:", error);
            }
        }
    };

    const handleDeleteNote = (id) => {
        setNoteToDelete(id);
        setIsDeleteDialogOpen(true);
    };

    const confirmDeleteNote = async () => {
        if (!noteToDelete) return;
        setIsDeleting(true);
        try {
            await deleteLectureNote(noteToDelete);
            setNotes(notes.filter(n => n.id !== noteToDelete));
            setIsDeleteDialogOpen(false);
            setNoteToDelete(null);
        } catch (error) {
            console.error("Error deleting note:", error);
        } finally {
            setIsDeleting(false);
        }
    };

    const startEditing = (note) => {
        setEditingNoteId(note.id);
        setEditingText(note.text);
    };

    const handleUpdateNote = async (id) => {
        if (!editingText.trim()) return;
        try {
            await updateLectureNote(id, { content: editingText });
            setNotes(notes.map(n => n.id === id ? { ...n, text: editingText } : n));
            setEditingNoteId(null);
        } catch (error) {
            console.error("Error updating note:", error);
        }
    };

    const handleJumpToTime = (seconds) => {
        if (playerRef.current) playerRef.current.seekTo(seconds, true);
    };

    const handleEditLectureClick = async () => {
        if (!currentLecture || !canEdit) return;

        if (currentLecture.type === 'Quiz') {
            setIsEditingQuiz(true);
            return;
        }

        if (currentLecture.type === 'Assignment') {
            setIsEditingAssignment(true);
            return;
        }

        const id = currentLecture?.id || currentLecture?._id;
        if (!id) return;

        setEditLectureData({
            id: id,
            title: currentLecture.title || '',
            type: currentLecture.type || 'Lecture',
            videoUrl: currentLecture.videoUrl || (currentLecture.type === 'Audio' && currentLecture.audioUrl?.length > 0 ? (typeof currentLecture.audioUrl[0] === 'string' ? currentLecture.audioUrl[0] : currentLecture.audioUrl[0]?.url) : '') || '',
            audioUrl: Array.isArray(currentLecture.audioUrl) ? currentLecture.audioUrl : (currentLecture.audioUrl ? [currentLecture.audioUrl] : []),
            pdfUrl: Array.isArray(currentLecture.pdfUrl) ? currentLecture.pdfUrl : (currentLecture.pdfUrl ? [currentLecture.pdfUrl] : []),
        });
        setIsEditLectureModalOpen(true);
    };

    const closeEditModal = () => {
        setIsEditLectureModalOpen(false);
        setIsLectureMediaUploading(false);
        setIsAudioUploading(false);
        setIsPdfUploading(false);
    };

    const handleSaveLecture = async () => {
        if (!editLectureData.title.trim()) return;
        setIsSavingLecture(true);
        try {
            const payload = {
                ...editLectureData,
                audioUrl: editLectureData.audioUrl.map((item, idx) =>
                    typeof item === 'string' ? { title: `Audio ${idx + 1}`, url: item } : item
                ),
                pdfUrl: editLectureData.pdfUrl.map((item, idx) =>
                    typeof item === 'string' ? { title: `PDF ${idx + 1}`, url: item } : item
                )
            };
            const res = await updateLecture(editLectureData.id, payload);
            const updated = res.data.data;

            // Sync with local courseData
            setCourseData(prev => {
                if (!prev) return prev;
                const field = prev.lecturePlaylist ? 'lecturePlaylist' : 'lectures';
                return {
                    ...prev,
                    [field]: prev[field].map(l => (l._id === updated._id || l.id === updated._id) ? { ...l, ...updated } : l)
                };
            });

            // Update current lecture view
            setCurrentLecture(prev => ({
                ...prev,
                ...updated,
                id: updated._id, // Ensure ID is consistent
                videoId: updated.videoUrl ? extractYouTubeId(updated.videoUrl) : prev.videoId
            }));

            closeEditModal();
        } catch (err) {
            console.error("Failed to update lecture:", err);
        } finally {
            setIsSavingLecture(false);
        }
    };

    const handleGenerateCertificate = async () => {
        if (generatingCert) return;
        setGeneratingCert(true);
        try {
            const studentName = (user?.firstname && user?.lastname) ? `${user.firstname} ${user.lastname}`.trim() : (user?.name?.trim() || `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Student');
            const activeEnrollmentId = enrollmentId || courseData?.enrollmentId;
            const newCertData = {
                studentName,
                courseName: courseData?.title || 'Course',
                completedAt: courseData?.completedAt || new Date().toISOString(),
                templateUrl: courseData?.certificateTemplate || null,
                studentId: courseData?.studentId || user?.studentId || 'N/A',
                batchId: courseData?.batchIdString || 'N/A',
                fromDate: courseData?.batchStartDate ? fmtDate(courseData.batchStartDate) : 'N/A',
                toDate: courseData?.batchEndDate ? fmtDate(courseData.batchEndDate) : 'N/A'
            };

            setCertData(newCertData);
            // wait for CertificateCard to render
            await new Promise(r => setTimeout(r, 400));

            const { toBlob } = await import('html-to-image');
            const blob = await toBlob(certCardRef.current, { pixelRatio: 2, cacheBust: true });
            if (!blob) throw new Error("Failed to generate certificate image");

            const { uploadImage } = await import('@/api/course');
            const uploaded = await uploadImage(new File([blob], 'certificate.png', { type: 'image/png' }));

            await saveCertificate(courseId, uploaded.url, activeEnrollmentId);

            setCertData(prev => ({ ...prev, certUrl: uploaded.url }));
            setCourseData(prev => prev ? { ...prev, certificateUrl: uploaded.url } : prev);
            setShowCongrats(true);
            toast.success("Certificate generated successfully!");
        } catch (e) {
            console.error('Certificate generation failed:', e);
            toast.error("Failed to generate certificate. Please try again.");
        } finally {
            setGeneratingCert(false);
        }
    };

    const handleDownloadCertificate = async () => {
        const certUrl = certData?.certUrl || courseData?.certificateUrl;
        if (!certUrl) return;
        try {
            let blob;
            try {
                const res = await fetch(certUrl);
                if (res.ok) {
                    blob = await res.blob();
                }
            } catch (fetchErr) {
                console.warn('Direct fetch failed, falling back to direct load:', fetchErr);
            }

            const targetSrc = blob ? URL.createObjectURL(blob) : certUrl;
            const { jsPDF } = await import('jspdf');
            const img = new Image();
            if (!blob) {
                img.crossOrigin = "Anonymous";
            }
            img.onload = () => {
                try {
                    const doc = new jsPDF({
                        orientation: 'landscape',
                        unit: 'px',
                        format: [1122, 794]
                    });
                    doc.addImage(img, 'PNG', 0, 0, 1122, 794);
                    doc.save(`Certificate_${(courseData?.title || certData?.courseName || 'Course').replace(/\s+/g, '_')}.pdf`);
                    if (blob) URL.revokeObjectURL(targetSrc);
                } catch {
                    const link = document.createElement('a');
                    link.href = targetSrc;
                    link.download = `Certificate_${(courseData?.title || certData?.courseName || 'Course').replace(/\s+/g, '_')}.png`;
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                }
            };
            img.onerror = () => {
                const link = document.createElement('a');
                link.href = targetSrc;
                link.download = `Certificate_${(courseData?.title || certData?.courseName || 'Course').replace(/\s+/g, '_')}.png`;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            };
            img.src = targetSrc;
        } catch (e) {
            console.error('Download certificate failed:', e);
            const link = document.createElement('a');
            link.href = certUrl;
            link.download = `Certificate_${(courseData?.title || certData?.courseName || 'Course').replace(/\s+/g, '_')}.png`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    return (
        <div className="h-screen w-screen flex items-center justify-center">
            {/* Off-screen certificate card — captured by html2canvas */}
            {certData && (
                <div style={{ position: 'fixed', top: '-9999px', left: '-9999px', zIndex: -1, background: '#ffffff', color: '#000000' }}>
                    <CertificateCard
                        ref={certCardRef}
                        studentName={certData.studentName}
                        courseName={certData.courseName}
                        completedAt={certData.completedAt}
                        templateUrl={certData.templateUrl}
                        studentId={certData.studentId}
                        batchId={certData.batchId}
                        fromDate={certData.fromDate}
                        toDate={certData.toDate}
                    />
                </div>
            )}

            {/* Congratulations Modal */}
            {showCongrats && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 text-center animate-in fade-in zoom-in-95 duration-300">
                        <div className="text-6xl mb-4">🎉</div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Congratulations!</h2>
                        <p className="text-gray-500 mb-1">You have successfully completed</p>
                        <p className="font-semibold text-gray-800 mb-6 text-lg">{certData?.courseName}</p>
                        {generatingCert ? (
                            <div className="flex items-center justify-center gap-2 text-[#3758EE] mb-4">
                                <Loader className="w-4 h-4 animate-spin" />
                                <span className="text-sm">Generating your certificate...</span>
                            </div>
                        ) : certificateUrl ? (
                            <button
                                onClick={handleDownloadCertificate}
                                className="inline-block w-full py-3 px-6 bg-gradient-to-r from-[#A892FF] to-[#3758EE] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity mb-3 cursor-pointer"
                            >
                                🎓 View &amp; Download Certificate
                            </button>
                        ) : (
                            <button
                                onClick={() => navigate('/certificates')}
                                className="inline-block w-full py-3 px-6 bg-gradient-to-r from-emerald-500 to-[#3758EE] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity mb-3 shadow-md shadow-emerald-500/20 cursor-pointer"
                            >
                                🎓 Generate Certificate
                            </button>
                        )}
                        <button
                            onClick={() => setShowCongrats(false)}
                            className="w-full py-2.5 text-sm text-gray-500 hover:text-gray-700 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
                        >
                            Continue Watching
                        </button>
                    </div>
                </div>
            )}
            <div className="relative w-full max-w-[1920px] max-h-[1680px] mx-auto flex flex-col bg-[#F8F9FA] font-sans text-slate-800 h-screen overflow-hidden gap-2 sm:gap-4">
                <Navbar onMenuClick={toggleSidebar} hideMenu={hideSidebarAndCards} />
                <div className={`flex flex-col ${!hideSidebarAndCards ? 'lg:flex-row' : ''} px-4 gap-4 flex-1 overflow-hidden relative pb-4`}>

                    {!hideSidebarAndCards && (
                        <>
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
                                `}
                            />
                        </>
                    )}

                    <main className={`flex-1 overflow-y-auto no-scrollbar scrollbar-hide`} style={{
                        msOverflowStyle: 'none',
                        scrollbarWidth: 'none'
                    }}>
                        <div className={`py-4 pr-2`}>
                            <div className="flex items-start md:items-center justify-between gap-4 mb-8 w-full">
                                <div className="flex-1 min-w-0 pr-2">
                                    {loading ? (
                                        <div className="h-8 sm:h-9 w-60 sm:w-80 bg-gray-200 rounded-lg animate-pulse mb-1" />
                                    ) : (
                                        <h2 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-extrabold text-gray-900 line-clamp-2 overflow-hidden text-ellipsis leading-snug break-words">{courseData?.title}</h2>
                                    )}
                                    {user?.role !== 'admin' && (
                                        <p className="text-gray-500 text-[11px] md:text-[16px] mt-1">Let's learn something new today!</p>
                                    )}
                                </div>

                                {!isAdminView && !userId && courseData?.enrollmentId && !courseData?.workCompleted && !isCourseCompleted && <>
                                    <button onClick={()=>setConfirmLeave(true)} className="text-xs text-slate-600 underline hover:text-red-700">Leave course</button>
                                    <ConfirmDialog isOpen={confirmLeave} onClose={()=>setConfirmLeave(false)} onConfirm={leaveCourse}
                                        loading={leaving} title="Leave this course?" confirmText="Leave course"
                                        message={"You will lose access to "+courseData.title+" in this batch. Your moderator and admin will be notified."}/>
                                </>}
                                {/* Desktop Buttons */}
                                {canEdit && (
                                    <div className="hidden md:flex items-center gap-2 xl:gap-3">
                                        {!isModeratorViewingStudent && (
                                            <GradiantButton className="bg-[#6366F1] px-4 py-1.5 xl:px-6 xl:py-2.5 rounded-xl text-xs xl:text-sm font-medium shadow-sm hover:opacity-90 transition-opacity whitespace-nowrap">
                                                Download Certificate
                                            </GradiantButton>
                                        )}
                                        {!isModeratorViewingStudent && (
                                            <GradiantButton
                                                onClick={handleEditLectureClick}
                                                disabled={loadingLecture}
                                                className="bg-[#8B5CF6] px-5 py-1.5 xl:px-8 xl:py-2.5 rounded-xl text-xs xl:text-sm font-medium shadow-sm hover:opacity-90 transition-opacity whitespace-nowrap"
                                            >
                                                {loadingLecture ? <Loader2 className="w-4 h-4 animate-spin" /> : "Edit"}
                                            </GradiantButton>
                                        )}
                                    </div>
                                )}

                                {/* Mobile Three-Dots for Admin */}
                                {canEdit && (
                                    <div className="md:hidden relative" ref={adminMenuRef}>
                                        <button
                                            onClick={() => setIsAdminMenuOpen(!isAdminMenuOpen)}
                                            className="p-2.5 bg-white border border-gray-100 rounded-xl shadow-sm hover:bg-gray-50 transition-all text-gray-600 active:scale-95"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" /></svg>
                                        </button>

                                        {isAdminMenuOpen && (
                                            <div className="absolute right-0 mt-2 w-52 bg-white border border-gray-100 rounded-2xl shadow-xl z-[60] py-2 animate-in fade-in zoom-in-95 duration-200">
                                                {!isModeratorViewingStudent && (
                                                    <button
                                                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-blue-50 hover:text-[#3758EE] transition-colors"
                                                        onClick={() => {
                                                            setIsAdminMenuOpen(false);
                                                        }}
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6366F1]"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                                                        Download Certificate
                                                    </button>
                                                )}
                                                {!isModeratorViewingStudent && (
                                                    <button
                                                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-blue-50 hover:text-[#3758EE] transition-colors"
                                                        onClick={() => {
                                                            handleEditLectureClick();
                                                            setIsAdminMenuOpen(false);
                                                        }}
                                                        disabled={loadingLecture}
                                                    >
                                                        {loadingLecture ? (
                                                            <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
                                                        ) : (
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#8B5CF6]"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                                                        )}
                                                        Edit Lecture
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {!isAdminView && user?.role !== 'admin' && (
                                    <>
                                        {/* Desktop Action Buttons (Visible on big screens, scaled down on medium screens) */}
                                        <div className="hidden md:flex items-center gap-1.5 lg:gap-2 xl:gap-2.5 shrink-0">
                                            <button
                                                type="button"
                                                disabled={!hasModerator}
                                                onClick={handleWhatsAppClick}
                                                title={hasModerator ? "Contact your assigned moderator on WhatsApp" : "No moderator assigned yet"}
                                                className={`flex items-center gap-1.5 xl:gap-2 px-3 py-1.5 xl:px-5 xl:py-2.5 rounded-full text-xs xl:text-sm font-medium transition-colors shadow-sm whitespace-nowrap ${hasModerator
                                                        ? "bg-[#25D366] hover:bg-[#20bd5a] text-white cursor-pointer"
                                                        : "bg-gray-200 text-gray-500 cursor-not-allowed pointer-events-none"
                                                    }`}
                                            >
                                                WhatsApp <FaWhatsapp className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                                            </button>

                                            {certificateUrl ? (
                                                <GradiantButton
                                                    disabled={!isCourseCompleted}
                                                    onClick={isCourseCompleted ? handleDownloadCertificate : undefined}
                                                    title={!isCourseCompleted ? "Course complete karne ke baad certificate download kar sakte hain" : "Download Certificate"}
                                                    className={`px-3 py-1.5 lg:px-4 lg:py-2 xl:px-6 xl:py-2.5 font-medium rounded-lg shadow-lg text-xs lg:text-sm xl:text-base flex items-center gap-1.5 xl:gap-2 transition-all whitespace-nowrap ${!isCourseCompleted
                                                            ? "!bg-none bg-gray-300 text-gray-500 cursor-not-allowed opacity-60"
                                                            : "bg-[#3758EE] text-white hover:bg-blue-700 shadow-blue-500/30 cursor-pointer"
                                                        }`}
                                                >
                                                    <Download className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                                                    Download Certificate
                                                </GradiantButton>
                                            ) : (
                                                <GradiantButton
                                                    disabled={!allLecturesCompleted}
                                                    onClick={allLecturesCompleted ? () => navigate('/certificates') : undefined}
                                                    title={!allLecturesCompleted ? "Course complete karne ke baad certificate generate kar sakte hain" : "Generate Certificate"}
                                                    className={`px-3 py-1.5 lg:px-4 lg:py-2 xl:px-6 xl:py-2.5 font-medium rounded-lg shadow-lg text-xs lg:text-sm xl:text-base flex items-center gap-1.5 xl:gap-2 transition-all whitespace-nowrap ${!allLecturesCompleted
                                                            ? "bg-gray-300 text-gray-500 cursor-not-allowed opacity-60"
                                                            : "cursor-pointer"
                                                        }`}
                                                >
                                                    <GraduationCap className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                                                    Generate Certificate
                                                </GradiantButton>
                                            )}

                                            <GradiantButton
                                                onClick={() => navigate('/courses')}
                                                className="px-3 py-1.5 lg:px-4 lg:py-2 xl:px-6 xl:py-2.5 bg-[#3758EE] text-white font-medium rounded-lg hover:bg-blue-700 shadow-lg shadow-blue-500/30 text-xs lg:text-sm xl:text-base whitespace-nowrap"
                                            >
                                                {t('enroll_new_course', 'Enroll New Course')}
                                            </GradiantButton>
                                        </div>

                                        {/* Mobile Three-Dots Menu (Visible only on small screens) */}
                                        <div className="md:hidden relative" ref={courseActionsMenuRef}>
                                            <button
                                                type="button"
                                                onClick={() => setIsCourseActionsMenuOpen(prev => !prev)}
                                                aria-label="Course Options"
                                                title="More options"
                                                className="p-2 sm:p-2.5 bg-white border border-gray-200/90 rounded-xl shadow-sm hover:bg-gray-50 text-gray-700 hover:text-gray-900 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                                            >
                                                <MoreVertical className="w-5 h-5" />
                                            </button>

                                            {isCourseActionsMenuOpen && (
                                                <div className="absolute right-0 mt-2 w-56 sm:w-64 bg-white border border-gray-100 rounded-2xl shadow-xl z-[60] py-1.5 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                                                    {/* WhatsApp Support */}
                                                    <button
                                                        type="button"
                                                        disabled={!hasModerator}
                                                        onClick={() => {
                                                            handleWhatsAppClick();
                                                            setIsCourseActionsMenuOpen(false);
                                                        }}
                                                        title={hasModerator ? "Contact your assigned moderator on WhatsApp" : "No moderator assigned yet"}
                                                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors text-left ${hasModerator
                                                                ? "text-gray-700 hover:bg-emerald-50/80 hover:text-emerald-700 cursor-pointer"
                                                                : "text-gray-400 cursor-not-allowed opacity-60"
                                                            }`}
                                                    >
                                                        <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${hasModerator ? "bg-[#25D366]/15 text-[#25D366]" : "bg-gray-100 text-gray-400"
                                                            }`}>
                                                            <FaWhatsapp size={18} />
                                                        </span>
                                                        <div className="flex flex-col min-w-0">
                                                            <span className="truncate font-semibold text-xs sm:text-sm">WhatsApp</span>
                                                            <span className="text-[10px] sm:text-[11px] text-gray-400 font-normal truncate">
                                                                {hasModerator ? "Contact assigned moderator" : "No moderator assigned"}
                                                            </span>
                                                        </div>
                                                    </button>

                                                    {/* Certificate: Download or Generate */}
                                                    {certificateUrl ? (
                                                        <button
                                                            type="button"
                                                            disabled={!isCourseCompleted}
                                                            onClick={() => {
                                                                if (isCourseCompleted) {
                                                                    handleDownloadCertificate();
                                                                    setIsCourseActionsMenuOpen(false);
                                                                }
                                                            }}
                                                            title={!isCourseCompleted ? "Course complete karne ke baad certificate download kar sakte hain" : "Download Certificate"}
                                                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors text-left border-t border-gray-100/70 ${isCourseCompleted
                                                                    ? "text-gray-700 hover:bg-blue-50/80 hover:text-[#3758EE] cursor-pointer"
                                                                    : "text-gray-400 cursor-not-allowed opacity-60"
                                                                }`}
                                                        >
                                                            <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isCourseCompleted ? "bg-blue-50 text-[#3758EE]" : "bg-gray-100 text-gray-400"
                                                                }`}>
                                                                <Download className="w-4 h-4" />
                                                            </span>
                                                            <div className="flex flex-col min-w-0">
                                                                <span className="truncate font-semibold text-xs sm:text-sm">Download Certificate</span>
                                                                <span className="text-[10px] sm:text-[11px] text-gray-400 font-normal truncate">
                                                                    {isCourseCompleted ? "Save your course certificate" : "Complete course to unlock"}
                                                                </span>
                                                            </div>
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={!allLecturesCompleted}
                                                            onClick={() => {
                                                                if (allLecturesCompleted) {
                                                                    navigate('/certificates');
                                                                    setIsCourseActionsMenuOpen(false);
                                                                }
                                                            }}
                                                            title={!allLecturesCompleted ? "Course complete karne ke baad certificate generate kar sakte hain" : "Generate Certificate"}
                                                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors text-left border-t border-gray-100/70 ${allLecturesCompleted
                                                                    ? "text-gray-700 hover:bg-blue-50/80 hover:text-[#3758EE] cursor-pointer"
                                                                    : "text-gray-400 cursor-not-allowed opacity-60"
                                                                }`}
                                                        >
                                                            <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${allLecturesCompleted ? "bg-blue-50 text-[#3758EE]" : "bg-gray-100 text-gray-400"
                                                                }`}>
                                                                <GraduationCap className="w-4 h-4" />
                                                            </span>
                                                            <div className="flex flex-col min-w-0">
                                                                <span className="truncate font-semibold text-xs sm:text-sm">Generate Certificate</span>
                                                                <span className="text-[10px] sm:text-[11px] text-gray-400 font-normal truncate">
                                                                    {allLecturesCompleted ? "Get your official certificate" : "Complete course to unlock"}
                                                                </span>
                                                            </div>
                                                        </button>
                                                    )}

                                                    {/* Enroll New Course */}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            navigate('/courses');
                                                            setIsCourseActionsMenuOpen(false);
                                                        }}
                                                        className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium text-gray-700 hover:bg-purple-50/80 hover:text-[#8B5CF6] transition-colors text-left border-t border-gray-100/70 cursor-pointer"
                                                    >
                                                        <span className="w-8 h-8 rounded-lg bg-purple-50 text-[#8B5CF6] flex items-center justify-center shrink-0">
                                                            <Plus className="w-4 h-4" />
                                                        </span>
                                                        <div className="flex flex-col min-w-0">
                                                            <span className="truncate font-semibold text-xs sm:text-sm">{t('enroll_new_course', 'Enroll New Course')}</span>
                                                            <span className="text-[10px] sm:text-[11px] text-gray-400 font-normal truncate">Explore other courses</span>
                                                        </div>
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>

                            <div id="notice-progress" />
                            {searchParams.get("focus")==="scores" && <section id="notice-scores" className="rounded-xl border border-slate-200 bg-white p-5 mb-4">
                                <h2 className="font-semibold">Quiz scores · {courseData?.quizScore}</h2>
                                {courseData?.lectureList?.flatMap(l=>(l.quizzes||[]).map(q=><button key={q._id} className="block text-sm text-blue-700 py-2" onClick={()=>navigate("/quiz-take/"+q._id+"?courseId="+courseId+"&enrollmentId="+courseData.enrollmentId)}>{q.title} · {q.bestScore==null?"—":Math.round(q.bestScore)+"%"}</button>))}
                            </section>}
                            {!hideSidebarAndCards && (
                                <Analytics
                                    userCourses={userCourses}
                                    loading={loading}
                                    courseData={isModeratorViewingStudent ? {
                                        progress: Math.round(progress || 0),
                                        improvementFromLastWeek: 0,
                                        quizScore: undefined,
                                        lectureCompleted: Math.round(progress || 0) >= 90 ? 1 : 0,
                                        timeSpentLastWeek: currentLecture?.lastWatchedTime
                                            ? `${Math.floor(currentLecture.lastWatchedTime / 3600)}h ${Math.floor((currentLecture.lastWatchedTime % 3600) / 60)}m`
                                            : "0h 0m",
                                        overallPerformance: {
                                            percentage: Math.round(progress || 0),
                                            trendingUp: 0
                                        }
                                    } : courseData}
                                    courseTitle={courseData?.title}
                                    name={isModeratorViewingStudent ? "Lecture Performance" : (courseData?.title ? `Overall Performance in ${courseData.title}` : "Overall Performance")}
                                    percentageOverride={isModeratorViewingStudent ? Math.round(progress || 0) : undefined}
                                />
                            )}

                            <div className={`relative flex flex-col lg:flex-row gap-4 mt-5 items-stretch`}>
                                <div ref={videoSectionRef} className={`w-full ${((isEditingQuiz || isEditingAssignment) && isAdminView) || isModeratorViewingStudent ? '' : 'lg:w-[70%]'} flex flex-col gap-4`}>
                                    {!hideSidebarAndCards && (
                                        loading ? (
                                            <div className="flex flex-col gap-2 pb-1">
                                                <div className="h-6 sm:h-7 w-64 sm:w-96 bg-gray-200 rounded-lg animate-pulse" />
                                                <div className="h-4 w-28 bg-gray-200 rounded animate-pulse" />
                                            </div>
                                        ) : currentLecture && (
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
                                                <div>
                                                    <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 leading-tight">
                                                        {currentLecture?.title}
                                                    </h2>
                                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-gray-600 font-medium mt-1">
                                                        {currentLecture?.lectureNo !== undefined && currentLecture?.lectureNo !== null && (
                                                            <span>Lecture: {String(currentLecture.lectureNo).startsWith('#') ? currentLecture.lectureNo.replace(/^#+/, '#') : `#${String(currentLecture.lectureNo).padStart(2, '0')}`}</span>
                                                        )}
                                                    </div>
                                                </div>
                                                {user?.role !== 'admin' && typeof progress === 'number' && !isNaN(progress) && (
                                                    <div className="flex items-center gap-2 self-start sm:self-center">
                                                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${progress > 75 ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-blue-100 text-blue-700 border border-blue-200'}`}>
                                                            {Math.round(progress)}% Watched
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    )}
                                    {loading ? (
                                        <div className="bg-white rounded-2xl p-2 shadow-sm border border-gray-100 h-fit">
                                            <div className="relative w-full overflow-hidden aspect-video rounded-xl bg-gray-100 animate-pulse flex items-center justify-center">
                                                <div className="w-14 h-14 rounded-full bg-gray-200 flex items-center justify-center">
                                                    <Play className="w-7 h-7 ml-1 text-gray-400 opacity-60" />
                                                </div>
                                            </div>
                                        </div>
                                    ) : isEditingAssignment && isAdminView ? (
                                        <CreateAssignment
                                            courseId={courseId}
                                            initialData={currentLecture}
                                            nextAssignmentNumber={currentLecture?.lectureNo || 1}
                                            lectures={lectures.filter(item => !item.type || item.type === 'Lecture')}
                                            onBackToSelection={() => setIsEditingAssignment(false)}
                                            onComplete={async (updatedAssignment) => {
                                                try {
                                                    const id = currentLecture?.id || currentLecture?._id;
                                                    if (id) {
                                                        const res = await updateLecture(id, {
                                                            title: updatedAssignment.title,
                                                            instructions: updatedAssignment.instructions,
                                                            pdfUrl: updatedAssignment.pdfUrl,
                                                            type: 'Assignment'
                                                        });
                                                        const updated = res.data.data;
                                                        toast.success("Assignment updated successfully!");

                                                        setCourseData(prev => {
                                                            if (!prev) return prev;
                                                            const field = prev.lecturePlaylist ? 'lecturePlaylist' : 'lectures';
                                                            return {
                                                                ...prev,
                                                                [field]: prev[field].map(l => (l._id === id || l.id === id) ? { ...l, ...updated, ...updatedAssignment } : l)
                                                            };
                                                        });

                                                        setCurrentLecture(prev => ({
                                                            ...prev,
                                                            ...updated,
                                                            ...updatedAssignment
                                                        }));
                                                    }
                                                } catch (err) {
                                                    console.error("Failed to update assignment:", err);
                                                    toast.error("Failed to update assignment");
                                                } finally {
                                                    setIsEditingAssignment(false);
                                                }
                                            }}
                                        />
                                    ) : isEditingQuiz && isAdminView ? (
                                        <CreateQuiz
                                            quizId={currentLecture?.quizId || currentLecture?.id || currentLecture?._id}
                                            courseId={courseId}
                                            onBackToSelection={() => setIsEditingQuiz(false)}
                                            onComplete={() => {
                                                setIsEditingQuiz(false);
                                                // Refresh course to get updated quiz details if necessary
                                                window.location.reload();
                                            }}
                                        />
                                    ) : (
                                        <div className={`${currentLecture?.type === 'Quiz' || currentLecture?.type === 'Assignment' ? 'bg-transparent' : 'bg-white rounded-2xl p-2 shadow-sm border border-gray-100'} h-fit`}>
                                            <div className={`relative w-full overflow-hidden aspect-video rounded-xl bg-black group`}>
                                                {/* YouTube Iframe, Quiz Assessment, or Assignment Overlay */}
                                                {currentLecture?.type === 'Quiz' ? (
                                                    <QuizStartOverlay
                                                        lecture={currentLecture}
                                                        courseData={courseData}
                                                        isAdminView={isAdminView}
                                                        onStart={() => handleOpenQuiz(currentLecture, currentLecture)}
                                                    />
                                                ) : currentLecture?.type === 'Assignment' ? (
                                                    <AssignmentStartOverlay
                                                        lecture={currentLecture}
                                                        courseData={courseData}
                                                        isAdminView={isAdminView}
                                                        onStart={() => {
                                                            if (isAdminView) {
                                                                setIsEditingAssignment(true);
                                                            } else {
                                                                handleOpenAssignment(currentLecture);
                                                            }
                                                        }}
                                                    />
                                                ) : currentLecture?.videoId ? (
                                                    <>
                                                        <YouTube
                                                            key={currentLecture?.id || currentLecture?._id || currentLecture?.videoId}
                                                            videoId={currentLecture.videoId}
                                                            onReady={onPlayerReady}
                                                            onStateChange={(event) => {
                                                                // 1 = PLAYING, 2 = PAUSED, 3 = BUFFERING, 0 = ENDED
                                                                if (event.data === 1) {
                                                                    setHasPlaybackStarted(true);
                                                                    setIsVideoBuffering(false);
                                                                    setIsPlaying(true);
                                                                    pauseResourceAudio();
                                                                } else if (event.data === 2) {
                                                                    setIsPlaying(false);
                                                                    setIsVideoBuffering(false);
                                                                } else if (event.data === 3) {
                                                                    if (!hasPlaybackStarted) {
                                                                        setIsVideoBuffering(true);
                                                                    }
                                                                } else if (event.data === 0) {
                                                                    setIsPlaying(false);
                                                                    setIsVideoBuffering(false);
                                                                }
                                                            }}
                                                            onPlay={() => {
                                                                setHasPlaybackStarted(true);
                                                                setIsVideoBuffering(false);
                                                                setIsPlaying(true);
                                                                pauseResourceAudio();
                                                            }}
                                                            onPause={() => {
                                                                setIsPlaying(false);
                                                            }}
                                                            onError={(e) => {
                                                                console.error("YouTube error:", e);
                                                                setIsVideoBuffering(false);
                                                            }}
                                                            opts={{
                                                                height: '100%',
                                                                width: '100%',
                                                                playerVars: {
                                                                    autoplay: shouldAutoplay ? 1 : 0,
                                                                    rel: 0,
                                                                    start: initialStartTimeRef.current[currentLecture?.id || currentLecture?._id] !== undefined
                                                                        ? initialStartTimeRef.current[currentLecture?.id || currentLecture?._id]
                                                                        : (initialStartTimeRef.current[currentLecture?.id || currentLecture?._id] = currentLecture?.lastWatchedTime || 0),
                                                                },
                                                            }}
                                                            className="w-full h-full"
                                                            iframeClassName="w-full h-full object-cover sm:pointer-events-auto"
                                                        />

                                                        {/* Thumbnail & Loading Overlay to eliminate black screen when new lecture is opened or loading at 0:00 */}
                                                        {!hasPlaybackStarted && (
                                                            <div
                                                                className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer select-none overflow-hidden group/overlay"
                                                                onClick={handlePlayOverlayClick}
                                                            >
                                                                <img
                                                                    src={thumbnailSrc || (currentLecture?.thumbnail || (currentLecture?.videoId ? `https://img.youtube.com/vi/${currentLecture.videoId}/maxresdefault.jpg` : (courseData?.thumbnail || fallbackImg)))}
                                                                    alt={currentLecture?.title || "Thumbnail"}
                                                                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover/overlay:scale-105"
                                                                    onError={() => {
                                                                        if (currentLecture?.videoId && thumbnailSrc?.includes('maxresdefault.jpg')) {
                                                                            setThumbnailSrc(`https://img.youtube.com/vi/${currentLecture.videoId}/hqdefault.jpg`);
                                                                        } else {
                                                                            setThumbnailSrc(courseData?.thumbnail || fallbackImg);
                                                                        }
                                                                    }}
                                                                    onLoad={(e) => {
                                                                        if (e.target.naturalWidth === 120 && currentLecture?.videoId && thumbnailSrc?.includes('maxresdefault.jpg')) {
                                                                            setThumbnailSrc(`https://img.youtube.com/vi/${currentLecture.videoId}/hqdefault.jpg`);
                                                                        }
                                                                    }}
                                                                />
                                                                <div className="absolute inset-0 bg-black/40 transition-colors group-hover/overlay:bg-black/30" />

                                                                <div className="relative z-10 flex flex-col items-center justify-center gap-3">
                                                                    {isVideoBuffering ? (
                                                                        <div className="flex flex-col items-center gap-3 bg-black/60 backdrop-blur-md px-6 py-4 rounded-2xl border border-white/10 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                                                                            <Loader2 className="w-8 h-8 sm:w-10 sm:h-10 text-white animate-spin" />
                                                                            <span className="text-white text-xs sm:text-sm font-semibold tracking-wide">
                                                                                Loading Lecture...
                                                                            </span>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-blue-600/90 hover:bg-blue-600 text-white rounded-full flex items-center justify-center shadow-2xl backdrop-blur-sm transition-all duration-300 hover:scale-110 active:scale-95 group-hover/overlay:scale-110">
                                                                            <Play size={28} className="ml-1 sm:w-8 sm:h-8 fill-white text-white" />
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </>
                                                ) : currentLecture?.type === 'Lecture' && currentLecture?.videoUrl && !currentLecture?.videoId ? (
                                                    (() => {
                                                        const isDrive = Boolean(currentLecture.videoUrl && (currentLecture.videoUrl.includes('drive.google.com') || currentLecture.videoUrl.includes('drive.usercontent.google.com')));
                                                        const matchD = currentLecture.videoUrl ? currentLecture.videoUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) : null;
                                                        const matchId = currentLecture.videoUrl ? currentLecture.videoUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/) : null;
                                                        const driveFileId = matchD ? matchD[1] : (matchId ? matchId[1] : null);

                                                        if (isDrive && driveFileId) {
                                                            return (
                                                                <div className="w-full h-full bg-black flex items-center justify-center">
                                                                    <iframe
                                                                        src={`https://drive.google.com/file/d/${driveFileId}/preview`}
                                                                        className="w-full h-full border-none"
                                                                        title="Lecture Video"
                                                                        allow="autoplay"
                                                                    />
                                                                </div>
                                                            );
                                                        }

                                                        return (
                                                            <div className="w-full h-full bg-black flex items-center justify-center relative">
                                                                <video
                                                                    key={currentLecture?.id || currentLecture?._id || currentLecture?.videoUrl}
                                                                    src={currentLecture.videoUrl}
                                                                    controls
                                                                    autoPlay={shouldAutoplay}
                                                                    className="w-full h-full object-contain"
                                                                    poster={thumbnailSrc || currentLecture?.thumbnail || courseData?.thumbnail || fallbackImg}
                                                                    onPlay={() => {
                                                                        setIsPlaying(true);
                                                                        pauseResourceAudio();
                                                                    }}
                                                                    onPause={() => setIsPlaying(false)}
                                                                    onEnded={() => {
                                                                        handleMarkComplete();
                                                                    }}
                                                                />
                                                            </div>
                                                        );
                                                    })()
                                                ) : (currentLecture?.audioUrl?.length > 0 || currentLecture?.videoUrl) && !currentLecture?.videoId ? (
                                                    <div className="w-full h-full flex flex-col items-center justify-center relative bg-[#0f172a] overflow-hidden group min-h-[300px] sm:min-h-0">
                                                        <img src={thumbnailSrc || currentLecture?.thumbnail || courseData?.thumbnail || fallbackImg} alt="Thumbnail" className="absolute inset-0 w-full h-full object-cover opacity-20 blur-md transition-all duration-700 group-hover:scale-105 group-hover:opacity-30" />
                                                        <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/60 to-transparent"></div>

                                                        <div className="relative z-10 w-full px-3 sm:px-8 md:px-12 flex flex-col items-center justify-center flex-1 py-4 sm:py-8">
                                                            <div className="w-48 sm:w-64 md:w-80 aspect-video rounded-xl border-2 border-white/20 overflow-hidden mb-4 sm:mb-6 shadow-2xl relative shrink-0">
                                                                <img src={thumbnailSrc || currentLecture?.thumbnail || courseData?.thumbnail || fallbackImg} alt="Thumbnail" className="w-full h-full object-cover" />
                                                            </div>

                                                            <div className="w-full max-w-xl mx-auto backdrop-blur-xl bg-white/10 p-2.5 sm:p-4 rounded-2xl border border-white/10 shadow-2xl">
                                                                {(() => {
                                                                    const url = currentLecture.videoUrl || (currentLecture.audioUrl?.length > 0 ? (typeof currentLecture.audioUrl[0] === 'string' ? currentLecture.audioUrl[0] : currentLecture.audioUrl[0].url) : '');
                                                                    const isDrive = Boolean(url && (url.includes('drive.google.com') || url.includes('drive.usercontent.google.com')));
                                                                    const matchD = url ? url.match(/\/d\/([a-zA-Z0-9_-]+)/) : null;
                                                                    const matchId = url ? url.match(/[?&]id=([a-zA-Z0-9_-]+)/) : null;
                                                                    const driveFileId = matchD ? matchD[1] : (matchId ? matchId[1] : null);

                                                                    if (isDrive && audioError && driveFileId) {
                                                                        return (
                                                                            <div className="flex flex-col gap-3">
                                                                                <iframe
                                                                                    src={`https://drive.google.com/file/d/${driveFileId}/preview`}
                                                                                    className="w-full h-[150px] border-none rounded-xl bg-black/20"
                                                                                    title="Audio Player"
                                                                                    allow="autoplay"
                                                                                    onLoad={() => {
                                                                                        if (!playerRef.current) {
                                                                                            playerRef.current = {
                                                                                                getCurrentTime: () => 0,
                                                                                                getDuration: () => 1,
                                                                                                seekTo: () => { },
                                                                                                mute: () => { },
                                                                                                unMute: () => { },
                                                                                                setVolume: () => { },
                                                                                                playVideo: () => { },
                                                                                                pauseVideo: () => { },
                                                                                                isEnded: () => false,
                                                                                                getVideoData: () => ({ video_id: 'audio-lecture' })
                                                                                            };
                                                                                        }
                                                                                    }}
                                                                                />
                                                                                <button
                                                                                    onClick={handleMarkComplete}
                                                                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                                                                                >
                                                                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                                                    </svg>
                                                                                    Mark Audio as Complete
                                                                                </button>
                                                                            </div>
                                                                        );
                                                                    }

                                                                    return (
                                                                        <div className="flex flex-col gap-3 w-full">
                                                                            {/* Custom White Pill Audio Player with small, always-visible progress bar */}
                                                                            <div className="w-full bg-white/95 backdrop-blur-md rounded-full px-3 sm:px-4 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-3 shadow-lg border border-white/40 text-gray-800">
                                                                                {/* Play / Pause Button */}
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        if (audioRef.current) {
                                                                                            if (isPlaying) {
                                                                                                audioRef.current.pause();
                                                                                            } else {
                                                                                                audioRef.current.play();
                                                                                            }
                                                                                        }
                                                                                    }}
                                                                                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-800 flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-2xs"
                                                                                    aria-label={isPlaying ? "Pause" : "Play"}
                                                                                >
                                                                                    {isPlaying ? (
                                                                                        <Pause size={14} className="fill-current text-gray-800" />
                                                                                    ) : (
                                                                                        <Play size={14} className="fill-current text-gray-800 ml-0.5" />
                                                                                    )}
                                                                                </button>

                                                                                {/* Time Display */}
                                                                                <span className="text-[10px] sm:text-xs font-semibold text-gray-600 shrink-0 font-mono tracking-tight select-none">
                                                                                    {formatTime(currentTime)} / {formatTime(duration)}
                                                                                </span>

                                                                                {/* Small, Slim, ALWAYS Visible Progress Bar */}
                                                                                <div
                                                                                    className="flex-1 relative flex items-center h-5 sm:h-6 cursor-pointer group py-1.5"
                                                                                    onClick={(e) => {
                                                                                        if (!audioRef.current || !duration) return;
                                                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                                                        const clickX = e.clientX - rect.left;
                                                                                        const newPercent = Math.max(0, Math.min(1, clickX / rect.width));
                                                                                        const newTime = newPercent * duration;
                                                                                        audioRef.current.currentTime = newTime;
                                                                                        setCurrentTime(newTime);
                                                                                    }}
                                                                                    title="Seek"
                                                                                >
                                                                                    {/* Track Background */}
                                                                                    <div className="w-full h-1.5 sm:h-2 bg-gray-200/90 rounded-full overflow-hidden relative">
                                                                                        {/* Progress Fill */}
                                                                                        <div
                                                                                            className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-[width] duration-75"
                                                                                            style={{ width: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%` }}
                                                                                        />
                                                                                    </div>
                                                                                    {/* Scrubber Thumb */}
                                                                                    <div
                                                                                        className="absolute w-3.5 h-3.5 sm:w-4 sm:h-4 bg-white border-2 border-blue-600 rounded-full shadow-md -translate-x-1/2 pointer-events-none transition-transform group-hover:scale-110"
                                                                                        style={{ left: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%` }}
                                                                                    />
                                                                                </div>

                                                                                {/* Volume / Mute Button */}
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        if (audioRef.current) {
                                                                                            audioRef.current.muted = !isMuted;
                                                                                            setIsMuted(!isMuted);
                                                                                        }
                                                                                    }}
                                                                                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full hover:bg-gray-100 active:scale-95 text-gray-600 hover:text-gray-900 flex items-center justify-center shrink-0 transition-all cursor-pointer"
                                                                                    aria-label={isMuted ? "Unmute" : "Mute"}
                                                                                    title={isMuted ? "Unmute" : "Mute"}
                                                                                >
                                                                                    {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                                                                                </button>
                                                                            </div>

                                                                            {/* Underlying Audio Engine */}
                                                                            <audio
                                                                                ref={audioRef}
                                                                                key={currentLecture.id || currentLecture._id}
                                                                                autoPlay={shouldAutoplay}
                                                                                className="hidden"
                                                                                src={getAudioSrc(url)}
                                                                                onError={() => {
                                                                                    if (isDrive) {
                                                                                        setAudioError(true);
                                                                                    }
                                                                                }}
                                                                                onPlay={(e) => {
                                                                                    const audioEl = e.target;
                                                                                    playerRef.current = {
                                                                                        getCurrentTime: () => audioEl.currentTime || 0,
                                                                                        getDuration: () => audioEl.duration || 0,
                                                                                        seekTo: (time) => { audioEl.currentTime = time; },
                                                                                        mute: () => { audioEl.muted = true; setIsMuted(true); },
                                                                                        unMute: () => { audioEl.muted = false; setIsMuted(false); },
                                                                                        setVolume: (vol) => { audioEl.volume = vol / 100; },
                                                                                        playVideo: () => { audioEl.play(); },
                                                                                        pauseVideo: () => { audioEl.pause(); },
                                                                                        isEnded: () => audioEl.ended || false,
                                                                                        getVideoData: () => ({ video_id: 'audio-lecture' })
                                                                                    };
                                                                                    setIsPlaying(true);
                                                                                    pauseResourceAudio();
                                                                                }}
                                                                                onPause={() => setIsPlaying(false)}
                                                                                onLoadedMetadata={(e) => {
                                                                                    const audioEl = e.target;
                                                                                    playerRef.current = {
                                                                                        getCurrentTime: () => audioEl.currentTime || 0,
                                                                                        getDuration: () => audioEl.duration || 0,
                                                                                        seekTo: (time) => { audioEl.currentTime = time; },
                                                                                        mute: () => { audioEl.muted = true; setIsMuted(true); },
                                                                                        unMute: () => { audioEl.muted = false; setIsMuted(false); },
                                                                                        setVolume: (vol) => { audioEl.volume = vol / 100; },
                                                                                        playVideo: () => { audioEl.play(); },
                                                                                        pauseVideo: () => { audioEl.pause(); },
                                                                                        isEnded: () => audioEl.ended || false,
                                                                                        getVideoData: () => ({ video_id: 'audio-lecture' })
                                                                                    };
                                                                                    if (currentLecture?.lastWatchedTime > 0) {
                                                                                        audioEl.currentTime = currentLecture.lastWatchedTime;
                                                                                    }
                                                                                    if (audioEl.duration) {
                                                                                        setDuration(audioEl.duration);
                                                                                    }
                                                                                }}
                                                                                onTimeUpdate={(e) => {
                                                                                    const audioEl = e.target;
                                                                                    if (!playerRef.current) {
                                                                                        playerRef.current = {
                                                                                            getCurrentTime: () => audioEl.currentTime || 0,
                                                                                            getDuration: () => audioEl.duration || 0,
                                                                                            seekTo: (time) => { audioEl.currentTime = time; },
                                                                                            mute: () => { audioEl.muted = true; setIsMuted(true); },
                                                                                            unMute: () => { audioEl.muted = false; setIsMuted(false); },
                                                                                            setVolume: (vol) => { audioEl.volume = vol / 100; },
                                                                                            playVideo: () => { audioEl.play(); },
                                                                                            pauseVideo: () => { audioEl.pause(); },
                                                                                            isEnded: () => audioEl.ended || false,
                                                                                            getVideoData: () => ({ video_id: 'audio-lecture' })
                                                                                        };
                                                                                    }
                                                                                    const cur = audioEl.currentTime;
                                                                                    const dur = audioEl.duration;
                                                                                    setCurrentTime(cur);
                                                                                    if (dur > 0 && dur !== Infinity) {
                                                                                        setDuration(dur);
                                                                                        const percent = Math.min(100, (cur / dur) * 100);
                                                                                        const lectureId = currentLecture?.id || currentLecture?._id;
                                                                                        if (lectureId) {
                                                                                            const prevMax = maxWatchedMapRef.current[lectureId] || 0;
                                                                                            const newMax = Math.max(prevMax, Math.round(percent));
                                                                                            maxWatchedMapRef.current[lectureId] = newMax;
                                                                                            setProgress(newMax);
                                                                                        }
                                                                                    }
                                                                                }}
                                                                                onEnded={() => {
                                                                                    setIsPlaying(false);
                                                                                    handleMarkComplete();
                                                                                }}
                                                                            >
                                                                                Your browser does not support the audio element.
                                                                            </audio>
                                                                            {isDrive && (
                                                                                <button
                                                                                    onClick={handleMarkComplete}
                                                                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                                                                                >
                                                                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                                                    </svg>
                                                                                    Mark Audio as Complete
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })()}

                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div
                                                        className="w-full h-full flex items-center justify-center relative cursor-pointer"
                                                        onClick={() => {
                                                            if (currentLecture?.type === 'Assignment') {
                                                                handleOpenAssignment(currentLecture);
                                                            }
                                                        }}
                                                    >
                                                        <img src={courseData?.thumbnail || fallbackImg} alt="Fallback" className="absolute inset-0 w-full h-full object-contain sm:object-cover" />
                                                        <div className="absolute inset-0 bg-black/50"></div>
                                                        <div className="relative z-10 w-20 h-20 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-md cursor-pointer hover:scale-110 transition-transform">
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Gradient Overlay for Text Visibility */}
                                                {!isNonVideoView && <div className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent pointer-events-none" />}

                                                {/* Progress Bar */}
                                                {!isNonVideoView && user?.role !== 'admin' && (
                                                    <div className="absolute bottom-0 left-0 w-full h-1 bg-gray-700/50 z-20">
                                                        <div
                                                            className="h-full bg-blue-500 transition-all duration-300 ease-linear"
                                                            style={{ width: `${progress}%` }}
                                                        />
                                                    </div>
                                                )}



                                                {/* Right Side Action Buttons Overlay */}
                                                {!isNonVideoView && (
                                                    <div className="absolute top-12 right-2 sm:top-16 sm:right-4 flex flex-col gap-2 sm:gap-3 z-20 transition-all duration-300">
                                                        <img
                                                            src={instructorImg}
                                                            alt="Instructor"
                                                            className="w-8 h-8 sm:w-12 sm:h-12 rounded-full border-2 border-white shadow-lg cursor-pointer transform hover:scale-110 transition-transform"
                                                        />

                                                        {/* PDF Resource Button & Menu */}
                                                        {currentLecture?.pdfUrl && currentLecture.pdfUrl.length > 0 && (
                                                            <div className="relative">
                                                                <button
                                                                    onClick={() => {
                                                                        if (!currentLecture?.pdfUrl || currentLecture.pdfUrl.length === 0) {
                                                                            toast.error("No additional PDF resources");
                                                                            return;
                                                                        }
                                                                        setShowPdfMenu(!showPdfMenu);
                                                                        setShowAudioMenu(false);
                                                                    }}
                                                                    className={`flex items-center justify-center w-8 h-8 sm:w-12 sm:h-12 rounded-full transition-all shadow-lg group/btn ${showPdfMenu ? 'bg-red-500 text-white' : 'bg-white text-red-500 hover:bg-red-50'}`}
                                                                >
                                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="sm:w-5 sm:h-5 group-hover/btn:scale-110 transition-transform"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /><path d="M12 18v-6" /><path d="m9 15 3 3 3-3" /></svg>
                                                                </button>
                                                                {showPdfMenu && currentLecture?.pdfUrl?.length > 0 && (
                                                                    <div className="absolute right-full mr-3 top-0 w-48 bg-white/95 backdrop-blur-md rounded-xl shadow-xl border border-gray-100 py-2 animate-in fade-in slide-in-from-right-2 duration-200 z-50">
                                                                        <div className="px-3 py-1.5 border-b border-gray-100 mb-1">
                                                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">PDF Resources</span>
                                                                        </div>
                                                                        {currentLecture.pdfUrl.map((url, i) => (
                                                                            <button
                                                                                key={i}
                                                                                onClick={() => { setActivePdfUrl(typeof url === 'object' ? (url.url || '') : (url || '')); setShowPdfMenu(false); }}
                                                                                className="w-full flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-gray-700 hover:bg-red-50 hover:text-red-600 transition-colors text-left"
                                                                            >
                                                                                <FileText size={14} className="text-red-400" />
                                                                                <span className="truncate">{typeof url === 'object' ? (url.title || `Resource ${i + 1}`) : `Resource ${i + 1}`}</span>
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Audio Resource Button & Menu */}
                                                        {currentLecture?.audioUrl && currentLecture.audioUrl.length > 0 && (
                                                            <div className="relative">
                                                                <button
                                                                    onClick={() => {
                                                                        if (!currentLecture?.audioUrl || currentLecture.audioUrl.length === 0) {
                                                                            toast.error("No additional audio files");
                                                                            return;
                                                                        }
                                                                        setShowAudioMenu(!showAudioMenu);
                                                                        setShowPdfMenu(false);
                                                                    }}
                                                                    className={`flex items-center justify-center w-8 h-8 sm:w-12 sm:h-12 rounded-full transition-all shadow-lg group/btn ${showAudioMenu ? 'bg-blue-500 text-white' : 'bg-white text-blue-500 hover:bg-blue-50'}`}
                                                                >
                                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="sm:w-5 sm:h-5 group-hover/btn:scale-110 transition-transform"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></svg>
                                                                </button>
                                                                {showAudioMenu && currentLecture?.audioUrl?.length > 0 && (
                                                                    <div className="absolute right-full mr-3 top-0 w-48 bg-white/95 backdrop-blur-md rounded-xl shadow-xl border border-gray-100 py-2 animate-in fade-in slide-in-from-right-2 duration-200 z-50">
                                                                        <div className="px-3 py-1.5 border-b border-gray-100 mb-1">
                                                                            <span className="text-[10px] font-bold text-gray-400 tracking-wider">Audio file</span>
                                                                        </div>
                                                                        {currentLecture.audioUrl.map((url, i) => (
                                                                            <button
                                                                                key={i}
                                                                                onClick={() => {
                                                                                    pauseMainPlayer();
                                                                                    setActiveAudioUrl(typeof url === 'object' ? (url.url || '') : (url || ''));
                                                                                    setShowAudioMenu(false);
                                                                                }}
                                                                                className="w-full flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors text-left"
                                                                            >
                                                                                <Volume2 size={14} className="text-blue-400" />
                                                                                <span className="truncate">{typeof url === 'object' ? (url.title || `Audio ${i + 1}`) : `Audio ${i + 1}`}</span>
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* {canEdit && (
                                                        <button
                                                            onClick={handleEditLectureClick}
                                                            className="flex items-center justify-center w-8 h-8 sm:w-12 sm:h-12 bg-white text-yellow-500 rounded-full hover:bg-yellow-50 transition-colors shadow-lg group/btn"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="sm:w-5 sm:h-5 group-hover/btn:scale-110 transition-transform"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                                                        </button>
                                                    )} */}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {!hideSidebarAndCards && !isModeratorViewingStudent && (
                                        <div className="flex items-center justify-between gap-3 mt-3">
                                            <button
                                                type="button"
                                                disabled={!prevItem || loading}
                                                onClick={() => handleNavigateItem(prevItem)}
                                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all shadow-sm ${
                                                    !prevItem || loading
                                                        ? 'bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed shadow-none'
                                                        : prevItem.item.isLocked && !isAdminView
                                                            ? 'bg-white text-gray-400 border-gray-200 hover:bg-gray-50 cursor-pointer'
                                                            : 'bg-white text-gray-700 border-gray-200 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50/40 cursor-pointer'
                                                }`}
                                            >
                                                <ChevronLeft size={18} />
                                                <div className="flex flex-col items-start text-left">
                                                    <span>{t('previous', 'Previous')}</span>
                                                    {prevItem && (prevItem.kind !== 'lecture' || prevItem.item.type === 'Quiz' || prevItem.item.type === 'Assignment') && (
                                                        <span className="text-[10px] font-medium text-gray-400 leading-none">
                                                            {prevItem.kind === 'quiz' || prevItem.item.type === 'Quiz' ? t('quiz', 'Quiz') : t('assignment', 'Assignment')}
                                                        </span>
                                                    )}
                                                </div>
                                                {prevItem?.item?.isLocked && !isAdminView && <Lock size={14} className="text-gray-400 ml-1" />}
                                            </button>

                                            <button
                                                type="button"
                                                disabled={!nextItem || loading}
                                                onClick={() => handleNavigateItem(nextItem)}
                                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all shadow-sm ${
                                                    !nextItem || loading
                                                        ? 'bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed shadow-none'
                                                        : nextItem.item.isLocked && !isAdminView
                                                            ? 'bg-white text-gray-400 border-gray-200 hover:bg-gray-50 cursor-pointer'
                                                            : 'bg-gradient-to-r from-[#5D75F5] to-[#7B61FF] text-white border-transparent hover:opacity-95 cursor-pointer'
                                                }`}
                                            >
                                                {nextItem?.item?.isLocked && !isAdminView && <Lock size={14} className="text-gray-400 mr-1" />}
                                                <div className="flex flex-col items-end text-right">
                                                    <span>{t('next', 'Next')}</span>
                                                    {nextItem && (nextItem.kind !== 'lecture' || nextItem.item.type === 'Quiz' || nextItem.item.type === 'Assignment') && (
                                                        <span className={`text-[10px] font-medium leading-none ${nextItem.item.isLocked && !isAdminView ? 'text-gray-400' : 'text-white/85'}`}>
                                                            {nextItem.kind === 'quiz' || nextItem.item.type === 'Quiz' ? t('quiz', 'Quiz') : t('assignment', 'Assignment')}
                                                        </span>
                                                    )}
                                                </div>
                                                <ChevronRight size={18} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                                {/* Lectures Playlist Section - Right Side - Only if not quiz or editing assignment */}
                                {!((isEditingQuiz || isEditingAssignment) && isAdminView) && !isModeratorViewingStudent && (
                                    <div className="w-full lg:w-[30%] flex flex-col gap-2 sm:gap-4">
                                        <h3 className="text-xl font-bold text-gray-900">Lectures Playlist</h3>
                                        <div className="flex-1 relative lg:min-h-0">
                                            <div className="lg:absolute lg:inset-0 bg-white rounded-xl p-2 sm:p-3 border border-gray-100 overflow-y-auto custom-scrollbar scroll-smooth snap-y">
                                                {loading ? (
                                                    <div className="flex flex-col gap-3 animate-pulse">
                                                        {[1, 2, 3, 4, 5].map((i) => (
                                                            <div key={i} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50/60">
                                                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                                                    <div className="w-10 h-10 rounded-lg bg-gray-200 shrink-0"></div>
                                                                    <div className="flex flex-col gap-2 flex-1 min-w-0">
                                                                        <div className="h-3.5 bg-gray-200 rounded w-4/5"></div>
                                                                        <div className="h-2.5 bg-gray-200 rounded w-1/3"></div>
                                                                    </div>
                                                                </div>
                                                                <div className="w-6 h-6 rounded-full bg-gray-200 shrink-0 ml-2"></div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col gap-3">
                                                        {(() => {
                                                            let sectionCounter = 0;
                                                            return groupedLectures.map((item, itemIdx) => {
                                                                if (item.type === 'section') {
                                                                    sectionCounter++;
                                                                    const isExpanded = Boolean(expandedSections[item.id]);
                                                                    return (
                                                                        <div key={item.id || itemIdx} className="w-full flex flex-col gap-2 shrink-0 snap-start">
                                                                            <div className="w-full group">
                                                                                <button
                                                                                    onClick={() => toggleSection(item.id)}
                                                                                    className={`w-full group flex items-center justify-between p-4 sm:p-5 rounded-2xl transition-all duration-300 border ${isExpanded
                                                                                        ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200 shadow-md ring-1 ring-blue-100'
                                                                                        : 'bg-white border-gray-200 shadow-sm hover:shadow-md hover:border-blue-300 hover:bg-blue-50/30'
                                                                                        }`}
                                                                                >
                                                                                    <div className="flex items-center gap-4">
                                                                                        <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-colors shadow-sm border ${isExpanded
                                                                                            ? 'bg-blue-600 text-white border-blue-500'
                                                                                            : 'bg-gray-50 text-gray-500 border-gray-200 group-hover:bg-blue-100 group-hover:text-blue-600 group-hover:border-blue-200'
                                                                                            }`}>
                                                                                            <span className="font-black text-lg">{sectionCounter}</span>
                                                                                        </div>
                                                                                        <span className={`font-bold text-[16px] sm:text-[18px] text-left leading-tight ${isExpanded ? 'text-blue-900' : 'text-gray-800'
                                                                                            }`}>
                                                                                            {item.sectionName}
                                                                                        </span>
                                                                                    </div>
                                                                                    <div className={`p-2 rounded-full transition-colors shrink-0 ml-2 ${isExpanded
                                                                                        ? 'bg-blue-100/80 text-blue-700'
                                                                                        : 'bg-gray-50 text-gray-400 group-hover:bg-blue-100 group-hover:text-blue-600'
                                                                                        }`}>
                                                                                        {isExpanded ? (
                                                                                            <ChevronDown size={22} strokeWidth={2.5} />
                                                                                        ) : (
                                                                                            <ChevronRight size={22} strokeWidth={2.5} />
                                                                                        )}
                                                                                    </div>
                                                                                </button>

                                                                                {isExpanded && (
                                                                                    <div className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-visible snap-x lg:snap-none no-scrollbar gap-3 mt-2 lg:mt-3 pt-2 pb-3 w-full">
                                                                                        {item.lectures.map((lecture, index) => renderLectureItem(lecture, index))}
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                } else if (item.type === 'standalone_group') {
                                                                    return (
                                                                        <div key={item.id || itemIdx} className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-visible snap-x lg:snap-none no-scrollbar gap-3 pt-1 pb-3 w-full">
                                                                            {item.lectures.map((lecture, index) => renderLectureItem(lecture, index))}
                                                                        </div>
                                                                    );
                                                                } else {
                                                                    return renderLectureItem(item.lecture, item.index ?? itemIdx);
                                                                }
                                                            });
                                                        })()}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Lecture Notes & Comments Section */}
                            {!hideSidebarAndCards && !isAdminView && (
                                <div className="flex flex-col lg:flex-row gap-6 mt-8 mb-8 w-full items-stretch">
                                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 text-left w-full lg:w-1/2 flex flex-col">
                                        <h3 className="text-xl font-bold text-gray-900 mb-4 leading-[1.8] pt-2 pb-2">{t('lecture_notes', 'Lecture Notes')}</h3>
                                        <div className="flex flex-col gap-3 mb-6 flex-1 max-h-[260px] overflow-y-auto pr-1 custom-scrollbar">
                                            {loading ? (
                                                <div className="flex flex-col gap-2.5 py-1 animate-pulse">
                                                    <div className="h-12 bg-gray-100/80 rounded-xl w-full"></div>
                                                    <div className="h-12 bg-gray-100/80 rounded-xl w-full"></div>
                                                </div>
                                            ) : notes.filter(n => n.lectureId === (currentLecture?.id || currentLecture?._id)).length > 0 ?
                                                notes.filter(n => n.lectureId === (currentLecture?.id || currentLecture?._id)).map(note => (
                                                    <div key={note.id} id={`note-${note.id}`} className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex justify-between items-center group/note animate-in fade-in duration-200">
                                                        <div className="flex-1">
                                                            {editingNoteId === note.id ? (
                                                                <div className="flex gap-2">
                                                                    <input
                                                                        value={editingText}
                                                                        onChange={(e) => setEditingText(e.target.value)}
                                                                        className="flex-1 bg-white border border-gray-300 rounded px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
                                                                        autoFocus
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter') handleUpdateNote(note.id);
                                                                            if (e.key === 'Escape') setEditingNoteId(null);
                                                                        }}
                                                                    />
                                                                    <button onClick={() => handleUpdateNote(note.id)} className="text-blue-600 p-1 hover:bg-blue-50 rounded"><Check className="w-4 h-4" /></button>
                                                                    <button onClick={() => setEditingNoteId(null)} className="text-gray-400 p-1 hover:bg-gray-100 rounded"><X className="w-4 h-4" /></button>
                                                                </div>
                                                            ) : (
                                                                <div className="flex items-center gap-3">
                                                                    <button onClick={() => handleJumpToTime(note.videoTime)} className="text-[#3758EE] font-mono text-xs bg-blue-50 px-2 py-1 rounded hover:bg-blue-100 transition-colors shrink-0">
                                                                        {note.timestamp}
                                                                    </button>
                                                                    <p className="text-sm text-gray-700 leading-relaxed">{note.text}</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="flex gap-1 opacity-0 group-hover/note:opacity-100 transition-opacity ml-4">
                                                            <button onClick={() => startEditing(note)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"><Edit2 className="w-4 h-4" /></button>
                                                            <button onClick={() => handleDeleteNote(note.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"><Trash2 className="w-4 h-4" /></button>
                                                        </div>
                                                    </div>
                                                )) : (
                                                    <p className="text-gray-400 text-sm italic py-4">{t('no_notes_added', 'No notes added yet for this lecture.')}</p>
                                                )
                                            }
                                        </div>
                                        <div className="relative mt-auto">
                                            <input
                                                type="text"
                                                placeholder={t('add_note_placeholder', 'Add a new note at this time...')}
                                                value={newNote}
                                                onChange={(e) => setNewNote(e.target.value)}
                                                onKeyDown={handleAddNote}
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all pl-12"
                                            />
                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Comments Section */}
                                    <div id="notice-comments" className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 text-left w-full lg:w-1/2 flex flex-col relative">
                                        <div className="flex items-center justify-between mb-4 pt-2 pb-2">
                                            {isSelectionMode ? (
                                                <div className="flex items-center gap-3 w-full bg-blue-50/50 p-2 rounded-xl border border-blue-100">
                                                    <button
                                                        type="button"
                                                        onClick={() => { setIsSelectionMode(false); setSelectedComments([]); }}
                                                        className="p-1.5 text-gray-500 hover:bg-gray-200 rounded-full transition-colors cursor-pointer"
                                                        title="Cancel selection"
                                                    >
                                                        <X size={18} />
                                                    </button>
                                                    <span className="font-medium text-blue-700">{selectedComments.length} Selected</span>
                                                    <div className="flex-1"></div>
                                                    {selectedComments.length > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setIsDeleteModalOpen(true)}
                                                            className="flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors text-sm font-medium cursor-pointer"
                                                        >
                                                            <Trash2 size={16} /> Delete
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                <h3 className="text-xl font-bold text-gray-900 leading-[1.8]">
                                                    {t('comments_and_queries', 'Comments and Queries')} {!loading && currentLecture?.title && (
                                                        <span className="text-sm font-normal text-gray-500 ml-2">({currentLecture.title})</span>
                                                    )}
                                                </h3>
                                            )}
                                        </div>
                                        <div
                                            ref={commentsScrollRef}
                                            onScroll={handleCommentsScroll}
                                            className="flex flex-col gap-3 mb-6 flex-1 max-h-[260px] overflow-y-auto pr-1 custom-scrollbar"
                                        >
                                            {loading ? (
                                                <div className="flex flex-col gap-3 py-1 animate-pulse">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-gray-100 shrink-0"></div>
                                                        <div className="h-10 bg-gray-100/80 rounded-xl flex-1"></div>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-gray-100 shrink-0"></div>
                                                        <div className="h-10 bg-gray-100/80 rounded-xl flex-1"></div>
                                                    </div>
                                                </div>
                                            ) : lectureComments && lectureComments.length > 0 ? (
                                                <div className="flex flex-col gap-4 flex-1 pb-12">
                                                    {lectureComments.map((comment, index) => {
                                                        const senderId = comment.senderId?._id || comment.senderId?.id || comment.senderId;
                                                        // In CourseView, current user is the student.
                                                        const isMe = String(senderId) === String(user?._id || user?.id);
                                                        const isSenderStudent = comment.senderId?.role === 'student' || comment.senderId?.role === 'user';
                                                        const isSelected = selectedComments.includes(comment._id);

                                                        const commentTime = new Date(comment.createdAt).getTime();
                                                        const isUnread = lastViewedCommentsTime && commentTime > lastViewedCommentsTime && !isMe;
                                                        let showUnreadDivider = false;

                                                        if (isUnread) {
                                                            const prevComment = index > 0 ? lectureComments[index - 1] : null;
                                                            const prevCommentTime = prevComment ? new Date(prevComment.createdAt).getTime() : 0;
                                                            if (!prevComment || prevCommentTime <= lastViewedCommentsTime || (prevComment.senderId?._id || prevComment.senderId?.id || prevComment.senderId) === (user?._id || user?.id)) {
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
                                                                <div
                                                                    id={"comment-"+comment._id}
                                                                    tabIndex={targetCommentId===comment._id?-1:undefined}
                                                                    data-notification-reply={targetCommentId===comment._id?"true":undefined}
                                                                    aria-label={targetCommentId===comment._id?"Reply opened from notification":undefined}
                                                                    onClick={() => {
                                                                        if (isSelectionMode) {
                                                                            handleToggleCommentSelection(comment._id);
                                                                        }
                                                                    }}
                                                                    className={cn(
                                                                        "relative flex items-center gap-3 w-full group hover:z-[100] transition-all",
                                                                        !isMe ? "justify-start" : "justify-end",
                                                                        isSelectionMode && "cursor-pointer",
                                                                        targetCommentId===comment._id && "ring-2 ring-blue-500 rounded-lg bg-blue-50"
                                                                    )}
                                                                >
                                                                    {isSelectionMode && !isMe && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleToggleCommentSelection(comment._id);
                                                                            }}
                                                                            className="text-gray-400 hover:text-blue-600 transition-colors shrink-0"
                                                                        >
                                                                            {isSelected ? <CheckSquare size={20} className="text-blue-600" /> : <Square size={20} />}
                                                                        </button>
                                                                    )}
                                                                    <div className={cn("flex flex-col max-w-[90%]", !isMe ? "items-start" : "items-end")}>
                                                                        <div className="flex items-center gap-2 mb-1">
                                                                            {(!isSelectionMode && isMe) && (
                                                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                                    <div className="relative z-50">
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
                                                                                    {isMe && (
                                                                                        <button onClick={() => { setEditingCommentId(comment._id); setEditingCommentText(comment.content); }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                                            <Edit2 size={14} />
                                                                                        </button>
                                                                                    )}
                                                                                    <button onClick={() => handleDeleteComment(comment._id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                                        <Trash2 size={14} />
                                                                                    </button>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                        <div className={cn("px-4 py-2.5 rounded-2xl shadow-sm flex flex-col gap-0.5 relative transition-all", !isMe ? "bg-white border border-gray-200 rounded-bl-none" : "bg-[#3758EE] text-white rounded-br-none", isSelectionMode && isSelected && "ring-2 ring-blue-400 shadow-md")}>
                                                                            <div className="flex items-center justify-between gap-4">
                                                                                <span className={cn("font-bold text-xs opacity-90", !isMe ? "text-gray-800" : "text-white")}>
                                                                                    {comment.senderId?.firstname || "User"} {comment.senderId?.lastname || ""}
                                                                                    {!isSenderStudent && <span className={cn("text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ml-2", !isMe ? "bg-blue-100 text-blue-700" : "bg-white/20")}>{comment.senderId?.role}</span>}
                                                                                    {isSenderStudent && <span className={cn("text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ml-2", !isMe ? "bg-gray-100 text-gray-600" : "bg-white/20 text-white")}>Student</span>}
                                                                                </span>
                                                                                <span className={cn("text-[10px] opacity-70 font-medium whitespace-nowrap", !isMe ? "text-gray-500" : "text-blue-100")}>{new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                                            </div>

                                                                            {editingCommentId === comment._id ? (
                                                                                <div className="mt-2 flex flex-col gap-2">
                                                                                    <textarea
                                                                                        className="w-full text-sm text-gray-800 p-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none min-h-[60px]"
                                                                                        value={editingCommentText}
                                                                                        onChange={(e) => setEditingCommentText(e.target.value)}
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

                                                                        <div className="flex items-center gap-2 mt-1">
                                                                            {(!isSelectionMode && !isMe) && (
                                                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                                    <div className="relative z-50">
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
                                                                                    {isMe && (
                                                                                        <button onClick={() => { setEditingCommentId(comment._id); setEditingCommentText(comment.content); }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                                            <Edit2 size={14} />
                                                                                        </button>
                                                                                    )}
                                                                                    <button onClick={() => handleDeleteComment(comment._id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 rounded-full transition-colors">
                                                                                        <Trash2 size={14} />
                                                                                    </button>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>

                                                                    {isSelectionMode && isMe && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleToggleCommentSelection(comment._id);
                                                                            }}
                                                                            className="text-gray-400 hover:text-blue-600 transition-colors shrink-0"
                                                                        >
                                                                            {isSelected ? <CheckSquare size={20} className="text-blue-600" /> : <Square size={20} />}
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </React.Fragment>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <p className="text-gray-400 text-sm italic py-4">{t('no_comments', 'No comments yet. Start the discussion!')}</p>
                                            )}
                                        </div>
                                        {unreadCount > 0 && (
                                            <button
                                                onClick={scrollToBottom}
                                                className="absolute bottom-24 right-8 bg-white border border-gray-200 shadow-lg rounded-full p-2 flex items-center justify-center hover:bg-gray-50 transition-all z-50 group"
                                            >
                                                <div className="relative">
                                                    <ChevronDown className="text-gray-600 w-5 h-5 group-hover:text-blue-500" />
                                                    <span className="absolute -top-3 -right-3 bg-green-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center shadow-sm">
                                                        {unreadCount}
                                                    </span>
                                                </div>
                                            </button>
                                        )}
                                        <div className="relative mt-auto">
                                            <input
                                                type="text"
                                                placeholder={(!isAdminView && !courseData?.hasAssignedModerator) ? t('comments_disabled', 'Comments are disabled until a moderator is assigned') : t('add_comment_placeholder', 'Write a comment... (Press Enter to post)')}
                                                value={newCommentText}
                                                onChange={(e) => setNewCommentText(e.target.value)}
                                                onKeyDown={handleAddComment}
                                                disabled={!isAdminView && !courseData?.hasAssignedModerator}
                                                className={`w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all pl-12 pr-12 ${(!isAdminView && !courseData?.hasAssignedModerator) ? 'opacity-70 cursor-not-allowed' : ''}`}
                                            />
                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
                                            </div>
                                            <button
                                                onClick={handleAddComment}
                                                disabled={(!isAdminView && !courseData?.hasAssignedModerator) || !newCommentText.trim()}
                                                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#3758EE] hover:text-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                                title="Send Comment"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Lecture List Table Section */}
                            {!hideSidebarAndCards && !isModeratorViewingStudent && (
                                <LectureListTable
                                    loading={loading}
                                    lectures={lectures.reduce((acc, lecture) => {
                                        acc.push(lecture);

                                        if (lecture.quizzes && lecture.quizzes.length > 0) {
                                            lecture.quizzes.forEach((quiz, index) => {
                                                acc.push({
                                                    ...quiz,
                                                    id: quiz._id || quiz.id,
                                                    lectureNo: quiz.quizId || `${lecture.lectureId || lecture.lectureNo}-Q${String(index + 1).padStart(2, '0')}`,
                                                    date: lecture.date,
                                                    watchedPercentage: quiz.isCompleted ? 100 : 0,
                                                    isLocked: quiz.isLocked !== undefined ? quiz.isLocked : lecture.isLocked,
                                                    isCompleted: quiz.isCompleted || false,
                                                    type: 'Quiz',
                                                    quizId: quiz._id || quiz.id,
                                                });
                                            });
                                        }

                                        if (lecture.assignments && lecture.assignments.length > 0) {
                                            lecture.assignments.forEach((assignment, index) => {
                                                acc.push({
                                                    ...assignment,
                                                    id: assignment._id || assignment.id,
                                                    lectureNo: assignment.assignmentId || `${lecture.lectureId || lecture.lectureNo}-A${String(index + 1).padStart(2, '0')}`,
                                                    date: lecture.date,
                                                    watchedPercentage: assignment.isCompleted ? 100 : 0,
                                                    isLocked: assignment.isLocked !== undefined ? assignment.isLocked : lecture.isLocked,
                                                    isCompleted: assignment.isCompleted || false,
                                                    type: 'Assignment',
                                                    instructions: assignment.instructions,
                                                    dueDate: formatAssignmentDueDate(assignment, courseData),
                                                    pdfUrl: assignment.referenceFileUrl ? [assignment.referenceFileUrl] : (assignment.pdfUrl || []),
                                                });
                                            });
                                        }

                                        return acc;
                                    }, [])}
                                    notes={notes}
                                    isAdminView={isAdminView}
                                    onWatch={(lecture) => {
                                        if (lecture.isLocked) {
                                            if (!isAdminView) {
                                                toast.error("This item is locked. Please complete previous lectures, quizzes, and assignments to unlock it.");
                                            }
                                            return;
                                        }
                                        if (lecture.type === 'Assignment') {
                                            handleOpenAssignment(lecture);
                                            return;
                                        }
                                        if (lecture.type === 'Quiz') {
                                            const currentLecId = currentLecture?.id || currentLecture?._id || lecture?.id || lecture?._id;
                                            const searchParamsObj = new URLSearchParams(window.location.search);
                                            if (courseId && !searchParamsObj.get('id')) {
                                                searchParamsObj.set('id', courseId);
                                            }
                                            if (courseId && !searchParamsObj.get('courseId')) {
                                                searchParamsObj.set('courseId', courseId);
                                            }
                                            if (currentLecId && !searchParamsObj.get('lectureId')) {
                                                searchParamsObj.set('lectureId', currentLecId);
                                            }
                                            const cleanParams = new URLSearchParams(searchParamsObj.toString());
                                            cleanParams.delete('returnPath');
                                            const currentPath = window.location.pathname.replace(/^\/app/, '') || '/course-view';
                                            const returnPath = encodeURIComponent(`${currentPath}?${cleanParams.toString()}`);
                                            searchParamsObj.set('returnPath', returnPath);

                                            if (isAdminView) {
                                                searchParamsObj.set('admin', 'true');
                                            }
                                            navigate(`/quiz-take/${lecture.quizId || lecture._id || lecture.id}?${searchParamsObj.toString()}`);
                                            return;
                                        }
                                        const isSameVideo = (currentLecture?.id === lecture.id || currentLecture?._id === lecture.id);
                                        setShouldAutoplay(true);
                                        setCurrentLecture(lecture);
                                        if (isSameVideo && playerRef.current) {
                                            playerRef.current.playVideo();
                                        }
                                        videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                    }}
                                    currentLectureId={currentLecture?.id || currentLecture?._id}
                                    onOpenPdf={(url) => {
                                        const cleanUrl = typeof url === 'object' ? (url?.url || '') : (url || '');
                                        if (cleanUrl) setActivePdfUrl(cleanUrl);
                                    }}
                                    onOpenAudio={(url) => {
                                        const cleanUrl = typeof url === 'object' ? (url?.url || '') : (url || '');
                                        if (cleanUrl) {
                                            pauseMainPlayer();
                                            setActiveAudioUrl(cleanUrl);
                                        }
                                    }}
                                />
                            )}
                        </div>
                    </main>
                </div>
                <style dangerouslySetInnerHTML={{
                    __html: `
                    .no-scrollbar::-webkit-scrollbar { display: none; }
                    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
                    .custom-scrollbar::-webkit-scrollbar { width: 6px; }
                    .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                    .custom-scrollbar::-webkit-scrollbar-thumb { background: #E2E8F0; border-radius: 3px; }
                    .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #CBD5E1; }
                `}} />
            </div>

            <ConfirmDialog
                isOpen={isDeleteDialogOpen}
                onClose={() => setIsDeleteDialogOpen(false)}
                onConfirm={confirmDeleteNote}
                title={t('delete_note', 'Delete Note')}
                message={t('delete_note_confirm_msg', 'Are you sure you want to delete this note? This action cannot be undone.')}
                confirmText={t('delete', 'Delete')}
                cancelText={t('cancel', 'Cancel')}
                isLoading={isDeleting}
            />

            {/* Edit Lecture Modal */}
            {isEditLectureModalOpen && canEdit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 font-sans">
                    <div className="bg-white rounded-2xl w-full max-w-2xl p-8 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-2xl font-bold text-gray-900">Edit Lecture Details</h3>
                            <button onClick={closeEditModal} className="text-gray-400 hover:text-gray-600 transition-colors">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="space-y-6 overflow-y-auto no-scrollbar pr-2 flex-1">
                            {/* Basic Info */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="text-[13px] font-bold text-gray-700 block mb-2 uppercase tracking-wider">Lecture Title</label>
                                    <input
                                        type="text"
                                        value={editLectureData.title}
                                        onChange={e => setEditLectureData({ ...editLectureData, title: e.target.value })}
                                        className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all shadow-sm"
                                    />
                                </div>
                                <div>
                                    <label className="text-[13px] font-bold text-gray-700 block mb-2 uppercase tracking-wider">Lecture Type</label>
                                    <div className="relative">
                                        <select
                                            value={editLectureData.type}
                                            onChange={e => setEditLectureData({ ...editLectureData, type: e.target.value })}
                                            className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all shadow-sm appearance-none cursor-pointer"
                                        >
                                            <option value="Lecture">Video</option>
                                            <option value="Audio">Audio</option>
                                        </select>
                                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={18} />
                                    </div>
                                </div>
                            </div>

                            {/* Main Lecture Media Upload (Video or Audio) */}
                            <div className="space-y-2">
                                <label className="text-[13px] font-bold text-gray-700 block uppercase tracking-wider">
                                    {editLectureData.type === 'Audio' ? 'Upload Audio Lecture' : 'Upload Video Lecture'}
                                </label>
                                <div
                                    onClick={() => {
                                        if (!isLectureMediaUploading && !loadingLecture) {
                                            lectureMediaInputRef.current?.click();
                                        }
                                    }}
                                    className={`w-full py-5 px-4 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group ${isLectureMediaUploading
                                            ? 'border-blue-400/50 bg-blue-50/20 cursor-wait'
                                            : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50/30'
                                        }`}
                                >
                                    {isLectureMediaUploading ? (
                                        <div className="flex flex-col items-center gap-2">
                                            <Loader2 size={24} className="text-blue-600 animate-spin" />
                                            <span className="text-xs font-semibold text-blue-600">
                                                {editLectureData.type === 'Audio' ? 'Uploading audio file...' : 'Uploading video file...'}
                                            </span>
                                        </div>
                                    ) : editLectureData.videoUrl ? (
                                        <div className="flex flex-col items-center gap-1.5 text-center px-4 w-full">
                                            <div className="w-9 h-9 rounded-full bg-green-50 flex items-center justify-center text-green-600">
                                                <CheckCircle size={20} />
                                            </div>
                                            <span className="text-xs font-bold text-gray-700 truncate max-w-xs sm:max-w-md">
                                                {editLectureData.videoUrl.split('/').pop() || (editLectureData.type === 'Audio' ? 'Audio file attached' : 'Video file attached')}
                                            </span>
                                            <span className="text-[11px] text-blue-600 font-medium hover:underline">
                                                Click to browse and change file
                                            </span>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-1 text-center">
                                            <Upload size={24} className="text-gray-400 group-hover:text-blue-500 transition-colors" />
                                            <span className="text-xs font-semibold text-gray-700 group-hover:text-blue-600 transition-colors">
                                                {editLectureData.type === 'Audio' ? 'Add Audio File' : 'Add Video File'}
                                            </span>
                                            <span className="text-[11px] text-gray-400 font-medium">
                                                {editLectureData.type === 'Audio' ? 'MP3, WAV, AAC, M4A' : 'MP4, MOV, WEBM'}
                                            </span>
                                        </div>
                                    )}
                                    <input
                                        ref={lectureMediaInputRef}
                                        type="file"
                                        accept={editLectureData.type === 'Audio' ? "audio/*" : "video/*"}
                                        className="hidden"
                                        onChange={async (e) => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            e.target.value = '';
                                            setIsLectureMediaUploading(true);
                                            try {
                                                const uploadFn = editLectureData.type === 'Audio' ? uploadAudio : uploadVideo;
                                                const res = await uploadFn(file);
                                                if (res?.url) {
                                                    setEditLectureData(prev => ({
                                                        ...prev,
                                                        videoUrl: res.url
                                                    }));
                                                    toast.success(`${editLectureData.type === 'Audio' ? 'Audio' : 'Video'} uploaded successfully!`);
                                                }
                                            } catch (err) {
                                                console.error("Lecture upload failed:", err);
                                                toast.error(`Failed to upload ${editLectureData.type === 'Audio' ? 'audio' : 'video'}.`);
                                            } finally {
                                                setIsLectureMediaUploading(false);
                                            }
                                        }}
                                    />
                                </div>
                            </div>

                            {/* URL */}
                            <div>
                                <label className="text-[13px] font-bold text-gray-700 block mb-2 uppercase tracking-wider">
                                    Or {editLectureData.type === 'Audio' ? 'Audio URL' : 'Video URL'} <span className="text-gray-400 font-normal lowercase">(youtube/drive)</span>
                                </label>
                                <input
                                    type="text"
                                    value={editLectureData.videoUrl}
                                    onChange={e => setEditLectureData({ ...editLectureData, videoUrl: e.target.value })}
                                    className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all shadow-sm"
                                    placeholder={editLectureData.type === 'Audio' ? "https://drive.google.com/..." : "https://www.youtube.com/watch?v=..."}
                                />
                            </div>

                            {/* Multiple Resource Uploads */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* Audios */}
                                <div className="space-y-4">
                                    <label className="text-[13px] font-bold text-gray-700 block uppercase tracking-wider">Audio Files</label>
                                    <div
                                        onClick={() => {
                                            if (!isAudioUploading && !loadingLecture) {
                                                audioInputRef.current?.click();
                                            }
                                        }}
                                        className={`w-full h-24 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group ${isAudioUploading ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/5' : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50/30'
                                            }`}
                                    >
                                        {isAudioUploading ? (
                                            <>
                                                <Loader2 size={24} className="text-[#8B5CF6] animate-spin" />
                                                <span className="text-xs font-semibold text-[#8B5CF6]">Uploading...</span>
                                            </>
                                        ) : loadingLecture ? (
                                            <Loader2 size={24} className="text-blue-500 animate-spin" />
                                        ) : (
                                            <>
                                                <Upload size={24} className="text-gray-400 group-hover:text-blue-500" />
                                                <span className="text-xs font-semibold text-gray-500 group-hover:text-blue-600">Add Audio</span>
                                            </>
                                        )}
                                        <input
                                            ref={audioInputRef}
                                            type="file"
                                            accept="audio/*"
                                            className="hidden"
                                            onChange={async (e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                e.target.value = '';
                                                setIsAudioUploading(true);
                                                try {
                                                    const { uploadAudio } = await import('@/api/course');
                                                    const res = await uploadAudio(file);
                                                    setEditLectureData(prev => {
                                                        if (prev.audioUrl?.some(a => (typeof a === 'object' ? a.url : a) === res.url)) return prev;
                                                        return { ...prev, audioUrl: [...prev.audioUrl, { title: file.name, url: res.url }] };
                                                    });
                                                } catch (err) {
                                                    console.error("Audio upload failed:", err);
                                                } finally {
                                                    setIsAudioUploading(false);
                                                }
                                            }}
                                        />
                                    </div>
                                    <div className="mt-2">
                                        <label className="text-[11px] font-bold text-gray-500 block mb-1 uppercase tracking-wider">Or Upload URL</label>
                                        <input
                                            type="text"
                                            placeholder="Audio Title (e.g. Background Track)"
                                            value={newAudioTitle}
                                            onChange={e => setNewAudioTitle(e.target.value)}
                                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all shadow-sm mb-2"
                                        />
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                placeholder="https://..."
                                                value={newAudioLink}
                                                onChange={e => setNewAudioLink(e.target.value)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        if (newAudioLink.trim()) {
                                                            setEditLectureData(prev => ({ ...prev, audioUrl: [...prev.audioUrl, { title: newAudioTitle.trim() || `Audio ${prev.audioUrl.length + 1}`, url: newAudioLink.trim() }] }));
                                                            setNewAudioLink('');
                                                            setNewAudioTitle('');
                                                        }
                                                    }
                                                }}
                                                className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all shadow-sm"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (newAudioLink.trim()) {
                                                        setEditLectureData(prev => ({ ...prev, audioUrl: [...prev.audioUrl, { title: newAudioTitle.trim() || `Audio ${prev.audioUrl.length + 1}`, url: newAudioLink.trim() }] }));
                                                        setNewAudioLink('');
                                                        setNewAudioTitle('');
                                                    }
                                                }}
                                                className="px-4 py-2 bg-[#F8F9FA] border border-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-100 transition-colors shadow-sm"
                                            >
                                                Add
                                            </button>
                                        </div>
                                    </div>
                                    <div className="space-y-2 max-h-32 overflow-y-auto no-scrollbar">
                                        {editLectureData.audioUrl.map((audio, idx) => {
                                            const isObj = typeof audio === 'object' && audio !== null;
                                            const audioTitle = isObj ? (audio.title || `Audio ${idx + 1}`) : `Audio ${idx + 1}`;
                                            return (
                                                <div key={idx} className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-xs font-medium text-gray-600">
                                                    <span className="truncate flex-1 pr-4">{audioTitle}</span>
                                                    <button onClick={() => setEditLectureData(prev => ({ ...prev, audioUrl: prev.audioUrl.filter((_, i) => i !== idx) }))} className="text-red-400 hover:text-red-600 transition-colors">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* PDFs */}
                                <div className="space-y-4">
                                    <label className="text-[13px] font-bold text-gray-700 block uppercase tracking-wider">PDF Resources</label>
                                    <div
                                        onClick={() => {
                                            if (!isPdfUploading && !loadingLecture) {
                                                pdfInputRef.current?.click();
                                            }
                                        }}
                                        className={`w-full h-24 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group ${isPdfUploading ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/5' : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50/30'
                                            }`}
                                    >
                                        {isPdfUploading ? (
                                            <>
                                                <Loader2 size={24} className="text-[#8B5CF6] animate-spin" />
                                                <span className="text-xs font-semibold text-[#8B5CF6]">Uploading...</span>
                                            </>
                                        ) : loadingLecture ? (
                                            <Loader2 size={24} className="text-blue-500 animate-spin" />
                                        ) : (
                                            <>
                                                <Upload size={24} className="text-gray-400 group-hover:text-blue-500" />
                                                <span className="text-xs font-semibold text-gray-500 group-hover:text-blue-600">Add PDF</span>
                                            </>
                                        )}
                                        <input
                                            ref={pdfInputRef}
                                            type="file"
                                            accept="application/pdf"
                                            className="hidden"
                                            onChange={async (e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                e.target.value = '';
                                                setIsPdfUploading(true);
                                                try {
                                                    const { uploadPdf } = await import('@/api/course');
                                                    const res = await uploadPdf(file);
                                                    setEditLectureData(prev => {
                                                        if (prev.pdfUrl?.some(p => (typeof p === 'object' ? p.url : p) === res.url)) return prev;
                                                        return { ...prev, pdfUrl: [...prev.pdfUrl, { title: file.name, url: res.url }] };
                                                    });
                                                } catch (err) {
                                                    console.error("PDF upload failed:", err);
                                                } finally {
                                                    setIsPdfUploading(false);
                                                }
                                            }}
                                        />
                                    </div>
                                    <div className="mt-2">
                                        <label className="text-[11px] font-bold text-gray-500 block mb-1 uppercase tracking-wider">Or Upload URL</label>
                                        <input
                                            type="text"
                                            placeholder="PDF Title (e.g. Chapter 1 Notes)"
                                            value={newPdfTitle}
                                            onChange={e => setNewPdfTitle(e.target.value)}
                                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all shadow-sm mb-2"
                                        />
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                placeholder="https://..."
                                                value={newPdfLink}
                                                onChange={e => setNewPdfLink(e.target.value)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        if (newPdfLink.trim()) {
                                                            setEditLectureData(prev => ({ ...prev, pdfUrl: [...prev.pdfUrl, { title: newPdfTitle.trim() || `PDF ${prev.pdfUrl.length + 1}`, url: newPdfLink.trim() }] }));
                                                            setNewPdfLink('');
                                                            setNewPdfTitle('');
                                                        }
                                                    }
                                                }}
                                                className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all shadow-sm"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (newPdfLink.trim()) {
                                                        setEditLectureData(prev => ({ ...prev, pdfUrl: [...prev.pdfUrl, { title: newPdfTitle.trim() || `PDF ${prev.pdfUrl.length + 1}`, url: newPdfLink.trim() }] }));
                                                        setNewPdfLink('');
                                                        setNewPdfTitle('');
                                                    }
                                                }}
                                                className="px-4 py-2 bg-[#F8F9FA] border border-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-100 transition-colors shadow-sm"
                                            >
                                                Add
                                            </button>
                                        </div>
                                    </div>
                                    <div className="space-y-2 max-h-32 overflow-y-auto no-scrollbar">
                                        {editLectureData.pdfUrl.map((pdf, idx) => {
                                            const isObj = typeof pdf === 'object' && pdf !== null;
                                            const pdfTitle = isObj ? (pdf.title || `PDF ${idx + 1}`) : `PDF ${idx + 1}`;
                                            return (
                                                <div key={idx} className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-xs font-medium text-gray-600">
                                                    <span className="truncate flex-1 pr-4">{pdfTitle}</span>
                                                    <button onClick={() => setEditLectureData(prev => ({ ...prev, pdfUrl: prev.pdfUrl.filter((_, i) => i !== idx) }))} className="text-red-400 hover:text-red-600 transition-colors">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 mt-8 pt-6 border-t border-gray-100">
                            <button
                                onClick={closeEditModal}
                                className="flex-1 py-2.5 sm:py-3 px-6 bg-gray-50 text-gray-500 text-sm sm:text-base font-bold rounded-xl hover:bg-gray-100 transition-all active:scale-[0.98]"
                            >
                                Cancel
                            </button>
                            <GradiantButton
                                onClick={handleSaveLecture}
                                disabled={isSavingLecture || isLectureMediaUploading || isAudioUploading || isPdfUploading}
                                className="flex-[1.5] sm:flex-[2] py-2.5 sm:py-3 px-4 sm:px-6 font-bold rounded-xl shadow-lg shadow-blue-500/20 text-sm sm:text-base whitespace-nowrap"
                            >
                                {isSavingLecture ? (
                                    <div className="flex items-center justify-center gap-2">
                                        <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                                        <span>Saving...</span>
                                    </div>
                                ) : isLectureMediaUploading || isAudioUploading || isPdfUploading ? (
                                    <div className="flex items-center justify-center gap-2">
                                        <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                                        <span>Uploading...</span>
                                    </div>
                                ) : "Save Changes"}
                            </GradiantButton>
                        </div>
                    </div>
                </div>
            )}
            {/* PDF Viewer Modal */}
            {activePdfUrl && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-10">
                    <div className="bg-white w-full h-full max-w-5xl rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
                        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100 bg-white">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
                                    <FileText size={20} className="text-red-500" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900 leading-tight">Document Resource</h3>
                                    <p className="text-xs text-gray-500 font-medium">Resource</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    disabled={downloadingPdf || pdfError}
                                    onClick={async () => {
                                        if (!activePdfUrl || downloadingPdf || pdfError) return;
                                        const cleanTargetUrl = formatResourceUrl(activePdfUrl);
                                        if (cleanTargetUrl.includes('drive.google.com')) {
                                            const matchD = cleanTargetUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
                                            const fileId = matchD ? matchD[1] : (cleanTargetUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/)?.[1]);
                                            if (fileId) {
                                                window.open(`https://drive.google.com/uc?export=download&id=${fileId}`, '_blank');
                                                return;
                                            }
                                        }
                                        const rawName = cleanTargetUrl.split('/').pop()?.split('?')[0] || 'resource';
                                        const isImg = isImageUrl(cleanTargetUrl);
                                        const finalDownloadName = rawName.includes('.') ? rawName : `${rawName}.${isImg ? 'jpg' : 'pdf'}`;
                                        setDownloadingPdf(true);
                                        try {
                                            const response = await fetch(cleanTargetUrl);
                                            if (!response.ok) throw new Error('Fetch failed');
                                            const blob = await response.blob();
                                            const blobUrl = window.URL.createObjectURL(blob);
                                            const link = document.createElement('a');
                                            link.href = blobUrl;
                                            link.download = finalDownloadName;
                                            document.body.appendChild(link);
                                            link.click();
                                            document.body.removeChild(link);
                                            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100);
                                        } catch {
                                            const link = document.createElement('a');
                                            link.href = cleanTargetUrl;
                                            link.target = '_blank';
                                            link.rel = 'noopener noreferrer';
                                            link.download = finalDownloadName;
                                            document.body.appendChild(link);
                                            link.click();
                                            document.body.removeChild(link);
                                        } finally {
                                            setDownloadingPdf(false);
                                        }
                                    }}
                                    className="flex items-center gap-2 px-4 py-2 bg-gray-50 text-gray-600 rounded-xl hover:bg-gray-100 transition-all text-sm font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {downloadingPdf ? (
                                        <Loader2 size={16} className="animate-spin text-gray-500" />
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></svg>
                                    )}
                                    {downloadingPdf ? 'Downloading...' : 'Download'}
                                </button>
                                <button
                                    onClick={() => {
                                        if (isPdfModalHistoryPushedRef.current) {
                                            isPdfModalHistoryPushedRef.current = false;
                                            window.history.back();
                                        }
                                        setActivePdfUrl(null);
                                        setPdfError(false);
                                        setDownloadingPdf(false);
                                    }}
                                    className="p-2.5 bg-gray-50 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100 transition-all"
                                >
                                    <X size={24} />
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 bg-gray-100 relative">
                            {pdfLoading && !pdfError && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50 z-10">
                                    <Loader2 className="w-10 h-10 animate-spin text-red-500 mb-4" />
                                    <p className="text-gray-500 font-medium">Loading document...</p>
                                </div>
                            )}
                            {pdfError ? (
                                <div className="w-full h-full flex flex-col items-center justify-center p-6 sm:p-10 text-center bg-gray-50/90 overflow-auto">
                                    <div className="w-20 h-20 rounded-3xl bg-red-50 border border-red-100 flex items-center justify-center text-red-500 shadow-sm mb-5 transition-transform duration-300 hover:scale-105">
                                        <FileQuestion size={40} strokeWidth={1.8} className="text-red-500" />
                                    </div>
                                    <h4 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
                                        PDF Not Found
                                    </h4>
                                    <p className="text-sm sm:text-base text-gray-500 max-w-md leading-relaxed mb-6 font-medium">
                                        The requested document was not found or could not be loaded. Please check back later or contact support.
                                    </p>
                                    {activePdfUrl && (
                                        <div className="mb-6 px-4 py-2 bg-white rounded-xl border border-gray-200/80 shadow-xs flex items-center gap-2.5 max-w-md text-xs text-gray-600 font-mono">
                                            <FileText size={15} className="text-gray-400 shrink-0" />
                                            <span className="truncate">
                                                {decodeURIComponent(formatResourceUrl(activePdfUrl).split('/').pop()?.split('?')[0] || 'document.pdf')}
                                            </span>
                                        </div>
                                    )}
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPdfError(false);
                                                setPdfLoading(true);
                                                const cleanTargetUrl = formatResourceUrl(activePdfUrl);
                                                fetch(cleanTargetUrl)
                                                    .then((res) => {
                                                        const contentType = res.headers.get('content-type') || '';
                                                        if (res.ok && !contentType.includes('text/html')) {
                                                            setPdfError(false);
                                                        } else {
                                                            setPdfError(true);
                                                        }
                                                    })
                                                    .catch(() => setPdfError(true))
                                                    .finally(() => setPdfLoading(false));
                                            }}
                                            className="flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 hover:border-gray-300 text-gray-700 hover:text-gray-900 rounded-xl font-semibold text-sm shadow-sm hover:shadow transition-all active:scale-95 cursor-pointer"
                                        >
                                            <RefreshCw size={15} />
                                            Try Again
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (isPdfModalHistoryPushedRef.current) {
                                                    isPdfModalHistoryPushedRef.current = false;
                                                    window.history.back();
                                                }
                                                setActivePdfUrl(null);
                                                setPdfError(false);
                                            }}
                                            className="flex items-center gap-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold text-sm shadow-sm hover:shadow transition-all active:scale-95 cursor-pointer"
                                        >
                                            Close
                                        </button>
                                    </div>
                                </div>
                            ) : isImageUrl(activePdfUrl) ? (
                                <div className="w-full h-full flex items-center justify-center p-6 bg-gray-50 overflow-auto">
                                    <img
                                        src={formatResourceUrl(activePdfUrl)}
                                        alt="Document Resource"
                                        className="max-w-full max-h-full object-contain rounded-xl shadow-md border border-gray-200"
                                        onLoad={() => setPdfLoading(false)}
                                        onError={() => {
                                            setPdfError(true);
                                            setPdfLoading(false);
                                        }}
                                    />
                                </div>
                            ) : !pdfLoading ? (
                                <iframe
                                    src={getPdfEmbedUrl(activePdfUrl)}
                                    className="w-full h-full border-none transition-opacity duration-300 opacity-100"
                                    title="PDF Viewer"
                                    onError={() => {
                                        setPdfError(true);
                                        setPdfLoading(false);
                                    }}
                                />
                            ) : null}
                        </div>
                    </div>
                </div>
            )}

            {/* Inline Audio Player Overlay */}
            {activeAudioUrl && (() => {
                const isDrive = Boolean(
                    activeAudioUrl &&
                    (activeAudioUrl.includes('drive.google.com') ||
                        activeAudioUrl.includes('drive.usercontent.google.com') ||
                        activeAudioUrl.includes('docs.google.com'))
                );

                const getDriveEmbedSrc = (url) => {
                    if (!url) return '';
                    const matchD = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
                    if (matchD && matchD[1]) {
                        return `https://drive.google.com/file/d/${matchD[1]}/preview`;
                    }
                    const matchId = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
                    if (matchId && matchId[1]) {
                        return `https://drive.google.com/file/d/${matchId[1]}/preview`;
                    }
                    return url;
                };

                return (
                    <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] transition-all duration-300 animate-in slide-in-from-bottom-4 ${isDrive ? 'w-[95%] sm:w-[540px] max-w-xl' : 'w-[90%] max-w-md'
                        }`}>
                        <div className={`bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-blue-100 flex flex-col gap-3 transition-all ${isDrive ? 'p-4 sm:p-5' : 'p-4'
                            }`}>
                            <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center shrink-0 shadow-sm">
                                        <Volume2 size={18} className="text-white animate-pulse" />
                                    </div>
                                    <span className="text-sm font-bold text-gray-800">Playing Audio Resource</span>
                                </div>
                                <button
                                    onClick={() => setActiveAudioUrl(null)}
                                    className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition-all shrink-0"
                                    aria-label="Close audio player"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            {isDrive ? (
                                <div className="w-full h-44 sm:h-48 min-h-[160px] rounded-xl overflow-hidden bg-gray-50 border border-gray-200/60 shadow-inner">
                                    <iframe
                                        src={getDriveEmbedSrc(activeAudioUrl)}
                                        className="w-full h-full border-none"
                                        title="Google Drive Audio Player"
                                        allow="autoplay"
                                    />
                                </div>
                            ) : (
                                <div className="w-full">
                                    <audio
                                        ref={resourceAudioRef}
                                        key={activeAudioUrl}
                                        src={getAudioSrc(activeAudioUrl)}
                                        controls
                                        autoPlay
                                        onPlay={() => {
                                            pauseMainPlayer();
                                        }}
                                        className="w-full h-10 custom-audio-player"
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            <style dangerouslySetInnerHTML={{
                __html: `
                    .custom-audio-player::-webkit-media-controls-panel {
                        background-color: #f8fafc;
                    }
                    .custom-audio-player::-webkit-media-controls-play-button {
                        background-color: #3b82f6;
                        border-radius: 50%;
                    }
                `
            }} />
            <ConfirmDialog
                isOpen={!!reminderData}
                onClose={() => setReminderData(null)}
                onConfirm={async () => {
                    try {
                        await createNotification({
                            title: `Reminder: Complete ${reminderData?.title}`,
                            type: "app",
                            message: `You have an incomplete ${reminderData?.type.toLowerCase()}: ${reminderData?.title}. Please complete it.`,
                            sendto: userId,
                            sendfrom: user?._id || user?.id,
                        });
                        toast.success(`Reminder sent to student for ${reminderData?.title}!`);
                        setReminderData(null);
                    } catch (error) {
                        toast.error("Failed to send reminder");
                        console.error(error);
                    }
                }}
                title="Send Reminder"
                message={`The student has not completed this ${reminderData?.type} yet. Want to send them a reminder for it?`}
                confirmText="Yes, Send Reminder"
                cancelText="Cancel"
            />

            {/* Delete Confirmation Modal */}
            {isDeleteModalOpen && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 font-sans text-left">
                    <div className="bg-white w-full max-w-[450px] flex flex-col rounded-[24px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
                        <div className="flex items-center gap-3 px-8 py-6 border-b border-gray-50 flex-shrink-0">
                            <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center shadow-sm">
                                <Trash2 className="text-red-600 w-5 h-5" />
                            </div>
                            <h2 className="text-[22px] font-bold text-gray-800">Confirm Deletion</h2>
                        </div>
                        <div className="px-8 py-6 flex-1 text-gray-600 text-sm">
                            {selectedComments.length > 1
                                ? `Are you sure you want to delete these ${selectedComments.length} comments? This action cannot be undone.`
                                : "Are you sure you want to delete this comment? This action cannot be undone."}
                        </div>
                        <div className="px-8 py-5 flex flex-col sm:flex-row justify-between items-center gap-4 border-t border-gray-50 flex-shrink-0 bg-white">
                            <button onClick={() => setIsDeleteModalOpen(false)} className="w-full sm:w-auto px-10 py-3 bg-[#F5F5F5] text-gray-600 rounded-[12px] font-bold text-sm hover:bg-gray-200 transition-all active:scale-95">
                                No, Cancel
                            </button>
                            <button onClick={confirmDeleteComments} className="w-full sm:w-auto px-10 py-3 bg-gradient-to-r from-[#FF4E4E] to-[#E52222] text-white rounded-[12px] font-bold text-sm shadow-lg shadow-red-500/30 hover:opacity-90 transition-all active:scale-95">
                                Yes, Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {lockedLectureModalOpen && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="locked-lecture-title"
                >
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 sm:p-8 text-center flex flex-col items-center gap-4">
                        <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                            <Lock size={32} />
                        </div>
                        <h3 id="locked-lecture-title" className="text-xl sm:text-2xl font-bold text-gray-900">
                            {t('course.lecture_locked_title', 'Lecture Locked')}
                        </h3>
                        <p className="text-gray-600 text-sm sm:text-base">
                            {t('course.lecture_locked_message', 'You cannot open this lecture because it is locked.')}
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setLockedLectureModalOpen(false);
                                if (fallbackLecture) {
                                    const fbId = fallbackLecture.id || fallbackLecture._id;
                                    const params = new URLSearchParams(location.search || window.location.search);
                                    if (fbId) {
                                        params.set('lectureId', String(fbId));
                                        navigate(`${location.pathname}?${params.toString()}`, { replace: true });
                                    }
                                } else {
                                    navigate(-1);
                                }
                            }}
                            className="w-full py-3 px-6 bg-gradient-to-r from-[#4B6BF5] to-[#B566E7] text-white rounded-xl font-semibold text-sm sm:text-base shadow-md hover:opacity-95 transition-all cursor-pointer mt-2"
                        >
                            {t('common.go_back', 'Go Back')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CourseView;
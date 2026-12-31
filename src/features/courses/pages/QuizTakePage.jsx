import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import api from '@/api/axiosInstance';
import toast from 'react-hot-toast';
import Navbar from '@/components/layouts/NavBar';
import { ChevronRight, RotateCcw, Trophy, Loader, CheckCircle2, XCircle, FileText, ArrowLeft, HelpCircle, AlertCircle, X } from 'lucide-react';
import { getQuizById, submitQuiz, getLatestQuizAttempt } from '@/api/quiz';
import LectureQuizAssessment from '../components/LectureQuizAssessment';

    const shuffleArray = (array) => {
        if (!array || !Array.isArray(array)) return [];
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };

    const prepareQuizQuestions = (quiz) => {
        if (!quiz || !quiz.questions || !Array.isArray(quiz.questions)) return [];

        const shouldShuffleAllOptions = Boolean(quiz.shuffleAllAnswerOptions);

        let processed = quiz.questions.map((q) => {
            const shouldShuffleThisQuestionOptions = shouldShuffleAllOptions || Boolean(q.shuffleOptions) || Boolean(q.shuffle);

            let options = q.options ? [...q.options] : [];
            if (shouldShuffleThisQuestionOptions) {
                options = shuffleArray(options);
            }

            return {
                ...q,
                options
            };
        });

        if (quiz.shuffleQuestions) {
            processed = shuffleArray(processed);
        }

        return processed;
    };

const QuizTakePage = () => {
    const navigate = useNavigate();
    const { id: quizId } = useParams();
    const location = useLocation();

    // Extract query parameters
    const queryParams = new URLSearchParams(location.search);
    const courseId = queryParams.get('courseId') || queryParams.get('id');
    const enrollmentId = queryParams.get('enrollmentId');
    const batchId = queryParams.get('batchId');
    const lectureId = queryParams.get('lectureId');
    const isAdminView = location.pathname.includes('admin') || queryParams.get('admin') === 'true';

    const [quizData, setQuizData] = useState(null);
    const [activeQuestions, setActiveQuestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [selectedAnswers, setSelectedAnswers] = useState({}); // { [questionId]: optionId }

    const [isCompleted, setIsCompleted] = useState(location.state?.viewStudent || false);
    const [result, setResult] = useState(location.state?.result || null); // Data from submission
    const [showReview, setShowReview] = useState(false);

    const [selectedOption, setSelectedOption] = useState(null); // Currently selected option in UI
    const [isStarted, setIsStarted] = useState(location.state?.viewStudent || false);
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [reason, setReason] = useState('');
    const [requestPending, setRequestPending] = useState(false);

    const viewStudent = !!location.state?.viewStudent;
    const suppliedResult = location.state?.result;
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setResult(suppliedResult || null);
        setIsCompleted(viewStudent);
        setIsStarted(viewStudent);
        setCurrentQuestionIndex(0);
        setSelectedAnswers(suppliedResult?.submittedAnswers || {});
        setShowReview(false);
        const load = async () => {
            try {
                const res = await getQuizById(quizId);
                if (cancelled) return;
                setQuizData(res.data);
                setActiveQuestions(prepareQuizQuestions(res.data));
                if (!viewStudent) {
                    const attempt = await getLatestQuizAttempt(res.data?._id || quizId, { courseId, enrollmentId, batchId });
                    if (!cancelled && attempt?.data) {
                        setResult(attempt.data);
                        setIsCompleted(true);
                        setIsStarted(true);
                        setSelectedAnswers(attempt.data.submittedAnswers || {});
                    }
                }
            } catch (error) {
                if (!cancelled) console.error('Failed to load quiz or attempt', error);
            } finally { if (!cancelled) setLoading(false); }
        };
        load();
        return () => { cancelled = true; };
    }, [quizId, courseId, enrollmentId, batchId, viewStudent, suppliedResult]);

    // Derived states
    const questions = activeQuestions.length > 0 ? activeQuestions : (quizData?.questions || []);
    const totalQuestions = questions.length;
    const progress = totalQuestions > 0 ? ((currentQuestionIndex) / totalQuestions) * 100 : 0;
    const currentQuestion = questions[currentQuestionIndex];
    const isFullScore = (result?.percentage !== undefined ? Number(result.percentage) >= 100 : false) ||
        (result?.totalPossibleScore > 0 && Number(result?.score) >= Number(result?.totalPossibleScore));

    // Load saved option if navigating backward? We only go forward for now.
    useEffect(() => {
        if (currentQuestion) {
            const optId = selectedAnswers[currentQuestion._id];
            setSelectedOption(optId !== undefined ? optId : null);
        }
    }, [currentQuestionIndex, currentQuestion, selectedAnswers]);

    const handleEditQuiz = () => {
        if (courseId && lectureId) {
            navigate(`/admin-add-course?edit=true&id=${courseId}&openQuizId=${quizId}&lectureId=${lectureId}`);
        } else {
            console.error("Missing courseId or lectureId in URL params.");
        }
    };

    const handleNext = async () => {
        if (!currentQuestion) return;

        // Save selected answer
        const newAnswers = {
            ...selectedAnswers,
            [currentQuestion._id]: selectedOption
        };
        setSelectedAnswers(newAnswers);

        if (currentQuestionIndex < totalQuestions - 1) {
            setCurrentQuestionIndex(prev => prev + 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            // Finish Quiz
            await handleSubmit(newAnswers);
        }
    };

    const handleSubmit = async (finalAnswers) => {
        setSubmitting(true);
        try {
            const res = await submitQuiz(quizData?._id || quizId, {
                courseId,
                enrollmentId,
                batchId,
                submittedAnswers: finalAnswers
            });
            setResult(res.data);
            setIsCompleted(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (error) {
            console.error("Submission failed", error);
            alert("Failed to submit quiz: " + (error.response?.data?.message || error.message));
        } finally {
            setSubmitting(false);
        }
    };

    const canRetry = !(location.state?.viewStudent || queryParams.get('viewStudent') === 'true') && (isAdminView || (result?.canRetry ?? (quizData?.allowRetry !== false && (result?.attemptsUsed || result?.attemptNumber || 0) < (quizData?.maximumAttempts || 1))));
    const exhausted = !isAdminView && isCompleted && !canRetry;
    const requestExtra = async () => {
        if (requestPending || result?.policy?.pending) return;
        setRequestPending(true);
        try {
            await api.post('/quizzes/' + (quizData?._id || quizId) + '/request', { enrollmentId, message: reason });
            setResult(previous => ({ ...previous, policy: { ...previous?.policy, pending: true } }));
            toast.success('Request sent to your reviewer');
        } catch (error) { toast.error(error.response?.data?.message || 'Could not send request'); }
        finally { setRequestPending(false); }
    };
    const handleRetry = () => {
        if (!canRetry) return;
        if (quizData) {
            const reshuffled = prepareQuizQuestions(quizData);
            setActiveQuestions(reshuffled);
        }
        setCurrentQuestionIndex(0);
        setIsCompleted(false);
        setShowReview(false);
        setSelectedOption(null);
        setSelectedAnswers({});
        setResult(null);
    };

    const handleCancel = () => {
        setShowCancelModal(true);
    };

    const confirmCancel = () => {
        setShowCancelModal(false);
        const returnPath = queryParams.get('returnPath');
        if (returnPath) {
            let decoded = decodeURIComponent(returnPath);
            if (decoded.includes('/course-play')) {
                decoded = decoded.replace('/course-play', '/course-view');
            }
            if (decoded.startsWith('/app/')) {
                decoded = decoded.replace(/^\/app/, '');
            } else if (decoded === '/app') {
                decoded = '/';
            }
            navigate(decoded);
            return;
        }

        const targetCourseId = courseId || (quizData?.courseId?._id || quizData?.courseId);
        const targetLectureId = lectureId || (quizData?.lectureId?._id || quizData?.lectureId);

        if (targetCourseId) {
            if (isAdminView) {
                navigate(`/admin-course-play?id=${targetCourseId}${targetLectureId ? `&lectureId=${targetLectureId}` : ''}`);
            } else {
                const params = new URLSearchParams();
                params.set('id', targetCourseId);
                if (enrollmentId) params.set('enrollmentId', enrollmentId);
                if (targetLectureId) params.set('lectureId', targetLectureId);
                if (batchId) params.set('batchId', batchId);
                navigate(`/course-view?${params.toString()}`);
            }
        } else {
            navigate('/course-view');
        }
    };

    const handleContinue = () => {
        const returnPath = queryParams.get('returnPath');
        if (returnPath) {
            let decoded = decodeURIComponent(returnPath);
            if (decoded.includes('/course-play')) {
                decoded = decoded.replace('/course-play', '/course-view');
            }
            if (decoded.startsWith('/app/')) {
                decoded = decoded.replace(/^\/app/, '');
            } else if (decoded === '/app') {
                decoded = '/';
            }
            navigate(decoded);
            return;
        }

        const targetCourseId = courseId || (quizData?.courseId?._id || quizData?.courseId);
        const targetLectureId = lectureId || (quizData?.lectureId?._id || quizData?.lectureId);

        if (targetCourseId) {
            if (isAdminView) {
                navigate(`/admin-course-play?id=${targetCourseId}${targetLectureId ? `&lectureId=${targetLectureId}` : ''}`);
            } else {
                const params = new URLSearchParams();
                params.set('id', targetCourseId);
                if (enrollmentId) params.set('enrollmentId', enrollmentId);
                if (targetLectureId) params.set('lectureId', targetLectureId);
                if (batchId) params.set('batchId', batchId);
                navigate(`/course-view?${params.toString()}`);
            }
        } else {
            navigate('/course-view');
        }
    };

    if (!loading && !quizData) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-[#F3F4F6]">
                <p className="text-gray-500 font-medium mb-4">Quiz not found.</p>
                <button onClick={() => navigate(-1)} className="px-4 py-2 bg-blue-500 text-white rounded">Go Back</button>
            </div>
        );
    }

    return (
        <div className="min-h-screen w-full flex flex-col bg-[#F3F4F6] font-sans overflow-y-auto">
            <div className="sticky top-0 z-50">
                <Navbar onMenuClick={() => { }} />
            </div>

            <main className="flex-1 flex flex-col items-center justify-start sm:justify-center py-2.5 sm:py-8 md:py-16 px-2.5 sm:px-6 md:px-8">
                {!isStarted ? (
                    <div className="w-full max-w-[700px] flex items-center justify-center my-auto">
                        <LectureQuizAssessment
                            quizId={quizId}
                            onStart={() => setIsStarted(true)}
                            isAdminView={isAdminView}
                            onEdit={handleEditQuiz}
                            onCancel={confirmCancel}
                        />
                    </div>
                ) : !isCompleted ? (
                    <div className="w-full max-w-[800px] bg-white rounded-2xl md:rounded-[24px] shadow-lg border border-gray-100/50 p-4 sm:p-8 md:p-10 lg:p-12 my-auto">
                        {/* Header: Question Progress */}
                        <div className="flex flex-col gap-2.5 sm:gap-3 md:gap-4 mb-4 sm:mb-6 md:mb-8">
                            <div className="flex justify-between items-center text-xs md:text-sm font-medium">
                                <span className="text-gray-400">Question {currentQuestionIndex + 1} of {totalQuestions}</span>
                                <span className="text-[#3758EE]">{Math.round(progress)}% Complete</span>
                            </div>
                            <div className="w-full h-1.5 sm:h-2 md:h-2.5 bg-[#EEEFF1] rounded-full overflow-hidden">
                                <div className="h-full bg-[#3758EE] transition-all duration-500 ease-out" style={{ width: `${progress}%` }} />
                            </div>
                        </div>

                        {/* Question content */}
                        <h2
                            dir={/[\u0600-\u06FF]/.test(currentQuestion?.questionText || '') ? 'rtl' : 'ltr'}
                            className={`text-lg sm:text-xl md:text-2xl lg:text-[28px] font-bold text-gray-800 mb-1.5 sm:mb-2 leading-tight ${/[\u0600-\u06FF]/.test(currentQuestion?.questionText || '') ? 'text-right' : 'text-left'}`}
                        >
                            {currentQuestion?.questionText}
                        </h2>
                        {currentQuestion?.description && (
                            <p
                                dir={/[\u0600-\u06FF]/.test(currentQuestion.description) ? 'rtl' : 'ltr'}
                                className={`text-gray-500 text-xs sm:text-sm md:text-base mb-4 sm:mb-6 md:mb-10 ${/[\u0600-\u06FF]/.test(currentQuestion.description) ? 'text-right' : 'text-left'}`}
                            >
                                {currentQuestion.description}
                            </p>
                        )}
                        {!currentQuestion?.description && <div className="mb-4 sm:mb-6 md:mb-10"></div>}

                        {/* Media Display */}
                        {currentQuestion?.mediaUrl && (
                            <div className="mb-5 sm:mb-8 rounded-xl overflow-hidden bg-gray-50 border max-h-[220px] sm:max-h-[300px] flex items-center justify-center">
                                {currentQuestion.mediaType === 'video' ? (
                                    <video src={currentQuestion.mediaUrl} controls className="max-w-full max-h-[220px] sm:max-h-[300px]" />
                                ) : (
                                    <img src={currentQuestion.mediaUrl} alt="Question Media" className="max-w-full max-h-[220px] sm:max-h-[300px] object-contain" />
                                )}
                            </div>
                        )}

                        <div className="flex flex-col gap-2.5 sm:gap-3 md:gap-4 mb-5 sm:mb-8 md:mb-12">
                            {currentQuestion?.options?.map((option, idx) => (
                                <button
                                    key={option._id || idx}
                                    onClick={() => setSelectedOption(option._id || idx.toString())}
                                    className={`flex items-center w-full px-3.5 sm:px-4 md:px-6 py-2.5 sm:py-3 md:py-4 rounded-xl border text-left transition-all duration-200 ${selectedOption === (option._id || idx.toString()) ? 'border-[#3758EE] bg-blue-50/30 ring-1 ring-[#3758EE]/50' : 'border-gray-100 hover:border-gray-300 hover:bg-gray-50'}`}
                                >
                                    <span className={`text-xs sm:text-sm md:text-base font-semibold ${selectedOption === (option._id || idx.toString()) ? 'text-[#3758EE]' : 'text-gray-500'}`}>
                                        {String.fromCharCode(65 + idx)}. {option.text}
                                    </span>
                                </button>
                            ))}
                        </div>

                        <div className="flex gap-2.5 sm:gap-3 justify-between items-center pt-3 sm:pt-4 border-t border-gray-50 overflow-x-auto no-scrollbar">
                            <button
                                onClick={handleCancel}
                                className="px-3.5 sm:px-6 py-2 sm:py-2.5 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-100 font-bold text-xs sm:text-sm md:text-base transition-all whitespace-nowrap shrink-0"
                            >
                                Cancel Quiz
                            </button>
                            <button
                                onClick={handleNext}
                                disabled={!selectedOption || submitting}
                                className={`
                                    flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-8 py-2 sm:py-3 font-bold text-xs sm:text-sm md:text-base rounded-xl transition-all group whitespace-nowrap shrink-0
                                    ${(!selectedOption || submitting)
                                        ? 'bg-[#E5E7EB] text-gray-400 cursor-not-allowed opacity-70'
                                        : 'bg-gradient-to-r from-[#3758EE] to-[#9333EA] text-white hover:opacity-90 shadow-lg'
                                    }
                                `}
                            >
                                {submitting && <Loader className="w-4 h-4 animate-spin mr-1" />}
                                <span>{currentQuestionIndex === totalQuestions - 1 ? 'Finish Quiz' : 'Next Question'}</span>
                                {!submitting && <ChevronRight size={18} className={`${selectedOption ? 'group-hover:translate-x-1' : ''} transition-transform`} />}
                            </button>
                        </div>
                    </div>
                ) : showReview ? (
                    <div className="w-full max-w-[800px] bg-white rounded-2xl md:rounded-[24px] shadow-2xl border border-gray-100/50 p-3 sm:p-6 md:p-10 my-1 sm:my-4 md:my-0 flex flex-col gap-3 sm:gap-6 animate-in fade-in duration-300">
                        {/* Header bar */}
                        <div className="flex justify-between items-start pb-3 sm:pb-6 border-b border-gray-100 gap-2 sm:gap-4">
                            <div>
                                <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1">
                                    <span className={`px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs font-bold rounded-full ${result?.isPassed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {result?.isPassed ? 'Passed' : 'Needs Improvement'}
                                    </span>
                                    {result?.attemptNumber && (
                                        <span className="text-gray-400 text-[10px] sm:text-xs font-medium">Attempt #{result.attemptNumber}</span>
                                    )}
                                </div>
                                <h2 className="text-lg sm:text-2xl font-bold text-gray-900 leading-tight">Quiz Attempt Review</h2>
                                <p className="text-[11px] sm:text-sm text-gray-500 mt-0.5">Review your choices and correct answers</p>
                            </div>

                            <button
                                onClick={() => setShowReview(false)}
                                className="px-2.5 sm:px-4 py-1.5 sm:py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-1.5 shrink-0 mt-0.5"
                            >
                                <ArrowLeft size={14} className="sm:w-4 sm:h-4" />
                                <span className="hidden min-[360px]:inline">Back</span>
                                <span className="hidden sm:inline"> to Summary</span>
                            </button>
                        </div>

                        {/* Score Stats Bar */}
                        <div className="grid grid-cols-3 gap-1.5 sm:gap-3 bg-[#F8FAFC] rounded-xl sm:rounded-2xl p-2.5 sm:p-4 text-center border border-gray-100">
                            <div>
                                <p className="text-gray-400 text-[9px] sm:text-xs font-medium uppercase tracking-wider mb-0.5">Score</p>
                                <p className="text-sm sm:text-lg md:text-xl font-bold text-gray-800">{result?.score || 0} / {result?.totalPossibleScore || quizData?.totalMarks || 0}</p>
                            </div>
                            <div>
                                <p className="text-gray-400 text-[9px] sm:text-xs font-medium uppercase tracking-wider mb-0.5">Percentage</p>
                                <p className={`text-sm sm:text-lg md:text-xl font-bold ${result?.isPassed ? 'text-green-600' : 'text-purple-600'}`}>{Math.round(result?.percentage || 0)}%</p>
                            </div>
                            <div>
                                <p className="text-gray-400 text-[9px] sm:text-xs font-medium uppercase tracking-wider mb-0.5">Questions</p>
                                <p className="text-sm sm:text-lg md:text-xl font-bold text-gray-800">{questions.length}</p>
                            </div>
                        </div>

                        {/* Questions Review List */}
                        <div className="space-y-3 sm:space-y-6">
                            {questions.map((q, qIdx) => {
                                const userSelectedId = selectedAnswers[q._id] !== undefined
                                    ? selectedAnswers[q._id]
                                    : (result?.submittedAnswers && result.submittedAnswers[q._id]);

                                // Determine if question was answered correctly
                                const evalAnswer = result?.answers?.find(a => String(a.questionId) === String(q._id));
                                const isQuestionCorrect = evalAnswer
                                    ? evalAnswer.isCorrect
                                    : q.options?.some((opt, idx) => {
                                        const optIdStr = opt._id ? String(opt._id) : String(idx);
                                        return (optIdStr === String(userSelectedId) || String(idx) === String(userSelectedId)) && opt.isCorrect;
                                    });

                                return (
                                    <div key={q._id || qIdx} className="bg-gray-50/70 rounded-xl sm:rounded-2xl border border-gray-200/80 p-3 sm:p-5 md:p-6 space-y-2.5 sm:space-y-4">
                                        <div className="flex items-start justify-between gap-2 sm:gap-3">
                                            <div className="flex items-start gap-2 sm:gap-3 flex-1 min-w-0">
                                                <span className="w-5 h-5 sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-indigo-100 text-indigo-700 font-bold text-xs sm:text-sm flex items-center justify-center shrink-0 mt-0.5">
                                                    {qIdx + 1}
                                                </span>
                                                <h3 className="text-xs sm:text-base md:text-lg font-bold text-gray-900 leading-snug flex-1 min-w-0">
                                                    {q.questionText}
                                                </h3>
                                            </div>

                                            {userSelectedId !== undefined && userSelectedId !== null ? (
                                                isQuestionCorrect ? (
                                                    <span className="px-2 sm:px-3 py-0.5 sm:py-1 bg-green-100 text-green-700 text-[10px] sm:text-xs font-bold rounded-full shrink-0 flex items-center gap-1 mt-0.5">
                                                        <CheckCircle2 size={12} className="sm:w-3.5 sm:h-3.5" /> Correct
                                                    </span>
                                                ) : (
                                                    <span className="px-2 sm:px-3 py-0.5 sm:py-1 bg-red-100 text-red-700 text-[10px] sm:text-xs font-bold rounded-full shrink-0 flex items-center gap-1 mt-0.5">
                                                        <XCircle size={12} className="sm:w-3.5 sm:h-3.5" /> Incorrect
                                                    </span>
                                                )
                                            ) : (
                                                <span className="px-2 sm:px-3 py-0.5 sm:py-1 bg-amber-100 text-amber-700 text-[10px] sm:text-xs font-bold rounded-full shrink-0 mt-0.5">
                                                    Not Answered
                                                </span>
                                            )}
                                        </div>

                                        {q.description && (
                                            <p className="text-gray-500 text-xs sm:text-sm pl-7 sm:pl-10">{q.description}</p>
                                        )}

                                        {q.mediaUrl && (
                                            <div className="pl-7 sm:pl-10 my-2">
                                                {q.mediaType === 'video' ? (
                                                    <video src={q.mediaUrl} controls className="max-w-full max-h-[220px] rounded-xl border" />
                                                ) : (
                                                    <img src={q.mediaUrl} alt="Question Media" className="max-w-full max-h-[220px] object-contain rounded-xl border" />
                                                )}
                                            </div>
                                        )}

                                        {/* Options List */}
                                        <div className="space-y-2 sm:space-y-2.5 pt-1">
                                            {q.options?.map((opt, optIdx) => {
                                                const optIdStr = opt._id ? String(opt._id) : String(optIdx);
                                                const isUserChoice = String(userSelectedId) === optIdStr || String(userSelectedId) === String(optIdx);
                                                const isRightOption = Boolean(opt.isCorrect);

                                                let optionStyle = "border-gray-200 bg-white text-gray-700";
                                                let badge = null;

                                                if (isUserChoice && isRightOption) {
                                                    optionStyle = "border-green-500 bg-green-50/90 text-green-900 font-semibold ring-2 ring-green-500/20";
                                                    badge = (
                                                        <span className="ml-auto px-2 sm:px-2.5 py-0.5 sm:py-1 bg-green-600 text-white text-[10px] sm:text-xs font-bold rounded-md sm:rounded-lg flex items-center gap-1 shrink-0">
                                                            <CheckCircle2 size={11} className="sm:w-3 sm:h-3" />
                                                            <span className="hidden min-[400px]:inline">Your Choice </span>(Correct)
                                                        </span>
                                                    );
                                                } else if (isUserChoice && !isRightOption) {
                                                    optionStyle = "border-red-400 bg-red-50/90 text-red-900 font-semibold ring-2 ring-red-400/20";
                                                    badge = (
                                                        <span className="ml-auto px-2 sm:px-2.5 py-0.5 sm:py-1 bg-red-500 text-white text-[10px] sm:text-xs font-bold rounded-md sm:rounded-lg flex items-center gap-1 shrink-0">
                                                            <XCircle size={11} className="sm:w-3 sm:h-3" />
                                                            <span className="hidden min-[400px]:inline">Your Choice </span>(Incorrect)
                                                        </span>
                                                    );
                                                } else if (isRightOption) {
                                                    optionStyle = "border-emerald-400 bg-emerald-50/70 text-emerald-900 font-semibold";
                                                    badge = (
                                                        <span className="ml-auto px-2 sm:px-2.5 py-0.5 sm:py-1 bg-emerald-600 text-white text-[10px] sm:text-xs font-bold rounded-md sm:rounded-lg flex items-center gap-1 shrink-0">
                                                            <CheckCircle2 size={11} className="sm:w-3 sm:h-3" />
                                                            <span>Correct<span className="hidden min-[400px]:inline"> Option</span></span>
                                                        </span>
                                                    );
                                                }

                                                return (
                                                    <div
                                                        key={opt._id || optIdx}
                                                        className={`w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border flex items-center justify-between gap-2 sm:gap-3 transition-all ${optionStyle}`}
                                                    >
                                                        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                                                            <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full border border-current flex items-center justify-center text-[10px] sm:text-xs font-bold shrink-0">
                                                                {String.fromCharCode(65 + optIdx)}
                                                            </span>
                                                            <span className="text-xs sm:text-sm font-medium break-words leading-snug">{opt.text}</span>
                                                        </div>
                                                        {badge}
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Explanation */}
                                        {q.explanation && (
                                            <div className="mt-2.5 sm:mt-3 p-2.5 sm:p-3.5 bg-blue-50/80 border border-blue-200/60 rounded-xl flex items-start gap-2 sm:gap-2.5 text-blue-900 text-xs md:text-sm">
                                                <HelpCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                                                <div>
                                                    <span className="font-bold block text-blue-950 mb-0.5 text-xs sm:text-sm">Explanation:</span>
                                                    <span className="text-xs sm:text-sm leading-relaxed">{q.explanation}</span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Footer Buttons */}
                        <div className="pt-3 sm:pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-2.5 sm:gap-3 justify-between items-center">
                            <button
                                onClick={() => setShowReview(false)}
                                className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs sm:text-sm rounded-xl transition-colors"
                            >
                                Back to Summary
                            </button>
                            <div className="flex gap-2.5 sm:gap-3 w-full sm:w-auto">
                                <button
                                    disabled={!canRetry}
                                    onClick={() => { setShowReview(false); handleRetry(); }}
                                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 sm:py-3 border-2 border-[#3758EE] text-[#3758EE] font-bold text-xs sm:text-sm rounded-xl hover:bg-blue-50 transition-colors whitespace-nowrap"
                                >
                                    <RotateCcw size={15} />
                                    <span>{canRetry ? 'Retry Quiz' : 'No attempts remaining'}</span>
                                </button>
                                <button
                                    onClick={handleContinue}
                                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 sm:py-3 bg-gradient-to-r from-[#3758EE] to-[#9333EA] text-white font-bold text-xs sm:text-sm rounded-xl hover:opacity-90 transition-opacity shadow-md whitespace-nowrap"
                                >
                                    <span>Continue Course</span>
                                    <ChevronRight size={15} />
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="w-full max-w-[620px] bg-white rounded-2xl md:rounded-[24px] shadow-2xl border border-gray-100/50 p-4 sm:p-8 md:p-12 lg:p-14 text-center my-2 sm:my-4 md:my-0 flex flex-col items-center">
                        <div className="w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20 bg-[#FFF7ED] rounded-full flex items-center justify-center mb-3 sm:mb-4 md:mb-6 animate-bounce shadow-inner">
                            <Trophy className="w-6 h-6 sm:w-8 sm:h-8 md:w-10 md:h-10 text-[#F97316]" />
                        </div>

                        <div className="mb-4 sm:mb-6 md:mb-8 px-2">
                            <h2 className="text-xl sm:text-2xl md:text-[32px] font-bold text-gray-900 mb-1.5 sm:mb-2 leading-tight">
                                {result?.isPassed ? 'Quiz Passed! 🎊' : 'Needs Improvement 📚'}
                            </h2>
                            <p className="text-[#64748B] text-xs sm:text-sm md:text-base px-2">
                                {result?.isPassed ? 'Great effort! Here is your result.' : (quizData?.requirePassingScoreToContinue ? 'Pass this quiz to continue to the next lecture.' : 'Review the material to improve your score.')}
                            </p>
                        </div>

                        <div className="w-full bg-[#F5F7FF] rounded-xl sm:rounded-[20px] md:rounded-[24px] p-4 sm:p-6 md:p-8 mb-4 sm:mb-6 md:mb-8 flex flex-col items-center">
                            <div className="mb-4 sm:mb-6 md:mb-10 text-center">
                                <p className="text-gray-400 text-[10px] sm:text-xs md:text-sm font-medium mb-1 uppercase tracking-wider">Your Score</p>
                                <div className="flex items-baseline justify-center gap-1.5 md:gap-2">
                                    <span className={`text-3xl sm:text-4xl md:text-[48px] font-bold ${result?.isPassed ? 'text-green-500' : 'text-[#3758EE]'}`}>{result?.score}</span>
                                    <span className="text-lg sm:text-xl md:text-[28px] font-medium text-gray-300">/ {result?.totalPossibleScore}</span>
                                </div>
                            </div>

                            <div className="relative w-full flex flex-col items-center">
                                <div className="relative flex items-center justify-center">
                                    <svg className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 transform -rotate-90">
                                        <circle cx="50%" cy="50%" r="45%" stroke="#EEEFF1" strokeWidth="8" fill="transparent" />
                                        <circle
                                            cx="50%" cy="50%" r="45%"
                                            stroke={result?.isPassed ? '#22C55E' : '#3758EE'}
                                            strokeWidth="8"
                                            strokeDasharray={`${(result?.percentage || 0) * 2.83}% 283%`}
                                            fill="transparent"
                                            strokeLinecap="round"
                                            className="transition-all duration-1000 ease-out"
                                        />
                                    </svg>
                                    <span className="absolute text-lg sm:text-xl md:text-[28px] font-bold text-gray-800">
                                        {Math.round(result?.percentage || 0)}%
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Review Quiz Answers Button */}
                        <button
                            onClick={() => setShowReview(true)}
                            className="w-full flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3.5 bg-indigo-50 border-2 border-indigo-200 text-indigo-700 font-bold text-xs sm:text-sm md:text-[15px] rounded-xl hover:bg-indigo-100 transition-all mb-4 sm:mb-6 shadow-sm"
                        >
                            <FileText size={16} />
                            <span>Review Quiz Answers & Attempt</span>
                        </button>

                        {exhausted && !isFullScore && !isAdminView && !location.state?.viewStudent && (
                            <div className="w-full mb-5 rounded-xl border border-slate-200 p-4 text-left">
                                {result?.policy?.pending?<p role="status">Extra attempt requested · Pending review</p>:<>
                                    <label className="block text-sm font-semibold">Reason for an extra attempt
                                    <textarea maxLength={1000} className="block w-full my-3 p-3 rounded-lg border border-slate-300" value={reason} onChange={e=>setReason(e.target.value)} /></label>
                                    <button className="rounded-lg bg-blue-600 px-4 py-2 text-white text-sm disabled:opacity-50" disabled={!reason.trim()||requestPending||submitting} onClick={requestExtra}>Request extra attempt</button>
                                </>}
                            </div>
                        )}
                        {!isFullScore && !exhausted && (
                            <div className="w-full bg-[#F8F9FA] rounded-xl py-2.5 px-3 sm:py-4 sm:px-6 mb-4 sm:mb-8 md:mb-10 text-center border border-gray-100/50">
                                <p className="text-[#64748B] text-xs sm:text-sm leading-relaxed">
                                    You can retry the quiz to improve your score.
                                </p>
                            </div>
                        )}

                        <div className="w-full flex flex-row gap-2.5 sm:gap-4 justify-center">
                            <button
                                disabled={!canRetry}
                                onClick={handleRetry}
                                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 sm:py-3.5 border-2 border-[#3758EE] text-[#3758EE] font-bold text-xs sm:text-sm md:text-[15px] rounded-xl hover:bg-blue-50 transition-colors whitespace-nowrap min-w-0 sm:min-w-[140px]"
                            >
                                <RotateCcw size={16} />
                                <span>{canRetry ? 'Retry Quiz' : 'No attempts remaining'}</span>
                            </button>
                            <button
                                onClick={handleContinue}
                                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 sm:py-3.5 bg-gradient-to-r from-[#3758EE] to-[#9333EA] text-white font-bold text-xs sm:text-sm md:text-[15px] rounded-xl hover:opacity-90 transition-opacity shadow-md whitespace-nowrap min-w-0"
                            >
                                <span>Continue Course</span>
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </main>

            {/* Custom Cancel Quiz Modal */}
            {showCancelModal && (
                <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 font-sans">
                    <div
                        className="bg-white rounded-2xl sm:rounded-[24px] w-full max-w-[400px] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-4 sm:p-6 text-left">
                            <div className="flex justify-between items-start mb-3 sm:mb-4">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                                    <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6 text-red-600" />
                                </div>
                                <button
                                    onClick={() => setShowCancelModal(false)}
                                    className="p-1.5 sm:p-2 hover:bg-gray-100 rounded-full transition-colors"
                                >
                                    <X className="w-5 h-5 text-gray-400" />
                                </button>
                            </div>

                            <h2 className="text-lg sm:text-[20px] font-bold text-[#0f172a] mb-1.5 sm:mb-2">
                                Cancel Quiz?
                            </h2>
                            <p className="text-xs sm:text-[14px] text-gray-500 mb-4 sm:mb-6">
                                Are you sure you want to cancel the quiz? Your current progress will not be saved.
                            </p>

                            <div className="flex gap-2.5 sm:gap-3 justify-end">
                                <button
                                    type="button"
                                    onClick={confirmCancel}
                                    className="px-3.5 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-[14px] font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors"
                                >
                                    Confirm / Leave
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowCancelModal(false)}
                                    className="px-3.5 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-[14px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors"
                                >
                                    Cancel / Stay
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <style dangerouslySetInnerHTML={{
                __html: `
                @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap');
                .font-sans { font-family: 'Roboto', sans-serif; }
                @keyframes bounce { 0%, 100% { transform: translateY(-5%); animation-timing-function: cubic-bezier(0.8,0,1,1); } 50% { transform: none; animation-timing-function: cubic-bezier(0,0,0.2,1); } }
                .animate-bounce { animation: bounce 1s infinite; }
            `}} />
        </div>
    );
};

export default QuizTakePage;

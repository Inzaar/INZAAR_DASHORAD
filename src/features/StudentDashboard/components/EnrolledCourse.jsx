import CourseCard from '@/components/shared/CourseCard'
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import GradiantButton from '@/components/ui/buttons/GradiantButton';

function EnrolledCourse({ userCourses = [], loading }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <div className="w-full flex flex-col">
            <div 
                className={`flex gap-3 sm:gap-4 xl:gap-5 pb-3 overflow-x-auto custom-scrollbar-courses ${
                    !loading && userCourses?.length === 1
                        ? 'justify-center items-center' 
                        : 'justify-start'
                }`} 
            >
                {loading ? (
                    <>
                        {[1, 2, 3].map((item) => (
                            <div 
                                key={item}
                                className="w-[210px] min-[380px]:w-[235px] sm:w-[265px] xl:w-[290px] h-[215px] sm:h-[245px] bg-white rounded-[10px] border border-gray-200/80 p-[10px] flex flex-col gap-[8px] sm:gap-[10px] shadow-sm animate-pulse shrink-0"
                            >
                                {/* Image Skeleton */}
                                <div className="w-full min-h-[110px] sm:min-h-[140px] flex-1 rounded-[6px] bg-gray-200"></div>

                                {/* Content Skeleton */}
                                <div className="flex flex-col gap-2 min-w-0 w-full overflow-hidden">
                                    <div className="h-4 sm:h-5 bg-gray-200 rounded w-3/4"></div>

                                    {/* Progress Section Skeleton */}
                                    <div className="flex flex-col gap-1.5 mt-1">
                                        <div className="flex justify-end">
                                            <div className="h-3.5 sm:h-4 bg-gray-200 rounded w-20"></div>
                                        </div>
                                        <div className="w-full h-1.5 sm:h-2 bg-gray-200 rounded-full"></div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </>
                ) : userCourses?.length === 0 ? (
                    <div className="w-full min-h-[180px] flex flex-col items-center justify-center gap-3 py-6 px-4 text-center">
                        <div className="w-12 h-12 rounded-full bg-indigo-50 text-[#3758EE] flex items-center justify-center">
                            <BookOpen size={24} />
                        </div>
                        <p className="text-gray-600 text-sm sm:text-base font-medium max-w-md">
                            {t('no_any_course_enrolled_yet', 'No courses yet — explore courses to get started!')}
                        </p>
                        <GradiantButton
                            type="button"
                            onClick={() => navigate('/courses')}
                            className="px-6 py-2.5 text-sm font-medium rounded-lg shadow-md"
                        >
                            {t('explore_courses', 'Explore Courses')}
                        </GradiantButton>
                    </div>
                ) : (
                    userCourses?.map((course) => (
                        <CourseCard 
                            key={course._id || course.courseId || course.id} 
                            id={course._id || course.courseId || course.id} 
                            enrollmentId={course.enrollmentId} 
                            title={course.title} 
                            completed={course.completedLecturesCount} 
                            total={course.totalLectures} 
                            className="w-[210px] min-[380px]:w-[235px] sm:w-[265px] xl:w-[290px] min-w-[210px] min-[380px]:min-w-[235px] sm:min-w-[265px] xl:min-w-[290px] shadow-sm shrink-0" 
                            image={course.thumbnail} 
                            batchStartDate={course.batchStartDate} 
                        />
                    ))
                )}
            </div>
            <style dangerouslySetInnerHTML={{
                __html: `
                .custom-scrollbar-courses {
                    scrollbar-width: thin;
                    scrollbar-color: #A892FF #F1F5F9;
                }
                .custom-scrollbar-courses::-webkit-scrollbar {
                    height: 8px;
                }
                .custom-scrollbar-courses::-webkit-scrollbar-track {
                    background: #F1F5F9;
                    border-radius: 9999px;
                }
                .custom-scrollbar-courses::-webkit-scrollbar-thumb {
                    background: #A892FF;
                    border-radius: 9999px;
                }
                .custom-scrollbar-courses::-webkit-scrollbar-thumb:hover {
                    background: #9074FC;
                }
            `}} />
        </div>
    )
}

export default EnrolledCourse

import { useEffect, useState } from 'react'; // Added useEffect
import { X, ChevronDown, ChevronUp, Download } from 'lucide-react';
import Sideabrbbutton from '../ui/buttons/Sideabrbbutton';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next'; // Added useLocation
import { useAuth } from '@/context/AuthContext';
import { useNotification } from '@/context/NotificationContext';
import { logout as apiLogout } from '@/api/auth';
import LogoutModal from '@/components/shared/LogoutModal';
import {NOTIFICATIONS_PATH} from '@/lib/notificationNavigation';

function Sidebar({ className, onClose }) {
  const navigate = useNavigate();
  const location = useLocation(); // Gets the current URL (e.g., /profile)
  const [isReportsExpanded, setIsReportsExpanded] = useState(false);
  const [isStudentsExpanded, setIsStudentsExpanded] = useState(false);
  const [isModeratorsExpanded, setIsModeratorsExpanded] = useState(false);
  const [isBatchesExpanded, setIsBatchesExpanded] = useState(false);
  const { user, logout: contextLogout } = useAuth();
  const { unreadCount } = useNotification();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const { t } = useTranslation();

  const tKey = (str) => {
    const map = {
      'Dashboard': 'dashboard',
      'Calendar': 'calendar',
      'Notification': 'notification',
      'Moderators': 'moderators',
      'Management': 'management',
      'Batches': 'batches',
      'All Batches': 'all_batches',
      'Running Batches': 'running_batches',
      'Completed Batches': 'completed_batches',
      'Student Profiles': 'student_profiles',
      'Courses Management': 'courses_management',
      'Reports & Logs': 'reports_logs',
      'My Courses': 'my_courses',
      'Certificates': 'certificates',
      'Profile': 'profile',
      'Notifications': 'notifications',
      'Help Center': 'help_center',
      'All Moderators': 'all_moderators',
      'Male Moderators': 'male_moderators',
      'Female Moderators': 'female_moderators',
      'All Students': 'all_students',
      'Male Students': 'male_students',
      'Female Students': 'female_students',
      'Student Reports': 'student_reports',
      'Moderator Reports': 'moderator_reports',
      'Course Reports': 'course_reports',
      'My Batches': 'my_batches',
      'Volunteers': 'volunteers',
      'Logout': 'logout',
    };
    return map[str] || str;
  };

  // Define menu items based on role
  const adminItems = ['Dashboard', 'Calendar', 'Notifications', 'Moderators', 'Instructors', 'Management', 'Batches', 'Student Profiles', 'Volunteers', 'Courses Management', 'Reports & Logs'];
  const studentItems = ['Dashboard', 'My Courses', 'Certificates', 'Profile', 'Notifications', 'Help Center'];

  // Determine which items to show based on the active path/context, not strictly user role
  const isAdminRoute = (location.pathname === NOTIFICATIONS_PATH && ['admin','moderator','management'].includes(user?.role)) || location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/reports') ||
    location.pathname.startsWith('/moderator-reports') ||
    location.pathname.startsWith('/course-reports') ||
    location.pathname.startsWith('/admin-management') ||
    location.pathname.startsWith('/management-dashboard') ||
    location.pathname.startsWith('/export-student-reports') ||
    location.pathname.startsWith('/export-moderator-reports') ||
    location.pathname.startsWith('/export-course-reports') ||
    location.pathname.startsWith('/student-profiles') ||
    location.pathname.startsWith('/moderator-details') ||
    location.pathname.startsWith('/instructor-details') ||
    location.pathname.startsWith('/management-details') ||
    location.pathname.startsWith('/admin-batches') ||
    location.pathname.startsWith('/registered-users') ||
    location.pathname.startsWith('/registered-courses') ||
    location.pathname.startsWith('/admin-volunteers');

  // ONLY FULL ADMIN gets the adminItems main list. Moderators keep the student list.
  let menuItems = (isAdminRoute && user?.role === 'admin') ? adminItems : studentItems;

  // Customization for moderators
  if (user?.role === 'moderator') {
    menuItems = ['Dashboard', 'Certificates', 'Help Center'];
  }

  // Customization for management
  if (user?.role === 'management') {
    menuItems = [];
  }

  let moderatorFeatures = [];

  // Display moderator/management features seamlessly
  if (user?.role === 'moderator' || user?.role === 'management') {
    if (user?.assignedFeatures?.length > 0) {
      moderatorFeatures = user.assignedFeatures.filter(feature => !studentItems.includes(feature) && !['Reports & Logs','Notification','Notifications'].includes(feature));
      if(user.role==='management' && user.assignedFeatures.some(f=>['Notification','Notifications'].includes(f)))moderatorFeatures.push('Notifications');

      moderatorFeatures.sort((a, b) => {
        if (a === 'Student Profiles') return -1;
        if (b === 'Student Profiles') return 1;
        return 0;
      });
    }

    if (user?.role === 'management') {
      moderatorFeatures.unshift('Dashboard');
    }

    if (user?.role === 'moderator') {
      moderatorFeatures.push('Notifications');
      const spIndex = moderatorFeatures.indexOf('Student Profiles');
      if (spIndex !== -1) {
        moderatorFeatures.splice(spIndex + 1, 0, 'My Batches');
      } else {
        moderatorFeatures.unshift('My Batches');
      }
    }
  }

  // Map your URL paths to the Display Names
  const pathToName = {
    // Student Paths
    '/dashboard': user?.role === 'moderator' ? 'Student Dashboard' : 'Dashboard',
    '/enrolled-courses': 'My Courses',
    '/courses': 'My Courses',
    '/course-view': "My Courses",
    '/notifications': 'Notifications',
    '/certificates': 'Certificates',
    '/profile': 'Profile',
    '/help-center': 'Help Center',

    // Admin Paths
    '/admin-dashboard': 'Dashboard',
    '/admin-calendar': 'Calendar',
    '/admin-notifications': 'Notifications',
    '/admin-moderators': 'All Moderators',
    '/admin-moderators/all': 'All Moderators',
    '/admin-moderators/male': 'Male Moderators',
    '/admin-moderators/female': 'Female Moderators',
    '/admin-instructors': 'Instructors',
    '/instructor-details': 'Instructors',
    '/admin-management': 'Management',
    '/management-details': 'Management',
    '/moderator-details': 'Moderators',
    '/management-dashboard': 'Dashboard',
    '/admin-batches': 'Batches',
    '/admin-batches/all': 'All Batches',
    '/admin-batches/running': 'Running Batches',
    '/admin-batches/completed': 'Completed Batches',
    '/admin-batches/details': 'Batches',
    '/my-batches': 'My Batches',
    '/my-batches/all': 'My Batches',
    '/my-batches/running': 'My Batches',
    '/my-batches/completed': 'My Batches',
    '/my-batches/details': 'My Batches',
    '/student-profiles': 'Student Profiles',
    '/student-profiles/all': 'All Students',
    '/student-profiles/male': 'Male Students',
    '/student-profiles/female': 'Female Students',
    '/admin-courses': 'Courses Management',
    '/reports': 'Student Reports',
    '/moderator-reports': 'Moderator Reports',
    '/course-reports': 'Course Reports',
    '/export-student-reports': 'Export Student Reports',
    '/export-moderator-reports': 'Export Moderator Reports',
    '/export-course-reports': 'Export Course Reports',

    '/admin/student-details': 'Student Profiles',
    '/admin/moderator-details': 'Moderators',
    '/admin/profile': 'Dashboard',
    '/admin/course-details': 'Courses Management',
    '/admin-course-view': 'Courses Management',
    '/admin-course-play': 'Courses Management',
    '/admin-course-add': 'Courses Management',
    '/admin-add-course': 'Courses Management',
    '/registered-users': 'Student Profiles',
    '/registered-courses': 'Courses Management',
    '/admin-volunteers': 'Volunteers',

    // Auth
    '/logout': 'Logout'
  };

  let activeItem = 'Dashboard';
  let currentName = pathToName[location.pathname];
  if (!currentName) {
    const matchedKey = Object.keys(pathToName).find(key =>
      location.pathname.startsWith(key) && key !== '/'
    );
    if (matchedKey) {
      currentName = pathToName[matchedKey];
    }
  }

  if (currentName) {
    activeItem = currentName;
  }

  useEffect(() => {
    let currentName = pathToName[location.pathname];
    if (!currentName) {
      const matchedKey = Object.keys(pathToName).find(key =>
        location.pathname.startsWith(key) && key !== '/'
      );
      if (matchedKey) {
        currentName = pathToName[matchedKey];
      }
    }

    if (currentName) {
      if (['Student Reports', 'Moderator Reports', 'Course Reports', 'Export Student Reports', 'Export Moderator Reports', 'Export Course Reports'].includes(currentName) || currentName === 'Reports & Logs') {
        setIsReportsExpanded(true);
      }
      if (['All Students', 'Male Students', 'Female Students'].includes(currentName) || currentName === 'Student Profiles') {
        setIsStudentsExpanded(true);
      }
      if (['All Moderators', 'Male Moderators', 'Female Moderators'].includes(currentName) || currentName === 'Moderators') {
        setIsModeratorsExpanded(true);
      }
      if (['All Batches', 'Running Batches', 'Completed Batches'].includes(currentName) || currentName === 'Batches') {
        setIsBatchesExpanded(true);
      }
    }
  }, [location.pathname]);

  const logout = async () => {
    try {
      console.log("Logout function called");
      await apiLogout();
    } catch (error) {
      console.error("Logout API failed:", error);
    } finally {
      contextLogout('/');
    }
  };

  const handleItemClick = (itemName) => {
    if(['Notification','Notifications'].includes(itemName)){
      navigate(NOTIFICATIONS_PATH);
      if(onClose)onClose();
      return;
    }
    if (itemName === 'Reports & Logs') {
      setIsReportsExpanded(!isReportsExpanded);
      return;
    }
    if (itemName === 'Student Profiles') {
      if (user?.role === 'moderator') {
        navigate('/student-profiles');
        if (onClose) onClose();
        return;
      }
      setIsStudentsExpanded(!isStudentsExpanded);
      return;
    }

    if (itemName === 'Moderators') {
      setIsModeratorsExpanded(!isModeratorsExpanded);
      if (!location.pathname.startsWith('/admin-moderators')) {
        navigate('/admin-moderators/all');
        if (onClose) onClose();
      }
      return;
    }

    if (itemName === 'Instructors') {
      navigate('/admin-instructors');
      if (onClose) onClose();
      return;
    }

    if (itemName === 'Management') {
      navigate('/admin-management');
      if (onClose) onClose();
      return;
    }

    if (itemName === 'Volunteers') {
      navigate('/admin-volunteers');
      if (onClose) onClose();
      return;
    }

    if (itemName === 'Batches') {
      setIsBatchesExpanded(!isBatchesExpanded);
      return;
    }

    if (itemName === 'My Batches') {
      navigate('/my-batches');
      if (onClose) onClose();
      return;
    }

    if (itemName === 'Logout') {
      setIsLogoutModalOpen(true);
      return;
    }

    if (itemName === 'Dashboard' || itemName === 'Student Dashboard') {
      if (user?.role === 'admin') {
        navigate('/admin-dashboard');
      } else if (user?.role === 'management') {
        navigate('/management-dashboard');
      } else {
        navigate('/dashboard');
      }
      if (onClose) onClose();
      return;
    }

    if (itemName === 'Courses Management' || itemName === 'Courses') {
      if (user?.role === 'admin' || user?.role === 'moderator') {
        navigate('/admin-courses');
        if (onClose) onClose();
        return;
      }
    }

    if (['Student Reports', 'Moderator Reports', 'Course Reports', 'Export Student Reports', 'Export Moderator Reports', 'Export Course Reports'].includes(itemName)) {
      // It handles the sub-items for reports
      const subRoutes = {
        'Student Reports': '/reports',
        'Moderator Reports': '/moderator-reports',
        'Course Reports': '/course-reports',
        'Export Student Reports': '/export-student-reports',
        'Export Moderator Reports': '/export-moderator-reports',
        'Export Course Reports': '/export-course-reports'
      };
      navigate(subRoutes[itemName]);
      if (onClose) onClose();
      return;
    }

    if (['All Students', 'Male Students', 'Female Students'].includes(itemName)) {
      const subRoutes = {
        'All Students': '/student-profiles/all',
        'Male Students': '/student-profiles/male',
        'Female Students': '/student-profiles/female'
      };
      navigate(subRoutes[itemName]);
      if (onClose) onClose();
      return;
    }

    if (['All Moderators', 'Male Moderators', 'Female Moderators'].includes(itemName)) {
      const subRoutes = {
        'All Moderators': '/admin-moderators/all',
        'Male Moderators': '/admin-moderators/male',
        'Female Moderators': '/admin-moderators/female'
      };
      navigate(subRoutes[itemName]);
      if (onClose) onClose();
      return;
    }

    if (['All Batches', 'Running Batches', 'Completed Batches'].includes(itemName)) {
      const subRoutes = {
        'All Batches': '/admin-batches/all',
        'Running Batches': '/admin-batches/running',
        'Completed Batches': '/admin-batches/completed'
      };
      navigate(subRoutes[itemName]);
      if (onClose) onClose();
      return;
    }

    const path = Object.keys(pathToName).find(key => pathToName[key] === itemName);
    if (path) {
      navigate(path);
    }

    if (onClose) onClose();
  };

  const renderMenuItem = (item) => {
    if (item === 'Reports & Logs') {
      const isAnyReportActive = ['Student Reports', 'Moderator Reports', 'Course Reports', 'Export Student Reports', 'Export Moderator Reports', 'Export Course Reports'].includes(activeItem);
      return (
        <div key={item} className="w-full flex flex-col gap-1">
          <Sideabrbbutton
            isActive={isAnyReportActive}
            onClick={(e) => {
              e.preventDefault();
              handleItemClick(item);
            }}
          >
            <div className="flex items-center justify-between w-full pr-2">
              <span>{t(tKey(item), item)}</span>
              {isReportsExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </div>
          </Sideabrbbutton>
          {isReportsExpanded && (
            <div className="flex flex-col gap-1 transition-all pl-2">
              {(user?.role === 'admin' || user?.assignedFeatures?.includes('Student Reports')) && (
                <>
                  <button
                    onClick={() => handleItemClick('Student Reports')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      activeItem === 'Student Reports'
                        ? 'bg-[#265CEB]/10 text-[#265CEB] font-semibold'
                        : 'text-[#6A6F78] hover:text-[#265CEB] hover:bg-gray-50 font-medium'
                    }`}
                  >
                    <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${activeItem === 'Student Reports' ? 'bg-[#265CEB] scale-125' : 'bg-[#6A6F78]'}`}></span>
                    <span className="truncate whitespace-nowrap text-left">{t('student_reports', 'Student Reports')}</span>
                  </button>
                  <button
                    onClick={() => handleItemClick('Export Student Reports')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      activeItem === 'Export Student Reports'
                        ? 'bg-[#265CEB]/10 text-[#265CEB] font-semibold'
                        : 'text-[#4B4F56] hover:text-[#265CEB] hover:bg-gray-50 font-medium'
                    }`}
                  >
                    <Download size={14} className="shrink-0" />
                    <span className="truncate whitespace-nowrap text-left">{t('student_reports', 'Student Reports')}</span>
                  </button>
                </>
              )}
              {(user?.role === 'admin' || user?.assignedFeatures?.includes('Moderator Reports')) && (
                <>
                  <button
                    onClick={() => handleItemClick('Moderator Reports')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      activeItem === 'Moderator Reports'
                        ? 'bg-[#3758EE]/10 text-[#3758EE] font-semibold'
                        : 'text-[#6A6F78] hover:text-[#3758EE] hover:bg-blue-50/50 font-medium'
                    }`}
                  >
                    <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${activeItem === 'Moderator Reports' ? 'bg-[#3758EE] scale-125' : 'bg-[#3758EE]'}`}></span>
                    <span className="truncate whitespace-nowrap text-left">{t('moderator_reports', 'Moderator Reports')}</span>
                  </button>
                  <button
                    onClick={() => handleItemClick('Export Moderator Reports')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      activeItem === 'Export Moderator Reports'
                        ? 'bg-[#3758EE]/10 text-[#3758EE] font-semibold'
                        : 'text-[#2540B3] hover:text-[#3758EE] hover:bg-blue-50/50 font-medium'
                    }`}
                  >
                    <Download size={14} className="shrink-0" />
                    <span className="truncate whitespace-nowrap text-left">{t('moderator_reports', 'Moderator Reports')}</span>
                  </button>
                </>
              )}
              {(user?.role === 'admin' || user?.assignedFeatures?.includes('Course Reports')) && (
                <>
                  <button
                    onClick={() => handleItemClick('Course Reports')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      activeItem === 'Course Reports'
                        ? 'bg-[#A269FF]/10 text-[#A269FF] font-semibold'
                        : 'text-[#6A6F78] hover:text-[#A269FF] hover:bg-purple-50/50 font-medium'
                    }`}
                  >
                    <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${activeItem === 'Course Reports' ? 'bg-[#A269FF] scale-125' : 'bg-[#A269FF]'}`}></span>
                    <span className="truncate whitespace-nowrap text-left">{t('course_reports', 'Course Reports')}</span>
                  </button>
                  <button
                    onClick={() => handleItemClick('Export Course Reports')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      activeItem === 'Export Course Reports'
                        ? 'bg-[#A269FF]/10 text-[#A269FF] font-semibold'
                        : 'text-[#6A26C7] hover:text-[#A269FF] hover:bg-purple-50/50 font-medium'
                    }`}
                  >
                    <Download size={14} className="shrink-0" />
                    <span className="truncate whitespace-nowrap text-left">{t('course_reports', 'Course Reports')}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      );
    }

    if (item === 'Moderators') {
      const isAnyModeratorActive = ['All Moderators', 'Male Moderators', 'Female Moderators', 'Moderators'].includes(activeItem) || location.pathname.startsWith('/admin-moderators');
      const isAllActive = activeItem === 'All Moderators' || (!['Male Moderators', 'Female Moderators'].includes(activeItem) && location.pathname.startsWith('/admin-moderators'));
      const isMaleActive = activeItem === 'Male Moderators';
      const isFemaleActive = activeItem === 'Female Moderators';

      return (
        <div key={item} className="w-full flex flex-col gap-1">
          <Sideabrbbutton
            isActive={isAnyModeratorActive}
            onClick={(e) => {
              e.preventDefault();
              handleItemClick(item);
            }}
          >
            <div className="flex items-center justify-between w-full pr-2">
              <span>{t(tKey(item), item)}</span>
              {isModeratorsExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </div>
          </Sideabrbbutton>
          {isModeratorsExpanded && (
            <div className="flex flex-col gap-1 transition-all pl-2">
              <button
                onClick={() => handleItemClick('All Moderators')}
                className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                  isAllActive
                    ? 'bg-[#265CEB]/10 text-[#265CEB] font-semibold'
                    : 'text-[#6A6F78] hover:text-[#265CEB] hover:bg-gray-50 font-medium'
                }`}
              >
                <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isAllActive ? 'bg-[#265CEB] scale-125' : 'bg-[#6A6F78]'}`}></span>
                {t('all_moderators', 'All Moderators')}
              </button>
              <button
                onClick={() => handleItemClick('Male Moderators')}
                className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                  isMaleActive
                    ? 'bg-[#3758EE]/10 text-[#3758EE] font-semibold'
                    : 'text-[#6A6F78] hover:text-[#3758EE] hover:bg-blue-50/50 font-medium'
                }`}
              >
                <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isMaleActive ? 'bg-[#3758EE] scale-125' : 'bg-[#3758EE]'}`}></span>
                {t('male_moderators', 'Male Moderators')}
              </button>
              <button
                onClick={() => handleItemClick('Female Moderators')}
                className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                  isFemaleActive
                    ? 'bg-[#A269FF]/10 text-[#A269FF] font-semibold'
                    : 'text-[#6A6F78] hover:text-[#A269FF] hover:bg-purple-50/50 font-medium'
                }`}
              >
                <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isFemaleActive ? 'bg-[#A269FF] scale-125' : 'bg-[#A269FF]'}`}></span>
                {t('female_moderators', 'Female Moderators')}
              </button>
            </div>
          )}
        </div>
      );
    }

    if (item === 'Batches') {
      const isAnyBatchActive = ['All Batches', 'Running Batches', 'Completed Batches', 'Batches'].includes(activeItem);
      const isAllActive = activeItem === 'All Batches';
      const isRunningActive = activeItem === 'Running Batches';
      const isCompletedActive = activeItem === 'Completed Batches';

      return (
        <div key={item} className="w-full flex flex-col gap-1">
          <Sideabrbbutton
            isActive={isAnyBatchActive}
            onClick={(e) => {
              e.preventDefault();
              handleItemClick(item);
            }}
          >
            <div className="flex items-center justify-between w-full pr-2">
              <span>{t(tKey(item), item)}</span>
              {isBatchesExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </div>
          </Sideabrbbutton>
          {isBatchesExpanded && (
            <div className="flex flex-col gap-1 transition-all pl-2">
              <button
                onClick={() => handleItemClick('All Batches')}
                className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                  isAllActive
                    ? 'bg-[#265CEB]/10 text-[#265CEB] font-semibold'
                    : 'text-[#6A6F78] hover:text-[#265CEB] hover:bg-gray-50 font-medium'
                }`}
              >
                <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isAllActive ? 'bg-[#265CEB] scale-125' : 'bg-[#6A6F78]'}`}></span>
                {t('all_batches', 'All Batches')}
              </button>
              <button
                onClick={() => handleItemClick('Running Batches')}
                className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                  isRunningActive
                    ? 'bg-[#3758EE]/10 text-[#3758EE] font-semibold'
                    : 'text-[#6A6F78] hover:text-[#3758EE] hover:bg-blue-50/50 font-medium'
                }`}
              >
                <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isRunningActive ? 'bg-[#3758EE] scale-125' : 'bg-[#3758EE]'}`}></span>
                {t('running_batches', 'Running Batches')}
              </button>
              <button
                onClick={() => handleItemClick('Completed Batches')}
                className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                  isCompletedActive
                    ? 'bg-[#10B981]/10 text-[#10B981] font-semibold'
                    : 'text-[#6A6F78] hover:text-[#10B981] hover:bg-emerald-50/50 font-medium'
                }`}
              >
                <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isCompletedActive ? 'bg-[#10B981] scale-125' : 'bg-[#10B981]'}`}></span>
                {t('completed_batches', 'Completed Batches')}
              </button>
            </div>
          )}
        </div>
      );
    }

    if (item === 'Student Profiles') {
      if (user?.role === 'moderator') {
        const isAnyStudentActive = ['All Students', 'Male Students', 'Female Students', 'Student Profiles'].includes(activeItem);
        return (
          <Sideabrbbutton
            key={item}
            isActive={isAnyStudentActive}
            onClick={(e) => {
              e.preventDefault();
              handleItemClick('Student Profiles');
            }}
          >
            {t('student_profiles', 'Student Profiles')}
          </Sideabrbbutton>
        );
      }

      const isAnyStudentActive = ['All Students', 'Male Students', 'Female Students', 'Student Profiles'].includes(activeItem);
      const isAllStudentsActive = activeItem === 'All Students';
      const isMaleStudentsActive = activeItem === 'Male Students';
      const isFemaleStudentsActive = activeItem === 'Female Students';

      return (
        <div key={item} className="w-full flex flex-col gap-1">
          <Sideabrbbutton
            isActive={isAnyStudentActive}
            onClick={(e) => {
              e.preventDefault();
              handleItemClick(item);
            }}
          >
            <div className="flex items-center justify-between w-full pr-2">
              <span>{t(tKey(item), item)}</span>
              {isStudentsExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </div>
          </Sideabrbbutton>
          {isStudentsExpanded && (
            <div className="flex flex-col gap-1 transition-all pl-2">
              {user?.role === 'admin' && (
                <>
                  <button
                    onClick={() => handleItemClick('All Students')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      isAllStudentsActive
                        ? 'bg-[#265CEB]/10 text-[#265CEB] font-semibold'
                        : 'text-[#6A6F78] hover:text-[#265CEB] hover:bg-gray-50 font-medium'
                    }`}
                  >
                    <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isAllStudentsActive ? 'bg-[#265CEB] scale-125' : 'bg-[#6A6F78]'}`}></span>
                    {t('all_students', 'All Students')}
                  </button>
                  <button
                    onClick={() => handleItemClick('Male Students')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      isMaleStudentsActive
                        ? 'bg-[#3758EE]/10 text-[#3758EE] font-semibold'
                        : 'text-[#6A6F78] hover:text-[#3758EE] hover:bg-blue-50/50 font-medium'
                    }`}
                  >
                    <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isMaleStudentsActive ? 'bg-[#3758EE] scale-125' : 'bg-[#3758EE]'}`}></span>
                    {t('male_students', 'Male Students')}
                  </button>
                  <button
                    onClick={() => handleItemClick('Female Students')}
                    className={`w-full flex items-center gap-2 justify-start text-left px-4 py-2 text-[14px] rounded-lg cursor-pointer transition-all ${
                      isFemaleStudentsActive
                        ? 'bg-[#A269FF]/10 text-[#A269FF] font-semibold'
                        : 'text-[#6A6F78] hover:text-[#A269FF] hover:bg-purple-50/50 font-medium'
                    }`}
                  >
                    <span className={`w-[8px] h-[8px] rounded-full shrink-0 transition-all ${isFemaleStudentsActive ? 'bg-[#A269FF] scale-125' : 'bg-[#A269FF]'}`}></span>
                    {t('female_students', 'Female Students')}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      );
    }
    return (
      <Sideabrbbutton
        key={item}
        isActive={activeItem === item}
        to={item === 'Notifications' ? NOTIFICATIONS_PATH : undefined}
        onClick={() => item === 'Notifications' ? onClose?.() : handleItemClick(item)}
      >
        <div className="flex items-center justify-between w-full">
          <span>{t(tKey(item), item)}</span>
          {(item === 'Notification' || item === 'Notifications') && unreadCount > 0 && (
            <span className="bg-gradient-to-br from-[#FF4D4D] to-[#FF0000] text-white text-[10px] font-black min-w-[22px] h-[22px] px-1 flex items-center justify-center rounded-full shadow-sm ml-2">
              {unreadCount}
            </span>
          )}
        </div>
      </Sideabrbbutton>
    );
  };

  return (
    <div className={`w-[260px] bg-white border-r-[3px] lg:border-[3px] border-[#6984E6] flex flex-col z-40 lg:rounded shadow-sm h-screen lg:h-[calc(100vh-120px)] overflow-hidden ${className}`}>
      {/* Header */}
      <div className='w-full flex items-center justify-between px-4 pt-6 mb-6 h-[44px] shrink-0'>
        <div className='text-[#6A6F78] text-[14px] ml-3 font-medium pr-2 pb-1'>{t('welcome_user', 'Welcome, ')} {t(user?.firstname || user?.name || "User")}</div>
        <button onClick={onClose} className="lg:hidden p-1 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className='w-full px-4 flex-1 overflow-y-auto overflow-x-hidden custom-sidebar-scrollbar min-h-0 pr-1 pb-4 flex flex-col gap-2 text-[14px] text-[#6A6F78] font-[500] max-h-[65vh] lg:max-h-[70vh]'>
        {user?.role === 'moderator' || user?.role === 'management' ? (
          <>
            {moderatorFeatures.length > 0 && (
              <div className={`w-full flex flex-col items-stretch gap-2 ${menuItems.length > 0 ? 'mb-4 pb-4 border-b border-gray-100' : ''}`}>
                <div className='uppercase text-[10px] font-bold text-[#A0AEC0] tracking-wider mb-1 pl-5'>
                  {user?.role === 'management' ? t('management_features', 'Management Features') : t('moderator_features', 'Moderator Features')}
                </div>
                {moderatorFeatures.map(renderMenuItem)}
              </div>
            )}
            {menuItems.length > 0 && (
              <div className='w-full flex flex-col items-stretch gap-2'>
                <div className='uppercase text-[10px] font-bold text-[#A0AEC0] tracking-wider mb-1 pl-5 mt-2'>{t('student_features', 'Student Features')}</div>
                {menuItems.map(renderMenuItem)}
              </div>
            )}
          </>
        ) : (
          <>
            <div className='w-full flex flex-col items-stretch gap-2'>
              {menuItems.map(renderMenuItem)}
            </div>
            {moderatorFeatures.length > 0 && (
              <div className='w-full flex flex-col items-stretch gap-2 mt-4 pt-4 border-t border-gray-100'>
                <div className='uppercase text-[10px] font-bold text-[#A0AEC0] tracking-wider mb-1 pl-5'>{t('moderator_features', 'Moderator Features')}</div>
                {moderatorFeatures.map(renderMenuItem)}
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer (Logout) fixed to bottom */}
      <div className='w-full px-4 flex flex-col items-stretch gap-2 text-[14px] text-[#6A6F78] font-[500] border-t border-gray-100 pt-2 shrink-0 pb-10'>
        <Sideabrbbutton
          isActive={activeItem === 'Logout'}
          onClick={() => handleItemClick('Logout')}
        >
          {t('logout', 'Logout')}
        </Sideabrbbutton>
      </div>


      <LogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={logout}
      />
      <style dangerouslySetInnerHTML={{
        __html: `
          .custom-sidebar-scrollbar {
            -ms-overflow-style: none;  /* IE and Edge */
            scrollbar-width: none;  /* Firefox */
          }
          .custom-sidebar-scrollbar::-webkit-scrollbar {
            display: none; /* Chrome, Safari and Opera */
          }
        `
      }} />
    </div>
  );
}

export default Sidebar;
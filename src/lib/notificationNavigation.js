export const NOTIFICATIONS_PATH = '/notifications';
export function notificationTarget(link, user) {
  if (!link) return null;
  const url = new URL(link, 'https://inzaar.local');
  if (url.origin !== 'https://inzaar.local') return link;
  if (url.pathname === '/admin-course-play' && url.searchParams.get('userId') && url.searchParams.get('lectureId')) {
    url.pathname = '/admin/student-details/' + url.searchParams.get('userId');
    url.searchParams.set('courseId', url.searchParams.get('id') || '');
    url.searchParams.delete('id');
    url.searchParams.delete('userId');
  }
  if (url.pathname.startsWith('/admin/student-details/') && url.searchParams.get('courseId') && url.searchParams.get('lectureId')) {
    url.searchParams.set('tab', 'Courses');
    url.searchParams.set('openChat', '1');
  }
  if (url.pathname === '/admin-notifications') url.pathname = '/notifications';
  if (user?.role === 'admin') {
    if (url.pathname === '/dashboard') url.pathname = '/admin-calendar';
    if (url.pathname === '/courses') url.pathname = '/admin-courses';
  }
  return url.pathname + url.search + url.hash;
}

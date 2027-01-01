export function lastLoginDate(value) {
    if (value == null || value === '') return null;
    // Older APIs returned DD-Mon-YYYY; parse it without browser-specific date rules.
    const legacy = typeof value === 'string' && value.match(/^(\d{2})-([A-Za-z]{3})-(\d{4})$/);
    const month = legacy ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(legacy[2]) : -1;
    const date = legacy && month >= 0 ? new Date(+legacy[3], month, +legacy[1]) : new Date(value);
    return Number.isFinite(+date) ? date : null;
}

export function formatLastLogin(value, now = Date.now()) {
    const date = lastLoginDate(value);
    if (!date) return 'Not recorded';
    const age = Math.max(0, now - date.getTime());
    if (age < 60000) return 'Just now';
    if (age < 3600000) {
        const minutes = Math.floor(age / 60000);
        return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
    }
    if (age < 86400000) {
        const hours = Math.floor(age / 3600000);
        return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    }
    return date.toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
}

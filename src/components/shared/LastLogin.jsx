import { useEffect, useState } from 'react';
import { formatLastLogin, lastLoginDate } from '@/lib/lastLogin';

export default function LastLogin({ value }) {
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const date = lastLoginDate(value);
        if (!date || Date.now() - date.getTime() >= 86400000) return;
        const update = () => setNow(Date.now());
        update();
        const timer = setInterval(update, 60000);
        return () => clearInterval(timer);
    }, [value]);
    const date = lastLoginDate(value);
    if (!date) return <span title="No login timestamp was recorded.">Not recorded</span>;
    return <time dateTime={date.toISOString()} title={date.toLocaleString('en-GB', {dateStyle: 'long', timeStyle: 'short'})}>
        {formatLastLogin(value, now)}
    </time>;
}

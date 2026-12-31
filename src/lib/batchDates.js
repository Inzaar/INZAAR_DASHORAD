export const calculateEndDateFromDuration = (startDateStr, durationStr) => {
    if (!startDateStr || !durationStr) return "";

    const parts = String(startDateStr).split("T")[0].split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return "";
    const [year, month, day] = parts;
    const date = new Date(year, month - 1, day);
    if (isNaN(date.getTime())) return "";

    const match = String(durationStr).trim().match(/^(\d+)\s*(week|month|day|yr|year)?/i);
    if (!match) return "";

    const value = parseInt(match[1], 10);
    const unit = (match[2] || "week").toLowerCase();

    if (unit.startsWith("week")) {
        date.setDate(date.getDate() + value * 7);
    } else if (unit.startsWith("month")) {
        date.setMonth(date.getMonth() + value);
    } else if (unit.startsWith("day")) {
        date.setDate(date.getDate() + value);
    } else if (unit.startsWith("year") || unit.startsWith("yr")) {
        date.setFullYear(date.getFullYear() + value);
    } else {
        date.setDate(date.getDate() + value * 7);
    }

    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

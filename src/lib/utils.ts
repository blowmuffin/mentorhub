/**
 * Format date to display string
 */
export function formatDate(date: string | Date, format: 'short' | 'long' | 'relative' = 'short'): string {
    const d = new Date(date);

    if (format === 'relative') {
        const now = new Date();
        const diff = now.getTime() - d.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
    }

    if (format === 'long') {
        return d.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    }

    return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

/**
 * Calculate CGPA from semester SGPAs
 */
export function calculateCGPA(sgpas: (number | null)[]): number {
    const valid = sgpas.filter((s): s is number => s !== null && s > 0);
    if (valid.length === 0) return 0;
    return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2));
}

/**
 * Get attendance status color class
 */
export function getAttendanceStatus(percentage: number): 'success' | 'warning' | 'error' {
    if (percentage >= 75) return 'success';
    if (percentage >= 60) return 'warning';
    return 'error';
}

/**
 * Get improvement level color
 */
export function getImprovementColor(level: string): 'success' | 'warning' | 'error' | 'neutral' {
    switch (level) {
        case 'Significant': return 'success';
        case 'Moderate': return 'warning';
        case 'Needs Attention': return 'error';
        default: return 'neutral';
    }
}

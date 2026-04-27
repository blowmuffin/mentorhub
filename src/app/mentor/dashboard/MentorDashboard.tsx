'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import {
    Search, Calendar, FileDown, Users, ArrowRight, Check, X,
    AlertTriangle, TrendingUp, TrendingDown, Activity, BarChart3,
    MessageSquare, UserPlus, Shield, Eye,
} from 'lucide-react';
import { getAttendanceStatus, calculateCGPA } from '@/lib/utils';

interface MenteeStudent {
    id: string;
    detailId: string;
    name: string;
    dept: string;
    cgpa: number;
    attendance: number;
    lastSession: string | null;
    status: string;
}

interface PendingRequest {
    id: string;
    student_id: string;
    student_name: string;
    student_dept: string;
    message: string | null;
    created_at: string;
}

export default function MentorDashboard() {
    const { user } = useAuthStore();
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState('All');
    const [students, setStudents] = useState<MenteeStudent[]>([]);
    const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [sessionCount, setSessionCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [showSettings, setShowSettings] = useState(false);
    const [cgpaThreshold, setCgpaThreshold] = useState(() => {
        if (typeof window !== 'undefined') {
            return Number(localStorage.getItem('mentor_cgpa_threshold') || '7');
        }
        return 7;
    });
    const [attThreshold, setAttThreshold] = useState(() => {
        if (typeof window !== 'undefined') {
            return Number(localStorage.getItem('mentor_att_threshold') || '75');
        }
        return 75;
    });

    useEffect(() => {
        if (user) { loadAll(); }
    }, [user]);

    async function loadAll() {
        setLoading(true);
        await Promise.all([loadStudents(), loadRequests()]);
        setLoading(false);
    }

    async function loadStudents() {
        if (!user) return;

        const [detailsRes, sessionCountRes, allSessionsRes] = await Promise.all([
            supabase.from('student_details').select('id, user_id, student_id').eq('mentor_id', user.id),
            supabase.from('counselling_sessions').select('id', { count: 'exact', head: true }).eq('mentor_id', user.id),
            supabase.from('counselling_sessions').select('student_id, session_date').eq('mentor_id', user.id).order('session_date', { ascending: false }),
        ]);

        setSessionCount(sessionCountRes.count || 0);
        const details = detailsRes.data;
        if (!details || details.length === 0) return;

        const userIds = details.map((d: any) => d.user_id);
        const studentDetailIds = details.map((d: any) => d.id);

        // Fetch profiles, SGPAs, semester details in parallel
        const [profilesRes, sgpaRes, semDetailsRes] = await Promise.all([
            supabase.from('profiles').select('id, full_name, department').in('id', userIds),
            supabase.from('semester_sgpa').select('student_id, sgpa').in('student_id', studentDetailIds),
            supabase.from('semester_details').select('id, student_id, semester').in('student_id', studentDetailIds),
        ]);

        const profileMap = new Map(profilesRes.data?.map((p: any) => [p.id, p]) || []);

        // Group SGPAs by student_id
        const sgpaMap = new Map<string, number[]>();
        (sgpaRes.data || []).forEach((s: any) => {
            if (!sgpaMap.has(s.student_id)) sgpaMap.set(s.student_id, []);
            sgpaMap.get(s.student_id)!.push(Number(s.sgpa));
        });

        // Get latest semester detail ids for attendance
        const latestSemMap = new Map<string, string>();
        (semDetailsRes.data || []).forEach((sd: any) => {
            const existing = latestSemMap.get(sd.student_id);
            if (!existing) latestSemMap.set(sd.student_id, sd.id);
        });

        const semDetailIds = Array.from(latestSemMap.values());

        // Fetch attendance for all semester details at once
        let attMap = new Map<string, number>();
        if (semDetailIds.length > 0) {
            const { data: attData } = await supabase
                .from('monthly_attendance')
                .select('semester_detail_id, attendance_percentage')
                .in('semester_detail_id', semDetailIds);

            if (attData) {
                // Group by semester_detail_id and compute average
                const grouped = new Map<string, number[]>();
                attData.forEach((a: any) => {
                    const sdId = a.semester_detail_id;
                    if (!grouped.has(sdId)) grouped.set(sdId, []);
                    grouped.get(sdId)!.push(Number(a.attendance_percentage));
                });

                // Map back to student detail ids
                latestSemMap.forEach((sdId, studentId) => {
                    const vals = grouped.get(sdId);
                    if (vals && vals.length > 0) {
                        attMap.set(studentId, Math.round(vals.reduce((a, b) => a + b, 0) / vals.length));
                    }
                });
            }
        }

        // Build last session map
        const lastSessionMap = new Map<string, string>();
        (allSessionsRes.data || []).forEach((s: any) => {
            if (!lastSessionMap.has(s.student_id)) {
                lastSessionMap.set(s.student_id, s.session_date);
            }
        });

        const mentees: MenteeStudent[] = details.map((d: any) => {
            const profile = profileMap.get(d.user_id) as any;
            const sgpas = sgpaMap.get(d.id) || [];
            const cgpa = sgpas.length > 0
                ? Math.round((sgpas.reduce((a, b) => a + b, 0) / sgpas.length) * 100) / 100
                : 0;
            const attendance = attMap.get(d.id) || 0;
            const lastSession = lastSessionMap.get(d.id) || null;

            return {
                id: d.user_id,
                detailId: d.id,
                name: profile?.full_name || 'Unknown',
                dept: profile?.department || '—',
                cgpa,
                attendance,
                lastSession,
                status: cgpa < cgpaThreshold || attendance < attThreshold ? 'At Risk' : cgpa >= 8.5 ? 'Excellent' : 'On Track',
            };
        });

        setStudents(mentees);
    }

    async function loadRequests() {
        if (!user) return;
        const { data: requests } = await supabase
            .from('mentor_requests')
            .select('*')
            .eq('mentor_id', user.id)
            .eq('status', 'Pending')
            .order('created_at', { ascending: false });

        if (requests && requests.length > 0) {
            const studentIds = requests.map((r: any) => r.student_id);
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, department')
                .in('id', studentIds);

            const profileMap = new Map(profiles?.map((p: any) => [p.id, p]) || []);

            setPendingRequests(requests.map((r: any) => {
                const profile = profileMap.get(r.student_id) as any;
                return {
                    id: r.id,
                    student_id: r.student_id,
                    student_name: profile?.full_name || 'Unknown',
                    student_dept: profile?.department || '—',
                    message: r.message,
                    created_at: r.created_at,
                };
            }));
        }
    }

    async function handleRequest(requestId: string, studentId: string, accept: boolean) {
        setProcessingId(requestId);

        const { error: updateErr } = await supabase.from('mentor_requests').update({
            status: accept ? 'Accepted' : 'Rejected',
            resolved_at: new Date().toISOString(),
        }).eq('id', requestId);

        if (updateErr) {
            console.error('Failed to update request:', updateErr.message);
            setProcessingId(null);
            return;
        }

        if (accept) {
            // Check if student_details row exists
            const { data: existing } = await supabase
                .from('student_details')
                .select('id')
                .eq('user_id', studentId)
                .single();

            if (existing) {
                // Row exists — update it
                const { error: assignErr } = await supabase
                    .from('student_details')
                    .update({ mentor_id: user!.id })
                    .eq('user_id', studentId);

                if (assignErr) {
                    console.error('Failed to assign mentor (update):', assignErr.message);
                }
            } else {
                // Row doesn't exist — create it with mentor
                const { error: insertErr } = await supabase
                    .from('student_details')
                    .insert({ user_id: studentId, mentor_id: user!.id });

                if (insertErr) {
                    console.error('Failed to assign mentor (insert):', insertErr.message);
                }
            }

            // Reject all other pending requests for this student
            await supabase.from('mentor_requests').update({
                status: 'Rejected',
                resolved_at: new Date().toISOString(),
            }).eq('student_id', studentId).eq('status', 'Pending');
        }

        setProcessingId(null);
        // Reload everything so the mentee list AND request list update
        await loadAll();
    }

    const atRiskStudents = students.filter((s) => s.status === 'At Risk');
    const filteredStudents = students.filter((s) => {
        const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase());
        if (activeFilter === 'All') return matchesSearch;
        return matchesSearch && s.status === activeFilter;
    });
    const filterCounts = {
        'All': students.length,
        'At Risk': atRiskStudents.length,
        'On Track': students.filter((s) => s.status === 'On Track').length,
        'Excellent': students.filter((s) => s.status === 'Excellent').length,
    };

    if (loading) {
        return (
            <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
                <div className="layout-dashboard">
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
                        {[1, 2, 3, 4].map((i) => (<div key={i} className="skeleton skeleton-card" />))}
                    </div>
                    <div className="skeleton" style={{ height: 400, borderRadius: 16 }} />
                </div>
            </div>
        );
    }

    return (
        <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
            <div className="layout-dashboard">
                {/* Header */}
                <div className="animate-fade-up" style={{ marginBottom: '28px' }}>
                    <h1 style={{ margin: '0 0 4px 0', fontSize: '28px' }}>
                        Mentor Dashboard
                    </h1>
                    <p style={{ color: 'var(--color-text-secondary)', margin: 0, fontSize: '15px' }}>
                        Monitor your mentees&apos; progress and well-being
                    </p>
                </div>

                {/* ===== STAT CARDS ===== */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                    <div className="stat-card animate-fade-up animate-fade-up-delay-1"
                        style={{ '--stat-accent': '#0A66C2', '--stat-gradient': 'linear-gradient(135deg, #0A66C2, #004182)' } as any}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <div className="stat-card-value">{students.length}</div>
                                <div className="stat-card-label">Total Mentees</div>
                            </div>
                            <div className="stat-card-icon" style={{ background: '#D0E8FF' }}>
                                <Users size={22} color="#0A66C2" />
                            </div>
                        </div>
                    </div>

                    <div className="stat-card animate-fade-up animate-fade-up-delay-2"
                        style={{ '--stat-accent': atRiskStudents.length > 0 ? '#CC1016' : '#057642', '--stat-gradient': atRiskStudents.length > 0 ? 'linear-gradient(135deg, #CC1016, #a0000d)' : 'linear-gradient(135deg, #057642, #045E35)' } as any}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <div className="stat-card-value">{atRiskStudents.length}</div>
                                <div className="stat-card-label">
                                    At Risk
                                    {atRiskStudents.length > 0 && (
                                        <span className="insight-badge" style={{
                                            marginLeft: '6px', display: 'inline-flex', padding: '2px 8px',
                                            fontSize: '10px', background: '#FDE8E8', color: '#CC1016',
                                        }}>Needs Action</span>
                                    )}
                                </div>
                            </div>
                            <div className="stat-card-icon" style={{ background: atRiskStudents.length > 0 ? '#FDE8E8' : '#E1F5E8' }}>
                                <AlertTriangle size={22} color={atRiskStudents.length > 0 ? '#CC1016' : '#057642'} />
                            </div>
                        </div>
                    </div>

                    <div className="stat-card animate-fade-up animate-fade-up-delay-3"
                        style={{ '--stat-accent': '#7C3AED', '--stat-gradient': 'linear-gradient(135deg, #7C3AED, #5B21B6)' } as any}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <div className="stat-card-value">{pendingRequests.length}</div>
                                <div className="stat-card-label">Pending Requests</div>
                            </div>
                            <div className="stat-card-icon" style={{ background: '#EDE9FE' }}>
                                <UserPlus size={22} color="#7C3AED" />
                            </div>
                        </div>
                    </div>

                    <div className="stat-card animate-fade-up animate-fade-up-delay-4"
                        style={{ '--stat-accent': '#0D9488', '--stat-gradient': 'linear-gradient(135deg, #0D9488, #0F766E)' } as any}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <div className="stat-card-value">{sessionCount}</div>
                                <div className="stat-card-label">Total Sessions</div>
                            </div>
                            <div className="stat-card-icon" style={{ background: '#CCFBF1' }}>
                                <MessageSquare size={22} color="#0D9488" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* ===== ALERT SETTINGS PANEL ===== */}
                {showSettings && (
                    <div className="card card-lg animate-fade-up" style={{ marginBottom: '24px', border: '2px solid var(--color-primary)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <h3 style={{ margin: 0 }}>⚙️ Alert Thresholds</h3>
                            <button className="btn btn-outline" style={{ height: '32px', fontSize: '13px' }}
                                onClick={() => setShowSettings(false)}>Close</button>
                        </div>
                        <p className="body-small" style={{ color: 'var(--color-text-secondary)', marginBottom: '16px' }}>
                            Define when to flag a student as &quot;At Risk&quot;. Students below these thresholds will be highlighted.
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', maxWidth: '400px' }}>
                            <div>
                                <label className="input-label">CGPA Threshold</label>
                                <input type="number" className="input" min="0" max="10" step="0.1"
                                    value={cgpaThreshold}
                                    onChange={(e) => {
                                        const v = Number(e.target.value);
                                        setCgpaThreshold(v);
                                        localStorage.setItem('mentor_cgpa_threshold', String(v));
                                    }}
                                    style={{ fontWeight: 700, fontSize: '18px', textAlign: 'center' }} />
                                <span className="body-small" style={{ color: 'var(--color-text-secondary)' }}>Flag if CGPA &lt; {cgpaThreshold}</span>
                            </div>
                            <div>
                                <label className="input-label">Attendance Threshold (%)</label>
                                <input type="number" className="input" min="0" max="100" step="1"
                                    value={attThreshold}
                                    onChange={(e) => {
                                        const v = Number(e.target.value);
                                        setAttThreshold(v);
                                        localStorage.setItem('mentor_att_threshold', String(v));
                                    }}
                                    style={{ fontWeight: 700, fontSize: '18px', textAlign: 'center' }} />
                                <span className="body-small" style={{ color: 'var(--color-text-secondary)' }}>Flag if attendance &lt; {attThreshold}%</span>
                            </div>
                        </div>
                        <div style={{ marginTop: '12px' }}>
                            <button className="btn btn-primary" style={{ height: '36px', fontSize: '14px' }}
                                onClick={() => { setShowSettings(false); loadAll(); }}>
                                Apply &amp; Refresh
                            </button>
                        </div>
                    </div>
                )}

                {/* ===== AT-RISK ALERT BANNER ===== */}
                {atRiskStudents.length > 0 && (
                    <div className="animate-fade-up" style={{
                        background: 'linear-gradient(135deg, #FDE8E8 0%, #FFF4E0 100%)',
                        border: '1px solid #FECACA',
                        borderRadius: '16px', padding: '20px 24px', marginBottom: '24px',
                        display: 'flex', alignItems: 'flex-start', gap: '16px',
                    }}>
                        <div style={{
                            width: '44px', height: '44px', borderRadius: '12px',
                            background: '#FDE8E8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        }}>
                            <AlertTriangle size={22} color="#CC1016" />
                        </div>
                        <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <h4 style={{ margin: '0 0 4px 0', color: '#CC1016' }}>
                                    {atRiskStudents.length} student{atRiskStudents.length > 1 ? 's' : ''} need{atRiskStudents.length === 1 ? 's' : ''} attention
                                </h4>
                                <button onClick={() => setShowSettings(!showSettings)} style={{
                                    background: 'white', border: '1px solid #FECACA', borderRadius: '8px',
                                    padding: '4px 10px', fontSize: '12px', cursor: 'pointer', color: '#92400E',
                                    fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px',
                                }}>
                                    ⚙️ Thresholds
                                </button>
                            </div>
                            <p className="body-small" style={{ color: '#92400E', margin: '0 0 10px 0' }}>
                                Students with CGPA below {cgpaThreshold} or attendance below {attThreshold}% are flagged as at-risk.
                            </p>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                {atRiskStudents.map((s) => (
                                    <Link key={s.id} href={`/mentor/students/${s.id}`} style={{ textDecoration: 'none' }}>
                                        <span style={{
                                            display: 'inline-flex', alignItems: 'center', gap: '6px',
                                            padding: '4px 12px', borderRadius: '20px',
                                            background: 'white', fontSize: '12px', fontWeight: 600,
                                            color: '#CC1016', border: '1px solid #FECACA',
                                            cursor: 'pointer', transition: 'all 200ms',
                                        }}>
                                            {s.name} — {s.cgpa > 0 ? `CGPA: ${s.cgpa}` : ''} {s.attendance > 0 ? `Att: ${s.attendance}%` : ''}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '16px' }}>
                    {/* ===== MENTEE LIST ===== */}
                    <div className="card animate-fade-up" style={{ borderRadius: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                            <h2 style={{ margin: 0 }}>Your Mentees</h2>
                            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                <Search size={16} color="var(--color-text-secondary)" style={{ position: 'absolute', left: '12px' }} />
                                <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                                    style={{
                                        height: '36px', borderRadius: '24px', background: '#EEF3F8',
                                        border: 'none', paddingLeft: '36px', paddingRight: '12px',
                                        fontSize: '14px', width: '180px', outline: 'none',
                                    }} />
                            </div>
                        </div>

                        {/* Filter Pills */}
                        <div className="pill-tabs" style={{ marginBottom: '16px' }}>
                            {(Object.entries(filterCounts) as [string, number][]).map(([filter, count]) => {
                                const colors: Record<string, string> = { 'At Risk': 'var(--color-error)', 'Excellent': 'var(--color-success)' };
                                return (
                                    <button key={filter} className={`pill-tab ${activeFilter === filter ? 'pill-tab-active' : ''}`}
                                        onClick={() => setActiveFilter(filter)}
                                        style={activeFilter !== filter && colors[filter] ? { color: colors[filter] } : {}}>
                                        {filter} ({count})
                                    </button>
                                );
                            })}
                        </div>

                        {/* Student Cards */}
                        {filteredStudents.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--color-text-secondary)' }}>
                                <Users size={40} style={{ marginBottom: '12px', opacity: 0.3 }} />
                                <p style={{ margin: '0 0 4px 0', fontWeight: 500 }}>No mentees found</p>
                                <p className="body-small">Students assigned to you will appear here.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {filteredStudents.map((student) => {
                                    const cgpaColor = student.cgpa >= 8.5 ? 'success' : student.cgpa >= 7 ? 'warning' : 'error';
                                    const attColor = student.attendance > 0 ? getAttendanceStatus(student.attendance) : 'neutral';
                                    return (
                                        <Link key={student.id} href={`/mentor/students/${student.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                                            <div style={{
                                                display: 'flex', alignItems: 'center', gap: '12px',
                                                padding: '14px 16px', borderRadius: '12px', cursor: 'pointer',
                                                border: student.status === 'At Risk' ? '1px solid #FECACA' : '1px solid var(--color-border)',
                                                background: student.status === 'At Risk' ? '#FFFBFB' : 'var(--color-bg-card)',
                                                transition: 'all 200ms',
                                            }}
                                                onMouseEnter={(e) => { (e.currentTarget).style.boxShadow = 'var(--shadow-card-hover)'; (e.currentTarget).style.transform = 'translateY(-1px)'; }}
                                                onMouseLeave={(e) => { (e.currentTarget).style.boxShadow = 'none'; (e.currentTarget).style.transform = 'none'; }}
                                            >
                                                <div style={{
                                                    width: '44px', height: '44px', borderRadius: '50%',
                                                    background: student.status === 'At Risk' ? '#FDE8E8' : 'var(--color-primary-light)',
                                                    color: student.status === 'At Risk' ? '#CC1016' : 'var(--color-primary)',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    fontSize: '16px', fontWeight: 700, flexShrink: 0,
                                                }}>
                                                    {student.name.charAt(0)}
                                                </div>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div style={{ fontWeight: 600, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        {student.name}
                                                        {student.status === 'At Risk' && <AlertTriangle size={12} color="#CC1016" />}
                                                    </div>
                                                    <div className="body-small" style={{ color: 'var(--color-text-secondary)' }}>{student.dept}</div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                                    {student.cgpa > 0 && <span className={`badge badge-${cgpaColor}`} style={{ fontSize: '11px' }}>{student.cgpa} CGPA</span>}
                                                    {student.attendance > 0 && <span className={`badge badge-${attColor}`} style={{ fontSize: '11px' }}>{student.attendance}%</span>}
                                                </div>
                                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                                                    {student.lastSession && (
                                                        <span className="caption">
                                                            {new Date(student.lastSession).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                                        </span>
                                                    )}
                                                    <Eye size={14} color="var(--color-text-secondary)" />
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* ===== RIGHT SIDEBAR ===== */}
                    <div>
                        {/* Pending Requests */}
                        <div className="card animate-fade-up" style={{ borderRadius: '16px', marginBottom: '16px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                <h3 style={{ margin: 0 }}>Mentor Requests</h3>
                                {pendingRequests.length > 0 && (
                                    <span className="badge badge-warning">{pendingRequests.length}</span>
                                )}
                            </div>

                            {pendingRequests.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--color-text-secondary)' }}>
                                    <Shield size={24} style={{ opacity: 0.3, marginBottom: '4px' }} />
                                    <p className="body-small" style={{ margin: 0 }}>No pending requests</p>
                                </div>
                            ) : (
                                pendingRequests.map((req) => (
                                    <div key={req.id} style={{
                                        padding: '12px', borderRadius: '12px', border: '1px solid var(--color-border)',
                                        marginBottom: '8px', background: 'var(--color-bg-page)',
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                                            <div style={{
                                                width: '36px', height: '36px', borderRadius: '50%',
                                                background: '#EDE9FE', color: '#7C3AED',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                fontSize: '14px', fontWeight: 600, flexShrink: 0,
                                            }}>
                                                {req.student_name.charAt(0)}
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 600, fontSize: '13px' }}>{req.student_name}</div>
                                                <div className="caption">{req.student_dept}</div>
                                            </div>
                                        </div>
                                        {req.message && (
                                            <div style={{
                                                fontSize: '12px', color: 'var(--color-text-secondary)',
                                                padding: '8px', background: 'var(--color-bg-card)',
                                                borderRadius: '8px', marginBottom: '10px', fontStyle: 'italic',
                                            }}>
                                                &ldquo;{req.message}&rdquo;
                                            </div>
                                        )}
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                            <button className="btn btn-primary-sm"
                                                style={{ flex: 1, height: '32px', fontSize: '12px', gap: '4px', background: 'var(--color-success)' }}
                                                disabled={processingId === req.id}
                                                onClick={() => handleRequest(req.id, req.student_id, true)}>
                                                <Check size={14} /> Accept
                                            </button>
                                            <button className="btn btn-outline"
                                                style={{ flex: 1, height: '32px', fontSize: '12px', gap: '4px', color: 'var(--color-error)', borderColor: 'var(--color-error)' }}
                                                disabled={processingId === req.id}
                                                onClick={() => handleRequest(req.id, req.student_id, false)}>
                                                <X size={14} /> Reject
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Quick Actions */}
                        <div className="card animate-fade-up" style={{ borderRadius: '16px' }}>
                            <h3 style={{ margin: '0 0 12px 0' }}>Quick Actions</h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {[
                                    { label: 'Schedule Counselling', icon: Calendar, href: '/mentor/schedule', color: '#0A66C2' },
                                    { label: 'View All Students', icon: Users, href: '/mentor/students', color: '#7C3AED' },
                                    { label: 'Transfer Student', icon: Activity, href: '/mentor/transfer', color: '#0D9488' },
                                    { label: 'View Documents', icon: FileDown, href: '/mentor/documents', color: '#E7A33E' },
                                ].map((action) => (
                                    <Link key={action.label} href={action.href} style={{ textDecoration: 'none' }}>
                                        <div style={{
                                            display: 'flex', alignItems: 'center', gap: '10px',
                                            padding: '10px 12px', borderRadius: '10px',
                                            transition: 'all 200ms', cursor: 'pointer',
                                        }}
                                            onMouseEnter={(e) => { (e.currentTarget).style.background = 'var(--color-bg-page)'; }}
                                            onMouseLeave={(e) => { (e.currentTarget).style.background = 'transparent'; }}
                                        >
                                            <div style={{
                                                width: '32px', height: '32px', borderRadius: '8px',
                                                background: action.color + '15', display: 'flex',
                                                alignItems: 'center', justifyContent: 'center',
                                            }}>
                                                <action.icon size={16} color={action.color} />
                                            </div>
                                            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}>{action.label}</span>
                                            <ArrowRight size={12} color="var(--color-text-secondary)" style={{ marginLeft: 'auto' }} />
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

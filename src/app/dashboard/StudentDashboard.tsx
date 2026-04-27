'use client';

import { useAuthStore } from '@/store/auth';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { calculateCGPA, getAttendanceStatus } from '@/lib/utils';
import {
    FileText, BarChart3, Trophy, MessageSquare, Bell, Calendar,
    TrendingUp, TrendingDown, Minus, Activity, BookOpen, Users,
    ArrowRight, GraduationCap, Target, Zap, Award,
} from 'lucide-react';
import Link from 'next/link';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Area,
    ResponsiveContainer, BarChart, Bar, Cell,
} from 'recharts';

export default function StudentDashboard() {
    const { user } = useAuthStore();
    const [studentDetails, setStudentDetails] = useState<any>(null);
    const [sgpaData, setSgpaData] = useState<any[]>([]);
    const [mentorProfile, setMentorProfile] = useState<any>(null);
    const [attendanceData, setAttendanceData] = useState<any[]>([]);
    const [activityCount, setActivityCount] = useState(0);
    const [sessionCount, setSessionCount] = useState(0);
    const [recentActivity, setRecentActivity] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (user) fetchAllData();
    }, [user]);

    const fetchAllData = async () => {
        if (!user) return;
        setLoading(true);

        // Get student details
        const { data: details } = await supabase
            .from('student_details')
            .select('*')
            .eq('user_id', user.id)
            .single();

        if (!details) { setLoading(false); return; }
        setStudentDetails(details);

        // Fire all queries in parallel
        const [mentorRes, sgpaRes, sessionsRes, eventsRes, coRes, extraRes] = await Promise.all([
            details.mentor_id
                ? supabase.from('profiles').select('*').eq('id', details.mentor_id).single()
                : Promise.resolve({ data: null }),
            supabase.from('semester_sgpa').select('*').eq('student_id', details.id).order('semester'),
            supabase.from('counselling_sessions').select('id, session_date, topics, improvement_level').eq('student_id', details.id).order('session_date', { ascending: false }),
            supabase.from('event_participations').select('id', { count: 'exact', head: true }).eq('student_id', details.id),
            supabase.from('co_curricular_activities').select('id', { count: 'exact', head: true }).eq('student_id', details.id),
            supabase.from('extra_curricular_activities').select('id', { count: 'exact', head: true }).eq('student_id', details.id),
        ]);

        if (mentorRes.data) setMentorProfile(mentorRes.data);

        if (sgpaRes.data && sgpaRes.data.length > 0) {
            setSgpaData(sgpaRes.data.map((s: any) => ({
                name: `Sem ${s.semester}`,
                sgpa: Number(s.sgpa),
            })));
        }

        setSessionCount(sessionsRes.data?.length || 0);
        setActivityCount((eventsRes.count || 0) + (coRes.count || 0) + (extraRes.count || 0));

        // Get current semester attendance
        const latestSgpaSem = sgpaRes.data?.length || 0;
        const currentSem = latestSgpaSem > 0 ? latestSgpaSem : 1;
        const { data: semDetail } = await supabase
            .from('semester_details')
            .select('id')
            .eq('student_id', details.id)
            .eq('semester', currentSem)
            .maybeSingle();

        if (semDetail) {
            const { data: att } = await supabase
                .from('monthly_attendance')
                .select('*')
                .eq('semester_detail_id', semDetail.id);
            if (att && att.length > 0) {
                setAttendanceData(att.map((a: any) => ({
                    name: (a.month || '').substring(0, 3),
                    value: Number(a.attendance_percentage || 0),
                })));
            }
        }

        // Build recent activity feed
        const feed: any[] = [];
        if (sessionsRes.data) {
            sessionsRes.data.slice(0, 3).forEach((s: any) => {
                feed.push({
                    type: 'counselling',
                    icon: MessageSquare,
                    title: 'Counselling Session',
                    subtitle: (s.topics || []).join(', ') || 'General',
                    date: s.session_date,
                    color: '#0A66C2',
                });
            });
        }
        setRecentActivity(feed.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5));

        setLoading(false);
    };

    const cgpa = sgpaData.length > 0 ? calculateCGPA(sgpaData.map((d) => d.sgpa)) : null;
    const latestSgpa = sgpaData.length > 0 ? sgpaData[sgpaData.length - 1]?.sgpa : null;
    const prevSgpa = sgpaData.length > 1 ? sgpaData[sgpaData.length - 2]?.sgpa : null;
    const sgpaTrend = latestSgpa && prevSgpa ? (latestSgpa > prevSgpa ? 'up' : latestSgpa < prevSgpa ? 'down' : 'flat') : null;
    const avgAttendance = attendanceData.length > 0
        ? Math.round(attendanceData.reduce((s, a) => s + a.value, 0) / attendanceData.length)
        : null;
    const firstName = user?.full_name?.split(' ')[0] || 'Student';
    const attStatus = avgAttendance !== null ? getAttendanceStatus(avgAttendance) : 'neutral';
    const statusColors: Record<string, string> = { success: '#057642', warning: '#E7A33E', error: '#CC1016', neutral: '#666' };
    const statusBgs: Record<string, string> = { success: '#E1F5E8', warning: '#FFF4E0', error: '#FDE8E8', neutral: '#F4F2EE' };

    if (loading) {
        return (
            <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
                <div className="layout-dashboard">
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="skeleton skeleton-card" />
                        ))}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                        <div className="skeleton" style={{ height: 300, borderRadius: 16 }} />
                        <div className="skeleton" style={{ height: 300, borderRadius: 16 }} />
                    </div>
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
                        Welcome back, {firstName} 👋
                    </h1>
                    <p style={{ color: 'var(--color-text-secondary)', margin: 0, fontSize: '15px' }}>
                        Here&apos;s your academic overview and latest insights
                    </p>
                </div>

                {/* ===== STAT CARDS ROW ===== */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: '16px',
                    marginBottom: '24px',
                }}>
                    {/* CGPA Card */}
                    <div className="stat-card animate-fade-up animate-fade-up-delay-1"
                        style={{ '--stat-accent': '#0A66C2', '--stat-gradient': 'linear-gradient(135deg, #0A66C2, #004182)' } as any}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <div className="stat-card-value">{cgpa ?? '—'}</div>
                                <div className="stat-card-label">
                                    CGPA
                                    {sgpaTrend && (
                                        <span style={{
                                            marginLeft: '6px',
                                            color: sgpaTrend === 'up' ? '#057642' : sgpaTrend === 'down' ? '#CC1016' : '#666',
                                            display: 'inline-flex', alignItems: 'center', gap: '2px',
                                        }}>
                                            {sgpaTrend === 'up' ? <TrendingUp size={12} /> : sgpaTrend === 'down' ? <TrendingDown size={12} /> : <Minus size={12} />}
                                            {sgpaTrend === 'up' ? 'Rising' : sgpaTrend === 'down' ? 'Falling' : 'Stable'}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className="stat-card-icon" style={{ background: '#D0E8FF' }}>
                                <GraduationCap size={22} color="#0A66C2" />
                            </div>
                        </div>
                    </div>

                    {/* Attendance Card */}
                    <div className="stat-card animate-fade-up animate-fade-up-delay-2"
                        style={{ '--stat-accent': statusColors[attStatus], '--stat-gradient': `linear-gradient(135deg, ${statusColors[attStatus]}, ${statusColors[attStatus]}dd)` } as any}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <div className="stat-card-value">{avgAttendance !== null ? `${avgAttendance}%` : '—'}</div>
                                <div className="stat-card-label">
                                    Attendance
                                    {avgAttendance !== null && (
                                        <span className="insight-badge" style={{
                                            marginLeft: '6px', display: 'inline-flex', padding: '2px 8px',
                                            fontSize: '10px', background: statusBgs[attStatus], color: statusColors[attStatus],
                                        }}>
                                            {attStatus === 'success' ? 'Good' : attStatus === 'warning' ? 'Low' : attStatus === 'error' ? 'Critical' : ''}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className="stat-card-icon" style={{ background: statusBgs[attStatus] }}>
                                <Target size={22} color={statusColors[attStatus]} />
                            </div>
                        </div>
                    </div>

                    {/* Activities Card */}
                    <div className="stat-card animate-fade-up animate-fade-up-delay-3"
                        style={{ '--stat-accent': '#7C3AED', '--stat-gradient': 'linear-gradient(135deg, #7C3AED, #5B21B6)' } as any}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <div className="stat-card-value">{activityCount}</div>
                                <div className="stat-card-label">Activities Logged</div>
                            </div>
                            <div className="stat-card-icon" style={{ background: '#EDE9FE' }}>
                                <Award size={22} color="#7C3AED" />
                            </div>
                        </div>
                    </div>

                    {/* Counselling Card */}
                    <div className="stat-card animate-fade-up animate-fade-up-delay-4"
                        style={{ '--stat-accent': '#0D9488', '--stat-gradient': 'linear-gradient(135deg, #0D9488, #0F766E)' } as any}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <div className="stat-card-value">{sessionCount}</div>
                                <div className="stat-card-label">Counselling Sessions</div>
                            </div>
                            <div className="stat-card-icon" style={{ background: '#CCFBF1' }}>
                                <MessageSquare size={22} color="#0D9488" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* ===== CHARTS ROW ===== */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: sgpaData.length > 0 && attendanceData.length > 0 ? '3fr 2fr' : '1fr',
                    gap: '16px',
                    marginBottom: '24px',
                }}>
                    {/* SGPA Trend Chart */}
                    {sgpaData.length > 0 && (
                        <div className="card animate-fade-up" style={{ borderRadius: '16px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                <div>
                                    <h3 style={{ margin: '0 0 2px 0' }}>SGPA Trend</h3>
                                    <span className="body-small" style={{ color: 'var(--color-text-secondary)' }}>Semester-over-semester progress</span>
                                </div>
                                <span className="badge badge-success" style={{ fontSize: '13px', padding: '6px 14px' }}>
                                    CGPA: {cgpa}
                                </span>
                            </div>
                            <div style={{ width: '100%', height: 240 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={sgpaData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                                        <defs>
                                            <linearGradient id="sgpaGr" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#0A66C2" stopOpacity={0.12} />
                                                <stop offset="100%" stopColor="#0A66C2" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" strokeOpacity={0.5} />
                                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#666' }} />
                                        <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#666' }} />
                                        <Tooltip
                                            contentStyle={{
                                                background: '#fff', border: 'none', borderRadius: '12px',
                                                boxShadow: '0 4px 20px rgba(0,0,0,0.12)', padding: '10px 14px',
                                            }}
                                        />
                                        <Area type="monotone" dataKey="sgpa" fill="url(#sgpaGr)" stroke="none" />
                                        <Line type="monotone" dataKey="sgpa" stroke="#0A66C2" strokeWidth={2.5}
                                            dot={{ r: 5, fill: '#0A66C2', stroke: '#fff', strokeWidth: 2 }}
                                            activeDot={{ r: 7, fill: '#004182' }} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}

                    {/* Attendance Pulse Chart */}
                    {attendanceData.length > 0 && (
                        <div className="card animate-fade-up" style={{ borderRadius: '16px' }}>
                            <div style={{ marginBottom: '16px' }}>
                                <h3 style={{ margin: '0 0 2px 0' }}>Attendance Pulse</h3>
                                <span className="body-small" style={{ color: 'var(--color-text-secondary)' }}>Current semester monthly %</span>
                            </div>
                            <div style={{ width: '100%', height: 240 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={attendanceData}>
                                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#666' }} />
                                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#666' }} />
                                        <Tooltip
                                            contentStyle={{
                                                background: '#fff', border: 'none', borderRadius: '12px',
                                                boxShadow: '0 4px 20px rgba(0,0,0,0.12)', padding: '10px 14px',
                                            }}
                                        />
                                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                                            {attendanceData.map((entry, idx) => {
                                                const s = getAttendanceStatus(entry.value);
                                                const c: Record<string, string> = { success: '#057642', warning: '#E7A33E', error: '#CC1016' };
                                                return <Cell key={idx} fill={c[s]} />;
                                            })}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}

                    {/* Empty state if no charts */}
                    {sgpaData.length === 0 && attendanceData.length === 0 && (
                        <div className="card animate-fade-up" style={{ borderRadius: '16px', textAlign: 'center', padding: '60px 20px' }}>
                            <BarChart3 size={48} style={{ marginBottom: '16px', opacity: 0.3, color: 'var(--color-primary)' }} />
                            <h3 style={{ margin: '0 0 8px 0' }}>No Academic Data Yet</h3>
                            <p className="body-small" style={{ color: 'var(--color-text-secondary)', maxWidth: 320, margin: '0 auto 16px' }}>
                                Add your SGPA and attendance data to see beautiful insights and progress charts here.
                            </p>
                            <Link href="/profile">
                                <button className="btn btn-primary-sm">
                                    <Zap size={14} /> Get Started
                                </button>
                            </Link>
                        </div>
                    )}
                </div>

                {/* ===== BOTTOM ROW: Quick Actions + Activity Feed + Mentor ===== */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 1fr',
                    gap: '16px',
                }}>
                    {/* Quick Actions */}
                    <div className="card animate-fade-up" style={{ borderRadius: '16px' }}>
                        <h3 style={{ margin: '0 0 16px 0' }}>Quick Actions</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {[
                                { icon: BookOpen, title: 'Academics', desc: 'Attendance & marks', href: '/academics', color: '#0A66C2' },
                                { icon: Trophy, title: 'Activities', desc: 'Log achievements', href: '/activities', color: '#7C3AED' },
                                { icon: MessageSquare, title: 'Counselling', desc: 'Session history', href: '/counselling', color: '#0D9488' },
                                { icon: FileText, title: 'Profile', desc: 'Academic records', href: '/profile', color: '#E7A33E' },
                            ].map((action) => (
                                <Link key={action.title} href={action.href} style={{ textDecoration: 'none' }}>
                                    <div style={{
                                        display: 'flex', alignItems: 'center', gap: '12px',
                                        padding: '12px', borderRadius: '12px',
                                        transition: 'all 200ms ease', cursor: 'pointer',
                                        background: 'transparent',
                                    }}
                                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--color-bg-page)'; }}
                                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                                    >
                                        <div style={{
                                            width: '40px', height: '40px', borderRadius: '10px',
                                            background: action.color + '15', display: 'flex',
                                            alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                        }}>
                                            <action.icon size={18} color={action.color} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text-primary)' }}>{action.title}</div>
                                            <div className="body-small" style={{ color: 'var(--color-text-secondary)' }}>{action.desc}</div>
                                        </div>
                                        <ArrowRight size={14} color="var(--color-text-secondary)" />
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* Recent Activity Feed */}
                    <div className="card animate-fade-up" style={{ borderRadius: '16px' }}>
                        <h3 style={{ margin: '0 0 16px 0' }}>Recent Activity</h3>
                        {recentActivity.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--color-text-secondary)' }}>
                                <Activity size={32} style={{ marginBottom: '8px', opacity: 0.3 }} />
                                <p className="body-small" style={{ margin: 0 }}>Activity will appear here as you interact with the system.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {recentActivity.map((item, i) => (
                                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div style={{
                                            width: '36px', height: '36px', borderRadius: '50%',
                                            background: item.color + '15', display: 'flex',
                                            alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                        }}>
                                            <item.icon size={16} color={item.color} />
                                        </div>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontSize: '13px', fontWeight: 600 }}>{item.title}</div>
                                            <div className="body-small" style={{ color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {item.subtitle}
                                            </div>
                                        </div>
                                        <span className="caption">{item.date ? new Date(item.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Mentor Card */}
                    <div className="card animate-fade-up" style={{ borderRadius: '16px' }}>
                        <h3 style={{ margin: '0 0 16px 0' }}>Your Mentor</h3>
                        {mentorProfile ? (
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                                    <div style={{
                                        width: '48px', height: '48px', borderRadius: '50%',
                                        background: 'var(--color-primary-gradient)',
                                        color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: '20px', fontWeight: 700, flexShrink: 0,
                                    }}>
                                        {mentorProfile.full_name?.charAt(0)?.toUpperCase()}
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '16px', fontWeight: 600 }}>{mentorProfile.full_name}</div>
                                        <div className="body-small" style={{ color: 'var(--color-text-secondary)' }}>
                                            {mentorProfile.department || 'Mentor'}
                                        </div>
                                    </div>
                                </div>
                                {mentorProfile.email && (
                                    <div style={{
                                        padding: '10px 14px', borderRadius: '10px',
                                        background: 'var(--color-bg-page)', fontSize: '13px',
                                    }}>
                                        📧 {mentorProfile.email}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--color-text-secondary)' }}>
                                <Users size={32} style={{ marginBottom: '8px', opacity: 0.3 }} />
                                <p style={{ margin: '0 0 4px 0', fontWeight: 500, fontSize: '14px' }}>No mentor assigned</p>
                                <p className="body-small" style={{ margin: 0 }}>Contact your department to get assigned a mentor.</p>
                            </div>
                        )}

                        <div className="divider" />

                        {/* Notifications preview */}
                        <h4 style={{ margin: '0 0 8px 0', color: 'var(--color-text-secondary)', fontSize: '12px', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                            Notifications
                        </h4>
                        <div style={{ textAlign: 'center', padding: '12px 0', color: 'var(--color-text-secondary)' }}>
                            <Bell size={20} style={{ opacity: 0.3, marginBottom: '4px' }} />
                            <p className="body-small" style={{ margin: 0 }}>No new notifications</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

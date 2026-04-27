'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import { Calendar, Clock, MessageSquare } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import Link from 'next/link';

export default function MentorSchedulePage() {
    const { user } = useAuthStore();
    const [sessions, setSessions] = useState<any[]>([]);
    const [selectedDay, setSelectedDay] = useState<number | null>(null);
    const [sessionDays, setSessionDays] = useState<Set<number>>(new Set());

    const now = new Date();
    const currentMonth = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const currentDay = now.getDate();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

    useEffect(() => {
        if (user) loadSessions();
    }, [user]);

    async function loadSessions() {
        if (!user) return;

        // Get all counselling sessions for this mentor
        const { data: allSessions } = await supabase
            .from('counselling_sessions')
            .select('*')
            .eq('mentor_id', user.id)
            .order('session_date', { ascending: false });

        if (allSessions) {
            // Batch: get all student_detail IDs → user_ids → profiles
            const studentDetailIds = [...new Set(allSessions.map((s: any) => s.student_id))];
            const { data: detailRows } = await supabase
                .from('student_details')
                .select('id, user_id')
                .in('id', studentDetailIds);

            const userIds = (detailRows || []).map((d: any) => d.user_id);
            const { data: profileRows } = userIds.length > 0
                ? await supabase.from('profiles').select('id, full_name').in('id', userIds)
                : { data: [] };

            // Build sdId → name map
            const userIdMap = new Map((detailRows || []).map((d: any) => [d.id, d.user_id]));
            const nameMap = new Map((profileRows || []).map((p: any) => [p.id, p.full_name]));
            const sdNameMap = new Map<string, string>();
            studentDetailIds.forEach((sdId) => {
                const uid = userIdMap.get(sdId);
                if (uid) sdNameMap.set(sdId as string, nameMap.get(uid) || 'Unknown');
            });

            const enriched = allSessions.map((s: any) => ({
                ...s,
                student_name: sdNameMap.get(s.student_id) || 'Unknown',
            }));

            setSessions(enriched);

            // Find days in current month with sessions
            const days = new Set<number>();
            enriched.forEach((s: any) => {
                const d = new Date(s.session_date);
                if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
                    days.add(d.getDate());
                }
            });
            setSessionDays(days);
        }
    }

    // Sessions for selected day
    const dayStr = selectedDay
        ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`
        : null;
    const daySessions = dayStr
        ? sessions.filter((s) => s.session_date === dayStr)
        : [];

    // Upcoming sessions (future dates)
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const recentSessions = sessions.slice(0, 5);

    return (
        <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh' }}>
            <div style={{ maxWidth: '900px', margin: '0 auto', padding: 'var(--space-6) var(--space-4)' }}>
                {/* Calendar Card */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                        <h2 style={{ margin: 0 }}>Counselling Schedule</h2>
                        <span className="badge badge-primary">{currentMonth}</span>
                    </div>

                    {/* Calendar Grid */}
                    <div style={{
                        display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)',
                        gap: '4px', textAlign: 'center', marginBottom: '24px',
                    }}>
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                            <div key={d} style={{ fontWeight: 600, fontSize: '12px', color: 'var(--color-text-secondary)', padding: '8px 4px' }}>{d}</div>
                        ))}
                        {Array.from({ length: firstDay }, (_, i) => (
                            <div key={`empty-${i}`} />
                        ))}
                        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                            const hasSession = sessionDays.has(d);
                            const isSelected = selectedDay === d;
                            const isToday = d === currentDay;
                            return (
                                <div key={d}
                                    onClick={() => setSelectedDay(isSelected ? null : d)}
                                    style={{
                                        padding: '10px 4px', borderRadius: '8px', cursor: 'pointer',
                                        background: isSelected ? 'var(--color-primary)' : isToday ? 'var(--color-primary-light)' : 'transparent',
                                        color: isSelected ? 'white' : isToday ? 'var(--color-primary)' : 'inherit',
                                        fontSize: '14px', fontWeight: isToday || isSelected ? 600 : 400,
                                        transition: 'all 200ms',
                                        position: 'relative',
                                    }}>
                                    {d}
                                    {hasSession && (
                                        <div style={{
                                            width: '6px', height: '6px', borderRadius: '50%',
                                            background: isSelected ? 'white' : 'var(--color-primary)',
                                            position: 'absolute', bottom: '4px', left: '50%', transform: 'translateX(-50%)',
                                        }} />
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Selected Day Sessions */}
                    {selectedDay && (
                        <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '16px' }}>
                            <h4 style={{ margin: '0 0 12px 0' }}>Sessions on {selectedDay} {currentMonth}</h4>
                            {daySessions.length === 0 ? (
                                <p className="body-small" style={{ color: 'var(--color-text-secondary)' }}>No sessions on this day.</p>
                            ) : (
                                daySessions.map((s: any) => (
                                    <div key={s.id} style={{
                                        padding: '12px', borderRadius: '8px', background: 'var(--color-bg-page)',
                                        marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '12px',
                                    }}>
                                        <MessageSquare size={16} color="var(--color-primary)" />
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontWeight: 600, fontSize: '14px' }}>{s.student_name}</div>
                                            <div className="caption">{(s.topics || []).join(', ')}</div>
                                        </div>
                                        <span className={`badge ${s.improvement_level === 'Significant' ? 'badge-success' : s.improvement_level === 'Needs Attention' ? 'badge-error' : 'badge-warning'}`}>
                                            {s.improvement_level}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>

                {/* Recent Sessions */}
                <div className="card card-lg">
                    <h3 style={{ margin: '0 0 16px 0' }}>Recent Sessions</h3>
                    {recentSessions.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-secondary)' }}>
                            <Clock size={40} style={{ marginBottom: '12px', opacity: 0.4 }} />
                            <p style={{ margin: '0 0 4px 0', fontWeight: 500 }}>No sessions yet</p>
                            <p className="body-small">Counselling sessions will appear here once created.</p>
                        </div>
                    ) : (
                        recentSessions.map((s: any) => (
                            <div key={s.id} style={{
                                display: 'flex', alignItems: 'center', gap: '12px',
                                padding: '12px', borderBottom: '1px solid var(--color-border)',
                            }}>
                                <div style={{
                                    width: '40px', height: '40px', borderRadius: '50%',
                                    background: 'var(--color-primary-light)', color: 'var(--color-primary)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '14px', fontWeight: 600, flexShrink: 0,
                                }}>
                                    {s.student_name?.charAt(0)}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{s.student_name}</div>
                                    <div className="caption">{formatDate(s.session_date, 'long')} • {(s.topics || []).join(', ')}</div>
                                </div>
                                <div style={{ display: 'flex', gap: '4px', fontSize: '11px' }}>
                                    {s.faculty_signed && <span style={{ color: 'var(--color-success)' }}>✓ Faculty</span>}
                                    {s.student_signed && <span style={{ color: 'var(--color-success)' }}>✓ Student</span>}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

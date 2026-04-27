'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, Check, Paperclip, Download, MessageSquare } from 'lucide-react';
import { getImprovementColor, formatDate } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';

const topicOptions = ['Academic Results', 'Attendance', 'Event Participation', 'Discipline', 'Personal', 'Other'];

const badgeClass: Record<string, string> = {
    success: 'badge-success',
    warning: 'badge-warning',
    error: 'badge-error',
    neutral: 'badge-neutral',
};

export default function CounsellingPage() {
    const { user } = useAuthStore();
    const [sessions, setSessions] = useState<any[]>([]);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [signing, setSigning] = useState<string | null>(null);
    const [mentorName, setMentorName] = useState<string>('');

    useEffect(() => {
        if (user) loadSessions();
    }, [user]);

    async function loadSessions() {
        if (!user) return;
        setLoading(true);

        // Get student_detail id
        const { data: details } = await supabase
            .from('student_details')
            .select('id, mentor_id')
            .eq('user_id', user.id)
            .single();

        if (!details) { setLoading(false); return; }

        // Get mentor name
        if (details.mentor_id) {
            const { data: mentor } = await supabase.from('profiles').select('full_name').eq('id', details.mentor_id).single();
            if (mentor) setMentorName(mentor.full_name);
        }

        // Get sessions
        const { data: sess } = await supabase
            .from('counselling_sessions')
            .select('*')
            .eq('student_id', details.id)
            .order('session_date', { ascending: false });

        setSessions(sess || []);
        setLoading(false);
    }

    async function signSession(sessionId: string) {
        setSigning(sessionId);

        await supabase
            .from('counselling_sessions')
            .update({
                student_signed: true,
                student_signed_at: new Date().toISOString(),
            })
            .eq('id', sessionId);

        // Update locally
        setSessions(sessions.map((s) =>
            s.id === sessionId ? { ...s, student_signed: true, student_signed_at: new Date().toISOString() } : s
        ));
        setSigning(null);
    }

    return (
        <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh' }}>
            <div className="layout-single-wide">
                <div className="card card-lg">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                        <div>
                            <h2 style={{ margin: '0 0 4px 0' }}>Counselling Details</h2>
                            {mentorName && (
                                <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                                    Mentor: <strong>{mentorName}</strong>
                                </p>
                            )}
                        </div>
                        <span className="badge badge-primary">{sessions.length} session{sessions.length !== 1 ? 's' : ''}</span>
                    </div>

                    {loading ? (
                        <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--color-text-secondary)' }}>
                            <p>Loading sessions...</p>
                        </div>
                    ) : sessions.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--color-text-secondary)' }}>
                            <MessageSquare size={40} style={{ marginBottom: '12px', opacity: 0.4 }} />
                            <p style={{ margin: '0 0 8px 0', fontWeight: 500, fontSize: '16px' }}>No counselling sessions yet</p>
                            <p className="body-small">Your counselling sessions with your mentor will appear here.</p>
                        </div>
                    ) : (
                        sessions.map((session) => {
                            const isExpanded = expanded === session.id;
                            const color = getImprovementColor(session.improvement_level);

                            return (
                                <div key={session.id} style={{
                                    border: '1px solid var(--color-border)',
                                    borderRadius: '8px',
                                    marginBottom: '12px',
                                    overflow: 'hidden',
                                }}>
                                    {/* Collapsed Bar */}
                                    <button
                                        onClick={() => setExpanded(isExpanded ? null : session.id)}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '16px 20px',
                                            background: isExpanded ? 'var(--color-bg-page)' : 'var(--color-bg-card)',
                                            border: 'none',
                                            cursor: 'pointer',
                                            gap: '12px',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1 }}>
                                            <span style={{ fontWeight: 600, fontSize: '14px', whiteSpace: 'nowrap' }}>
                                                {formatDate(session.session_date, 'long')}
                                            </span>
                                            <span style={{ fontSize: '14px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {(session.topics || []).join(', ')}
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <span className={`badge ${badgeClass[color]}`}>{session.improvement_level}</span>
                                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                        </div>
                                    </button>

                                    {/* Expanded Content */}
                                    {isExpanded && (
                                        <div style={{
                                            padding: '20px',
                                            borderLeft: '4px solid var(--color-primary)',
                                            background: 'var(--color-bg-card)',
                                        }}>
                                            {/* Topics */}
                                            <div style={{ marginBottom: '16px' }}>
                                                <label className="input-label" style={{ marginBottom: '8px' }}>Topics Discussed</label>
                                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                                    {topicOptions.map((topic) => {
                                                        const checked = (session.topics || []).includes(topic);
                                                        return (
                                                            <span key={topic} style={{
                                                                padding: '6px 14px',
                                                                borderRadius: '20px',
                                                                fontSize: '13px',
                                                                fontWeight: 500,
                                                                background: checked ? 'var(--color-primary)' : 'var(--color-bg-page)',
                                                                color: checked ? 'white' : 'var(--color-text-secondary)',
                                                                border: checked ? 'none' : '1px solid var(--color-border)',
                                                            }}>
                                                                {checked ? '✓ ' : ''}{topic}
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Notes */}
                                            <div style={{ marginBottom: '16px' }}>
                                                <label className="input-label">Detailed Notes</label>
                                                <div style={{
                                                    padding: '12px 16px',
                                                    background: 'var(--color-bg-page)',
                                                    borderRadius: '8px',
                                                    fontSize: '14px',
                                                    lineHeight: '22px',
                                                    color: 'var(--color-text-primary)',
                                                }}>
                                                    {session.notes}
                                                </div>
                                            </div>

                                            {/* Improvement */}
                                            <div style={{ marginBottom: '16px' }}>
                                                <label className="input-label">Level of Improvement</label>
                                                <span className={`badge ${badgeClass[color]}`} style={{ fontSize: '14px', padding: '6px 16px' }}>
                                                    {session.improvement_level}
                                                </span>
                                            </div>

                                            {/* Signatures */}
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                                                <div style={{
                                                    padding: '12px 16px',
                                                    background: session.student_signed ? '#E1F5E8' : 'var(--color-bg-page)',
                                                    borderRadius: '8px',
                                                }}>
                                                    <label className="input-label" style={{ marginBottom: '6px' }}>Student Signature</label>
                                                    {session.student_signed ? (
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--color-success)' }}>
                                                            <Check size={16} /> Signed on {formatDate(session.student_signed_at, 'long')}
                                                        </div>
                                                    ) : (
                                                        <button className="btn btn-primary-sm" style={{ marginTop: '4px' }}
                                                            onClick={() => signSession(session.id)}
                                                            disabled={signing === session.id}>
                                                            {signing === session.id ? 'Signing...' : 'Sign'}
                                                        </button>
                                                    )}
                                                </div>
                                                <div style={{
                                                    padding: '12px 16px',
                                                    background: session.faculty_signed ? '#E1F5E8' : 'var(--color-bg-page)',
                                                    borderRadius: '8px',
                                                }}>
                                                    <label className="input-label" style={{ marginBottom: '6px' }}>Faculty Signature</label>
                                                    {session.faculty_signed ? (
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--color-success)' }}>
                                                            <Check size={16} /> Signed on {formatDate(session.faculty_signed_at, 'long')}
                                                        </div>
                                                    ) : (
                                                        <span className="body-small" style={{ color: 'var(--color-text-secondary)' }}>Pending</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
}

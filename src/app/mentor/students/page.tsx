'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import { UserPlus, Users, Check } from 'lucide-react';

interface UnassignedStudent {
    user_id: string;
    full_name: string;
    email: string;
    department: string;
    student_id: string;
    created_at: string;
}

interface AssignedStudent {
    user_id: string;
    full_name: string;
    email: string;
    department: string;
    student_id: string;
}

export default function MentorStudentsPage() {
    const { user } = useAuthStore();
    const [unassigned, setUnassigned] = useState<UnassignedStudent[]>([]);
    const [assigned, setAssigned] = useState<AssignedStudent[]>([]);
    const [loading, setLoading] = useState(true);
    const [accepting, setAccepting] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState('');

    useEffect(() => {
        if (user) loadStudents();
    }, [user]);

    async function loadStudents() {
        setLoading(true);

        // Fetch unassigned students (no mentor)
        const { data: unassignedDetails } = await supabase
            .from('student_details')
            .select('user_id, student_id, created_at')
            .is('mentor_id', null);

        if (unassignedDetails && unassignedDetails.length > 0) {
            const userIds = unassignedDetails.map((d: { user_id: string }) => d.user_id);
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, email, department')
                .in('id', userIds);

            const profileMap = new Map(profiles?.map((p: { id: string }) => [p.id, p]) || []);
            const enriched: UnassignedStudent[] = unassignedDetails.map((d: { user_id: string; student_id: string; created_at: string }) => {
                const p = profileMap.get(d.user_id) as { full_name: string; email: string; department?: string } | undefined;
                return {
                    user_id: d.user_id,
                    full_name: p?.full_name || 'Unknown',
                    email: p?.email || '',
                    department: p?.department || '—',
                    student_id: d.student_id || '—',
                    created_at: d.created_at,
                };
            });
            setUnassigned(enriched);
        }

        // Fetch my assigned students
        const { data: assignedDetails } = await supabase
            .from('student_details')
            .select('user_id, student_id')
            .eq('mentor_id', user!.id);

        if (assignedDetails && assignedDetails.length > 0) {
            const userIds = assignedDetails.map((d: { user_id: string }) => d.user_id);
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, email, department')
                .in('id', userIds);

            const profileMap = new Map(profiles?.map((p: { id: string }) => [p.id, p]) || []);
            const enriched: AssignedStudent[] = assignedDetails.map((d: { user_id: string; student_id: string }) => {
                const p = profileMap.get(d.user_id) as { full_name: string; email: string; department?: string } | undefined;
                return {
                    user_id: d.user_id,
                    full_name: p?.full_name || 'Unknown',
                    email: p?.email || '',
                    department: p?.department || '—',
                    student_id: d.student_id || '—',
                };
            });
            setAssigned(enriched);
        }

        setLoading(false);
    }

    async function acceptStudent(studentUserId: string) {
        setAccepting(studentUserId);

        const { error } = await supabase
            .from('student_details')
            .update({ mentor_id: user!.id })
            .eq('user_id', studentUserId);

        if (!error) {
            const accepted = unassigned.find((s) => s.user_id === studentUserId);
            setUnassigned(unassigned.filter((s) => s.user_id !== studentUserId));
            if (accepted) {
                setAssigned([...assigned, {
                    user_id: accepted.user_id,
                    full_name: accepted.full_name,
                    email: accepted.email,
                    department: accepted.department,
                    student_id: accepted.student_id,
                }]);
            }
            setSuccessMsg(`${accepted?.full_name || 'Student'} has been assigned to you!`);
            setTimeout(() => setSuccessMsg(''), 3000);
        }

        setAccepting(null);
    }

    if (loading) {
        return (
            <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p style={{ color: 'var(--color-text-secondary)' }}>Loading students...</p>
            </div>
        );
    }

    return (
        <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh' }}>
            <div style={{ maxWidth: '900px', margin: '0 auto', padding: 'var(--space-6) var(--space-4)' }}>

                {/* Success Toast */}
                {successMsg && (
                    <div style={{
                        padding: '12px 16px', borderRadius: '8px', marginBottom: '16px',
                        background: '#e6f9ef', color: 'var(--color-success)',
                        fontWeight: 500, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px',
                    }}>
                        <Check size={16} /> {successMsg}
                    </div>
                )}

                {/* Unassigned Students */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <div>
                            <h2 style={{ margin: '0 0 4px 0' }}>Unassigned Students</h2>
                            <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                                Students who don&apos;t have a mentor yet. Accept them to add to your mentee list.
                            </p>
                        </div>
                        {unassigned.length > 0 && (
                            <span className="badge badge-warning">{unassigned.length} waiting</span>
                        )}
                    </div>

                    {unassigned.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-secondary)' }}>
                            <UserPlus size={40} style={{ marginBottom: '12px', opacity: 0.4 }} />
                            <p style={{ margin: '0 0 4px 0', fontWeight: 500 }}>No unassigned students</p>
                            <p className="body-small">All registered students have been assigned to mentors.</p>
                        </div>
                    ) : (
                        unassigned.map((student) => (
                            <div key={student.user_id} style={{
                                display: 'flex', alignItems: 'center', gap: '12px',
                                padding: '14px 16px', borderRadius: '8px',
                                marginBottom: '8px', border: '1px solid var(--color-border)',
                            }}>
                                <div style={{
                                    width: '48px', height: '48px', borderRadius: '50%',
                                    background: 'var(--color-warning)', color: 'white',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '18px', fontWeight: 600, flexShrink: 0,
                                }}>
                                    {student.full_name.charAt(0).toUpperCase()}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{student.full_name}</div>
                                    <div className="body-small" style={{ color: 'var(--color-text-secondary)' }}>
                                        {student.department} &nbsp;·&nbsp; {student.student_id} &nbsp;·&nbsp; {student.email}
                                    </div>
                                </div>
                                <button
                                    className="btn btn-primary-sm"
                                    style={{ gap: '6px', flexShrink: 0 }}
                                    disabled={accepting === student.user_id}
                                    onClick={() => acceptStudent(student.user_id)}
                                >
                                    <UserPlus size={14} />
                                    {accepting === student.user_id ? 'Adding...' : 'Accept Student'}
                                </button>
                            </div>
                        ))
                    )}
                </div>

                {/* My Assigned Students */}
                <div className="card card-lg">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <h2 style={{ margin: 0 }}>My Students</h2>
                        <span className="badge badge-primary">{assigned.length} mentees</span>
                    </div>

                    {assigned.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-secondary)' }}>
                            <Users size={40} style={{ marginBottom: '12px', opacity: 0.4 }} />
                            <p style={{ margin: '0 0 4px 0', fontWeight: 500 }}>No students assigned</p>
                            <p className="body-small">Accept students from the list above to add them as your mentees.</p>
                        </div>
                    ) : (
                        assigned.map((student) => (
                            <div key={student.user_id} style={{
                                display: 'flex', alignItems: 'center', gap: '12px',
                                padding: '14px 16px', borderRadius: '8px',
                                marginBottom: '8px', border: '1px solid var(--color-border)',
                            }}>
                                <div style={{
                                    width: '48px', height: '48px', borderRadius: '50%',
                                    background: 'var(--color-primary-light)', color: 'var(--color-primary)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '18px', fontWeight: 600, flexShrink: 0,
                                }}>
                                    {student.full_name.charAt(0).toUpperCase()}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{student.full_name}</div>
                                    <div className="body-small" style={{ color: 'var(--color-text-secondary)' }}>
                                        {student.department} &nbsp;·&nbsp; {student.student_id}
                                    </div>
                                </div>
                                <span className="badge badge-success" style={{ fontSize: '11px' }}>
                                    <Check size={12} style={{ marginRight: '4px' }} /> Assigned
                                </span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

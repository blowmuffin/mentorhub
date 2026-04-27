'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import { Check, ArrowLeftRight } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export default function TransferPage() {
    const { user } = useAuthStore();
    const [selectedStudent, setSelectedStudent] = useState('');
    const [selectedMentor, setSelectedMentor] = useState('');
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');

    const [students, setStudents] = useState<{ id: string; userId: string; name: string; studentId: string }[]>([]);
    const [mentors, setMentors] = useState<{ id: string; name: string; dept: string; menteeCount: number }[]>([]);
    const [transferHistory, setTransferHistory] = useState<any[]>([]);

    useEffect(() => {
        if (user) loadData();
    }, [user]);

    async function loadData() {
        if (!user) return;

        // Parallel: students, other mentors, mentee counts, transfers
        const [detailsRes, allMentorsRes, allDetailsRes, transfersRes] = await Promise.all([
            supabase.from('student_details').select('id, user_id, student_id').eq('mentor_id', user.id),
            supabase.from('profiles').select('id, full_name, department').eq('role', 'mentor').neq('id', user.id),
            supabase.from('student_details').select('mentor_id'),
            supabase.from('mentor_transfers').select('*').or(`from_mentor_id.eq.${user.id},to_mentor_id.eq.${user.id}`).order('created_at', { ascending: false }),
        ]);

        // Students
        const details = detailsRes.data || [];
        if (details.length > 0) {
            const userIds = details.map((d: any) => d.user_id);
            const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', userIds);
            const profileMap = new Map(profiles?.map((p: any) => [p.id, p]) || []);
            setStudents(details.map((d: any) => ({
                id: d.id, userId: d.user_id,
                name: (profileMap.get(d.user_id) as any)?.full_name || 'Unknown',
                studentId: d.student_id || '—',
            })));
        }

        // Mentors with counts from memory
        if (allMentorsRes.data) {
            const countMap = new Map<string, number>();
            (allDetailsRes.data || []).forEach((d: any) => {
                if (d.mentor_id) countMap.set(d.mentor_id, (countMap.get(d.mentor_id) || 0) + 1);
            });
            setMentors(allMentorsRes.data.map((m: any) => ({
                id: m.id, name: m.full_name, dept: m.department || '—',
                menteeCount: countMap.get(m.id) || 0,
            })));
        }

        // Transfer history — batch all profile lookups
        const transfers = transfersRes.data || [];
        if (transfers.length > 0) {
            const allUserIds = [...new Set(transfers.flatMap((t: any) => [t.student_user_id, t.from_mentor_id, t.to_mentor_id].filter(Boolean)))];
            const { data: allProfiles } = await supabase.from('profiles').select('id, full_name').in('id', allUserIds);
            const nameMap = new Map((allProfiles || []).map((p: any) => [p.id, p.full_name]));

            setTransferHistory(transfers.map((t: any) => ({
                ...t,
                student_name: nameMap.get(t.student_user_id) || 'Unknown',
                from_name: nameMap.get(t.from_mentor_id) || 'Unknown',
                to_name: nameMap.get(t.to_mentor_id) || 'Unknown',
            })));
        }
    }

    async function submitTransfer() {
        if (!selectedStudent || !selectedMentor || !reason || !user) return;
        setSubmitting(true);

        const student = students.find((s) => s.id === selectedStudent);

        await supabase.from('mentor_transfers').insert({
            student_user_id: student?.userId,
            from_mentor_id: user.id,
            to_mentor_id: selectedMentor,
            reason,
            status: 'Pending',
        });

        setSelectedStudent('');
        setSelectedMentor('');
        setReason('');
        setSubmitting(false);
        setSuccessMsg('Transfer request submitted!');
        setTimeout(() => setSuccessMsg(''), 3000);
        loadData();
    }

    const statusBadge: Record<string, string> = {
        Approved: 'badge-success',
        Pending: 'badge-warning',
        Rejected: 'badge-error',
    };

    return (
        <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh' }}>
            <div style={{ maxWidth: '700px', margin: '0 auto', padding: 'var(--space-6) var(--space-4)' }}>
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

                {/* Transfer Form */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <h2 style={{ margin: '0 0 4px 0' }}>Transfer Student to Another Mentor</h2>
                    <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: '0 0 24px 0' }}>
                        Initiate a student transfer to another faculty mentor
                    </p>

                    <div style={{ marginBottom: '20px' }}>
                        <label className="input-label">Step 1 — Select Student</label>
                        <select className="input" value={selectedStudent} onChange={(e) => setSelectedStudent(e.target.value)} style={{ cursor: 'pointer' }}>
                            <option value="">Select a student...</option>
                            {students.map((s) => (
                                <option key={s.id} value={s.id}>{s.name} — {s.studentId}</option>
                            ))}
                        </select>
                    </div>

                    <div style={{ marginBottom: '20px' }}>
                        <label className="input-label">Step 2 — Select Target Mentor</label>
                        <select className="input" value={selectedMentor} onChange={(e) => setSelectedMentor(e.target.value)} style={{ cursor: 'pointer' }}>
                            <option value="">Select a mentor...</option>
                            {mentors.map((m) => (
                                <option key={m.id} value={m.id}>{m.name} — {m.dept} ({m.menteeCount} mentees)</option>
                            ))}
                        </select>
                    </div>

                    <div style={{ marginBottom: '24px' }}>
                        <label className="input-label">Step 3 — Reason for Transfer</label>
                        <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)}
                            placeholder="e.g., Student has expressed interest in specializing in AI/ML which aligns with the mentor's expertise..." />
                    </div>

                    <button className="btn btn-primary" style={{ width: '100%' }}
                        onClick={submitTransfer}
                        disabled={submitting || !selectedStudent || !selectedMentor || !reason}>
                        <ArrowLeftRight size={16} /> {submitting ? 'Submitting...' : 'Initiate Transfer'}
                    </button>
                </div>

                {/* Transfer History */}
                <div className="card card-lg">
                    <h3 style={{ margin: '0 0 16px 0' }}>Transfer History</h3>
                    {transferHistory.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-secondary)' }}>
                            <p style={{ margin: '0 0 4px 0', fontWeight: 500 }}>No transfers yet</p>
                            <p className="body-small">Transfer requests will appear here once initiated.</p>
                        </div>
                    ) : (
                        <div className="table-wrapper">
                            <table className="table">
                                <thead><tr><th>Student</th><th>From</th><th>To</th><th>Date</th><th>Status</th></tr></thead>
                                <tbody>
                                    {transferHistory.map((t) => (
                                        <tr key={t.id}>
                                            <td style={{ fontWeight: 600 }}>{t.student_name}</td>
                                            <td>{t.from_name}</td>
                                            <td>{t.to_name}</td>
                                            <td className="caption">{formatDate(t.created_at, 'short')}</td>
                                            <td><span className={`badge ${statusBadge[t.status] || 'badge-neutral'}`}>{t.status}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import {
    LayoutDashboard, Users, Briefcase, Link2, ArrowLeftRight, Settings,
    UserPlus, Check, X, AlertTriangle, Search,
} from 'lucide-react';

const sidebarItems = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Students', icon: Users },
    { label: 'Mentors', icon: Briefcase },
    { label: 'Allocations', icon: Link2 },
    { label: 'Transfer Requests', icon: ArrowLeftRight },
];

export default function AdminPage() {
    const { user, signOut } = useAuthStore();
    const [activePage, setActivePage] = useState('Dashboard');

    const [stats, setStats] = useState({ students: 0, mentors: 0, unallocated: 0, pendingTransfers: 0 });
    const [mentorData, setMentorData] = useState<any[]>([]);
    const [studentList, setStudentList] = useState<any[]>([]);
    const [transferRequests, setTransferRequests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState('');

    // Allocation state
    const [selectedStudent, setSelectedStudent] = useState('');
    const [selectedMentor, setSelectedMentor] = useState('');
    const [allocating, setAllocating] = useState(false);

    useEffect(() => { loadAdminData(); }, []);

    function showSuccess(msg: string) {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(''), 3000);
    }

    async function loadAdminData() {
        setLoading(true);

        const [studentCountRes, mentorCountRes, unallocatedRes, pendingRes, mentorsRes, studentsRes, allDetailsRes, transfersRes] = await Promise.all([
            supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
            supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'mentor'),
            supabase.from('student_details').select('id', { count: 'exact', head: true }).is('mentor_id', null),
            supabase.from('mentor_transfers').select('id', { count: 'exact', head: true }).eq('status', 'Pending'),
            supabase.from('profiles').select('id, full_name, department').eq('role', 'mentor'),
            supabase.from('profiles').select('id, full_name, department, email').eq('role', 'student'),
            supabase.from('student_details').select('id, user_id, mentor_id, student_id'),
            supabase.from('mentor_transfers').select('*').order('created_at', { ascending: false }),
        ]);

        setStats({
            students: studentCountRes.count || 0,
            mentors: mentorCountRes.count || 0,
            unallocated: unallocatedRes.count || 0,
            pendingTransfers: pendingRes.count || 0,
        });

        const allDetails = allDetailsRes.data || [];
        const mentorCountMap = new Map<string, number>();
        allDetails.forEach((d: any) => {
            if (d.mentor_id) mentorCountMap.set(d.mentor_id, (mentorCountMap.get(d.mentor_id) || 0) + 1);
        });

        if (mentorsRes.data) {
            setMentorData(mentorsRes.data.map((m: any) => ({
                ...m, assigned: mentorCountMap.get(m.id) || 0, capacity: 15,
            })));
        }

        if (studentsRes.data) {
            const detailMap = new Map(allDetails.map((d: any) => [d.user_id, d]));
            const mentorNameMap = new Map(mentorsRes.data?.map((m: any) => [m.id, m.full_name]) || []);

            setStudentList(studentsRes.data.map((s: any) => {
                const detail = detailMap.get(s.id) as any;
                return {
                    ...s,
                    detail_id: detail?.id,
                    student_id: detail?.student_id || '—',
                    mentor_id: detail?.mentor_id,
                    mentor: detail?.mentor_id ? (mentorNameMap.get(detail.mentor_id) || 'Unknown') : 'Unassigned',
                    hasMentor: !!detail?.mentor_id,
                };
            }));
        }

        // Enrich transfer requests
        if (transfersRes.data) {
            const allProfileIds = new Set<string>();
            transfersRes.data.forEach((t: any) => {
                if (t.from_mentor_id) allProfileIds.add(t.from_mentor_id);
                if (t.to_mentor_id) allProfileIds.add(t.to_mentor_id);
                if (t.student_user_id) allProfileIds.add(t.student_user_id);
            });

            const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', Array.from(allProfileIds));
            const nameMap = new Map(profiles?.map((p: any) => [p.id, p.full_name]) || []);

            // Also get student names from student_details
            const studentDetailIds = transfersRes.data.map((t: any) => t.student_detail_id).filter(Boolean);
            let studentNameMap = new Map<string, string>();
            if (studentDetailIds.length > 0) {
                const { data: sds } = await supabase.from('student_details').select('id, user_id').in('id', studentDetailIds);
                if (sds) {
                    sds.forEach((sd: any) => {
                        const name = nameMap.get(sd.user_id);
                        if (name) studentNameMap.set(sd.id, name);
                    });
                }
            }

            setTransferRequests(transfersRes.data.map((t: any) => ({
                ...t,
                from_name: nameMap.get(t.from_mentor_id) || 'Unknown',
                to_name: nameMap.get(t.to_mentor_id) || 'Unknown',
                student_name: nameMap.get(t.student_user_id) || studentNameMap.get(t.student_detail_id) || '—',
            })));
        }

        setLoading(false);
    }

    async function allocateStudent() {
        if (!selectedStudent || !selectedMentor) return;
        setAllocating(true);
        const student = studentList.find((s) => s.id === selectedStudent);
        if (student?.detail_id) {
            await supabase.from('student_details').update({ mentor_id: selectedMentor }).eq('id', student.detail_id);
        }
        setSelectedStudent('');
        setSelectedMentor('');
        setAllocating(false);
        showSuccess('Student allocated successfully!');
        loadAdminData();
    }

    async function handleTransfer(transferId: string, approve: boolean) {
        setProcessingId(transferId);
        const transfer = transferRequests.find((t) => t.id === transferId);

        await supabase.from('mentor_transfers').update({
            status: approve ? 'Approved' : 'Rejected',
        }).eq('id', transferId);

        if (approve && transfer) {
            // Update the student's mentor
            if (transfer.student_detail_id) {
                await supabase.from('student_details').update({ mentor_id: transfer.to_mentor_id }).eq('id', transfer.student_detail_id);
            }
        }

        setProcessingId(null);
        showSuccess(approve ? 'Transfer approved!' : 'Transfer rejected.');
        loadAdminData();
    }

    const unallocatedStudents = studentList.filter((s) => !s.hasMentor);
    const filteredStudents = studentList.filter((s) =>
        s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div style={{ display: 'flex', minHeight: '100vh' }}>
            {/* Success Toast */}
            {successMsg && (
                <div style={{
                    position: 'fixed', top: '16px', right: '16px', zIndex: 1000,
                    padding: '12px 16px', borderRadius: '12px',
                    background: '#e6f9ef', color: 'var(--color-success)',
                    fontWeight: 500, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                }}>
                    <Check size={16} /> {successMsg}
                </div>
            )}

            {/* Dark Sidebar */}
            <aside style={{
                width: '240px', background: '#0F172A', padding: '20px 0',
                display: 'flex', flexDirection: 'column', flexShrink: 0,
                position: 'sticky', top: 0, height: '100vh',
            }}>
                <div style={{ padding: '0 20px', marginBottom: '32px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ color: 'white', fontWeight: 700, fontSize: '14px' }}>M</span>
                    </div>
                    <span style={{ color: 'white', fontSize: '18px', fontWeight: 700 }}>MentorHub</span>
                </div>

                <nav style={{ flex: 1 }}>
                    {sidebarItems.map((item) => (
                        <button key={item.label} onClick={() => setActivePage(item.label)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '12px', width: '100%',
                                padding: '12px 20px',
                                background: activePage === item.label ? 'rgba(255,255,255,0.08)' : 'transparent',
                                border: 'none',
                                borderLeft: activePage === item.label ? '3px solid var(--color-primary)' : '3px solid transparent',
                                color: activePage === item.label ? 'white' : '#94A3B8',
                                fontSize: '14px', cursor: 'pointer', transition: 'all 200ms', textAlign: 'left',
                            }}>
                            <item.icon size={18} /> {item.label}
                            {item.label === 'Transfer Requests' && stats.pendingTransfers > 0 && (
                                <span style={{
                                    marginLeft: 'auto', background: '#CC1016', color: 'white',
                                    borderRadius: '10px', padding: '1px 7px', fontSize: '11px', fontWeight: 600,
                                }}>{stats.pendingTransfers}</span>
                            )}
                        </button>
                    ))}
                </nav>

                <div style={{ padding: '16px 20px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                        width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)', color: 'white',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 600,
                    }}>{user?.full_name?.charAt(0)?.toUpperCase() || 'A'}</div>
                    <div style={{ flex: 1 }}>
                        <div style={{ color: 'white', fontSize: '13px', fontWeight: 500 }}>{user?.full_name || 'Admin'}</div>
                        <div style={{ color: '#94A3B8', fontSize: '11px' }}>{user?.email || ''}</div>
                    </div>
                </div>

                <div style={{ padding: '0 20px', paddingBottom: '12px' }}>
                    <button onClick={signOut} style={{
                        width: '100%', padding: '8px', background: 'rgba(255,255,255,0.06)', border: 'none',
                        color: '#94A3B8', fontSize: '13px', borderRadius: '8px', cursor: 'pointer',
                    }}>Sign Out</button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="gradient-mesh" style={{ flex: 1, padding: 'var(--space-7)' }}>
                {/* DASHBOARD VIEW */}
                {activePage === 'Dashboard' && (
                    <>
                        <h1 style={{ margin: '0 0 var(--space-6) 0' }}>Dashboard Overview</h1>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
                            {[
                                { label: 'Total Students', value: stats.students, icon: Users, color: '#0A66C2', bg: '#D0E8FF' },
                                { label: 'Total Mentors', value: stats.mentors, icon: Briefcase, color: '#057642', bg: '#E1F5E8' },
                                { label: 'Unallocated', value: stats.unallocated, icon: UserPlus, color: '#E7A33E', bg: '#FFF4E0' },
                                { label: 'Pending Transfers', value: stats.pendingTransfers, icon: ArrowLeftRight, color: '#7C3AED', bg: '#EDE9FE' },
                            ].map((stat) => (
                                <div key={stat.label} className="stat-card animate-fade-up"
                                    style={{ '--stat-accent': stat.color, '--stat-gradient': `linear-gradient(135deg, ${stat.color}, ${stat.color}dd)` } as any}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div>
                                            <div className="stat-card-value">{stat.value}</div>
                                            <div className="stat-card-label">{stat.label}</div>
                                        </div>
                                        <div className="stat-card-icon" style={{ background: stat.bg }}>
                                            <stat.icon size={20} color={stat.color} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="card" style={{ borderRadius: '16px' }}>
                            <h2 style={{ margin: '0 0 20px 0' }}>Mentor Allocation Overview</h2>
                            {mentorData.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-secondary)' }}>
                                    <Briefcase size={40} style={{ marginBottom: '12px', opacity: 0.3 }} />
                                    <p style={{ margin: '0 0 4px 0', fontWeight: 500 }}>No mentors registered yet</p>
                                </div>
                            ) : (
                                <div className="table-wrapper">
                                    <table className="table">
                                        <thead><tr><th>Mentor Name</th><th>Department</th><th>Mentees</th><th>Capacity</th><th>Utilization</th></tr></thead>
                                        <tbody>
                                            {mentorData.map((m) => {
                                                const pct = Math.round((m.assigned / m.capacity) * 100);
                                                const barColor = pct > 90 ? 'var(--color-error)' : pct > 70 ? 'var(--color-warning)' : 'var(--color-success)';
                                                return (
                                                    <tr key={m.id}>
                                                        <td style={{ fontWeight: 600 }}>{m.full_name}</td>
                                                        <td>{m.department || '—'}</td>
                                                        <td>{m.assigned}/{m.capacity}</td>
                                                        <td>{m.capacity}</td>
                                                        <td><div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <div style={{ flex: 1, maxWidth: '100px', height: '6px', background: 'var(--color-bg-page)', borderRadius: '3px' }}>
                                                                <div style={{ width: `${pct}%`, height: '100%', background: barColor, borderRadius: '3px', transition: 'width 500ms' }} />
                                                            </div>
                                                            <span style={{ fontSize: '12px', fontWeight: 600 }}>{pct}%</span>
                                                        </div></td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {/* STUDENTS VIEW */}
                {activePage === 'Students' && (
                    <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
                            <h1 style={{ margin: 0 }}>All Students</h1>
                            <div style={{ position: 'relative' }}>
                                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-secondary)' }} />
                                <input type="text" placeholder="Search students..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                                    style={{ height: '36px', borderRadius: '24px', background: 'white', border: '1px solid var(--color-border)', paddingLeft: '36px', paddingRight: '12px', fontSize: '14px', width: '240px', outline: 'none' }} />
                            </div>
                        </div>
                        <div className="card" style={{ borderRadius: '16px' }}>
                            {filteredStudents.length === 0 ? (
                                <p style={{ textAlign: 'center', padding: '40px', color: 'var(--color-text-secondary)' }}>No students found</p>
                            ) : (
                                <div className="table-wrapper">
                                    <table className="table">
                                        <thead><tr><th>Name</th><th>Student ID</th><th>Department</th><th>Email</th><th>Mentor</th></tr></thead>
                                        <tbody>
                                            {filteredStudents.map((s) => (
                                                <tr key={s.id}>
                                                    <td style={{ fontWeight: 600 }}>{s.full_name}</td>
                                                    <td>{s.student_id}</td>
                                                    <td>{s.department || '—'}</td>
                                                    <td className="body-small">{s.email}</td>
                                                    <td><span className={`badge ${s.hasMentor ? 'badge-success' : 'badge-warning'}`}>{s.mentor}</span></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {/* MENTORS VIEW */}
                {activePage === 'Mentors' && (
                    <>
                        <h1 style={{ margin: '0 0 var(--space-6) 0' }}>All Mentors</h1>
                        <div className="card" style={{ borderRadius: '16px' }}>
                            {mentorData.length === 0 ? (
                                <p style={{ textAlign: 'center', padding: '40px', color: 'var(--color-text-secondary)' }}>No mentors registered</p>
                            ) : (
                                <div className="table-wrapper">
                                    <table className="table">
                                        <thead><tr><th>Name</th><th>Department</th><th>Students Assigned</th><th>Capacity</th></tr></thead>
                                        <tbody>
                                            {mentorData.map((m) => (
                                                <tr key={m.id}>
                                                    <td style={{ fontWeight: 600 }}>{m.full_name}</td>
                                                    <td>{m.department || '—'}</td>
                                                    <td>{m.assigned}</td>
                                                    <td>{m.capacity}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {/* ALLOCATIONS VIEW */}
                {activePage === 'Allocations' && (
                    <>
                        <h1 style={{ margin: '0 0 var(--space-6) 0' }}>Student-Mentor Allocation</h1>

                        {/* Allocation Form */}
                        <div className="card" style={{ borderRadius: '16px', marginBottom: 'var(--space-6)' }}>
                            <h3 style={{ margin: '0 0 16px 0' }}>Assign Student to Mentor</h3>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '12px', alignItems: 'end' }}>
                                <div>
                                    <label className="input-label">Student (Unallocated)</label>
                                    <select className="input" value={selectedStudent} onChange={(e) => setSelectedStudent(e.target.value)} style={{ cursor: 'pointer' }}>
                                        <option value="">Select student...</option>
                                        {unallocatedStudents.map((s) => (
                                            <option key={s.id} value={s.id}>{s.full_name} ({s.department || 'No dept'})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="input-label">Mentor</label>
                                    <select className="input" value={selectedMentor} onChange={(e) => setSelectedMentor(e.target.value)} style={{ cursor: 'pointer' }}>
                                        <option value="">Select mentor...</option>
                                        {mentorData.map((m) => (
                                            <option key={m.id} value={m.id}>{m.full_name} ({m.assigned}/{m.capacity})</option>
                                        ))}
                                    </select>
                                </div>
                                <button className="btn btn-primary" style={{ height: '48px' }} onClick={allocateStudent}
                                    disabled={!selectedStudent || !selectedMentor || allocating}>
                                    <Link2 size={16} /> {allocating ? 'Allocating...' : 'Allocate'}
                                </button>
                            </div>
                        </div>

                        {/* Unallocated Students List */}
                        <div className="card" style={{ borderRadius: '16px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                <h3 style={{ margin: 0 }}>Unallocated Students</h3>
                                <span className="badge badge-warning">{unallocatedStudents.length} students</span>
                            </div>
                            {unallocatedStudents.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--color-text-secondary)' }}>
                                    <Check size={32} style={{ marginBottom: '8px', opacity: 0.3, color: 'var(--color-success)' }} />
                                    <p style={{ fontWeight: 500, margin: '0 0 4px 0' }}>All students allocated!</p>
                                    <p className="body-small">Every student has been assigned to a mentor.</p>
                                </div>
                            ) : (
                                <div className="table-wrapper">
                                    <table className="table">
                                        <thead><tr><th>Name</th><th>Student ID</th><th>Department</th><th>Email</th></tr></thead>
                                        <tbody>
                                            {unallocatedStudents.map((s) => (
                                                <tr key={s.id}>
                                                    <td style={{ fontWeight: 600 }}>{s.full_name}</td>
                                                    <td>{s.student_id}</td>
                                                    <td>{s.department || '—'}</td>
                                                    <td className="body-small">{s.email}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {/* TRANSFER REQUESTS VIEW */}
                {activePage === 'Transfer Requests' && (
                    <>
                        <h1 style={{ margin: '0 0 var(--space-6) 0' }}>Transfer Requests</h1>

                        {/* Pending Transfers */}
                        {transferRequests.filter((t) => t.status === 'Pending').length > 0 && (
                            <div style={{
                                background: 'linear-gradient(135deg, #FFF4E0 0%, #FDE8E8 100%)',
                                border: '1px solid #FECACA',
                                borderRadius: '16px', padding: '20px', marginBottom: 'var(--space-6)',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                                    <AlertTriangle size={20} color="#E7A33E" />
                                    <h3 style={{ margin: 0, color: '#92400E' }}>Pending Approval</h3>
                                </div>
                                {transferRequests.filter((t) => t.status === 'Pending').map((t) => (
                                    <div key={t.id} style={{
                                        background: 'white', borderRadius: '12px', padding: '16px',
                                        marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '16px',
                                    }}>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '4px' }}>
                                                {t.student_name}
                                            </div>
                                            <div className="body-small" style={{ color: 'var(--color-text-secondary)' }}>
                                                {t.from_name} → {t.to_name}
                                            </div>
                                            {t.reason && (
                                                <div className="body-small" style={{ color: '#92400E', marginTop: '4px', fontStyle: 'italic' }}>
                                                    Reason: {t.reason}
                                                </div>
                                            )}
                                        </div>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                            <button className="btn btn-primary-sm"
                                                style={{ height: '32px', fontSize: '12px', gap: '4px', background: 'var(--color-success)' }}
                                                disabled={processingId === t.id}
                                                onClick={() => handleTransfer(t.id, true)}>
                                                <Check size={14} /> Approve
                                            </button>
                                            <button className="btn btn-outline"
                                                style={{ height: '32px', fontSize: '12px', gap: '4px', color: 'var(--color-error)', borderColor: 'var(--color-error)' }}
                                                disabled={processingId === t.id}
                                                onClick={() => handleTransfer(t.id, false)}>
                                                <X size={14} /> Reject
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* All Transfers History */}
                        <div className="card" style={{ borderRadius: '16px' }}>
                            <h3 style={{ margin: '0 0 16px 0' }}>Transfer History</h3>
                            {transferRequests.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--color-text-secondary)' }}>
                                    <ArrowLeftRight size={32} style={{ marginBottom: '8px', opacity: 0.3 }} />
                                    <p style={{ fontWeight: 500, margin: '0 0 4px 0' }}>No transfer requests</p>
                                    <p className="body-small">Transfer requests from mentors will appear here.</p>
                                </div>
                            ) : (
                                <div className="table-wrapper">
                                    <table className="table">
                                        <thead><tr><th>Student</th><th>From</th><th>To</th><th>Reason</th><th>Status</th></tr></thead>
                                        <tbody>
                                            {transferRequests.map((t) => (
                                                <tr key={t.id}>
                                                    <td style={{ fontWeight: 600 }}>{t.student_name}</td>
                                                    <td>{t.from_name}</td>
                                                    <td>{t.to_name}</td>
                                                    <td className="body-small">{t.reason || '—'}</td>
                                                    <td>
                                                        <span className={`badge ${t.status === 'Approved' ? 'badge-success' : t.status === 'Rejected' ? 'badge-error' : 'badge-warning'}`}>
                                                            {t.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}

'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import { ArrowLeft, Plus, Check, Save, User, BookOpen, Activity, MessageSquare } from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Area, ResponsiveContainer,
} from 'recharts';
import { getAttendanceStatus, getImprovementColor, formatDate, calculateCGPA } from '@/lib/utils';
import Link from 'next/link';

const tabs = ['Overview', 'Semester Details', 'Activities', 'Counselling'];
const topicOptions = ['Academic Results', 'Attendance', 'Event Participation', 'Discipline', 'Personal', 'Other'];
const improvementOptions = ['First Session', 'Significant', 'Moderate', 'Needs Attention'];

export default function MentorStudentDetailPage() {
    const params = useParams();
    const { user } = useAuthStore();
    const studentUserId = params.id as string;

    const [activeTab, setActiveTab] = useState('Overview');
    const [studentProfile, setStudentProfile] = useState<any>(null);
    const [studentDetails, setStudentDetails] = useState<any>(null);
    const [sgpaData, setSgpaData] = useState<any[]>([]);
    const [academicRecords, setAcademicRecords] = useState<any[]>([]);
    const [activities, setActivities] = useState<Record<string, any[]>>({});
    const [sessions, setSessions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Counselling form
    const [showForm, setShowForm] = useState(false);
    const [formTopics, setFormTopics] = useState<string[]>([]);
    const [formNotes, setFormNotes] = useState('');
    const [formImprovement, setFormImprovement] = useState('First Session');
    const [saving, setSaving] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');

    // Semester details
    const [activeSem, setActiveSem] = useState(1);
    const [semesterDetail, setSemesterDetail] = useState<any>(null);
    const [semAttendance, setSemAttendance] = useState<any[]>([]);
    const [semMarks, setSemMarks] = useState<any[]>([]);

    // Faculty remark
    const [facultyRemark, setFacultyRemark] = useState('');

    useEffect(() => {
        loadStudentData();
    }, [studentUserId]);

    useEffect(() => {
        if (studentDetails) loadSemesterData();
    }, [studentDetails, activeSem]);

    async function loadStudentData() {
        setLoading(true);

        // Parallel: profile + details
        const [profileRes, detailsRes] = await Promise.all([
            supabase.from('profiles').select('*').eq('id', studentUserId).single(),
            supabase.from('student_details').select('*').eq('user_id', studentUserId).single(),
        ]);
        setStudentProfile(profileRes.data);
        setStudentDetails(detailsRes.data);

        const details = detailsRes.data;
        if (details) {
            // Parallel: SGPA + academic records + 5 activity tables + sessions
            const actTables = ['event_participations', 'professional_memberships', 'competitive_exams', 'co_curricular_activities', 'extra_curricular_activities'];
            const [sgpaRes, recordsRes, sessRes, ...actResults] = await Promise.all([
                supabase.from('semester_sgpa').select('*').eq('student_id', details.id).order('semester'),
                supabase.from('academic_records').select('*').eq('student_id', details.id).order('sr_no'),
                supabase.from('counselling_sessions').select('*').eq('student_id', details.id).order('session_date', { ascending: false }),
                ...actTables.map(t => supabase.from(t).select('*').eq('student_id', details.id)),
            ]);

            if (sgpaRes.data) setSgpaData(sgpaRes.data.map((s: any) => ({ name: `Sem ${s.semester}`, sgpa: Number(s.sgpa) })));
            if (recordsRes.data) setAcademicRecords(recordsRes.data);
            if (sessRes.data) setSessions(sessRes.data);

            const actData: Record<string, any[]> = {};
            actTables.forEach((t, i) => { actData[t] = actResults[i].data || []; });
            setActivities(actData);
        }

        setLoading(false);
    }

    async function loadSemesterData() {
        if (!studentDetails) return;

        const { data: sem } = await supabase.from('semester_details').select('*').eq('student_id', studentDetails.id).eq('semester', activeSem).maybeSingle();
        setSemesterDetail(sem);
        setFacultyRemark(sem?.faculty_remark || '');

        if (sem) {
            const { data: att } = await supabase.from('monthly_attendance').select('*').eq('semester_detail_id', sem.id);
            setSemAttendance(att || []);
            const { data: marks } = await supabase.from('term_test_marks').select('*').eq('semester_detail_id', sem.id);
            setSemMarks(marks || []);
        } else {
            setSemAttendance([]);
            setSemMarks([]);
        }
    }

    async function saveFacultyRemark() {
        if (!semesterDetail) return;
        setSaving(true);
        await supabase.from('semester_details').update({ faculty_remark: facultyRemark }).eq('id', semesterDetail.id);
        setSaving(false);
        showSuccess('Remark saved!');
    }

    async function addCounsellingSession() {
        if (!studentDetails || formTopics.length === 0 || !formNotes) return;
        setSaving(true);

        const { error } = await supabase.from('counselling_sessions').insert({
            student_id: studentDetails.id,
            mentor_id: user?.id,
            session_date: new Date().toISOString().split('T')[0],
            topics: formTopics,
            notes: formNotes,
            improvement_level: formImprovement,
            faculty_signed: true,
            faculty_signed_at: new Date().toISOString(),
        });

        if (!error) {
            setFormTopics([]);
            setFormNotes('');
            setFormImprovement('First Session');
            setShowForm(false);
            loadStudentData();
            showSuccess('Counselling session added!');
        }

        setSaving(false);
    }

    function showSuccess(msg: string) {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(''), 3000);
    }

    const cgpa = sgpaData.length > 0 ? calculateCGPA(sgpaData.map((d) => d.sgpa)) : '—';
    const initials = studentProfile?.full_name?.charAt(0)?.toUpperCase() || '?';
    const improvementColors: Record<string, string> = {
        'Significant': 'badge-success', 'Moderate': 'badge-warning',
        'Needs Attention': 'badge-error', 'First Session': 'badge-neutral',
    };

    if (loading) {
        return (
            <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p>Loading student profile...</p>
            </div>
        );
    }

    return (
        <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh' }}>
            {/* Success Toast */}
            {successMsg && (
                <div style={{
                    position: 'fixed', top: '16px', right: '16px', zIndex: 1000,
                    padding: '12px 16px', borderRadius: '8px',
                    background: '#e6f9ef', color: 'var(--color-success)',
                    fontWeight: 500, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                }}>
                    <Check size={16} /> {successMsg}
                </div>
            )}

            {/* Student Banner */}
            <div className="card" style={{ borderRadius: 0, marginBottom: 0, padding: '24px' }}>
                <div style={{ maxWidth: '1128px', margin: '0 auto' }}>
                    <Link href="/mentor/students" style={{ fontSize: '13px', color: 'var(--color-primary)', textDecoration: 'none', marginBottom: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <ArrowLeft size={14} /> Back to Students
                    </Link>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginTop: '12px', flexWrap: 'wrap' }}>
                        <div style={{
                            width: '80px', height: '80px', borderRadius: '50%',
                            background: 'var(--color-primary)', color: 'white',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '32px', fontWeight: 700, flexShrink: 0,
                        }}>
                            {initials}
                        </div>
                        <div style={{ flex: 1 }}>
                            <h1 style={{ margin: '0 0 4px 0' }}>{studentProfile?.full_name || 'Unknown Student'}</h1>
                            <p style={{ color: 'var(--color-text-secondary)', margin: '0 0 4px 0', fontSize: '14px' }}>
                                {studentProfile?.department || '—'} • {studentDetails?.student_id || '—'}
                            </p>
                            <p style={{ color: 'var(--color-text-secondary)', margin: 0, fontSize: '13px' }}>
                                {studentProfile?.email}
                            </p>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            {sgpaData.length > 0 && <span className="badge badge-primary" style={{ fontSize: '13px', padding: '6px 14px' }}>CGPA: {cgpa}</span>}
                        </div>
                    </div>

                    {/* Tab Navigation */}
                    <div style={{ display: 'flex', gap: '0', borderBottom: '1px solid var(--color-border)', marginTop: '20px' }}>
                        {tabs.map((tab) => (
                            <button key={tab} onClick={() => setActiveTab(tab)}
                                style={{
                                    padding: '12px 16px', background: 'none', border: 'none', cursor: 'pointer',
                                    fontSize: '14px', fontWeight: activeTab === tab ? 600 : 400,
                                    color: activeTab === tab ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                                    borderBottom: activeTab === tab ? '2px solid var(--color-nav-indicator)' : '2px solid transparent',
                                    transition: 'all 200ms',
                                }}>
                                {tab}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Tab Content */}
            <div style={{ maxWidth: '1128px', margin: '0 auto', padding: 'var(--space-6) var(--space-4)' }}>

                {/* ========= OVERVIEW ========= */}
                {activeTab === 'Overview' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)' }}>
                        {/* Personal Info */}
                        <div className="card card-lg">
                            <h3 style={{ margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}><User size={18} /> Personal Info</h3>
                            {[
                                { label: 'Email', val: studentProfile?.email },
                                { label: 'Contact', val: studentDetails?.contact_no },
                                { label: 'Address', val: studentDetails?.address },
                                { label: 'PRN', val: studentDetails?.prn_number },
                                { label: "Father's Name", val: studentDetails?.father_name },
                                { label: "Father's Occupation", val: studentDetails?.father_occupation },
                            ].map((item) => (
                                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--color-border)' }}>
                                    <span className="body-small" style={{ color: 'var(--color-text-secondary)' }}>{item.label}</span>
                                    <span style={{ fontSize: '14px', fontWeight: 500 }}>{item.val || '—'}</span>
                                </div>
                            ))}
                        </div>

                        {/* SGPA Chart */}
                        <div className="card card-lg">
                            <h3 style={{ margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}><BookOpen size={18} /> Academic Progress</h3>
                            {sgpaData.length > 0 ? (
                                <div style={{ width: '100%', height: 220 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={sgpaData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                                            <defs>
                                                <linearGradient id="sgpaG" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#0A66C2" stopOpacity={0.08} />
                                                    <stop offset="100%" stopColor="#0A66C2" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" strokeOpacity={0.5} />
                                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#666' }} />
                                            <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#666' }} />
                                            <Tooltip />
                                            <Area type="monotone" dataKey="sgpa" fill="url(#sgpaG)" stroke="none" />
                                            <Line type="monotone" dataKey="sgpa" stroke="#0A66C2" strokeWidth={2.5}
                                                dot={{ r: 4, fill: '#0A66C2', stroke: '#fff', strokeWidth: 2 }} />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <p style={{ color: 'var(--color-text-secondary)', textAlign: 'center', padding: '40px 0' }}>No SGPA data yet</p>
                            )}
                        </div>

                        {/* Academic Records */}
                        <div className="card card-lg" style={{ gridColumn: '1 / -1' }}>
                            <h3 style={{ margin: '0 0 16px 0' }}>Academic Record (SSC to BE)</h3>
                            {academicRecords.length > 0 ? (
                                <div className="table-wrapper">
                                    <table className="table">
                                        <thead><tr><th>Sr</th><th>Exam</th><th>Board/University</th><th>Percentage</th><th>Class</th><th>Year</th></tr></thead>
                                        <tbody>
                                            {academicRecords.map((r: any) => (
                                                <tr key={r.id}>
                                                    <td>{r.sr_no}</td>
                                                    <td style={{ fontWeight: 600 }}>{r.exam_qualification}</td>
                                                    <td>{r.board_university || '—'}</td>
                                                    <td>{r.percentage ? `${r.percentage}%` : '—'}</td>
                                                    <td>{r.class || '—'}</td>
                                                    <td>{r.year_of_passing || '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <p style={{ color: 'var(--color-text-secondary)', textAlign: 'center', padding: '30px 0' }}>No academic records yet</p>
                            )}
                        </div>
                    </div>
                )}

                {/* ========= SEMESTER DETAILS ========= */}
                {activeTab === 'Semester Details' && (
                    <div>
                        <div className="pill-tabs" style={{ marginBottom: 'var(--space-6)', justifyContent: 'center' }}>
                            {Array.from({ length: 8 }, (_, i) => i + 1).map((sem) => (
                                <button key={sem} className={`pill-tab ${activeSem === sem ? 'pill-tab-active' : ''}`} onClick={() => setActiveSem(sem)}>
                                    Sem {sem}
                                </button>
                            ))}
                        </div>

                        {semesterDetail ? (
                            <>
                                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                                    <h3 style={{ margin: '0 0 12px 0' }}>Details</h3>
                                    <div style={{ display: 'flex', gap: '24px', fontSize: '14px' }}>
                                        <span><strong>Year:</strong> {semesterDetail.academic_year || '—'}</span>
                                        <span><strong>Class:</strong> {semesterDetail.class || '—'}</span>
                                        <span><strong>Roll No:</strong> {semesterDetail.roll_no || '—'}</span>
                                    </div>
                                </div>

                                {/* Attendance */}
                                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                                    <h3 style={{ margin: '0 0 12px 0' }}>Attendance</h3>
                                    {semAttendance.length > 0 ? (
                                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                                            {semAttendance.map((a: any) => {
                                                const status = getAttendanceStatus(a.attendance_percentage);
                                                return (
                                                    <div key={a.month} style={{
                                                        padding: '8px 16px', borderRadius: '8px', textAlign: 'center',
                                                        background: status === 'error' ? '#FDE8E8' : status === 'warning' ? '#FFF4E0' : '#E1F5E8',
                                                    }}>
                                                        <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{a.month}</div>
                                                        <div style={{ fontSize: '18px', fontWeight: 700, color: status === 'error' ? '#CC1016' : status === 'warning' ? '#E7A33E' : '#057642' }}>
                                                            {a.attendance_percentage}%
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p style={{ color: 'var(--color-text-secondary)', textAlign: 'center' }}>No attendance data</p>
                                    )}
                                </div>

                                {/* Marks */}
                                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                                    <h3 style={{ margin: '0 0 12px 0' }}>Term Test Marks</h3>
                                    {semMarks.length > 0 ? (
                                        <div className="table-wrapper">
                                            <table className="table">
                                                <thead><tr><th>Subject</th><th>Term 1</th><th>Term 2</th><th>Average</th></tr></thead>
                                                <tbody>
                                                    {semMarks.map((m: any) => (
                                                        <tr key={m.id}>
                                                            <td style={{ fontWeight: 600 }}>{m.subject_name}</td>
                                                            <td>{m.term1_marks ?? '—'}</td>
                                                            <td>{m.term2_marks ?? '—'}</td>
                                                            <td style={{ fontWeight: 600 }}>{m.average?.toFixed(1) ?? '—'}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <p style={{ color: 'var(--color-text-secondary)', textAlign: 'center' }}>No marks data</p>
                                    )}
                                </div>

                                {/* Faculty Remark */}
                                <div className="card card-lg">
                                    <h3 style={{ margin: '0 0 12px 0' }}>Faculty Remark</h3>
                                    <textarea className="input" rows={3} value={facultyRemark} onChange={(e) => setFacultyRemark(e.target.value)}
                                        placeholder="Add your remark for this semester..." />
                                    <div style={{ marginTop: '12px', textAlign: 'right' }}>
                                        <button className="btn btn-primary" onClick={saveFacultyRemark} disabled={saving}>
                                            <Save size={16} /> Save Remark
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="card" style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--color-text-secondary)' }}>
                                <p style={{ fontWeight: 500 }}>No data for Semester {activeSem}</p>
                                <p className="body-small">The student has not filled in details for this semester yet.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* ========= ACTIVITIES ========= */}
                {activeTab === 'Activities' && (
                    <div>
                        {[
                            { table: 'event_participations', title: 'Event Participation', cols: ['title', 'date_duration', 'guide_details', 'submitted_at'] },
                            { table: 'co_curricular_activities', title: 'Co-Curricular Activities', cols: ['event_name', 'date_duration', 'event_level', 'awards'] },
                            { table: 'extra_curricular_activities', title: 'Extra-Curricular Activities', cols: ['event_name', 'date_duration', 'event_level', 'awards'] },
                            { table: 'competitive_exams', title: 'Competitive Exams', cols: ['exam_name', 'result', 'purpose', 'exam_date'] },
                            { table: 'professional_memberships', title: 'Professional Memberships', cols: ['organization_name', 'membership_no', 'membership_type', 'designation'] },
                        ].map(({ table, title, cols }) => (
                            <div key={table} className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                                <h3 style={{ margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Activity size={16} /> {title}
                                </h3>
                                {(activities[table] || []).length > 0 ? (
                                    <div className="table-wrapper">
                                        <table className="table">
                                            <thead><tr>{cols.map((c) => <th key={c}>{c.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}</th>)}</tr></thead>
                                            <tbody>
                                                {(activities[table] || []).map((row: any) => (
                                                    <tr key={row.id}>
                                                        {cols.map((c) => <td key={c}>{row[c] || '—'}</td>)}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <p className="body-small" style={{ color: 'var(--color-text-secondary)', textAlign: 'center', padding: '20px 0' }}>No entries</p>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {/* ========= COUNSELLING ========= */}
                {activeTab === 'Counselling' && (
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <MessageSquare size={18} /> Counselling Sessions ({sessions.length})
                            </h3>
                            <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
                                <Plus size={16} /> Add Session
                            </button>
                        </div>

                        {/* Add Session Form */}
                        {showForm && (
                            <div className="card card-lg" style={{ marginBottom: 'var(--space-6)', borderLeft: '4px solid var(--color-primary)' }}>
                                <h3 style={{ margin: '0 0 16px 0' }}>New Counselling Session</h3>

                                <div style={{ marginBottom: '16px' }}>
                                    <label className="input-label">Topics Discussed</label>
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                        {topicOptions.map((topic) => {
                                            const selected = formTopics.includes(topic);
                                            return (
                                                <button key={topic} onClick={() => {
                                                    setFormTopics(selected ? formTopics.filter((t) => t !== topic) : [...formTopics, topic]);
                                                }} style={{
                                                    padding: '6px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: 500,
                                                    background: selected ? 'var(--color-primary)' : 'var(--color-bg-page)',
                                                    color: selected ? 'white' : 'var(--color-text-secondary)',
                                                    border: selected ? 'none' : '1px solid var(--color-border)',
                                                    cursor: 'pointer', transition: 'all 200ms',
                                                }}>
                                                    {selected ? '✓ ' : ''}{topic}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div style={{ marginBottom: '16px' }}>
                                    <label className="input-label">Detailed Notes</label>
                                    <textarea className="input" rows={4} value={formNotes} onChange={(e) => setFormNotes(e.target.value)}
                                        placeholder="Write detailed notes about the counselling session..." />
                                </div>

                                <div style={{ marginBottom: '16px' }}>
                                    <label className="input-label">Level of Improvement</label>
                                    <select className="input" value={formImprovement} onChange={(e) => setFormImprovement(e.target.value)} style={{ cursor: 'pointer' }}>
                                        {improvementOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                                    </select>
                                </div>

                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <button className="btn btn-primary" onClick={addCounsellingSession} disabled={saving || formTopics.length === 0 || !formNotes}>
                                        {saving ? 'Saving...' : 'Save Session'}
                                    </button>
                                    <button className="btn btn-outline" onClick={() => setShowForm(false)} style={{ height: '40px' }}>Cancel</button>
                                </div>
                            </div>
                        )}

                        {/* Sessions List */}
                        {sessions.length === 0 ? (
                            <div className="card" style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--color-text-secondary)' }}>
                                <MessageSquare size={40} style={{ marginBottom: '12px', opacity: 0.4 }} />
                                <p style={{ fontWeight: 500 }}>No counselling sessions yet</p>
                                <p className="body-small">Click &quot;Add Session&quot; to create the first one.</p>
                            </div>
                        ) : (
                            sessions.map((session) => (
                                <div key={session.id} className="card" style={{ marginBottom: '12px', borderLeft: '4px solid var(--color-primary)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                        <span style={{ fontWeight: 600, fontSize: '14px' }}>{formatDate(session.session_date, 'long')}</span>
                                        <span className={`badge ${improvementColors[session.improvement_level] || 'badge-neutral'}`}>{session.improvement_level}</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                                        {(session.topics || []).map((t: string) => (
                                            <span key={t} style={{
                                                padding: '4px 10px', borderRadius: '12px', fontSize: '12px',
                                                background: 'var(--color-primary-light)', color: 'var(--color-primary)', fontWeight: 500,
                                            }}>{t}</span>
                                        ))}
                                    </div>
                                    <p style={{ fontSize: '14px', color: 'var(--color-text-primary)', lineHeight: 1.6, margin: '0 0 12px 0' }}>{session.notes}</p>
                                    <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                                        <span>{session.faculty_signed ? '✓ Faculty Signed' : '○ Faculty Pending'}</span>
                                        <span>{session.student_signed ? '✓ Student Signed' : '○ Student Pending'}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

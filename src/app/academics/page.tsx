'use client';

import { useState, useEffect } from 'react';
import { Plus, Trash2, Save, Check, Upload, TrendingUp } from 'lucide-react';
import { getAttendanceStatus, calculateCGPA } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, LineChart, Line, CartesianGrid, Tooltip, Area } from 'recharts';

const oddMonths = ['July', 'August', 'September', 'October', 'November'];
const evenMonths = ['January', 'February', 'March', 'April', 'May'];

export default function AcademicsPage() {
    const { user } = useAuthStore();
    const [activeSem, setActiveSem] = useState(1);
    const [studentDetailId, setStudentDetailId] = useState<string | null>(null);
    const [semesterDetailId, setSemesterDetailId] = useState<string | null>(null);
    const [saving, setSaving] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const isOdd = activeSem % 2 !== 0;
    const months = isOdd ? oddMonths : evenMonths;

    const [basicDetails, setBasicDetails] = useState({
        academic_year: '',
        class: '',
        roll_no: '',
    });

    const [attendance, setAttendance] = useState<Record<string, string>>(
        Object.fromEntries(months.map((m) => [m, '']))
    );

    const [subjects, setSubjects] = useState<{ id?: string; name: string; term1: string; term2: string; endSem: string }[]>([]);
    const [facultyRemark, setFacultyRemark] = useState('');
    const [parentRemark, setParentRemark] = useState('');

    // SGPA inputs for all 8 semesters
    const [sgpaInputs, setSgpaInputs] = useState<string[]>(Array(8).fill(''));
    const sgpaChartData = sgpaInputs
        .map((v, i) => ({ name: `Sem ${i + 1}`, sgpa: v ? parseFloat(v) : null }))
        .filter((d) => d.sgpa !== null);
    const cgpa = sgpaChartData.length > 0 ? calculateCGPA(sgpaChartData.map((d) => d.sgpa!)) : null;

    // Get student detail ID on mount
    useEffect(() => {
        if (user) {
            supabase.from('student_details').select('id').eq('user_id', user.id).single()
                .then(({ data }) => { if (data) { setStudentDetailId(data.id); loadSgpa(data.id); } });
        }
    }, [user]);

    // Load semester data when semester changes
    useEffect(() => {
        if (studentDetailId) loadSemesterData();
    }, [studentDetailId, activeSem]);

    // Reset attendance keys when semester parity changes
    useEffect(() => {
        setAttendance(Object.fromEntries(months.map((m) => [m, ''])));
    }, [activeSem]);

    async function loadSgpa(sdId: string) {
        const { data: sgpas } = await supabase
            .from('semester_sgpa')
            .select('*')
            .eq('student_id', sdId)
            .order('semester');

        if (sgpas && sgpas.length > 0) {
            const inputs = Array(8).fill('');
            sgpas.forEach((s: any) => {
                if (s.semester >= 1 && s.semester <= 8) {
                    inputs[s.semester - 1] = s.sgpa.toString();
                }
            });
            setSgpaInputs(inputs);
        }
    }

    async function loadSemesterData() {
        if (!studentDetailId) return;

        // Load semester detail
        const { data: semDetail } = await supabase
            .from('semester_details')
            .select('*')
            .eq('student_id', studentDetailId)
            .eq('semester', activeSem)
            .maybeSingle();

        if (semDetail) {
            setSemesterDetailId(semDetail.id);
            setBasicDetails({
                academic_year: semDetail.academic_year || '',
                class: semDetail.class || '',
                roll_no: semDetail.roll_no || '',
            });
            setFacultyRemark(semDetail.faculty_remark || '');
            setParentRemark(semDetail.parent_remark || '');

            // Load attendance
            const { data: attData } = await supabase
                .from('monthly_attendance')
                .select('*')
                .eq('semester_detail_id', semDetail.id);

            if (attData) {
                const attMap: Record<string, string> = {};
                months.forEach((m) => { attMap[m] = ''; });
                attData.forEach((a: any) => { attMap[a.month] = a.attendance_percentage?.toString() || ''; });
                setAttendance(attMap);
            }

            // Load marks
            const { data: marks } = await supabase
                .from('term_test_marks')
                .select('*')
                .eq('semester_detail_id', semDetail.id);

            if (marks) {
                setSubjects(marks.map((m: any) => ({
                    id: m.id,
                    name: m.subject_name || '',
                    term1: m.term1_marks?.toString() || '',
                    term2: m.term2_marks?.toString() || '',
                    endSem: m.end_sem_marks?.toString() || '',
                })));
            } else {
                setSubjects([]);
            }
        } else {
            setSemesterDetailId(null);
            setBasicDetails({ academic_year: '', class: '', roll_no: '' });
            setFacultyRemark('');
            setParentRemark('');
            setSubjects([]);
            setAttendance(Object.fromEntries(months.map((m) => [m, ''])));
        }
    }

    function showSuccess(msg: string) {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(''), 3000);
    }

    async function saveSemester() {
        if (!studentDetailId) return;
        setSaving('semester');

        let semId = semesterDetailId;

        const semRecord = {
            student_id: studentDetailId,
            semester: activeSem,
            academic_year: basicDetails.academic_year || null,
            class: basicDetails.class || null,
            roll_no: basicDetails.roll_no || null,
            faculty_remark: facultyRemark || null,
            parent_remark: parentRemark || null,
        };

        if (semId) {
            await supabase.from('semester_details').update(semRecord).eq('id', semId);
        } else {
            const { data } = await supabase.from('semester_details').insert(semRecord).select('id').single();
            if (data) { semId = data.id; setSemesterDetailId(data.id); }
        }

        if (!semId) { setSaving(''); return; }

        // Save attendance
        await supabase.from('monthly_attendance').delete().eq('semester_detail_id', semId);
        const attendanceRows = months
            .filter((m) => attendance[m] !== '')
            .map((m) => ({
                semester_detail_id: semId,
                month: m,
                attendance_percentage: Number(attendance[m]),
            }));
        if (attendanceRows.length > 0) {
            await supabase.from('monthly_attendance').insert(attendanceRows);
        }

        // Save marks (including end-sem)
        await supabase.from('term_test_marks').delete().eq('semester_detail_id', semId);
        const markRows = subjects
            .filter((s) => s.name)
            .map((s) => ({
                semester_detail_id: semId,
                subject_name: s.name,
                term1_marks: s.term1 ? Number(s.term1) : null,
                term2_marks: s.term2 ? Number(s.term2) : null,
                end_sem_marks: s.endSem ? Number(s.endSem) : null,
                average: s.term1 && s.term2 ? (Number(s.term1) + Number(s.term2)) / 2 : null,
            }));
        if (markRows.length > 0) {
            await supabase.from('term_test_marks').insert(markRows);
        }

        setSaving('');
        showSuccess('Semester data saved!');
    }

    async function saveSgpa() {
        if (!studentDetailId) return;
        setSaving('sgpa');

        for (let i = 0; i < sgpaInputs.length; i++) {
            const val = sgpaInputs[i];
            if (!val) continue;

            const { data: existing } = await supabase
                .from('semester_sgpa')
                .select('id')
                .eq('student_id', studentDetailId)
                .eq('semester', i + 1)
                .maybeSingle();

            const record = {
                student_id: studentDetailId,
                semester: i + 1,
                sgpa: Number(val),
            };

            if (existing) {
                await supabase.from('semester_sgpa').update(record).eq('id', existing.id);
            } else {
                await supabase.from('semester_sgpa').insert(record);
            }
        }

        setSaving('');
        showSuccess('SGPA data saved!');
    }

    const cumulativeAttendance = () => {
        const vals = Object.values(attendance).filter((v) => v !== '').map(Number);
        if (vals.length === 0) return 0;
        return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    };

    const attendanceChartData = months.map((m) => ({
        name: m.substring(0, 3),
        value: attendance[m] ? Number(attendance[m]) : 0,
    }));

    const statusColors: Record<string, string> = { success: '#057642', warning: '#E7A33E', error: '#CC1016' };
    const statusBgs: Record<string, string> = { success: '#E1F5E8', warning: '#FFF4E0', error: '#FDE8E8' };

    return (
        <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh' }}>
            <div className="layout-single-wide">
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

                {/* Semester Selector */}
                <div className="pill-tabs" style={{ marginBottom: 'var(--space-6)', justifyContent: 'center' }}>
                    {Array.from({ length: 8 }, (_, i) => i + 1).map((sem) => (
                        <button
                            key={sem}
                            className={`pill-tab ${activeSem === sem ? 'pill-tab-active' : ''}`}
                            onClick={() => setActiveSem(sem)}
                        >
                            Sem {sem}
                        </button>
                    ))}
                </div>

                {/* Section A: Basic Details */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <h2 style={{ margin: '0 0 20px 0' }}>Academic Details — Semester {activeSem}</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px' }}>
                        <div>
                            <label className="input-label">Academic Year</label>
                            <input className="input" value={basicDetails.academic_year} onChange={(e) => setBasicDetails({ ...basicDetails, academic_year: e.target.value })} placeholder="e.g. 2024-25" />
                        </div>
                        <div>
                            <label className="input-label">Semester</label>
                            <input className="input" value={String(activeSem)} disabled style={{ background: 'var(--color-bg-page)' }} />
                        </div>
                        <div>
                            <label className="input-label">Class</label>
                            <input className="input" value={basicDetails.class} onChange={(e) => setBasicDetails({ ...basicDetails, class: e.target.value })} placeholder="e.g. SE-A" />
                        </div>
                        <div>
                            <label className="input-label">Roll No</label>
                            <input className="input" value={basicDetails.roll_no} onChange={(e) => setBasicDetails({ ...basicDetails, roll_no: e.target.value })} placeholder="e.g. 42" />
                        </div>
                    </div>
                </div>

                {/* Section B: Attendance */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <h3 style={{ margin: '0 0 16px 0' }}>Cumulative Attendance (%)</h3>
                    <div className="table-wrapper">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Month</th>
                                    {months.map((m) => <th key={m}>{m}</th>)}
                                    <th>Cumulative %</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td style={{ fontWeight: 600 }}>Attendance</td>
                                    {months.map((m) => {
                                        const val = attendance[m] ? Number(attendance[m]) : null;
                                        const status = val !== null ? getAttendanceStatus(val) : null;
                                        return (
                                            <td key={m}>
                                                <input
                                                    type="number" min="0" max="100"
                                                    value={attendance[m]}
                                                    onChange={(e) => setAttendance({ ...attendance, [m]: e.target.value })}
                                                    style={{
                                                        width: '60px', height: '32px', textAlign: 'center',
                                                        border: '1px solid var(--color-border)', borderRadius: '4px',
                                                        fontSize: '13px', outline: 'none',
                                                        background: status ? statusBgs[status] : 'white',
                                                        color: status ? statusColors[status] : 'inherit',
                                                        fontWeight: 600,
                                                    }}
                                                />
                                            </td>
                                        );
                                    })}
                                    <td>
                                        {(() => {
                                            const cum = cumulativeAttendance();
                                            const s = getAttendanceStatus(cum);
                                            return cum > 0 ? (
                                                <span className={`badge badge-${s}`}>{cum}%</span>
                                            ) : '—';
                                        })()}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {attendanceChartData.some((d) => d.value > 0) && (
                        <div style={{ width: '100%', height: 150, marginTop: '16px' }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={attendanceChartData}>
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#666' }} />
                                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#666' }} />
                                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                                        {attendanceChartData.map((entry, idx) => (
                                            <Cell key={idx} fill={statusColors[getAttendanceStatus(entry.value)]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                {/* Section C: Term Test + End-Semester Marks */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <div>
                            <h3 style={{ margin: '0 0 4px 0' }}>Subject Marks</h3>
                            <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                                Enter term test marks and end-semester exam marks
                            </p>
                        </div>
                        <button
                            className="btn btn-outline"
                            style={{ height: '36px', fontSize: '14px', gap: '4px' }}
                            onClick={() => setSubjects([...subjects, { name: '', term1: '', term2: '', endSem: '' }])}
                        >
                            <Plus size={16} /> Add Subject
                        </button>
                    </div>

                    {subjects.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-secondary)' }}>
                            <p style={{ margin: '0 0 8px 0' }}>No subjects added yet.</p>
                            <p className="body-small">Click &quot;Add Subject&quot; to add your first subject.</p>
                        </div>
                    ) : (
                        <div className="table-wrapper">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Subject Name</th>
                                        <th style={{ width: '100px' }}>Term 1</th>
                                        <th style={{ width: '100px' }}>Term 2</th>
                                        <th style={{ width: '120px', background: '#EDE9FE' }}>End Sem</th>
                                        <th style={{ width: '80px' }}>TT Avg</th>
                                        <th style={{ width: '50px' }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {subjects.map((sub, i) => {
                                        const avg = sub.term1 && sub.term2
                                            ? ((Number(sub.term1) + Number(sub.term2)) / 2).toFixed(1)
                                            : '—';
                                        return (
                                            <tr key={i}>
                                                <td>
                                                    <input type="text" value={sub.name}
                                                        onChange={(e) => { const u = [...subjects]; u[i].name = e.target.value; setSubjects(u); }}
                                                        style={{ border: 'none', background: 'transparent', width: '100%', outline: 'none', fontSize: '14px' }}
                                                        placeholder="Subject name..." />
                                                </td>
                                                <td>
                                                    <input type="number" value={sub.term1} onChange={(e) => { const u = [...subjects]; u[i].term1 = e.target.value; setSubjects(u); }}
                                                        style={{ width: '60px', height: '32px', border: '1px solid var(--color-border)', borderRadius: '4px', textAlign: 'center', fontSize: '13px', outline: 'none' }}
                                                        placeholder="—" />
                                                </td>
                                                <td>
                                                    <input type="number" value={sub.term2} onChange={(e) => { const u = [...subjects]; u[i].term2 = e.target.value; setSubjects(u); }}
                                                        style={{ width: '60px', height: '32px', border: '1px solid var(--color-border)', borderRadius: '4px', textAlign: 'center', fontSize: '13px', outline: 'none' }}
                                                        placeholder="—" />
                                                </td>
                                                <td style={{ background: '#F5F3FF' }}>
                                                    <input type="number" value={sub.endSem} onChange={(e) => { const u = [...subjects]; u[i].endSem = e.target.value; setSubjects(u); }}
                                                        style={{ width: '70px', height: '32px', border: '1px solid #C4B5FD', borderRadius: '4px', textAlign: 'center', fontSize: '13px', outline: 'none', background: '#F5F3FF', fontWeight: 600, color: '#7C3AED' }}
                                                        placeholder="—" />
                                                </td>
                                                <td style={{ fontWeight: 600 }}>{avg}</td>
                                                <td>
                                                    <button onClick={() => setSubjects(subjects.filter((_, idx) => idx !== i))}
                                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', transition: 'color 200ms' }}
                                                        onMouseEnter={(e) => { (e.target as HTMLElement).style.color = 'var(--color-error)'; }}
                                                        onMouseLeave={(e) => { (e.target as HTMLElement).style.color = 'var(--color-text-secondary)'; }}>
                                                        <Trash2 size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Section D: Remarks */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <h3 style={{ margin: '0 0 16px 0' }}>Remarks</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                        <div>
                            <label className="input-label">Remark by Faculty</label>
                            <textarea className="input" rows={4} value={facultyRemark} readOnly style={{ background: 'var(--color-bg-page)', cursor: 'not-allowed' }} />
                        </div>
                        <div>
                            <label className="input-label">Remark by Parents</label>
                            <textarea className="input" rows={4} value={parentRemark} onChange={(e) => setParentRemark(e.target.value)} placeholder="Enter parent remarks..." />
                        </div>
                    </div>
                </div>

                {/* Save Semester Button */}
                <div style={{ textAlign: 'right', marginBottom: 'var(--space-6)' }}>
                    <button className="btn btn-primary" onClick={saveSemester} disabled={saving === 'semester'} style={{ padding: '12px 32px' }}>
                        <Save size={18} /> {saving === 'semester' ? 'Saving...' : 'Save Semester Data'}
                    </button>
                </div>

                {/* Section E: SGPA & End-Semester Performance */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                        <div>
                            <h2 style={{ margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <TrendingUp size={22} color="var(--color-primary)" />
                                End-Semester Results (SGPA)
                            </h2>
                            <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                                Enter your SGPA for each semester after results are declared
                            </p>
                        </div>
                        {cgpa !== null && (
                            <span className="badge badge-success" style={{ fontSize: '14px', padding: '8px 16px' }}>
                                CGPA: {cgpa}
                            </span>
                        )}
                    </div>

                    {/* SGPA Chart */}
                    {sgpaChartData.length > 0 && (
                        <div style={{ width: '100%', height: 240, marginBottom: '20px' }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={sgpaChartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                                    <defs>
                                        <linearGradient id="sgpaGradAcad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#7C3AED" stopOpacity={0.12} />
                                            <stop offset="100%" stopColor="#7C3AED" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" strokeOpacity={0.5} />
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#666' }} />
                                    <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#666' }} />
                                    <Tooltip />
                                    <Area type="monotone" dataKey="sgpa" fill="url(#sgpaGradAcad)" stroke="none" />
                                    <Line type="monotone" dataKey="sgpa" stroke="#7C3AED" strokeWidth={2.5}
                                        dot={{ r: 5, fill: '#7C3AED', stroke: '#fff', strokeWidth: 2 }}
                                        activeDot={{ r: 7, fill: '#5B21B6' }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    {/* SGPA Inputs */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '12px' }}>
                        {sgpaInputs.map((val, i) => (
                            <div key={i} style={{
                                padding: '12px', borderRadius: '10px', textAlign: 'center',
                                border: activeSem === i + 1 ? '2px solid #7C3AED' : '1px solid var(--color-border)',
                                background: activeSem === i + 1 ? '#F5F3FF' : 'var(--color-bg-card)',
                            }}>
                                <div className="body-small" style={{ fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '6px' }}>
                                    Sem {i + 1}
                                </div>
                                <input
                                    type="number" min="0" max="10" step="0.01"
                                    value={val}
                                    onChange={(e) => {
                                        const updated = [...sgpaInputs];
                                        updated[i] = e.target.value;
                                        setSgpaInputs(updated);
                                    }}
                                    style={{
                                        width: '70px', height: '36px', border: '1px solid var(--color-border)',
                                        borderRadius: '6px', textAlign: 'center', fontSize: '15px',
                                        fontWeight: 700, outline: 'none',
                                        color: val ? '#7C3AED' : 'inherit',
                                    }}
                                    placeholder="—"
                                />
                            </div>
                        ))}
                    </div>

                    <div style={{ marginTop: '20px', textAlign: 'right' }}>
                        <button className="btn btn-primary" onClick={saveSgpa} disabled={saving === 'sgpa'}
                            style={{ background: '#7C3AED', padding: '12px 32px' }}>
                            <Save size={18} /> {saving === 'sgpa' ? 'Saving...' : 'Save SGPA'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

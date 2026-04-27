'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import { Camera, Save, Upload, FileText, Check } from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Area, ResponsiveContainer,
} from 'recharts';

const academicRows = [
    { sr: 1, exam: 'SSC' },
    { sr: 2, exam: 'HSC' },
    { sr: 3, exam: 'FE/Diploma' },
    { sr: 4, exam: 'SE' },
    { sr: 5, exam: 'TE' },
    { sr: 6, exam: 'BE' },
];

export default function ProfilePage() {
    const { user } = useAuthStore();
    const [studentDetailId, setStudentDetailId] = useState<string | null>(null);
    const [saving, setSaving] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const [personalInfo, setPersonalInfo] = useState({
        full_name: '',
        address: '',
        personal_email: '',
        college_email: '',
        student_id: '',
        prn_number: '',
        contact_no: '',
        father_name: '',
        father_occupation: '',
        father_email: '',
    });

    const [academicData, setAcademicData] = useState(
        academicRows.map((row) => ({
            ...row,
            odd_sem_marks: '',
            even_sem_marks: '',
            total_marks: '',
            board: '',
            percentage: '',
            class: '',
            year: '',
            remarks: '',
        }))
    );

    const [sgpaInputs, setSgpaInputs] = useState<string[]>(Array(8).fill(''));
    const sgpaChartData = sgpaInputs
        .map((v, i) => ({ name: `Sem ${i + 1}`, sgpa: v ? parseFloat(v) : null }))
        .filter((d) => d.sgpa !== null);

    // Load data on mount
    useEffect(() => {
        if (user) loadAllData();
    }, [user]);

    async function loadAllData() {
        if (!user) return;

        // Load student details
        const { data: details } = await supabase
            .from('student_details')
            .select('*')
            .eq('user_id', user.id)
            .single();

        if (details) {
            setStudentDetailId(details.id);
            setPersonalInfo({
                full_name: user.full_name || '',
                address: details.address || '',
                personal_email: user.email || '',
                college_email: user.college_email || '',
                student_id: details.student_id || '',
                prn_number: details.prn_number || '',
                contact_no: details.contact_no || '',
                father_name: details.father_name || '',
                father_occupation: details.father_occupation || '',
                father_email: details.father_email || '',
            });

            // Load academic records
            const { data: records } = await supabase
                .from('academic_records')
                .select('*')
                .eq('student_id', details.id)
                .order('sr_no');

            if (records && records.length > 0) {
                setAcademicData(academicRows.map((row) => {
                    const rec = records.find((r: any) => r.sr_no === row.sr);
                    return {
                        ...row,
                        odd_sem_marks: rec?.odd_sem_marks?.toString() || '',
                        even_sem_marks: rec?.even_sem_marks?.toString() || '',
                        total_marks: rec?.total_marks?.toString() || '',
                        board: rec?.board_university || '',
                        percentage: rec?.percentage?.toString() || '',
                        class: rec?.class || '',
                        year: rec?.year_of_passing?.toString() || '',
                        remarks: rec?.remarks || '',
                    };
                }));
            }

            // Load SGPA
            const { data: sgpas } = await supabase
                .from('semester_sgpa')
                .select('*')
                .eq('student_id', details.id)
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
    }

    function showSuccess(msg: string) {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(''), 3000);
    }

    async function savePersonalInfo() {
        if (!user || !studentDetailId) return;
        setSaving('personal');

        // Update profile
        await supabase
            .from('profiles')
            .update({
                full_name: personalInfo.full_name,
                college_email: personalInfo.college_email,
            })
            .eq('id', user.id);

        // Update student details
        await supabase
            .from('student_details')
            .update({
                address: personalInfo.address,
                student_id: personalInfo.student_id,
                prn_number: personalInfo.prn_number,
                contact_no: personalInfo.contact_no,
                father_name: personalInfo.father_name,
                father_occupation: personalInfo.father_occupation,
                father_email: personalInfo.father_email,
            })
            .eq('id', studentDetailId);

        setSaving('');
        showSuccess('Personal details saved!');
    }

    async function saveAcademicRecord() {
        if (!studentDetailId) return;
        setSaving('academic');

        for (const row of academicData) {
            const hasData = row.odd_sem_marks || row.even_sem_marks || row.total_marks || row.board || row.percentage || row.class || row.year;
            if (!hasData) continue;

            const record = {
                student_id: studentDetailId,
                sr_no: row.sr,
                exam_qualification: row.exam,
                odd_sem_marks: row.odd_sem_marks ? Number(row.odd_sem_marks) : null,
                even_sem_marks: row.even_sem_marks ? Number(row.even_sem_marks) : null,
                total_marks: row.total_marks ? Number(row.total_marks) : null,
                board_university: row.board || null,
                percentage: row.percentage ? Number(row.percentage) : null,
                class: row.class || null,
                year_of_passing: row.year ? Number(row.year) : null,
                remarks: row.remarks || null,
            };

            // Check if exists
            const { data: existing } = await supabase
                .from('academic_records')
                .select('id')
                .eq('student_id', studentDetailId)
                .eq('sr_no', row.sr)
                .single();

            if (existing) {
                await supabase.from('academic_records').update(record).eq('id', existing.id);
            } else {
                await supabase.from('academic_records').insert(record);
            }
        }

        setSaving('');
        showSuccess('Academic record saved!');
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
                .single();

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

    return (
        <div style={{ background: 'var(--color-bg-page)', minHeight: '100vh' }}>
            <div className="layout-single">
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

                {/* Section 1: Personal Details */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                        <h2 style={{ margin: 0 }}>Personal Details</h2>
                    </div>

                    {/* Photo Upload */}
                    <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                        <div style={{
                            width: '120px', height: '120px', borderRadius: '50%',
                            border: '2px dashed var(--color-border)', margin: '0 auto',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer', transition: 'all 200ms',
                            background: 'var(--color-bg-page)',
                        }}>
                            <Camera size={32} color="var(--color-text-secondary)" />
                        </div>
                        <span className="body-small" style={{ color: 'var(--color-text-secondary)', display: 'block', marginTop: '8px' }}>
                            Upload Photo
                        </span>
                    </div>

                    {/* Form Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                        {[
                            { label: 'Full Name', key: 'full_name', type: 'text' },
                            { label: 'Address', key: 'address', type: 'textarea' },
                            { label: 'Personal Email', key: 'personal_email', type: 'email' },
                            { label: 'College Email', key: 'college_email', type: 'email' },
                            { label: 'Student ID', key: 'student_id', type: 'text' },
                            { label: 'PRN Number', key: 'prn_number', type: 'text' },
                            { label: 'Contact Number', key: 'contact_no', type: 'tel' },
                            { label: 'Father\'s Name', key: 'father_name', type: 'text' },
                            { label: 'Father\'s Occupation', key: 'father_occupation', type: 'text' },
                            { label: 'Father\'s Email', key: 'father_email', type: 'email' },
                        ].map((field) => (
                            <div key={field.key}>
                                <label className="input-label">{field.label}</label>
                                {field.type === 'textarea' ? (
                                    <textarea
                                        className="input"
                                        rows={3}
                                        value={(personalInfo as any)[field.key]}
                                        onChange={(e) => setPersonalInfo({ ...personalInfo, [field.key]: e.target.value })}
                                    />
                                ) : (
                                    <input
                                        type={field.type}
                                        className="input"
                                        value={(personalInfo as any)[field.key]}
                                        onChange={(e) => setPersonalInfo({ ...personalInfo, [field.key]: e.target.value })}
                                    />
                                )}
                            </div>
                        ))}
                    </div>

                    <div style={{ marginTop: '24px', textAlign: 'right' }}>
                        <button className="btn btn-primary" onClick={savePersonalInfo} disabled={saving === 'personal'}>
                            <Save size={18} /> {saving === 'personal' ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </div>

                {/* Section 2: Academic Record Table */}
                <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
                    <h2 style={{ margin: '0 0 4px 0' }}>Academic Record</h2>
                    <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: '0 0 20px 0' }}>
                        From SSC/10th standard onwards
                    </p>

                    <div className="table-wrapper">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th style={{ width: '50px' }}>Sr.</th>
                                    <th style={{ width: '120px' }}>Exam</th>
                                    <th>Odd Sem</th>
                                    <th>Even Sem</th>
                                    <th>Total</th>
                                    <th>Board/University</th>
                                    <th>%</th>
                                    <th>Class</th>
                                    <th>Year</th>
                                    <th style={{ width: '50px' }}>PDF</th>
                                </tr>
                            </thead>
                            <tbody>
                                {academicData.map((row, i) => (
                                    <tr key={i}>
                                        <td>{row.sr}</td>
                                        <td style={{ fontWeight: 600 }}>{row.exam}</td>
                                        {['odd_sem_marks', 'even_sem_marks', 'total_marks', 'board', 'percentage', 'class', 'year'].map((field) => (
                                            <td key={field}>
                                                <input
                                                    type="text"
                                                    value={(row as any)[field]}
                                                    onChange={(e) => {
                                                        const updated = [...academicData];
                                                        (updated[i] as any)[field] = e.target.value;
                                                        setAcademicData(updated);
                                                    }}
                                                    style={{
                                                        width: '100%', border: 'none', background: 'transparent',
                                                        outline: 'none', fontSize: '14px', padding: '4px',
                                                    }}
                                                    onFocus={(e) => { e.target.style.background = '#fff'; e.target.style.border = '1px solid var(--color-border-focus)'; e.target.style.borderRadius = '4px'; }}
                                                    onBlur={(e) => { e.target.style.background = 'transparent'; e.target.style.border = 'none'; }}
                                                />
                                            </td>
                                        ))}
                                        <td>
                                            <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-primary)' }}>
                                                <Upload size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div style={{ marginTop: '20px', textAlign: 'right' }}>
                        <button className="btn btn-primary" onClick={saveAcademicRecord} disabled={saving === 'academic'}>
                            <Save size={18} /> {saving === 'academic' ? 'Saving...' : 'Save Academic Record'}
                        </button>
                    </div>
                </div>

                {/* Section 3: Progress Graph */}
                <div className="card card-lg">
                    <h2 style={{ margin: '0 0 16px 0' }}>Student Progress Graph</h2>

                    {sgpaChartData.length > 0 && (
                        <div style={{ width: '100%', height: 300, marginBottom: '20px' }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={sgpaChartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                                    <defs>
                                        <linearGradient id="sgpaGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#0A66C2" stopOpacity={0.08} />
                                            <stop offset="100%" stopColor="#0A66C2" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" strokeOpacity={0.5} />
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#666' }} />
                                    <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#666' }} />
                                    <Tooltip />
                                    <Area type="monotone" dataKey="sgpa" fill="url(#sgpaGrad)" stroke="none" />
                                    <Line type="monotone" dataKey="sgpa" stroke="#0A66C2" strokeWidth={2.5}
                                        dot={{ r: 4, fill: '#0A66C2', stroke: '#fff', strokeWidth: 2 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {sgpaInputs.map((val, i) => (
                            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span className="body-small" style={{ fontWeight: 600, color: 'var(--color-text-secondary)' }}>Sem {i + 1}:</span>
                                <input
                                    type="number"
                                    min="0"
                                    max="10"
                                    step="0.01"
                                    value={val}
                                    onChange={(e) => {
                                        const updated = [...sgpaInputs];
                                        updated[i] = e.target.value;
                                        setSgpaInputs(updated);
                                    }}
                                    style={{
                                        width: '60px', height: '32px', border: '1px solid var(--color-border)',
                                        borderRadius: '4px', textAlign: 'center', fontSize: '13px', outline: 'none',
                                    }}
                                />
                            </div>
                        ))}
                    </div>

                    <div style={{ marginTop: '20px', textAlign: 'right' }}>
                        <button className="btn btn-primary" onClick={saveSgpa} disabled={saving === 'sgpa'}>
                            <Save size={18} /> {saving === 'sgpa' ? 'Saving...' : 'Save SGPA'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

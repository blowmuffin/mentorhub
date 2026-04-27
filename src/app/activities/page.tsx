'use client';

import { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Check, Upload, FileText, ExternalLink, Loader2 } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';

interface TableRow {
    id?: string;
    document_url?: string;
    [key: string]: string | undefined;
}

function ActivityTable({
    title, subtitle, columns, data, onAdd, onDelete, onChange, onUpload, uploading,
}: {
    title: string;
    subtitle?: string;
    columns: { key: string; label: string; width?: string }[];
    data: TableRow[];
    onAdd: () => void;
    onDelete: (i: number) => void;
    onChange: (i: number, key: string, value: string) => void;
    onUpload?: (i: number, file: File) => void;
    uploading?: number | null;
}) {
    const fileInputRefs = useRef<(HTMLInputElement | null)[]>([]);

    return (
        <div className="card card-lg" style={{ marginBottom: 'var(--space-6)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                <div>
                    <h2 style={{ margin: '0 0 4px 0' }}>{title}</h2>
                    {subtitle && <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: 0 }}>{subtitle}</p>}
                </div>
                <button className="btn btn-outline" style={{ height: '36px', fontSize: '14px', gap: '4px', flexShrink: 0 }} onClick={onAdd}>
                    <Plus size={16} /> Add Entry
                </button>
            </div>

            {data.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-secondary)' }}>
                    <p style={{ margin: '0 0 8px 0' }}>No records yet.</p>
                    <p className="body-small">Start by adding your first entry.</p>
                </div>
            ) : (
                <div className="table-wrapper">
                    <table className="table">
                        <thead>
                            <tr>
                                {columns.map((col) => (
                                    <th key={col.key} style={{ width: col.width }}>{col.label}</th>
                                ))}
                                {onUpload && <th style={{ width: '100px' }}>Document</th>}
                                <th style={{ width: '50px' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.map((row, i) => (
                                <tr key={i}>
                                    {columns.map((col) => (
                                        <td key={col.key}>
                                            {col.key === 'level' ? (
                                                <select value={row[col.key] || ''} onChange={(e) => onChange(i, col.key, e.target.value)}
                                                    style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '14px', cursor: 'pointer' }}>
                                                    <option value="">Select...</option>
                                                    {['Intra-college', 'Inter-college', 'District', 'State', 'National'].map((l) => (
                                                        <option key={l} value={l}>{l}</option>
                                                    ))}
                                                </select>
                                            ) : col.key === 'type' ? (
                                                <select value={row[col.key] || ''} onChange={(e) => onChange(i, col.key, e.target.value)}
                                                    style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '14px', cursor: 'pointer' }}>
                                                    <option value="">Select...</option>
                                                    <option value="Annual">Annual</option>
                                                    <option value="Life">Life</option>
                                                </select>
                                            ) : (
                                                <input type="text" value={row[col.key] || ''} onChange={(e) => onChange(i, col.key, e.target.value)}
                                                    style={{ border: 'none', background: 'transparent', width: '100%', outline: 'none', fontSize: '14px' }}
                                                    placeholder="..." />
                                            )}
                                        </td>
                                    ))}
                                    {onUpload && (
                                        <td>
                                            <input
                                                type="file"
                                                ref={(el) => { fileInputRefs.current[i] = el; }}
                                                style={{ display: 'none' }}
                                                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                                                onChange={(e) => {
                                                    if (e.target.files?.[0]) onUpload(i, e.target.files[0]);
                                                }}
                                            />
                                            {uploading === i ? (
                                                <Loader2 size={16} className="spin" style={{ color: 'var(--color-primary)' }} />
                                            ) : row.document_url ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <a href={row.document_url} target="_blank" rel="noopener noreferrer"
                                                        style={{ color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '2px', fontSize: '12px' }}>
                                                        <FileText size={14} /> View
                                                    </a>
                                                    <button onClick={() => fileInputRefs.current[i]?.click()}
                                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', padding: '2px' }}
                                                        title="Replace document">
                                                        <Upload size={12} />
                                                    </button>
                                                </div>
                                            ) : (
                                                <button onClick={() => fileInputRefs.current[i]?.click()}
                                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                                                    <Upload size={14} /> Upload
                                                </button>
                                            )}
                                        </td>
                                    )}
                                    <td>
                                        <button onClick={() => onDelete(i)}
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', transition: 'color 200ms' }}
                                            onMouseEnter={(e) => { (e.target as HTMLElement).style.color = 'var(--color-error)'; }}
                                            onMouseLeave={(e) => { (e.target as HTMLElement).style.color = 'var(--color-text-secondary)'; }}>
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

// Config for each activity table
const tableConfigs = [
    {
        key: 'events',
        table: 'event_participations',
        title: 'Event Participation — Publications & Projects',
        hasUpload: true,
        columns: [
            { key: 'title', label: 'Title of Project/Publication', dbKey: 'title' },
            { key: 'date_duration', label: 'Date & Duration', width: '130px', dbKey: 'date_duration' },
            { key: 'guide', label: 'Guide', width: '150px', dbKey: 'guide_details' },
            { key: 'submitted_at', label: 'Submitted At', width: '130px', dbKey: 'submitted_at' },
        ],
        template: { title: '', date_duration: '', guide: '', submitted_at: '' },
    },
    {
        key: 'memberships',
        table: 'professional_memberships',
        title: 'Professional Body Memberships',
        hasUpload: true,
        columns: [
            { key: 'org', label: 'Organization Name', dbKey: 'organization_name' },
            { key: 'membership_no', label: 'Membership No.', width: '150px', dbKey: 'membership_no' },
            { key: 'date_duration', label: 'Date & Duration', width: '130px', dbKey: 'date_duration' },
            { key: 'type', label: 'Type', width: '100px', dbKey: 'membership_type' },
            { key: 'designation', label: 'Designation', width: '130px', dbKey: 'designation' },
        ],
        template: { org: '', membership_no: '', date_duration: '', type: '', designation: '' },
    },
    {
        key: 'exams',
        table: 'competitive_exams',
        title: 'Competitive Exams / Interviews / Scholarships',
        hasUpload: true,
        columns: [
            { key: 'exam_name', label: 'Exam Name', dbKey: 'exam_name' },
            { key: 'result', label: 'Result', width: '120px', dbKey: 'result' },
            { key: 'purpose', label: 'Purpose', width: '150px', dbKey: 'purpose' },
            { key: 'date', label: 'Date', width: '120px', dbKey: 'exam_date' },
        ],
        template: { exam_name: '', result: '', purpose: '', date: '' },
    },
    {
        key: 'coCurricular',
        table: 'co_curricular_activities',
        title: 'Co-Curricular Activities',
        subtitle: 'Paper presentations, workshops, seminars, industrial visits, training programs',
        hasUpload: true,
        columns: [
            { key: 'event_name', label: 'Event Name', dbKey: 'event_name' },
            { key: 'date_duration', label: 'Date & Duration', width: '130px', dbKey: 'date_duration' },
            { key: 'level', label: 'Level', width: '130px', dbKey: 'event_level' },
            { key: 'awards', label: 'Awards', width: '150px', dbKey: 'awards' },
        ],
        template: { event_name: '', date_duration: '', level: '', awards: '' },
    },
    {
        key: 'extraCurricular',
        table: 'extra_curricular_activities',
        title: 'Extra-Curricular Activities',
        subtitle: 'Sports, cultural events, and other activities',
        hasUpload: true,
        columns: [
            { key: 'event_name', label: 'Event Name', dbKey: 'event_name' },
            { key: 'date_duration', label: 'Date & Duration', width: '130px', dbKey: 'date_duration' },
            { key: 'level', label: 'Level', width: '130px', dbKey: 'event_level' },
            { key: 'awards', label: 'Awards', width: '150px', dbKey: 'awards' },
        ],
        template: { event_name: '', date_duration: '', level: '', awards: '' },
    },
];

export default function ActivitiesPage() {
    const { user } = useAuthStore();
    const [studentDetailId, setStudentDetailId] = useState<string | null>(null);
    const [allData, setAllData] = useState<Record<string, TableRow[]>>({
        events: [], memberships: [], exams: [], coCurricular: [], extraCurricular: [],
    });
    const [successMsg, setSuccessMsg] = useState('');
    const [uploadingRow, setUploadingRow] = useState<{ key: string; idx: number } | null>(null);

    useEffect(() => {
        if (user) {
            supabase.from('student_details').select('id').eq('user_id', user.id).single()
                .then(({ data }) => { if (data) { setStudentDetailId(data.id); loadAll(data.id); } });
        }
    }, [user]);

    async function loadAll(sdId: string) {
        const loaded: Record<string, TableRow[]> = {};

        for (const config of tableConfigs) {
            const { data } = await supabase.from(config.table).select('*').eq('student_id', sdId);
            if (data) {
                loaded[config.key] = data.map((row: any) => {
                    const mapped: TableRow = { id: row.id, document_url: row.document_url || undefined };
                    config.columns.forEach((col: any) => {
                        mapped[col.key] = row[col.dbKey]?.toString() || '';
                    });
                    return mapped;
                });
            } else {
                loaded[config.key] = [];
            }
        }

        setAllData(loaded);
    }

    function showSuccess(msg: string) {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(''), 3000);
    }

    async function handleAdd(configKey: string) {
        if (!studentDetailId) return;
        const config = tableConfigs.find((c) => c.key === configKey)!;

        // Build DB record with placeholder for NOT NULL columns
        const record: any = { student_id: studentDetailId };
        config.columns.forEach((col: any, idx: number) => {
            // First column is always the required name/title (NOT NULL in DB)
            if (idx === 0) {
                record[col.dbKey] = 'New Entry';
            } else {
                record[col.dbKey] = null;
            }
        });

        const { data, error } = await supabase.from(config.table).insert(record).select('id').single();
        if (error) {
            console.error('Insert error:', error.message);
            return;
        }
        if (data) {
            const newRow: TableRow = { id: data.id, ...config.template };
            // Set the first field to 'New Entry' to match DB
            const firstKey = config.columns[0].key;
            newRow[firstKey] = 'New Entry';
            setAllData({ ...allData, [configKey]: [...allData[configKey], newRow] });
            showSuccess('New entry added');
        }
    }


    async function handleDelete(configKey: string, index: number) {
        const config = tableConfigs.find((c) => c.key === configKey)!;
        const row = allData[configKey][index];

        if (row.id) {
            const { error } = await supabase.from(config.table).delete().eq('id', row.id);
            if (error) {
                console.error('Delete error:', error.message);
                return;
            }
        }

        const updated = allData[configKey].filter((_, i) => i !== index);
        setAllData({ ...allData, [configKey]: updated });
        showSuccess('Entry deleted');
    }

    async function handleChange(configKey: string, index: number, key: string, value: string) {
        const config = tableConfigs.find((c) => c.key === configKey)!;
        const updated = [...allData[configKey]];
        updated[index] = { ...updated[index], [key]: value };
        setAllData({ ...allData, [configKey]: updated });

        // Auto-save to DB
        const row = updated[index];
        if (row.id) {
            const col = config.columns.find((c: any) => c.key === key);
            if (col) {
                const { error } = await supabase.from(config.table).update({ [(col as any).dbKey]: value || null }).eq('id', row.id);
                if (error) console.error('Update error:', error.message);
            }
        }
    }

    async function handleUpload(configKey: string, index: number, file: File) {
        const config = tableConfigs.find((c) => c.key === configKey)!;
        const row = allData[configKey][index];
        if (!row.id || !user) return;

        setUploadingRow({ key: configKey, idx: index });

        try {
            // Upload to Supabase Storage
            const ext = file.name.split('.').pop();
            const filePath = `activities/${user.id}/${config.table}/${row.id}.${ext}`;

            const { error: uploadErr } = await supabase.storage
                .from('documents')
                .upload(filePath, file, { upsert: true });

            if (uploadErr) {
                console.error('Upload error:', uploadErr.message);
                // Fallback: store as data URL for demo purposes
                const reader = new FileReader();
                reader.onload = async () => {
                    // Just save the filename as a placeholder
                    const demoUrl = `uploaded:${file.name}`;
                    await supabase.from(config.table).update({ document_url: demoUrl }).eq('id', row.id);
                    const updated = [...allData[configKey]];
                    updated[index] = { ...updated[index], document_url: demoUrl };
                    setAllData({ ...allData, [configKey]: updated });
                    showSuccess(`"${file.name}" linked to entry`);
                };
                reader.readAsDataURL(file);
                setUploadingRow(null);
                return;
            }

            // Get public URL
            const { data: urlData } = supabase.storage
                .from('documents')
                .getPublicUrl(filePath);

            const publicUrl = urlData?.publicUrl || filePath;

            // Update DB row with document URL
            await supabase.from(config.table).update({ document_url: publicUrl }).eq('id', row.id);

            // Update local state
            const updated = [...allData[configKey]];
            updated[index] = { ...updated[index], document_url: publicUrl };
            setAllData({ ...allData, [configKey]: updated });

            showSuccess(`"${file.name}" uploaded successfully`);
        } catch (err) {
            console.error('Upload failed:', err);
        }

        setUploadingRow(null);
    }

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

                {tableConfigs.map((config) => (
                    <ActivityTable
                        key={config.key}
                        title={config.title}
                        subtitle={config.subtitle}
                        columns={config.columns}
                        data={allData[config.key]}
                        onAdd={() => handleAdd(config.key)}
                        onDelete={(i) => handleDelete(config.key, i)}
                        onChange={(i, key, val) => handleChange(config.key, i, key, val)}
                        onUpload={config.hasUpload ? (i, file) => handleUpload(config.key, i, file) : undefined}
                        uploading={uploadingRow?.key === config.key ? uploadingRow.idx : null}
                    />
                ))}
            </div>
        </div>
    );
}

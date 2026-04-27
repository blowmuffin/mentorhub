'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import { FileText, Download, ExternalLink, FolderOpen, Award, BookOpen, MessageSquare } from 'lucide-react';

interface DocumentItem {
    id: string;
    name: string;
    category: string;
    url: string;
    date: string;
    source: string;
}

const categories = ['All', 'Academic', 'Activities', 'Counselling'];

export default function DocumentsPage() {
    const { user } = useAuthStore();
    const [documents, setDocuments] = useState<DocumentItem[]>([]);
    const [activeCategory, setActiveCategory] = useState('All');
    const [loading, setLoading] = useState(true);

    useEffect(() => { if (user) fetchDocuments(); }, [user]);

    async function fetchDocuments() {
        if (!user) return;
        setLoading(true);

        // Get student_details id
        const { data: details } = await supabase
            .from('student_details')
            .select('id')
            .eq('user_id', user.id)
            .single();

        if (!details) { setLoading(false); return; }

        const [academicRes, eventsRes, counsellingRes] = await Promise.all([
            supabase.from('academic_records').select('id, sr_no, document_url, created_at').eq('student_id', details.id).not('document_url', 'is', null),
            supabase.from('event_participations').select('id, event_name, document_url, date_of_event').eq('student_id', details.id).not('document_url', 'is', null),
            supabase.from('counselling_sessions').select('id, session_date, attachment_url').eq('student_id', details.id).not('attachment_url', 'is', null),
        ]);

        const docs: DocumentItem[] = [];

        (academicRes.data || []).forEach((r: any) => {
            docs.push({
                id: `ac-${r.id}`, name: `Academic Record #${r.sr_no}`, category: 'Academic',
                url: r.document_url, date: r.created_at, source: 'academic_records',
            });
        });

        (eventsRes.data || []).forEach((r: any) => {
            docs.push({
                id: `ev-${r.id}`, name: r.event_name || 'Event Certificate', category: 'Activities',
                url: r.document_url, date: r.date_of_event, source: 'event_participations',
            });
        });

        (counsellingRes.data || []).forEach((r: any) => {
            docs.push({
                id: `cs-${r.id}`, name: `Counselling Report — ${r.session_date}`, category: 'Counselling',
                url: r.attachment_url, date: r.session_date, source: 'counselling_sessions',
            });
        });

        docs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setDocuments(docs);
        setLoading(false);
    }

    const filtered = activeCategory === 'All' ? documents : documents.filter((d) => d.category === activeCategory);
    const categoryIcons: Record<string, any> = { Academic: BookOpen, Activities: Award, Counselling: MessageSquare };
    const categoryColors: Record<string, string> = { Academic: '#0A66C2', Activities: '#7C3AED', Counselling: '#0D9488' };

    if (loading) {
        return (
            <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
                <div className="layout-single-wide">
                    <div className="skeleton skeleton-title" />
                    {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 72, borderRadius: 16, marginBottom: 12 }} />)}
                </div>
            </div>
        );
    }

    return (
        <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
            <div className="layout-single-wide">
                <div className="animate-fade-up" style={{ marginBottom: '24px' }}>
                    <h1 style={{ margin: '0 0 4px 0' }}>My Documents</h1>
                    <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                        All uploaded documents from your academic records, activities, and counselling sessions
                    </p>
                </div>

                {/* Category Pills */}
                <div className="pill-tabs animate-fade-up" style={{ marginBottom: '20px' }}>
                    {categories.map((c) => (
                        <button key={c} className={`pill-tab ${activeCategory === c ? 'pill-tab-active' : ''}`}
                            onClick={() => setActiveCategory(c)}>
                            {c} {c !== 'All' ? `(${documents.filter((d) => d.category === c).length})` : `(${documents.length})`}
                        </button>
                    ))}
                </div>

                {filtered.length === 0 ? (
                    <div className="card animate-fade-up" style={{ borderRadius: '16px', textAlign: 'center', padding: '60px 20px' }}>
                        <FolderOpen size={48} style={{ marginBottom: '12px', opacity: 0.3, color: 'var(--color-primary)' }} />
                        <h3 style={{ margin: '0 0 4px 0' }}>No documents found</h3>
                        <p className="body-small" style={{ color: 'var(--color-text-secondary)' }}>
                            Documents will appear here when you upload files via your academic records, activities, or counselling sessions.
                        </p>
                    </div>
                ) : (
                    <div className="card animate-fade-up" style={{ borderRadius: '16px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {filtered.map((doc) => {
                                const Icon = categoryIcons[doc.category] || FileText;
                                const color = categoryColors[doc.category] || '#666';
                                return (
                                    <div key={doc.id} style={{
                                        display: 'flex', alignItems: 'center', gap: '14px',
                                        padding: '14px 16px', borderRadius: '12px',
                                        border: '1px solid var(--color-border)',
                                        transition: 'all 200ms',
                                    }}
                                        onMouseEnter={(e) => { (e.currentTarget).style.boxShadow = 'var(--shadow-card-hover)'; }}
                                        onMouseLeave={(e) => { (e.currentTarget).style.boxShadow = 'none'; }}
                                    >
                                        <div style={{
                                            width: '44px', height: '44px', borderRadius: '10px',
                                            background: color + '15', display: 'flex',
                                            alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                        }}>
                                            <Icon size={20} color={color} />
                                        </div>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontWeight: 600, fontSize: '14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {doc.name}
                                            </div>
                                            <div className="body-small" style={{ color: 'var(--color-text-secondary)', display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <span className={`badge badge-${doc.category === 'Academic' ? 'primary' : doc.category === 'Activities' ? 'warning' : 'success'}`}
                                                    style={{ fontSize: '10px', padding: '1px 8px' }}>{doc.category}</span>
                                                {doc.date && new Date(doc.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                            </div>
                                        </div>
                                        <a href={doc.url} target="_blank" rel="noopener noreferrer"
                                            className="btn btn-ghost" style={{ gap: '4px', fontSize: '13px', color: 'var(--color-primary)' }}>
                                            <ExternalLink size={14} /> View
                                        </a>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

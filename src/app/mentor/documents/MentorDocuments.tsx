'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import { FileText, Search, ExternalLink, FolderOpen, Award, BookOpen, MessageSquare, Users } from 'lucide-react';

interface MenteeDocument {
    id: string;
    studentName: string;
    docName: string;
    category: string;
    url: string;
    date: string;
}

const categories = ['All', 'Academic', 'Activities', 'Counselling'];

export default function MentorDocumentsPage() {
    const { user } = useAuthStore();
    const [documents, setDocuments] = useState<MenteeDocument[]>([]);
    const [activeCategory, setActiveCategory] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => { if (user) fetchDocuments(); }, [user]);

    async function fetchDocuments() {
        if (!user) return;
        setLoading(true);

        // Get mentee student details
        const { data: details } = await supabase
            .from('student_details')
            .select('id, user_id')
            .eq('mentor_id', user.id);

        if (!details || details.length === 0) { setLoading(false); return; }

        const detailIds = details.map((d: any) => d.id);
        const userIds = details.map((d: any) => d.user_id);

        // Fetch names + all document sources in parallel
        const [profilesRes, academicRes, eventsRes, counsellingRes] = await Promise.all([
            supabase.from('profiles').select('id, full_name').in('id', userIds),
            supabase.from('academic_records').select('id, student_id, sr_no, document_url, created_at').in('student_id', detailIds).not('document_url', 'is', null),
            supabase.from('event_participations').select('id, student_id, event_name, document_url, date_of_event').in('student_id', detailIds).not('document_url', 'is', null),
            supabase.from('counselling_sessions').select('id, student_id, session_date, attachment_url').in('student_id', detailIds).not('attachment_url', 'is', null),
        ]);

        // Build lookup: student_detail_id -> user_id -> name
        const detailToUserId = new Map(details.map((d: any) => [d.id, d.user_id]));
        const nameMap = new Map(profilesRes.data?.map((p: any) => [p.id, p.full_name]) || []);
        const getStudentName = (detailId: string) => nameMap.get(detailToUserId.get(detailId) || '') || 'Unknown';

        const docs: MenteeDocument[] = [];

        (academicRes.data || []).forEach((r: any) => {
            docs.push({
                id: `ac-${r.id}`, studentName: getStudentName(r.student_id),
                docName: `Academic Record #${r.sr_no}`, category: 'Academic',
                url: r.document_url, date: r.created_at,
            });
        });

        (eventsRes.data || []).forEach((r: any) => {
            docs.push({
                id: `ev-${r.id}`, studentName: getStudentName(r.student_id),
                docName: r.event_name || 'Event Certificate', category: 'Activities',
                url: r.document_url, date: r.date_of_event,
            });
        });

        (counsellingRes.data || []).forEach((r: any) => {
            docs.push({
                id: `cs-${r.id}`, studentName: getStudentName(r.student_id),
                docName: `Counselling Report — ${r.session_date}`, category: 'Counselling',
                url: r.attachment_url, date: r.session_date,
            });
        });

        docs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setDocuments(docs);
        setLoading(false);
    }

    const filtered = documents.filter((d) => {
        const matchesCategory = activeCategory === 'All' || d.category === activeCategory;
        const matchesSearch = d.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            d.docName.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    const categoryIcons: Record<string, any> = { Academic: BookOpen, Activities: Award, Counselling: MessageSquare };
    const categoryColors: Record<string, string> = { Academic: '#0A66C2', Activities: '#7C3AED', Counselling: '#0D9488' };

    if (loading) {
        return (
            <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
                <div className="layout-single-wide">
                    <div className="skeleton skeleton-title" />
                    {[1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 72, borderRadius: 16, marginBottom: 12 }} />)}
                </div>
            </div>
        );
    }

    return (
        <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
            <div className="layout-single-wide">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
                    <div className="animate-fade-up">
                        <h1 style={{ margin: '0 0 4px 0' }}>Mentee Documents</h1>
                        <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                            Documents submitted by your assigned students
                        </p>
                    </div>
                    <div style={{ position: 'relative' }}>
                        <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-secondary)' }} />
                        <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                            style={{
                                height: '40px', borderRadius: '24px', background: 'white',
                                border: '1px solid var(--color-border)', paddingLeft: '36px',
                                paddingRight: '12px', fontSize: '14px', width: '200px', outline: 'none',
                            }} />
                    </div>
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
                            {documents.length === 0
                                ? 'Documents uploaded by your mentees will appear here.'
                                : 'Try a different search or category filter.'}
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
                                        border: '1px solid var(--color-border)', transition: 'all 200ms',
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
                                            <div style={{ fontWeight: 600, fontSize: '14px' }}>
                                                {doc.docName}
                                            </div>
                                            <div className="body-small" style={{ color: 'var(--color-text-secondary)', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                    <Users size={10} /> {doc.studentName}
                                                </span>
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

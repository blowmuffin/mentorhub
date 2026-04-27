'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import { Users, Search, Briefcase } from 'lucide-react';

export default function MentorsPage() {
    const { user } = useAuthStore();
    const [mentors, setMentors] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => { loadMentors(); }, []);

    async function loadMentors() {
        setLoading(true);
        const { data } = await supabase
            .from('profiles')
            .select('id, full_name, department, email')
            .eq('role', 'mentor')
            .order('full_name');

        setMentors(data || []);
        setLoading(false);
    }

    const filtered = mentors.filter((m) =>
        m.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.department?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (loading) {
        return (
            <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
                <div className="layout-single-wide">
                    {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 72, borderRadius: 16, marginBottom: 12 }} />)}
                </div>
            </div>
        );
    }

    return (
        <div className="gradient-mesh" style={{ minHeight: '100vh' }}>
            <div className="layout-single-wide">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
                    <div>
                        <h1 style={{ margin: '0 0 4px 0' }}>Mentors</h1>
                        <p className="body-small" style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                            Browse available mentors in the system
                        </p>
                    </div>
                    <div style={{ position: 'relative' }}>
                        <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-secondary)' }} />
                        <input type="text" placeholder="Search mentors..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                            style={{
                                height: '40px', borderRadius: '24px', background: 'white',
                                border: '1px solid var(--color-border)', paddingLeft: '36px',
                                paddingRight: '12px', fontSize: '14px', width: '220px', outline: 'none',
                            }} />
                    </div>
                </div>

                {filtered.length === 0 ? (
                    <div className="card" style={{ borderRadius: '16px', textAlign: 'center', padding: '60px 20px' }}>
                        <Briefcase size={48} style={{ marginBottom: '16px', opacity: 0.3 }} />
                        <h3 style={{ margin: '0 0 4px 0' }}>No mentors found</h3>
                        <p className="body-small" style={{ color: 'var(--color-text-secondary)' }}>
                            Try a different search query.
                        </p>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {filtered.map((m) => (
                            <div key={m.id} className="card card-interactive" style={{
                                borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '16px',
                            }}>
                                <div style={{
                                    width: '48px', height: '48px', borderRadius: '50%',
                                    background: 'var(--color-primary-gradient)', color: 'white',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '20px', fontWeight: 700, flexShrink: 0,
                                }}>
                                    {m.full_name?.charAt(0)?.toUpperCase()}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 600, fontSize: '15px' }}>{m.full_name}</div>
                                    <div className="body-small" style={{ color: 'var(--color-text-secondary)' }}>
                                        {m.department || 'No department'} {m.email ? `• ${m.email}` : ''}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

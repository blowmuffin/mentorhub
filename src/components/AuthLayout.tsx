'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/Navbar';
import { Clock, GraduationCap, Users, Send, Check, Loader2 } from 'lucide-react';

const publicPaths = ['/login', '/register', '/forgot-password', '/reset-password'];

interface AvailableMentor {
    id: string;
    full_name: string;
    department: string;
    menteeCount: number;
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    const { user, initialized, initialize, signOut } = useAuthStore();
    const router = useRouter();
    const pathname = usePathname();
    const [mentorAssigned, setMentorAssigned] = useState<boolean | null>(null);

    // Mentor selection state
    const [mentors, setMentors] = useState<AvailableMentor[]>([]);
    const [pendingRequestMentorId, setPendingRequestMentorId] = useState<string | null>(null);
    const [sendingTo, setSendingTo] = useState<string | null>(null);
    const [loadingMentors, setLoadingMentors] = useState(false);

    useEffect(() => {
        initialize();
    }, [initialize]);

    // Check if student has a mentor assigned
    useEffect(() => {
        async function checkMentor() {
            if (!user || user.role !== 'student') {
                setMentorAssigned(true);
                return;
            }

            // Ensure student_details row exists
            const { data, error } = await supabase
                .from('student_details')
                .select('mentor_id')
                .eq('user_id', user.id)
                .single();

            // If no row, create it (signUp may have failed to create it)
            if (!data && error) {
                await supabase.from('student_details').insert({ user_id: user.id });
            }

            if (data?.mentor_id) {
                setMentorAssigned(true);
                return;
            }

            // Check if there's an accepted mentor_request we haven't processed yet
            const { data: acceptedReq } = await supabase
                .from('mentor_requests')
                .select('mentor_id')
                .eq('student_id', user.id)
                .eq('status', 'Accepted')
                .limit(1)
                .single();

            if (acceptedReq?.mentor_id) {
                // Self-assign: student updates their own row (always passes RLS)
                await supabase
                    .from('student_details')
                    .update({ mentor_id: acceptedReq.mentor_id })
                    .eq('user_id', user.id);
                setMentorAssigned(true);
                return;
            }

            setMentorAssigned(false);
            loadMentors();
            checkPendingRequest();
        }

        if (user && initialized) {
            checkMentor();
        }
    }, [user, initialized]);

    // Poll every 8 seconds while student is waiting for mentor acceptance
    useEffect(() => {
        if (!user || user.role !== 'student' || mentorAssigned !== false) return;

        const interval = setInterval(async () => {
            // Check for an accepted request
            const { data: acceptedReq } = await supabase
                .from('mentor_requests')
                .select('mentor_id')
                .eq('student_id', user.id)
                .eq('status', 'Accepted')
                .limit(1)
                .single();

            if (acceptedReq?.mentor_id) {
                // Self-assign mentor (student updates own row — always passes RLS)
                await supabase
                    .from('student_details')
                    .update({ mentor_id: acceptedReq.mentor_id })
                    .eq('user_id', user.id);
                setMentorAssigned(true);
                return;
            }

            // Also check if mentor_id was already set (e.g. admin allocated)
            const { data } = await supabase
                .from('student_details')
                .select('mentor_id')
                .eq('user_id', user.id)
                .single();

            if (data?.mentor_id) {
                setMentorAssigned(true);
            }
        }, 8000);

        return () => clearInterval(interval);
    }, [user, mentorAssigned]);

    async function loadMentors() {
        setLoadingMentors(true);
        const { data: mentorProfiles } = await supabase
            .from('profiles')
            .select('id, full_name, department')
            .eq('role', 'mentor');

        if (mentorProfiles) {
            const mentorIds = mentorProfiles.map(m => m.id);
            const { data: allDetails } = await supabase
                .from('student_details')
                .select('mentor_id')
                .in('mentor_id', mentorIds);

            // Count mentees per mentor in memory
            const countMap = new Map<string, number>();
            (allDetails || []).forEach((d: any) => {
                countMap.set(d.mentor_id, (countMap.get(d.mentor_id) || 0) + 1);
            });

            setMentors(mentorProfiles.map(m => ({
                id: m.id,
                full_name: m.full_name,
                department: m.department || '—',
                menteeCount: countMap.get(m.id) || 0,
            })));
        }
        setLoadingMentors(false);
    }

    async function checkPendingRequest() {
        if (!user) return;
        const { data } = await supabase
            .from('mentor_requests')
            .select('mentor_id')
            .eq('student_id', user.id)
            .eq('status', 'Pending')
            .limit(1)
            .single();

        if (data) {
            setPendingRequestMentorId(data.mentor_id);
        }
    }

    async function sendRequest(mentorId: string) {
        if (!user) return;
        setSendingTo(mentorId);

        // Cancel any existing pending request
        if (pendingRequestMentorId) {
            const { error: cancelErr } = await supabase
                .from('mentor_requests')
                .update({ status: 'Rejected' })
                .eq('student_id', user.id)
                .eq('status', 'Pending');
            if (cancelErr) console.error('Cancel old request failed:', cancelErr.message);
        }

        const { error } = await supabase.from('mentor_requests').insert({
            student_id: user.id,
            mentor_id: mentorId,
            status: 'Pending',
        });

        if (error) {
            console.error('Send request failed:', error.message);
            alert('Failed to send mentor request. Please try again.');
            setSendingTo(null);
            return;
        }

        setPendingRequestMentorId(mentorId);
        setSendingTo(null);
    }

    useEffect(() => {
        if (!initialized) return;

        const isPublic = publicPaths.some((p) => pathname.startsWith(p));

        if (!user && !isPublic) {
            router.push('/login');
            return;
        }

        if (user && isPublic) {
            if (user.role === 'mentor') router.push('/mentor/dashboard');
            else if (user.role === 'admin') router.push('/admin');
            else router.push('/dashboard');
            return;
        }

        if (user) {
            if (pathname.startsWith('/mentor') && user.role !== 'mentor') {
                router.push('/dashboard');
            } else if (pathname.startsWith('/admin') && user.role !== 'admin') {
                router.push('/dashboard');
            }
        }
    }, [user, initialized, pathname, router]);

    if (!initialized) {
        return (
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                height: '100vh', background: 'var(--color-bg-page)',
            }}>
                <div style={{ textAlign: 'center' }}>
                    <div className="skeleton" style={{ width: '48px', height: '48px', borderRadius: '50%', margin: '0 auto 16px' }} />
                    <div className="skeleton" style={{ width: '120px', height: '16px', borderRadius: '4px' }} />
                </div>
            </div>
        );
    }

    const isPublic = publicPaths.some((p) => pathname.startsWith(p));
    const isAdmin = pathname.startsWith('/admin');

    // Gate: Student without mentor — show mentor selection screen
    if (user && user.role === 'student' && mentorAssigned === false && !isPublic) {
        return (
            <>
                <Navbar />
                <div style={{
                    minHeight: 'calc(100vh - 60px)', background: 'var(--color-bg-page)',
                    padding: '40px 20px',
                }}>
                    <div style={{ maxWidth: '640px', margin: '0 auto' }}>
                        {/* Header */}
                        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                            <div style={{
                                width: '72px', height: '72px', borderRadius: '50%',
                                background: 'var(--color-primary-light)', margin: '0 auto 16px',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <Users size={32} color="var(--color-primary)" />
                            </div>
                            <h2 style={{ margin: '0 0 8px 0' }}>Choose Your Mentor</h2>
                            <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px', margin: 0, lineHeight: 1.6 }}>
                                Browse available mentors and send a request. Once a mentor accepts, you&apos;ll get full access.
                            </p>
                        </div>

                        {/* Logged in info */}
                        <div style={{
                            padding: '10px 16px', borderRadius: '8px',
                            background: 'var(--color-bg-card)', fontSize: '13px',
                            color: 'var(--color-text-secondary)', marginBottom: '24px',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            border: '1px solid var(--color-border)',
                        }}>
                            <span>
                                <GraduationCap size={14} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                                Logged in as <strong>{user.full_name}</strong>
                            </span>
                            <button onClick={signOut}
                                style={{ background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
                                Sign out
                            </button>
                        </div>

                        {/* Pending Request Banner */}
                        {pendingRequestMentorId && (
                            <div style={{
                                padding: '14px 20px', borderRadius: '10px', marginBottom: '20px',
                                background: '#FFF4E0', border: '1px solid #F5D08C',
                                display: 'flex', alignItems: 'center', gap: '10px',
                            }}>
                                <Clock size={18} color="#B77B18" />
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#7A5000' }}>Request Pending</div>
                                    <div style={{ fontSize: '12px', color: '#92680B' }}>
                                        Waiting for <strong>{mentors.find(m => m.id === pendingRequestMentorId)?.full_name || 'mentor'}</strong> to accept.
                                        You can switch to a different mentor below.
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Mentor List */}
                        {loadingMentors ? (
                            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-text-secondary)' }}>
                                <p>Loading mentors...</p>
                            </div>
                        ) : mentors.length === 0 ? (
                            <div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}>
                                <Users size={40} color="var(--color-text-secondary)" style={{ marginBottom: '12px', opacity: 0.4 }} />
                                <p style={{ fontWeight: 500, margin: '0 0 4px 0', color: 'var(--color-text-secondary)' }}>No mentors available yet</p>
                                <p className="body-small" style={{ color: 'var(--color-text-secondary)' }}>
                                    Please check back later or contact your department.
                                </p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {mentors.map((mentor) => {
                                    const isPending = pendingRequestMentorId === mentor.id;
                                    const isSending = sendingTo === mentor.id;
                                    return (
                                        <div key={mentor.id} style={{
                                            background: 'var(--color-bg-card)',
                                            border: isPending ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                                            borderRadius: '12px', padding: '20px',
                                            display: 'flex', alignItems: 'center', gap: '16px',
                                            transition: 'all 200ms',
                                        }}>
                                            {/* Avatar */}
                                            <div style={{
                                                width: '52px', height: '52px', borderRadius: '50%',
                                                background: isPending ? 'var(--color-primary)' : 'var(--color-primary-light)',
                                                color: isPending ? 'white' : 'var(--color-primary)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                fontSize: '20px', fontWeight: 700, flexShrink: 0,
                                            }}>
                                                {mentor.full_name.charAt(0).toUpperCase()}
                                            </div>

                                            {/* Info */}
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontWeight: 600, fontSize: '16px', marginBottom: '2px' }}>
                                                    {mentor.full_name}
                                                </div>
                                                <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                                                    {mentor.department}
                                                </div>
                                                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                                                    {mentor.menteeCount} student{mentor.menteeCount !== 1 ? 's' : ''} assigned
                                                </div>
                                            </div>

                                            {/* Action */}
                                            {isPending ? (
                                                <div style={{
                                                    display: 'flex', alignItems: 'center', gap: '6px',
                                                    padding: '8px 16px', borderRadius: '20px',
                                                    background: '#E1F5E8', color: 'var(--color-success)',
                                                    fontSize: '13px', fontWeight: 600,
                                                }}>
                                                    <Check size={16} /> Requested
                                                </div>
                                            ) : (
                                                <button
                                                    className="btn btn-primary"
                                                    style={{ borderRadius: '20px', padding: '8px 20px', fontSize: '13px', gap: '6px', minWidth: '120px' }}
                                                    onClick={() => sendRequest(mentor.id)}
                                                    disabled={isSending}
                                                >
                                                    {isSending ? (
                                                        <><Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Sending...</>
                                                    ) : (
                                                        <><Send size={14} /> Request</>
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            {!isPublic && !isAdmin && <Navbar />}
            {children}
        </>
    );
}

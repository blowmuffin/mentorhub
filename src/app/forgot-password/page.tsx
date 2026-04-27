'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuthStore } from '@/store/auth';
import { GraduationCap, Mail } from 'lucide-react';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');
    const { resetPassword, loading } = useAuthStore();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        const result = await resetPassword(email);
        if (result.error) {
            setError(result.error);
        } else {
            setSent(true);
        }
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--color-bg-page)',
            padding: '20px',
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
                <GraduationCap size={48} color="var(--color-primary)" />
                <h1 style={{ color: 'var(--color-text-primary)', margin: 0 }}>MentorHub</h1>
            </div>

            <div style={{
                background: 'var(--color-bg-card)',
                borderRadius: '12px',
                boxShadow: 'var(--shadow-card)',
                padding: '40px',
                width: '100%',
                maxWidth: '480px',
            }}>
                {sent ? (
                    <div style={{ textAlign: 'center' }}>
                        <div style={{
                            width: '64px', height: '64px', borderRadius: '50%',
                            background: 'var(--color-primary-light)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            margin: '0 auto 16px',
                        }}>
                            <Mail size={32} color="var(--color-primary)" />
                        </div>
                        <h2 style={{ margin: '0 0 8px 0' }}>Check your email</h2>
                        <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px', margin: '0 0 24px 0' }}>
                            We&apos;ve sent a password reset link to <strong>{email}</strong>
                        </p>
                        <Link href="/login">
                            <button className="btn btn-primary" style={{ width: '100%' }}>Back to Sign in</button>
                        </Link>
                    </div>
                ) : (
                    <>
                        <h2 style={{ margin: '0 0 4px 0' }}>Reset your password</h2>
                        <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px', margin: '0 0 24px 0' }}>
                            Enter your email and we&apos;ll send you a link to reset your password
                        </p>

                        {error && (
                            <div style={{
                                background: 'var(--color-error-light)', color: 'var(--color-error)',
                                padding: '12px 16px', borderRadius: '8px', fontSize: '14px', marginBottom: '16px',
                            }}>
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>
                            <div style={{ marginBottom: '24px' }}>
                                <label className="input-label">Email address</label>
                                <input
                                    type="email"
                                    className="input"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    required
                                />
                            </div>

                            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', marginBottom: '16px' }}>
                                {loading ? 'Sending...' : 'Reset password'}
                            </button>
                        </form>

                        <div style={{ textAlign: 'center' }}>
                            <Link href="/login" style={{ fontSize: '14px', color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 600 }}>
                                Back to Sign in
                            </Link>
                        </div>
                    </>
                )}
            </div>

            <div style={{ marginTop: '24px', display: 'flex', gap: '16px' }}>
                {['About', 'Privacy', 'Terms', 'Help'].map((link) => (
                    <span key={link} style={{ fontSize: '11px', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>{link}</span>
                ))}
            </div>
        </div>
    );
}

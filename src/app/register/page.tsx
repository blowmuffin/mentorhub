'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuthStore } from '@/store/auth';
import { GraduationCap, Eye, EyeOff, Check, X } from 'lucide-react';
import type { UserRole } from '@/lib/types';

const departments = [
    'Computer Science',
    'Information Technology',
    'Electronics & Telecommunication',
    'Mechanical Engineering',
    'Civil Engineering',
    'Electrical Engineering',
];

export default function RegisterPage() {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [collegeEmail, setCollegeEmail] = useState('');
    const [role, setRole] = useState<UserRole>('student');
    const [studentId, setStudentId] = useState('');
    const [department, setDepartment] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const { signUp, loading } = useAuthStore();

    const passwordChecks = {
        length: password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        number: /[0-9]/.test(password),
        special: /[^A-Za-z0-9]/.test(password),
    };
    const passwordStrength = Object.values(passwordChecks).filter(Boolean).length;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (passwordStrength < 3) {
            setError('Password is too weak. Please meet at least 3 requirements.');
            return;
        }

        const result = await signUp(email, password, fullName, role, department, studentId, collegeEmail);
        if (result.error) {
            setError(result.error);
        } else {
            setSuccess(true);
        }
    };

    if (success) {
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
                <div style={{
                    background: 'var(--color-bg-card)',
                    borderRadius: '12px',
                    boxShadow: 'var(--shadow-card)',
                    padding: '40px',
                    maxWidth: '480px',
                    textAlign: 'center',
                }}>
                    <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '50%',
                        background: 'var(--color-success-light)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 16px',
                    }}>
                        <Check size={32} color="var(--color-success)" />
                    </div>
                    <h2>Account created!</h2>
                    <p style={{ color: 'var(--color-text-secondary)', margin: '8px 0 24px' }}>
                        Please check your email to verify your account before signing in.
                    </p>
                    <Link href="/login">
                        <button className="btn btn-primary" style={{ width: '100%' }}>Go to Sign in</button>
                    </Link>
                </div>
            </div>
        );
    }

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
            {/* Logo */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
                <GraduationCap size={48} color="var(--color-primary)" />
                <h1 style={{ color: 'var(--color-text-primary)', margin: 0 }}>MentorHub</h1>
            </div>

            {/* Card */}
            <div style={{
                background: 'var(--color-bg-card)',
                borderRadius: '12px',
                boxShadow: 'var(--shadow-card)',
                padding: '40px',
                width: '100%',
                maxWidth: '520px',
            }}>
                <h2 style={{ margin: '0 0 4px 0' }}>Create your account</h2>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px', margin: '0 0 24px 0' }}>
                    Start your mentoring journey
                </p>

                {error && (
                    <div style={{
                        background: 'var(--color-error-light)',
                        color: 'var(--color-error)',
                        padding: '12px 16px',
                        borderRadius: '8px',
                        fontSize: '14px',
                        marginBottom: '16px',
                    }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: '16px' }}>
                        <label className="input-label">Full Name</label>
                        <input type="text" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="John Doe" required />
                    </div>

                    <div style={{ marginBottom: '16px' }}>
                        <label className="input-label">Email Address</label>
                        <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
                    </div>

                    <div style={{ marginBottom: '16px' }}>
                        <label className="input-label">College Email</label>
                        <input type="email" className="input" value={collegeEmail} onChange={(e) => setCollegeEmail(e.target.value)} placeholder="you@college.edu" />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                        <div>
                            <label className="input-label">Role</label>
                            <select className="input" value={role} onChange={(e) => setRole(e.target.value as UserRole)} style={{ cursor: 'pointer' }}>
                                <option value="student">Student</option>
                                <option value="mentor">Mentor</option>
                            </select>
                        </div>
                        <div>
                            <label className="input-label">Department</label>
                            <select className="input" value={department} onChange={(e) => setDepartment(e.target.value)} required style={{ cursor: 'pointer' }}>
                                <option value="">Select...</option>
                                {departments.map((d) => (
                                    <option key={d} value={d}>{d}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {role === 'student' && (
                        <div style={{ marginBottom: '16px' }}>
                            <label className="input-label">Student ID</label>
                            <input type="text" className="input" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="CS2023045" />
                        </div>
                    )}

                    <div style={{ marginBottom: '8px' }}>
                        <label className="input-label">Password</label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                className="input"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Create a strong password"
                                required
                                style={{ paddingRight: '48px' }}
                            />
                            <button type="button" onClick={() => setShowPassword(!showPassword)} style={{
                                position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                                background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)',
                            }}>
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                        {/* Strength Bar */}
                        {password && (
                            <div style={{ marginTop: '8px' }}>
                                <div style={{
                                    display: 'flex', gap: '4px', marginBottom: '8px',
                                }}>
                                    {[1, 2, 3, 4].map((i) => (
                                        <div key={i} style={{
                                            flex: 1, height: '4px', borderRadius: '2px',
                                            background: i <= passwordStrength
                                                ? passwordStrength <= 1 ? 'var(--color-error)'
                                                    : passwordStrength <= 2 ? 'var(--color-warning)'
                                                        : 'var(--color-success)'
                                                : 'var(--color-border)',
                                        }} />
                                    ))}
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', fontSize: '11px' }}>
                                    {[
                                        { label: '8+ characters', ok: passwordChecks.length },
                                        { label: 'Uppercase letter', ok: passwordChecks.uppercase },
                                        { label: 'Number', ok: passwordChecks.number },
                                        { label: 'Special character', ok: passwordChecks.special },
                                    ].map((c) => (
                                        <span key={c.label} style={{ color: c.ok ? 'var(--color-success)' : 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            {c.ok ? <Check size={12} /> : <X size={12} />} {c.label}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div style={{ marginBottom: '24px', marginTop: '16px' }}>
                        <label className="input-label">Confirm Password</label>
                        <input
                            type="password"
                            className="input"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirm your password"
                            required
                        />
                    </div>

                    <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
                        {loading ? 'Creating account...' : 'Create Account'}
                    </button>
                </form>

                {/* Divider */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', margin: '24px 0' }}>
                    <div style={{ flex: 1, height: '1px', background: 'var(--color-border)' }} />
                    <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>or</span>
                    <div style={{ flex: 1, height: '1px', background: 'var(--color-border)' }} />
                </div>

                <button className="btn btn-outline" style={{ width: '100%', gap: '8px' }}>
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                        <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4" />
                        <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853" />
                        <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
                        <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335" />
                    </svg>
                    Sign up with Google
                </button>

                <p style={{ textAlign: 'center', marginTop: '24px', fontSize: '14px', color: 'var(--color-text-secondary)' }}>
                    Already on MentorHub?{' '}
                    <Link href="/login" style={{ color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 600 }}>
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}

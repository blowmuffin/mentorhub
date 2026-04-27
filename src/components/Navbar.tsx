'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import {
    LayoutDashboard,
    User,
    GraduationCap,
    Trophy,
    MessageSquare,
    FileText,
    Users,
    ArrowLeftRight,
    Calendar,
    Search,
    ChevronDown,
    Menu,
    X,
    LogOut,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

const studentNav = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Profile', href: '/profile', icon: User },
    { label: 'Academics', href: '/academics', icon: GraduationCap },
    { label: 'Activities', href: '/activities', icon: Trophy },
    { label: 'Counselling', href: '/counselling', icon: MessageSquare },
    { label: 'Documents', href: '/documents', icon: FileText },
];

const mentorNav = [
    { label: 'Dashboard', href: '/mentor/dashboard', icon: LayoutDashboard },
    { label: 'My Students', href: '/mentor/students', icon: Users },
    { label: 'Transfers', href: '/mentor/transfer', icon: ArrowLeftRight },
    { label: 'Schedule', href: '/mentor/schedule', icon: Calendar },
    { label: 'Documents', href: '/mentor/documents', icon: FileText },
];

export default function Navbar() {
    const { user, signOut } = useAuthStore();
    const pathname = usePathname();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const profileRef = useRef<HTMLDivElement>(null);

    const navItems = user?.role === 'mentor' ? mentorNav : studentNav;

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
                setProfileOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    if (!user) return null;

    return (
        <>
            <nav className="navbar">
                <div className="navbar-inner">
                    {/* Logo */}
                    <Link href={user.role === 'mentor' ? '/mentor/dashboard' : '/dashboard'} style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', marginRight: 'auto' }}>
                        <GraduationCap size={32} color="var(--color-primary)" />
                        <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-text-primary)', letterSpacing: '-0.5px' }}>MentorHub</span>
                    </Link>

                    {/* Search Bar */}
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }} className="search-desktop">
                        <Search size={16} color="var(--color-text-secondary)" style={{ position: 'absolute', left: '12px' }} />
                        <input
                            type="text"
                            placeholder="Search..."
                            style={{
                                height: '36px',
                                borderRadius: '4px',
                                background: '#EEF3F8',
                                border: 'none',
                                paddingLeft: '36px',
                                paddingRight: '12px',
                                fontSize: '14px',
                                width: '240px',
                                outline: 'none',
                            }}
                        />
                    </div>

                    {/* Desktop Nav Items */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginLeft: '16px' }} className="nav-desktop">
                        {navItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`nav-item ${pathname === item.href || pathname.startsWith(item.href + '/') ? 'nav-item-active' : ''}`}
                            >
                                <item.icon size={20} />
                                <span>{item.label}</span>
                            </Link>
                        ))}
                    </div>

                    {/* Profile Dropdown */}
                    <div ref={profileRef} style={{ position: 'relative', marginLeft: '16px' }}>
                        <button
                            onClick={() => setProfileOpen(!profileOpen)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                padding: '4px',
                            }}
                        >
                            <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: 'var(--color-primary)',
                                color: 'white',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '14px',
                                fontWeight: 600,
                            }}>
                                {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                            <ChevronDown size={16} color="var(--color-text-secondary)" />
                        </button>

                        {profileOpen && (
                            <div style={{
                                position: 'absolute',
                                top: '100%',
                                right: 0,
                                marginTop: '8px',
                                background: 'var(--color-bg-card)',
                                borderRadius: 'var(--radius-card)',
                                boxShadow: 'var(--shadow-dropdown)',
                                width: '240px',
                                padding: '8px 0',
                                zIndex: 100,
                            }}>
                                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border)' }}>
                                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{user.full_name}</div>
                                    <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{user.email}</div>
                                    <span className="badge badge-primary" style={{ marginTop: '4px' }}>{user.role}</span>
                                </div>
                                <button
                                    onClick={signOut}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        width: '100%',
                                        padding: '10px 16px',
                                        background: 'none',
                                        border: 'none',
                                        cursor: 'pointer',
                                        fontSize: '14px',
                                        color: 'var(--color-error)',
                                        textAlign: 'left',
                                    }}
                                >
                                    <LogOut size={16} />
                                    Sign out
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Mobile Hamburger */}
                    <button
                        className="mobile-menu-btn"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        style={{
                            display: 'none',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '8px',
                            marginLeft: '8px',
                        }}
                    >
                        {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>
            </nav>

            {/* Mobile Drawer */}
            {mobileMenuOpen && (
                <div style={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 60,
                    background: 'rgba(0,0,0,0.5)',
                }} onClick={() => setMobileMenuOpen(false)}>
                    <div
                        style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            bottom: 0,
                            width: '280px',
                            background: 'var(--color-bg-card)',
                            padding: '20px',
                            animation: 'slideInLeft 200ms ease',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
                            <GraduationCap size={28} color="var(--color-primary)" />
                            <span style={{ fontSize: '18px', fontWeight: 700 }}>MentorHub</span>
                        </div>
                        {navItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setMobileMenuOpen(false)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px',
                                    padding: '12px',
                                    borderRadius: '8px',
                                    textDecoration: 'none',
                                    color: pathname === item.href ? 'var(--color-primary)' : 'var(--color-text-primary)',
                                    background: pathname === item.href ? 'var(--color-primary-light)' : 'transparent',
                                    fontWeight: pathname === item.href ? 600 : 400,
                                    marginBottom: '4px',
                                }}
                            >
                                <item.icon size={20} />
                                <span>{item.label}</span>
                            </Link>
                        ))}
                    </div>
                </div>
            )}

            <style jsx global>{`
        @media (max-width: 768px) {
          .nav-desktop { display: none !important; }
          .search-desktop { display: none !important; }
          .mobile-menu-btn { display: block !important; }
        }
        @keyframes slideInLeft {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }
      `}</style>
        </>
    );
}

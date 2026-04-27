import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import type { Profile, UserRole } from '@/lib/types';

interface AuthState {
    user: Profile | null;
    loading: boolean;
    initialized: boolean;
    signIn: (email: string, password: string) => Promise<{ error?: string }>;
    signUp: (email: string, password: string, fullName: string, role: UserRole, department?: string, studentId?: string, collegeEmail?: string) => Promise<{ error?: string }>;
    signOut: () => Promise<void>;
    resetPassword: (email: string) => Promise<{ error?: string }>;
    initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    loading: false,
    initialized: false,

    initialize: async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', session.user.id)
                    .single();
                set({ user: profile, initialized: true });
            } else {
                set({ user: null, initialized: true });
            }
        } catch {
            set({ user: null, initialized: true });
        }

        // Listen for auth changes
        supabase.auth.onAuthStateChange(async (event, session) => {
            if (event === 'SIGNED_IN' && session?.user) {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', session.user.id)
                    .single();
                set({ user: profile });
            } else if (event === 'SIGNED_OUT') {
                set({ user: null });
            }
        });
    },

    signIn: async (email, password) => {
        set({ loading: true });
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        set({ loading: false });
        if (error) return { error: error.message };
        return {};
    },

    signUp: async (email, password, fullName, role, department, studentId, collegeEmail) => {
        set({ loading: true });
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: { full_name: fullName, role },
            },
        });
        if (error) {
            set({ loading: false });
            return { error: error.message };
        }

        // Create profile
        if (data.user) {
            const { error: profileError } = await supabase.from('profiles').insert({
                id: data.user.id,
                full_name: fullName,
                email,
                college_email: collegeEmail,
                role,
                department,
            });
            if (profileError) {
                set({ loading: false });
                return { error: profileError.message };
            }

            // If student, create student_details
            if (role === 'student') {
                await supabase.from('student_details').insert({
                    user_id: data.user.id,
                    student_id: studentId,
                });
            }
        }

        set({ loading: false });
        return {};
    },

    signOut: async () => {
        await supabase.auth.signOut();
        set({ user: null });
    },

    resetPassword: async (email) => {
        set({ loading: true });
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password`,
        });
        set({ loading: false });
        if (error) return { error: error.message };
        return {};
    },
}));

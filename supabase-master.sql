-- ============================================
-- MentorHub - MASTER Idempotent SQL Script
-- ============================================
-- SAFE TO RUN MULTIPLE TIMES. Uses IF NOT EXISTS / IF EXISTS
-- to avoid breaking anything that is already correct.
-- Run in Supabase SQL Editor: Dashboard → SQL Editor → New Query → Paste → Run
-- ============================================

-- =====================
-- 1. SCHEMA FIXES
-- =====================

-- 1a. counselling_sessions: code uses `session_date` and `notes`, schema has `counselling_date` and `detailed_notes`
--     Add alias columns so code works without breaking existing data.
ALTER TABLE public.counselling_sessions ADD COLUMN IF NOT EXISTS session_date DATE;
ALTER TABLE public.counselling_sessions ADD COLUMN IF NOT EXISTS notes TEXT;

-- Backfill from original columns if alias columns are empty
UPDATE public.counselling_sessions
  SET session_date = counselling_date
  WHERE session_date IS NULL AND counselling_date IS NOT NULL;

UPDATE public.counselling_sessions
  SET notes = detailed_notes
  WHERE notes IS NULL AND detailed_notes IS NOT NULL;

-- 1b. mentor_transfers: code references `student_user_id` for profile lookups
ALTER TABLE public.mentor_transfers ADD COLUMN IF NOT EXISTS student_user_id UUID REFERENCES public.profiles(id);

-- 1c. Ensure mentor_requests table exists (may already exist from initial schema)
CREATE TABLE IF NOT EXISTS public.mentor_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    message TEXT,
    status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- =====================
-- 2. ENABLE RLS ON ALL TABLES
-- =====================
-- Safe: ALTER TABLE ... ENABLE ROW LEVEL SECURITY is idempotent.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semester_sgpa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semester_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.term_test_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_participations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.co_curricular_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extra_curricular_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counselling_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_requests ENABLE ROW LEVEL SECURITY;

-- =====================
-- 3. RLS POLICIES (drop-if-exists + create)
-- =====================
-- Pattern: DROP IF EXISTS then CREATE ensures idempotency.

-- ── PROFILES ──
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- ── STUDENT DETAILS ──
-- SELECT: Students see own, mentors see assigned, admin reads all
DROP POLICY IF EXISTS "Students can view own details" ON public.student_details;
CREATE POLICY "Students can view own details" ON public.student_details FOR SELECT USING (
    auth.uid() = user_id
    OR auth.uid() = mentor_id
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

DROP POLICY IF EXISTS "Students can insert own details" ON public.student_details;
DROP POLICY IF EXISTS "Insert student details" ON public.student_details;
CREATE POLICY "Insert student details" ON public.student_details FOR INSERT WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('mentor', 'admin'))
);

-- UPDATE: students update own, mentors can set mentor_id on their mentees or accept new ones
DROP POLICY IF EXISTS "Students can update own details" ON public.student_details;
DROP POLICY IF EXISTS "Mentors can assign themselves" ON public.student_details;
DROP POLICY IF EXISTS "Update student details" ON public.student_details;
CREATE POLICY "Update student details" ON public.student_details FOR UPDATE USING (
    auth.uid() = user_id
    OR auth.uid() = mentor_id
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'mentor')
);

-- ── ACADEMIC RECORDS ──
DROP POLICY IF EXISTS "View own academic records" ON public.academic_records;
CREATE POLICY "View own academic records" ON public.academic_records FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);

DROP POLICY IF EXISTS "Insert own academic records" ON public.academic_records;
CREATE POLICY "Insert own academic records" ON public.academic_records FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Update own academic records" ON public.academic_records;
CREATE POLICY "Update own academic records" ON public.academic_records FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Delete own academic records" ON public.academic_records;
CREATE POLICY "Delete own academic records" ON public.academic_records FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- ── SEMESTER SGPA ──
DROP POLICY IF EXISTS "View own sgpa" ON public.semester_sgpa;
CREATE POLICY "View own sgpa" ON public.semester_sgpa FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);

DROP POLICY IF EXISTS "Insert own sgpa" ON public.semester_sgpa;
CREATE POLICY "Insert own sgpa" ON public.semester_sgpa FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Update own sgpa" ON public.semester_sgpa;
CREATE POLICY "Update own sgpa" ON public.semester_sgpa FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Delete own sgpa" ON public.semester_sgpa;
CREATE POLICY "Delete own sgpa" ON public.semester_sgpa FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- ── SEMESTER DETAILS ──
DROP POLICY IF EXISTS "View own semester details" ON public.semester_details;
CREATE POLICY "View own semester details" ON public.semester_details FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);

DROP POLICY IF EXISTS "Insert own semester details" ON public.semester_details;
CREATE POLICY "Insert own semester details" ON public.semester_details FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Update own semester details" ON public.semester_details;
DROP POLICY IF EXISTS "Mentors can update semester details" ON public.semester_details;
CREATE POLICY "Update own semester details" ON public.semester_details FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);

DROP POLICY IF EXISTS "Delete own semester details" ON public.semester_details;
CREATE POLICY "Delete own semester details" ON public.semester_details FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- ── MONTHLY ATTENDANCE ──
DROP POLICY IF EXISTS "View own attendance" ON public.monthly_attendance;
CREATE POLICY "View own attendance" ON public.monthly_attendance FOR SELECT USING (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid() OR st.mentor_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Insert own attendance" ON public.monthly_attendance;
CREATE POLICY "Insert own attendance" ON public.monthly_attendance FOR INSERT WITH CHECK (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Delete own attendance" ON public.monthly_attendance;
CREATE POLICY "Delete own attendance" ON public.monthly_attendance FOR DELETE USING (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid()
    )
);

-- ── TERM TEST MARKS ──
DROP POLICY IF EXISTS "View own term marks" ON public.term_test_marks;
CREATE POLICY "View own term marks" ON public.term_test_marks FOR SELECT USING (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid() OR st.mentor_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Insert own term marks" ON public.term_test_marks;
CREATE POLICY "Insert own term marks" ON public.term_test_marks FOR INSERT WITH CHECK (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Delete own term marks" ON public.term_test_marks;
CREATE POLICY "Delete own term marks" ON public.term_test_marks FOR DELETE USING (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid()
    )
);

-- ── ACTIVITY TABLES (all 5 share the same pattern) ──

-- event_participations
DROP POLICY IF EXISTS "View own events" ON public.event_participations;
CREATE POLICY "View own events" ON public.event_participations FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
DROP POLICY IF EXISTS "Insert own events" ON public.event_participations;
CREATE POLICY "Insert own events" ON public.event_participations FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own events" ON public.event_participations;
CREATE POLICY "Update own events" ON public.event_participations FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Delete own events" ON public.event_participations;
CREATE POLICY "Delete own events" ON public.event_participations FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- professional_memberships
DROP POLICY IF EXISTS "View own memberships" ON public.professional_memberships;
CREATE POLICY "View own memberships" ON public.professional_memberships FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
DROP POLICY IF EXISTS "Insert own memberships" ON public.professional_memberships;
CREATE POLICY "Insert own memberships" ON public.professional_memberships FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own memberships" ON public.professional_memberships;
CREATE POLICY "Update own memberships" ON public.professional_memberships FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Delete own memberships" ON public.professional_memberships;
CREATE POLICY "Delete own memberships" ON public.professional_memberships FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- competitive_exams
DROP POLICY IF EXISTS "View own exams" ON public.competitive_exams;
CREATE POLICY "View own exams" ON public.competitive_exams FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
DROP POLICY IF EXISTS "Insert own exams" ON public.competitive_exams;
CREATE POLICY "Insert own exams" ON public.competitive_exams FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own exams" ON public.competitive_exams;
CREATE POLICY "Update own exams" ON public.competitive_exams FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Delete own exams" ON public.competitive_exams;
CREATE POLICY "Delete own exams" ON public.competitive_exams FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- co_curricular_activities
DROP POLICY IF EXISTS "View own co-curricular" ON public.co_curricular_activities;
CREATE POLICY "View own co-curricular" ON public.co_curricular_activities FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
DROP POLICY IF EXISTS "Insert own co-curricular" ON public.co_curricular_activities;
CREATE POLICY "Insert own co-curricular" ON public.co_curricular_activities FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own co-curricular" ON public.co_curricular_activities;
CREATE POLICY "Update own co-curricular" ON public.co_curricular_activities FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Delete own co-curricular" ON public.co_curricular_activities;
CREATE POLICY "Delete own co-curricular" ON public.co_curricular_activities FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- extra_curricular_activities
DROP POLICY IF EXISTS "View own extra-curricular" ON public.extra_curricular_activities;
CREATE POLICY "View own extra-curricular" ON public.extra_curricular_activities FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
DROP POLICY IF EXISTS "Insert own extra-curricular" ON public.extra_curricular_activities;
CREATE POLICY "Insert own extra-curricular" ON public.extra_curricular_activities FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own extra-curricular" ON public.extra_curricular_activities;
CREATE POLICY "Update own extra-curricular" ON public.extra_curricular_activities FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Delete own extra-curricular" ON public.extra_curricular_activities;
CREATE POLICY "Delete own extra-curricular" ON public.extra_curricular_activities FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- ── COUNSELLING SESSIONS ──
DROP POLICY IF EXISTS "View own sessions" ON public.counselling_sessions;
CREATE POLICY "View own sessions" ON public.counselling_sessions FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
    OR mentor_id = auth.uid()
);

DROP POLICY IF EXISTS "Mentors can insert sessions" ON public.counselling_sessions;
CREATE POLICY "Mentors can insert sessions" ON public.counselling_sessions FOR INSERT WITH CHECK (
    mentor_id = auth.uid()
);

DROP POLICY IF EXISTS "Participants can update sessions" ON public.counselling_sessions;
CREATE POLICY "Participants can update sessions" ON public.counselling_sessions FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
    OR mentor_id = auth.uid()
);

-- ── MENTOR TRANSFERS ──
DROP POLICY IF EXISTS "View own transfers" ON public.mentor_transfers;
CREATE POLICY "View own transfers" ON public.mentor_transfers FOR SELECT USING (
    from_mentor_id = auth.uid()
    OR to_mentor_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

DROP POLICY IF EXISTS "Students can request transfer" ON public.mentor_transfers;
DROP POLICY IF EXISTS "Mentors can insert transfers" ON public.mentor_transfers;
CREATE POLICY "Mentors can insert transfers" ON public.mentor_transfers FOR INSERT WITH CHECK (
    from_mentor_id = auth.uid()
);

DROP POLICY IF EXISTS "Admin can update transfers" ON public.mentor_transfers;
CREATE POLICY "Admin can update transfers" ON public.mentor_transfers FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- ── MENTOR REQUESTS ──
DROP POLICY IF EXISTS "Students can view own requests" ON public.mentor_requests;
CREATE POLICY "Students can view own requests" ON public.mentor_requests FOR SELECT USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Mentors can view incoming requests" ON public.mentor_requests;
CREATE POLICY "Mentors can view incoming requests" ON public.mentor_requests FOR SELECT USING (auth.uid() = mentor_id);

DROP POLICY IF EXISTS "Students can send requests" ON public.mentor_requests;
CREATE POLICY "Students can send requests" ON public.mentor_requests FOR INSERT WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Mentors can update requests" ON public.mentor_requests;
CREATE POLICY "Mentors can update requests" ON public.mentor_requests FOR UPDATE USING (auth.uid() = mentor_id);

-- Students can also update their own requests (to cancel)
DROP POLICY IF EXISTS "Students can update own requests" ON public.mentor_requests;
CREATE POLICY "Students can update own requests" ON public.mentor_requests FOR UPDATE USING (auth.uid() = student_id);

-- ── NOTIFICATIONS ──
DROP POLICY IF EXISTS "View own notifications" ON public.notifications;
CREATE POLICY "View own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Insert notifications" ON public.notifications;
CREATE POLICY "Insert notifications" ON public.notifications FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Update own notifications" ON public.notifications;
CREATE POLICY "Update own notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

-- =====================
-- 4. ADMIN READ-ALL POLICIES
-- =====================
-- Admin needs to read from profiles, student_details (already handled above),
-- counselling_sessions, mentor_transfers, and mentor_requests for the admin dashboard.

DROP POLICY IF EXISTS "Admin can view all sessions" ON public.counselling_sessions;
CREATE POLICY "Admin can view all sessions" ON public.counselling_sessions FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

DROP POLICY IF EXISTS "Admin can view all requests" ON public.mentor_requests;
CREATE POLICY "Admin can view all requests" ON public.mentor_requests FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- =====================
-- 5. NEW COLUMN: end_sem_marks in term_test_marks
-- =====================
ALTER TABLE public.term_test_marks ADD COLUMN IF NOT EXISTS end_sem_marks NUMERIC;

-- =====================
-- 6. document_url columns for activity tables (support file uploads)
-- =====================
ALTER TABLE public.co_curricular_activities ADD COLUMN IF NOT EXISTS document_url TEXT;
ALTER TABLE public.extra_curricular_activities ADD COLUMN IF NOT EXISTS document_url TEXT;
ALTER TABLE public.competitive_exams ADD COLUMN IF NOT EXISTS document_url TEXT;
ALTER TABLE public.professional_memberships ADD COLUMN IF NOT EXISTS document_url TEXT;

-- =====================
-- 7. MISSING DELETE POLICIES (needed for save flows that delete-and-reinsert)
-- =====================

-- Monthly attendance: student can delete own
DROP POLICY IF EXISTS "Delete own attendance" ON public.monthly_attendance;
CREATE POLICY "Delete own attendance" ON public.monthly_attendance FOR DELETE USING (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid()
    )
);

-- Term test marks: student can delete own
DROP POLICY IF EXISTS "Delete own term marks" ON public.term_test_marks;
CREATE POLICY "Delete own term marks" ON public.term_test_marks FOR DELETE USING (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid()
    )
);

-- Event participations: student can delete and update own
DROP POLICY IF EXISTS "Delete own events" ON public.event_participations;
CREATE POLICY "Delete own events" ON public.event_participations FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own events" ON public.event_participations;
CREATE POLICY "Update own events" ON public.event_participations FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- Professional memberships: student can delete and update own
DROP POLICY IF EXISTS "Delete own memberships" ON public.professional_memberships;
CREATE POLICY "Delete own memberships" ON public.professional_memberships FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own memberships" ON public.professional_memberships;
CREATE POLICY "Update own memberships" ON public.professional_memberships FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- Competitive exams: student can delete and update own
DROP POLICY IF EXISTS "Delete own exams" ON public.competitive_exams;
CREATE POLICY "Delete own exams" ON public.competitive_exams FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own exams" ON public.competitive_exams;
CREATE POLICY "Update own exams" ON public.competitive_exams FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- Co-curricular activities: student can delete and update own
DROP POLICY IF EXISTS "Delete own co-curricular" ON public.co_curricular_activities;
CREATE POLICY "Delete own co-curricular" ON public.co_curricular_activities FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own co-curricular" ON public.co_curricular_activities;
CREATE POLICY "Update own co-curricular" ON public.co_curricular_activities FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- Extra-curricular activities: student can delete and update own
DROP POLICY IF EXISTS "Delete own extra-curricular" ON public.extra_curricular_activities;
CREATE POLICY "Delete own extra-curricular" ON public.extra_curricular_activities FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
DROP POLICY IF EXISTS "Update own extra-curricular" ON public.extra_curricular_activities;
CREATE POLICY "Update own extra-curricular" ON public.extra_curricular_activities FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- =====================
-- DONE. Safe to re-run.
-- =====================

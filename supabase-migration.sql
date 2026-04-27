-- ============================================
-- MentorHub - Schema Migration
-- ============================================
-- Run this in Supabase SQL Editor AFTER the initial schema
-- ============================================

-- Fix counselling_sessions: add code-compatible columns
ALTER TABLE public.counselling_sessions ADD COLUMN IF NOT EXISTS session_date DATE;
ALTER TABLE public.counselling_sessions ADD COLUMN IF NOT EXISTS notes TEXT;

-- Copy data from old columns to new (if old columns have data)
UPDATE public.counselling_sessions SET session_date = counselling_date WHERE session_date IS NULL AND counselling_date IS NOT NULL;
UPDATE public.counselling_sessions SET notes = detailed_notes WHERE notes IS NULL AND detailed_notes IS NOT NULL;

-- Fix mentor_transfers: add student_user_id column
ALTER TABLE public.mentor_transfers ADD COLUMN IF NOT EXISTS student_user_id UUID REFERENCES public.profiles(id);

-- ============================================
-- RLS Policies (drop if exists, then create)
-- ============================================

-- Mentors can insert transfers
DROP POLICY IF EXISTS "Mentors can insert transfers" ON public.mentor_transfers;
CREATE POLICY "Mentors can insert transfers" ON public.mentor_transfers FOR INSERT WITH CHECK (
    from_mentor_id = auth.uid()
);

-- Delete own activity entries
DROP POLICY IF EXISTS "Delete own events" ON public.event_participations;
CREATE POLICY "Delete own events" ON public.event_participations FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Delete own memberships" ON public.professional_memberships;
CREATE POLICY "Delete own memberships" ON public.professional_memberships FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Delete own exams" ON public.competitive_exams;
CREATE POLICY "Delete own exams" ON public.competitive_exams FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Delete own co-curricular" ON public.co_curricular_activities;
CREATE POLICY "Delete own co-curricular" ON public.co_curricular_activities FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Delete own extra-curricular" ON public.extra_curricular_activities;
CREATE POLICY "Delete own extra-curricular" ON public.extra_curricular_activities FOR DELETE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- Update own activity entries
DROP POLICY IF EXISTS "Update own events" ON public.event_participations;
CREATE POLICY "Update own events" ON public.event_participations FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Update own memberships" ON public.professional_memberships;
CREATE POLICY "Update own memberships" ON public.professional_memberships FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Update own exams" ON public.competitive_exams;
CREATE POLICY "Update own exams" ON public.competitive_exams FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Update own co-curricular" ON public.co_curricular_activities;
CREATE POLICY "Update own co-curricular" ON public.co_curricular_activities FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Update own extra-curricular" ON public.extra_curricular_activities;
CREATE POLICY "Update own extra-curricular" ON public.extra_curricular_activities FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- Delete own attendance and marks (for semester re-save)
DROP POLICY IF EXISTS "Delete own attendance" ON public.monthly_attendance;
CREATE POLICY "Delete own attendance" ON public.monthly_attendance FOR DELETE USING (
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

-- Mentors can update semester details (for faculty remarks)
DROP POLICY IF EXISTS "Mentors can update semester details" ON public.semester_details;
CREATE POLICY "Mentors can update semester details" ON public.semester_details FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE mentor_id = auth.uid())
);

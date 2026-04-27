-- ============================================
-- MentorHub - Complete Supabase Database Schema
-- ============================================
-- Run this ENTIRE script in Supabase SQL Editor:
--   Dashboard → SQL Editor → New Query → Paste → Run
-- ============================================

-- 1. PROFILES (linked to Supabase Auth users)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    college_email TEXT,
    role TEXT NOT NULL CHECK (role IN ('student', 'mentor', 'admin')),
    department TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. STUDENT DETAILS
CREATE TABLE public.student_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    photograph_url TEXT,
    address TEXT,
    student_id TEXT,
    prn_number TEXT,
    contact_no TEXT,
    father_name TEXT,
    father_occupation TEXT,
    father_email TEXT,
    mentor_id UUID REFERENCES public.profiles(id),
    profile_completion INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. ACADEMIC RECORDS
CREATE TABLE public.academic_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    sr_no INTEGER NOT NULL,
    exam_qualification TEXT CHECK (exam_qualification IN ('SSC', 'HSC', 'FE/Diploma', 'SE', 'TE', 'BE')),
    odd_sem_marks NUMERIC,
    even_sem_marks NUMERIC,
    total_marks NUMERIC,
    board_university TEXT,
    percentage NUMERIC,
    class TEXT,
    year_of_passing INTEGER,
    remarks TEXT,
    document_url TEXT
);

-- 4. SEMESTER SGPA
CREATE TABLE public.semester_sgpa (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    semester INTEGER NOT NULL,
    sgpa NUMERIC NOT NULL
);

-- 5. SEMESTER DETAILS
CREATE TABLE public.semester_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    semester INTEGER NOT NULL,
    academic_year TEXT,
    class TEXT,
    roll_no TEXT,
    faculty_remark TEXT,
    parent_remark TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. MONTHLY ATTENDANCE
CREATE TABLE public.monthly_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    semester_detail_id UUID NOT NULL REFERENCES public.semester_details(id) ON DELETE CASCADE,
    month TEXT NOT NULL,
    attendance_percentage NUMERIC NOT NULL
);

-- 7. TERM TEST MARKS
CREATE TABLE public.term_test_marks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    semester_detail_id UUID NOT NULL REFERENCES public.semester_details(id) ON DELETE CASCADE,
    subject_name TEXT NOT NULL,
    term1_marks NUMERIC,
    term2_marks NUMERIC,
    average NUMERIC
);

-- 8. EVENT PARTICIPATIONS
CREATE TABLE public.event_participations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    date_duration TEXT,
    guide_details TEXT,
    submitted_at TIMESTAMPTZ,
    document_url TEXT
);

-- 9. PROFESSIONAL MEMBERSHIPS
CREATE TABLE public.professional_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    organization_name TEXT NOT NULL,
    membership_no TEXT,
    date_duration TEXT,
    membership_type TEXT CHECK (membership_type IN ('Annual', 'Life')),
    designation TEXT
);

-- 10. COMPETITIVE EXAMS
CREATE TABLE public.competitive_exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    exam_name TEXT NOT NULL,
    result TEXT,
    purpose TEXT,
    exam_date TEXT
);

-- 11. CO-CURRICULAR ACTIVITIES
CREATE TABLE public.co_curricular_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    event_name TEXT NOT NULL,
    date_duration TEXT,
    event_level TEXT,
    awards TEXT
);

-- 12. EXTRA-CURRICULAR ACTIVITIES
CREATE TABLE public.extra_curricular_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    event_name TEXT NOT NULL,
    date_duration TEXT,
    event_level TEXT CHECK (event_level IN ('Intra-college', 'Inter-college', 'District', 'State', 'National')),
    awards TEXT
);

-- 13. COUNSELLING SESSIONS
CREATE TABLE public.counselling_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    mentor_id UUID NOT NULL REFERENCES public.profiles(id),
    counselling_date DATE NOT NULL,
    topics TEXT[] DEFAULT '{}',
    detailed_notes TEXT,
    improvement_level TEXT CHECK (improvement_level IN ('Significant', 'Moderate', 'Needs Attention', 'First Session')),
    student_signed BOOLEAN DEFAULT FALSE,
    student_signed_at TIMESTAMPTZ,
    faculty_signed BOOLEAN DEFAULT FALSE,
    faculty_signed_at TIMESTAMPTZ,
    attachment_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. MENTOR TRANSFERS
CREATE TABLE public.mentor_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.student_details(id) ON DELETE CASCADE,
    from_mentor_id UUID NOT NULL REFERENCES public.profiles(id),
    to_mentor_id UUID NOT NULL REFERENCES public.profiles(id),
    reason TEXT,
    status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- 15. NOTIFICATIONS
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    link TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================
-- Enable RLS on all tables (required for Supabase anon key to work)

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

-- PROFILES: Users can read all profiles, insert/update their own
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- STUDENT DETAILS: Students see own, mentors see assigned students
CREATE POLICY "Students can view own details" ON public.student_details FOR SELECT USING (auth.uid() = user_id OR auth.uid() = mentor_id);
CREATE POLICY "Students can insert own details" ON public.student_details FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Students can update own details" ON public.student_details FOR UPDATE USING (auth.uid() = user_id);

-- ACADEMIC RECORDS: Via student_details ownership
CREATE POLICY "View own academic records" ON public.academic_records FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
CREATE POLICY "Insert own academic records" ON public.academic_records FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
CREATE POLICY "Update own academic records" ON public.academic_records FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- SEMESTER SGPA
CREATE POLICY "View own sgpa" ON public.semester_sgpa FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
CREATE POLICY "Insert own sgpa" ON public.semester_sgpa FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
CREATE POLICY "Update own sgpa" ON public.semester_sgpa FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- SEMESTER DETAILS
CREATE POLICY "View own semester details" ON public.semester_details FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
CREATE POLICY "Insert own semester details" ON public.semester_details FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);
CREATE POLICY "Update own semester details" ON public.semester_details FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- MONTHLY ATTENDANCE
CREATE POLICY "View own attendance" ON public.monthly_attendance FOR SELECT USING (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid() OR st.mentor_id = auth.uid()
    )
);
CREATE POLICY "Insert own attendance" ON public.monthly_attendance FOR INSERT WITH CHECK (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid()
    )
);

-- TERM TEST MARKS
CREATE POLICY "View own term marks" ON public.term_test_marks FOR SELECT USING (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid() OR st.mentor_id = auth.uid()
    )
);
CREATE POLICY "Insert own term marks" ON public.term_test_marks FOR INSERT WITH CHECK (
    semester_detail_id IN (
        SELECT sd.id FROM public.semester_details sd
        JOIN public.student_details st ON sd.student_id = st.id
        WHERE st.user_id = auth.uid()
    )
);

-- EVENT PARTICIPATIONS
CREATE POLICY "View own events" ON public.event_participations FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
CREATE POLICY "Insert own events" ON public.event_participations FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- PROFESSIONAL MEMBERSHIPS
CREATE POLICY "View own memberships" ON public.professional_memberships FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
CREATE POLICY "Insert own memberships" ON public.professional_memberships FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- COMPETITIVE EXAMS
CREATE POLICY "View own exams" ON public.competitive_exams FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
CREATE POLICY "Insert own exams" ON public.competitive_exams FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- CO-CURRICULAR ACTIVITIES
CREATE POLICY "View own co-curricular" ON public.co_curricular_activities FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
CREATE POLICY "Insert own co-curricular" ON public.co_curricular_activities FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- EXTRA-CURRICULAR ACTIVITIES
CREATE POLICY "View own extra-curricular" ON public.extra_curricular_activities FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid() OR mentor_id = auth.uid())
);
CREATE POLICY "Insert own extra-curricular" ON public.extra_curricular_activities FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- COUNSELLING SESSIONS
CREATE POLICY "View own sessions" ON public.counselling_sessions FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
    OR mentor_id = auth.uid()
);
CREATE POLICY "Mentors can insert sessions" ON public.counselling_sessions FOR INSERT WITH CHECK (
    mentor_id = auth.uid()
);
CREATE POLICY "Participants can update sessions" ON public.counselling_sessions FOR UPDATE USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
    OR mentor_id = auth.uid()
);

-- MENTOR TRANSFERS
CREATE POLICY "View own transfers" ON public.mentor_transfers FOR SELECT USING (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
    OR from_mentor_id = auth.uid()
    OR to_mentor_id = auth.uid()
);
CREATE POLICY "Students can request transfer" ON public.mentor_transfers FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM public.student_details WHERE user_id = auth.uid())
);

-- NOTIFICATIONS
CREATE POLICY "View own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Insert notifications" ON public.notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "Update own notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- 16. MENTOR REQUESTS (Student → Mentor assignment requests)
-- ============================================
CREATE TABLE public.mentor_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    message TEXT,
    status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

ALTER TABLE public.mentor_requests ENABLE ROW LEVEL SECURITY;

-- Students can view their own requests
CREATE POLICY "Students can view own requests" ON public.mentor_requests FOR SELECT USING (auth.uid() = student_id);
-- Mentors can view requests sent to them
CREATE POLICY "Mentors can view incoming requests" ON public.mentor_requests FOR SELECT USING (auth.uid() = mentor_id);
-- Students can send requests
CREATE POLICY "Students can send requests" ON public.mentor_requests FOR INSERT WITH CHECK (auth.uid() = student_id);
-- Mentors can update (accept/reject) requests sent to them
CREATE POLICY "Mentors can update requests" ON public.mentor_requests FOR UPDATE USING (auth.uid() = mentor_id);
-- Allow mentors to update student_details.mentor_id when accepting
CREATE POLICY "Mentors can assign themselves" ON public.student_details FOR UPDATE USING (true) WITH CHECK (true);

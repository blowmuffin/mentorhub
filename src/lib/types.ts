// ============================================
// MentorHub Type Definitions
// ============================================

export type UserRole = 'student' | 'mentor' | 'admin';

export interface Profile {
    id: string;
    full_name: string;
    email: string;
    college_email?: string;
    role: UserRole;
    department?: string;
    avatar_url?: string;
    created_at: string;
}

export interface StudentDetails {
    id: string;
    user_id: string;
    photograph_url?: string;
    address?: string;
    student_id?: string;
    prn_number?: string;
    contact_no?: string;
    father_name?: string;
    father_occupation?: string;
    father_email?: string;
    mentor_id?: string;
    profile_completion: number;
    created_at: string;
    updated_at: string;
}

export interface AcademicRecord {
    id: string;
    student_id: string;
    sr_no: number;
    exam_qualification: 'SSC' | 'HSC' | 'FE/Diploma' | 'SE' | 'TE' | 'BE';
    odd_sem_marks?: number;
    even_sem_marks?: number;
    total_marks?: number;
    board_university?: string;
    percentage?: number;
    class?: string;
    year_of_passing?: number;
    remarks?: string;
    document_url?: string;
}

export interface SemesterSGPA {
    id: string;
    student_id: string;
    semester: number;
    sgpa: number;
}

export interface SemesterDetails {
    id: string;
    student_id: string;
    semester: number;
    academic_year?: string;
    class?: string;
    roll_no?: string;
    faculty_remark?: string;
    parent_remark?: string;
    created_at: string;
}

export interface MonthlyAttendance {
    id: string;
    semester_detail_id: string;
    month: string;
    attendance_percentage: number;
}

export interface TermTestMarks {
    id: string;
    semester_detail_id: string;
    subject_name: string;
    term1_marks: number;
    term2_marks: number;
    average: number;
}

export interface EventParticipation {
    id: string;
    student_id: string;
    title: string;
    date_duration?: string;
    guide_details?: string;
    submitted_at?: string;
    document_url?: string;
}

export interface ProfessionalMembership {
    id: string;
    student_id: string;
    organization_name: string;
    membership_no?: string;
    date_duration?: string;
    membership_type?: 'Annual' | 'Life';
    designation?: string;
}

export interface CompetitiveExam {
    id: string;
    student_id: string;
    exam_name: string;
    result?: string;
    purpose?: string;
    exam_date?: string;
}

export interface CoCurricularActivity {
    id: string;
    student_id: string;
    event_name: string;
    date_duration?: string;
    event_level?: string;
    awards?: string;
}

export interface ExtraCurricularActivity {
    id: string;
    student_id: string;
    event_name: string;
    date_duration?: string;
    event_level?: 'Intra-college' | 'Inter-college' | 'District' | 'State' | 'National';
    awards?: string;
}

export interface CounsellingSession {
    id: string;
    student_id: string;
    mentor_id: string;
    counselling_date: string;
    topics: string[];
    detailed_notes?: string;
    improvement_level: 'Significant' | 'Moderate' | 'Needs Attention' | 'First Session';
    student_signed: boolean;
    student_signed_at?: string;
    faculty_signed: boolean;
    faculty_signed_at?: string;
    attachment_url?: string;
    created_at: string;
}

export interface MentorTransfer {
    id: string;
    student_id: string;
    from_mentor_id: string;
    to_mentor_id: string;
    reason?: string;
    status: 'Pending' | 'Approved' | 'Rejected';
    created_at: string;
    resolved_at?: string;
}

export interface MentorRequest {
    id: string;
    student_id: string;
    mentor_id: string;
    message?: string;
    status: 'Pending' | 'Accepted' | 'Rejected';
    created_at: string;
    resolved_at?: string;
}

export interface Notification {
    id: string;
    user_id: string;
    title: string;
    message: string;
    is_read: boolean;
    link?: string;
    created_at: string;
}

// Extended types with joins
export interface StudentWithDetails extends StudentDetails {
    profile: Profile;
    mentor_profile?: Profile;
}

export interface CounsellingSessionWithDetails extends CounsellingSession {
    student_profile?: Profile;
    mentor_profile?: Profile;
}

export interface MentorTransferWithDetails extends MentorTransfer {
    student_details?: StudentDetails & { profile: Profile };
    from_mentor?: Profile;
    to_mentor?: Profile;
}

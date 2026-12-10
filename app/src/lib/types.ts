export type Lang = 'fr' | 'ar' | 'en';
export type Role = 'patient' | 'doctor';
export type Status = 'pending' | 'confirmed' | 'cancelled';

export type Profile = { id: string; full_name: string; phone: string; role: Role; lang: Lang };

export type Doctor = {
  id: string; display_name: string; specialty: string; clinic: string; address: string; timezone: string;
  start_time: string; end_time: string; slot_minutes: number; work_days: number[];
  ai_auto_reply: boolean; ai_notes: string; verified: boolean;
};

export type Appointment = {
  id: string; doctor_id: string; patient_id: string; patient_name: string; patient_phone: string;
  reason: string; day: string; start_time: string; status: Status; booked_by: 'patient' | 'ai'; created_at: string;
};

export type Conversation = { id: string; doctor_id: string; patient_id: string; patient_name: string; updated_at: string };
export type Message = { id: string; conversation_id: string; sender: 'patient' | 'doctor' | 'ai'; body: string; created_at: string };

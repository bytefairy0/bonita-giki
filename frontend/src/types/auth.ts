/** Mirrors backend accounts.models.Role. */
export type Role = 'STUDENT' | 'WARDEN' | 'GATE_SECURITY' | 'DOCTOR' | 'ADMIN'

export interface Hostel {
  id: number
  name: string
  curfew_time: string
}

export interface StudentProfile {
  registration_no: string
  room_no: string
  hostel: Hostel
}

export interface WardenProfile {
  hostel: Hostel
  is_on_duty: boolean
}

export interface GateSecurityProfile {
  gate_name: string
}

export interface DoctorProfile {
  specialty: string
  is_available_now: boolean
}

/** GET /api/auth/me/ and POST /api/auth/login/ response. */
export interface CurrentUser {
  id: number
  email: string
  first_name: string
  last_name: string
  full_name: string
  role: Role
  profile: StudentProfile | WardenProfile | GateSecurityProfile | DoctorProfile | null
}

export interface LoginCredentials {
  email: string
  password: string
}

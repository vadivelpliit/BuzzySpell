import { User } from '../services/api';

const LOCAL_STUDENTS_KEY = 'localStudents';

type LocalStudent = User & { pinHash?: string };

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export async function hashLocalPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`bee-pin:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function loadLocalStudents(): User[] {
  try {
    const raw = localStorage.getItem(LOCAL_STUDENTS_KEY);
    if (!raw) return [];
    return (JSON.parse(raw) as LocalStudent[]).map(({ pinHash, ...student }) => ({
      ...student,
      hasPin: Boolean(pinHash),
    }));
  } catch {
    return [];
  }
}

function loadLocalStudentRecords(): LocalStudent[] {
  try {
    const raw = localStorage.getItem(LOCAL_STUDENTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as LocalStudent[];
  } catch {
    return [];
  }
}

export async function createLocalStudent(name: string, grade: number, pin: string): Promise<User> {
  const students = loadLocalStudentRecords();
  const nextId = students.reduce((min, student) => Math.min(min, student.id), 0) - 1;
  const now = new Date().toISOString();
  const student: LocalStudent = {
    id: nextId,
    name: name.trim(),
    grade,
    created_at: now,
    last_active: now,
    hasPin: true,
    pinHash: await hashLocalPin(pin),
  };
  localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify([...students, student]));
  const { pinHash: _pinHash, ...publicStudent } = student;
  return publicStudent;
}

export async function verifyLocalPin(userId: number, pin: string): Promise<boolean> {
  const student = loadLocalStudentRecords().find((item) => item.id === userId);
  if (!student?.pinHash) return false;
  return student.pinHash === (await hashLocalPin(pin));
}

export async function setLocalPin(userId: number, pin: string): Promise<void> {
  const students = loadLocalStudentRecords().map((student) =>
    student.id === userId ? { ...student, pinHash: undefined, hasPin: true } : student
  );
  const pinHash = await hashLocalPin(pin);
  localStorage.setItem(
    LOCAL_STUDENTS_KEY,
    JSON.stringify(students.map((student) => (student.id === userId ? { ...student, pinHash } : student)))
  );
}

export function deleteLocalStudent(userId: number): void {
  const remaining = loadLocalStudentRecords().filter((student) => student.id !== userId);
  localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(remaining));
}

export function mergeStudents(remoteUsers: User[], localUsers: User[]): User[] {
  const names = new Set(remoteUsers.map((user) => user.name.toLowerCase()));
  return [...remoteUsers, ...localUsers.filter((user) => !names.has(user.name.toLowerCase()))];
}

import { User } from '../services/api';

const LOCAL_STUDENTS_KEY = 'localStudents';

export function loadLocalStudents(): User[] {
  try {
    const raw = localStorage.getItem(LOCAL_STUDENTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as User[];
  } catch {
    return [];
  }
}

export function createLocalStudent(name: string, grade: number): User {
  const students = loadLocalStudents();
  const nextId = students.reduce((min, student) => Math.min(min, student.id), 0) - 1;
  const now = new Date().toISOString();
  const student: User = {
    id: nextId,
    name: name.trim(),
    grade,
    created_at: now,
    last_active: now,
  };
  localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify([...students, student]));
  return student;
}

export function mergeStudents(remoteUsers: User[], localUsers: User[]): User[] {
  const names = new Set(remoteUsers.map((user) => user.name.toLowerCase()));
  return [...remoteUsers, ...localUsers.filter((user) => !names.has(user.name.toLowerCase()))];
}

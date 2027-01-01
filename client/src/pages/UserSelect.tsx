import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../contexts/UserContext';
import { userApi, User } from '../services/api';
import {
  createLocalStudent,
  deleteLocalStudent,
  isValidPin,
  loadLocalStudents,
  mergeStudents,
  setLocalPin,
  verifyLocalPin,
} from '../utils/localStudents';
import { hydrateGameState, setAuthToken } from '../utils/gameStateSync';

type PinMode = 'login' | 'create-pin' | 'delete';

export default function UserSelect() {
  const navigate = useNavigate();
  const { currentUser, setCurrentUser } = useUser();
  const [users, setUsers] = useState<User[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserGrade, setNewUserGrade] = useState(3);
  const [newUserPin, setNewUserPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [pinUser, setPinUser] = useState<User | null>(null);
  const [pinMode, setPinMode] = useState<PinMode>('login');
  const [pinValue, setPinValue] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    const localUsers = loadLocalStudents();
    try {
      const data = await userApi.getAll();
      setUsers(mergeStudents(data, localUsers));
    } catch (error) {
      console.error('Error loading users:', error);
      setUsers(localUsers);
    } finally {
      setLoading(false);
    }
  };

  const enterStudent = async (user: User, token?: string) => {
    if (token) setAuthToken(token);
    await hydrateGameState(user.id);
    setCurrentUser(user);
    navigate('/');
  };

  const openPinPad = (user: User, mode: PinMode) => {
    setPinUser(user);
    setPinMode(mode);
    setPinValue('');
    setPinConfirm('');
    setErrorMessage('');
  };

  const handleSelectUser = (user: User) => {
    if (!user.hasPin) {
      openPinPad(user, 'create-pin');
      return;
    }
    openPinPad(user, 'login');
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinUser) return;

    if (!isValidPin(pinValue)) {
      setErrorMessage('PIN must be 4 digits.');
      return;
    }

    if (pinMode === 'create-pin' && pinValue !== pinConfirm) {
      setErrorMessage('The two PINs need to match.');
      return;
    }

    setBusy(true);
    setErrorMessage('');
    try {
      if (pinMode === 'delete') {
        await deleteStudent(pinUser, pinValue);
        setPinUser(null);
        return;
      }

      if (pinUser.id < 0) {
        if (pinMode === 'create-pin') {
          await setLocalPin(pinUser.id, pinValue);
          await enterStudent({ ...pinUser, hasPin: true });
          return;
        }
        const ok = await verifyLocalPin(pinUser.id, pinValue);
        if (!ok) {
          setErrorMessage('That PIN did not match. Try again.');
          return;
        }
        await enterStudent(pinUser);
        return;
      }

      const result =
        pinMode === 'create-pin'
          ? await userApi.setPin(pinUser.id, pinValue)
          : await userApi.login(pinUser.id, pinValue);
      await enterStudent(result.user, result.token);
    } catch (error: any) {
      const message = error?.response?.data?.error;
      setErrorMessage(message || 'That PIN did not match. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const deleteStudent = async (user: User, pin?: string) => {
    setDeletingId(user.id);
    try {
      if (user.id > 0) {
        await userApi.delete(user.id, pin);
      } else {
        if (user.hasPin && (!pin || !(await verifyLocalPin(user.id, pin)))) {
          throw new Error('PIN did not match');
        }
        deleteLocalStudent(user.id);
      }
      localStorage.removeItem(`thirdGradeWordProgress:${user.id}`);
      localStorage.removeItem(`beeWallet:${user.id}`);
      if (currentUser?.id === user.id) {
        setCurrentUser(null);
      }
      setUsers((current) => current.filter((item) => item.id !== user.id));
    } catch (error: any) {
      const message = error?.response?.data?.error || error?.message;
      setErrorMessage(message || `Could not delete ${user.name}. Please try again.`);
      throw error;
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteUser = (user: User) => {
    if (!user.hasPin) {
      void deleteStudent(user).catch(() => undefined);
      return;
    }
    openPinPad(user, 'delete');
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newUserName.trim()) return;
    if (!isValidPin(newUserPin)) {
      setErrorMessage('PIN must be 4 digits.');
      return;
    }
    if (newUserPin !== confirmPin) {
      setErrorMessage('The two PINs need to match.');
      return;
    }

    setBusy(true);
    setErrorMessage('');
    try {
      const created = await userApi.create(newUserName, newUserGrade, newUserPin);
      await enterStudent(created.user, created.token);
    } catch (error) {
      console.error('Error creating user:', error);
      const localUser = await createLocalStudent(newUserName, newUserGrade, newUserPin);
      await enterStudent(localUser);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-bounce">🐝</div>
          <p className="text-2xl">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4">
      <div className="max-w-2xl w-full">
        <div className="text-center mb-12">
          <h1 className="text-6xl font-bold text-bee-orange mb-4 animate-float">
            🐝 Welcome!
          </h1>
          <p className="text-2xl text-gray-700">Who's learning today?</p>
        </div>

        {pinUser ? (
          <div className="card">
            <h2 className="text-3xl font-bold mb-4 text-center text-bee-orange">
              {pinMode === 'delete'
                ? `Delete ${pinUser.name}`
                : pinMode === 'create-pin'
                  ? `Set a PIN for ${pinUser.name}`
                  : `Hi ${pinUser.name}!`}
            </h2>
            <p className="text-center text-lg text-gray-600 mb-6">
              {pinMode === 'delete'
                ? 'Enter the 4-digit PIN to delete this student.'
                : pinMode === 'create-pin'
                  ? 'Choose a 4-digit PIN so progress can be saved.'
                  : 'Enter the 4-digit PIN to keep playing.'}
            </p>
            {errorMessage && (
              <p className="text-center text-lg text-red-600 mb-4">{errorMessage}</p>
            )}
            <form onSubmit={(e) => void handlePinSubmit(e)} className="space-y-6">
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4-digit PIN"
                className="input-field text-center tracking-[0.6em]"
                autoFocus
                required
              />
              {pinMode === 'create-pin' && (
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Type PIN again"
                  className="input-field text-center tracking-[0.6em]"
                  required
                />
              )}
              <div className="flex gap-4">
                <button type="submit" className="btn-primary flex-1" disabled={busy}>
                  {busy ? 'Please wait...' : pinMode === 'delete' ? 'Delete student' : 'Continue'}
                </button>
                <button
                  type="button"
                  onClick={() => setPinUser(null)}
                  className="px-6 py-3 bg-gray-400 text-white rounded-full hover:bg-gray-500 flex-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        ) : !showCreateForm ? (
          <>
            {errorMessage && (
              <p className="text-center text-lg text-red-600 mb-4">{errorMessage}</p>
            )}

            {users.length > 0 && (
              <div className="space-y-4 mb-8">
                {users.map((user) => (
                  <div
                    key={user.id}
                    className="card w-full bg-gradient-to-r from-bee-yellow to-bee-gold"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <button
                        onClick={() => handleSelectUser(user)}
                        className="flex-1 text-left"
                      >
                        <h2 className="text-3xl font-bold text-gray-900">{user.name}</h2>
                        <p className="text-lg text-gray-700">Grade {user.grade}</p>
                      </button>
                      <button
                        onClick={() => handleDeleteUser(user)}
                        disabled={deletingId === user.id}
                        className="px-4 py-2 rounded-full bg-white text-red-600 font-bold shadow hover:bg-red-50 disabled:opacity-60"
                      >
                        {deletingId === user.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {users.length === 0 && (
              <p className="text-center text-lg text-gray-600 mb-4">
                Create a student to start the 3rd grade spelling game.
              </p>
            )}

            <button
              onClick={() => {
                setShowCreateForm(true);
                setErrorMessage('');
              }}
              className="btn-primary w-full text-2xl"
            >
              ➕ Create New Student
            </button>
          </>
        ) : (
          <div className="card">
            <h2 className="text-3xl font-bold mb-6 text-center text-bee-orange">
              Create New Student
            </h2>

            {errorMessage && (
              <p className="text-center text-lg text-red-600 mb-4">{errorMessage}</p>
            )}
            
            <form onSubmit={(e) => void handleCreateUser(e)} className="space-y-6">
              <div>
                <label className="block text-xl font-bold mb-2">Student Name:</label>
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Enter name..."
                  className="input-field"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="block text-xl font-bold mb-2">Grade Level:</label>
                <select
                  value={newUserGrade}
                  onChange={(e) => setNewUserGrade(parseInt(e.target.value))}
                  className="input-field"
                >
                  {[1, 2, 3, 4, 5, 6].map((grade) => (
                    <option key={grade} value={grade}>
                      Grade {grade}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xl font-bold mb-2">4-digit PIN:</label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  value={newUserPin}
                  onChange={(e) => setNewUserPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Enter PIN"
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="block text-xl font-bold mb-2">Type PIN again:</label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Confirm PIN"
                  className="input-field"
                  required
                />
              </div>

              <div className="flex gap-4">
                <button type="submit" className="btn-primary flex-1" disabled={busy}>
                  {busy ? 'Please wait...' : 'Create Student'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-6 py-3 bg-gray-400 text-white rounded-full hover:bg-gray-500 flex-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

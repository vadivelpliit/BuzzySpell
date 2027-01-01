import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Avatar, userApi } from '../services/api';
import { getAuthToken, hydrateGameState, setAuthToken } from '../utils/gameStateSync';

interface UserContextType {
  currentUser: User | null;
  avatar: Avatar | null;
  setCurrentUser: (user: User | null) => void;
  refreshAvatar: () => Promise<void>;
  loading: boolean;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restoreUser = async () => {
      const savedUser = localStorage.getItem('currentUser');
      if (!savedUser) {
        setLoading(false);
        return;
      }

      try {
        const user = JSON.parse(savedUser) as User;
        if (user.id > 0) {
          const users = await userApi.getAll();
          const stillExists = users.some((item) => item.id === user.id);
          if (!stillExists || !getAuthToken()) {
            localStorage.removeItem('currentUser');
            setAuthToken(null);
            setLoading(false);
            return;
          }
          await hydrateGameState(user.id);
        }
        setCurrentUser(user);
        await loadAvatar(user.id);
      } catch (error) {
        console.error('Error restoring user:', error);
        try {
          const user = JSON.parse(savedUser) as User;
          if (user.id > 0 && !getAuthToken()) {
            localStorage.removeItem('currentUser');
            setLoading(false);
            return;
          }
          setCurrentUser(user);
          await loadAvatar(user.id);
        } catch {
          setLoading(false);
        }
      }
    };

    void restoreUser();
  }, []);

  const loadAvatar = async (userId: number) => {
    try {
      const avatarData = await userApi.getAvatar(userId);
      setAvatar(avatarData);
    } catch (error) {
      console.error('Error loading avatar:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshAvatar = async () => {
    if (currentUser) {
      await loadAvatar(currentUser.id);
    }
  };

  const handleSetCurrentUser = (user: User | null) => {
    setCurrentUser(user);
    if (user) {
      localStorage.setItem('currentUser', JSON.stringify(user));
      loadAvatar(user.id);
    } else {
      localStorage.removeItem('currentUser');
      setAuthToken(null);
      setAvatar(null);
    }
  };

  return (
    <UserContext.Provider value={{ 
      currentUser, 
      avatar, 
      setCurrentUser: handleSetCurrentUser, 
      refreshAvatar,
      loading 
    }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  addFavoriteApp,
  bootstrapFirstAdmin,
  exchangeFirebaseSession,
  fetchCurrentUser,
  fetchUserFavorites,
  loginAdmin,
  removeFavoriteApp,
} from '../services/apiClient';
import {
  firebaseLoginUser,
  firebaseRegisterUser,
  firebaseSignOut,
} from '../services/firebaseAuth';
import { AuthUser } from '../types/app';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  favoriteIds: Set<string>;
  isAuthenticated: boolean;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signUp: (payload: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<AuthUser>;
  signInAdmin: (email: string, password: string) => Promise<AuthUser>;
  claimFirstAdmin: (payload: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<AuthUser>;
  signOut: () => void;
  refreshUser: () => Promise<void>;
  setUserDirectly: (user: AuthUser) => void;
  toggleFavorite: (appId: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Tokens remain strictly in JS/React memory (never persisted to localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const loadFavorites = useCallback(async (authToken: string) => {
    try {
      const list = await fetchUserFavorites(authToken);
      setFavoriteIds(new Set(list.map((a) => a.id)));
    } catch {
      setFavoriteIds(new Set());
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setFavoriteIds(new Set());
      return;
    }
    void loadFavorites(token);
  }, [token, loadFavorites]);

  const signIn = useCallback(async (email: string, password: string) => {
    const fb = await firebaseLoginUser(email.trim(), password);
    const res = await exchangeFirebaseSession({
      idToken: fb.idToken,
      name: fb.displayName,
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const signUp = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      confirmPassword: string;
    }) => {
      if (payload.password !== payload.confirmPassword) {
        throw new Error('Passwords do not match.');
      }
      const fb = await firebaseRegisterUser(
        payload.name.trim(),
        payload.email.trim(),
        payload.password,
      );
      const res = await exchangeFirebaseSession({
        idToken: fb.idToken,
        name: payload.name.trim(),
      });
      setToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const signInAdmin = useCallback(async (email: string, password: string) => {
    const res = await loginAdmin({ email, password });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const claimFirstAdmin = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      confirmPassword: string;
    }) => {
      const res = await bootstrapFirstAdmin(payload);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
    setFavoriteIds(new Set());
    void firebaseSignOut();
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const latest = await fetchCurrentUser(token);
    setUser(latest);
  }, [token]);

  const toggleFavorite = useCallback(
    async (appId: string) => {
      if (!token) {
        throw new Error('Please sign in to save favorite applications.');
      }
      const currentlyFav = favoriteIds.has(appId);
      if (currentlyFav) {
        await removeFavoriteApp(token, appId);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(appId);
          return next;
        });
        return false;
      } else {
        await addFavoriteApp(token, appId);
        setFavoriteIds((prev) => new Set(prev).add(appId));
        return true;
      }
    },
    [token, favoriteIds],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      favoriteIds,
      isAuthenticated: Boolean(token && user),
      isAdmin: Boolean(token && user && user.role === 'admin'),
      signIn,
      signUp,
      signInAdmin,
      claimFirstAdmin,
      signOut,
      refreshUser,
      setUserDirectly: setUser,
      toggleFavorite,
    }),
    [
      user,
      token,
      favoriteIds,
      signIn,
      signUp,
      signInAdmin,
      claimFirstAdmin,
      signOut,
      refreshUser,
      toggleFavorite,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

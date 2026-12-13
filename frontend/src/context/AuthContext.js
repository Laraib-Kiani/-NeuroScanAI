
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef
} from 'react';

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';

import { io } from 'socket.io-client';
import { auth } from '../config/firebase';
import {
  registerUser,
  loginUser,
  getMe,
  clearTokenCache
} from '../utils/api';

import toast from 'react-hot-toast';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [dbUser, setDbUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const dbUserSetByAction = useRef(false);
  const socketRef = useRef(null);

  // Socket connection for real-time notifications
  useEffect(() => {
    if (!dbUser?._id) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    const socket = io(
      process.env.REACT_APP_API_URL?.replace('/api', '') ||
        'http://localhost:5000',
      {
        transports: ['websocket'],
        reconnection: true
      }
    );

    socketRef.current = socket;
    socket.emit('join-room', dbUser._id.toString());

    socket.on('prescription-ready', ({ prescriptionId }) => {
      toast.custom(
        (t) => (
          <div
            style={{
              background: 'linear-gradient(135deg,#10b981,#059669)',
              color: '#fff',
              borderRadius: 14,
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              boxShadow: '0 8px 32px rgba(16,185,129,0.35)',
              minWidth: 300,
              cursor: 'pointer'
            }}
            onClick={() => {
              window.location.href = `/prescription/${prescriptionId}`;
              toast.dismiss(t.id);
            }}
          >
            <span style={{ fontSize: 28 }}>💊</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                New Prescription Received!
              </div>
              <div style={{ fontSize: 13, opacity: 0.9 }}>
                Your doctor has sent you a prescription. Click to view.
              </div>
            </div>
          </div>
        ),
        { duration: 8000 }
      );
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [dbUser?._id]);

  // Firebase authentication state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);

      if (firebaseUser) {
        if (dbUserSetByAction.current) {
          dbUserSetByAction.current = false;
          setLoading(false);
          return;
        }

        try {
          const res = await getMe();
          setDbUser(res.data.user);
        } catch (err) {
          if (
            err.response?.status === 401 ||
            err.response?.status === 404
          ) {
            try {
              const idToken = await firebaseUser.getIdToken(false);

              const res = await registerUser({
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                name:
                  firebaseUser.displayName ||
                  firebaseUser.email.split('@')[0],
                phone: '',
                idToken
              });

              setDbUser(res.data.user);
            } catch (error) {
              console.error('Backend user registration failed:', error);
              setDbUser(null);
            }
          } else {
            console.error('Unable to fetch user:', err);
            setDbUser(null);
          }
        }
      } else {
        setDbUser(null);
      }

      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Register new user
  const register = async (email, password, name, phone) => {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const idToken = await credential.user.getIdToken(false);

    const res = await registerUser({
      uid: credential.user.uid,
      email,
      name,
      phone,
      idToken
    });

    dbUserSetByAction.current = true;
    setDbUser(res.data.user);

    return res.data.user;
  };

  // Login existing user
  const login = async (email, password) => {
    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const idToken = await credential.user.getIdToken(false);

    try {
      const res = await loginUser({
        uid: credential.user.uid,
        idToken
      });

      dbUserSetByAction.current = true;
      setDbUser(res.data.user);

      return res.data.user;
    } catch (err) {
      if (err.response?.status === 404) {
        const res = await registerUser({
          uid: credential.user.uid,
          email: credential.user.email,
          name:
            credential.user.displayName ||
            email.split('@')[0],
          phone: '',
          idToken
        });

        dbUserSetByAction.current = true;
        setDbUser(res.data.user);

        return res.data.user;
      }

      if (!err.response || err.response.status >= 500) {
        try {
          const res = await getMe();

          dbUserSetByAction.current = true;
          setDbUser(res.data.user);

          return res.data.user;
        } catch (error) {
          console.error('Unable to retrieve backend user:', error);
        }
      }

      throw err;
    }
  };

  // Send password reset email
  const resetPassword = async (email) => {
    await sendPasswordResetEmail(auth, email);
  };

  // Logout user
  const logout = async () => {
    clearTokenCache();
    await signOut(auth);

    setUser(null);
    setDbUser(null);
    dbUserSetByAction.current = false;
  };

  // Refresh backend user information
  const refreshDbUser = async () => {
    try {
      const res = await getMe();
      setDbUser(res.data.user);
    } catch (error) {
      console.error('Unable to refresh user:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        dbUser,
        loading,
        register,
        login,
        logout,
        refreshDbUser,
        resetPassword
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

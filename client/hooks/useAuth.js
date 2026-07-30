import { useEffect, useState } from 'react';
import { getStoredToken } from '../services/api.js';
import { getProfile } from '../services/userService.js';
import { currentUser } from '../utils/helpers.js';

let cachedUser = null;
let profileRequest = null;
let profileChecked = false;

const readStoredUser = () => {
  try {
    return currentUser() || null;
  } catch {
    return null;
  }
};

const saveUser = (user) => {
  cachedUser = user || null;

  if (user) {
    localStorage.setItem('user', JSON.stringify(user));
  } else {
    localStorage.removeItem('user');
  }
};

const loadProfileOnce = async () => {
  const token = getStoredToken();

  if (!token) {
    cachedUser = null;
    profileChecked = true;
    return null;
  }

  if (profileChecked && cachedUser) {
    return cachedUser;
  }

  if (profileRequest) {
    return profileRequest;
  }

  profileRequest = getProfile()
    .then(({ data }) => {
      const user = data?.user || null;

      saveUser(user);
      profileChecked = true;

      return user;
    })
    .catch((error) => {
      cachedUser = null;
      profileChecked = true;
      throw error;
    })
    .finally(() => {
      profileRequest = null;
    });

  return profileRequest;
};

export default function useAuth() {
  const token = getStoredToken();

  const [user, setUserState] = useState(() => {
    if (!cachedUser) {
      cachedUser = readStoredUser();
    }

    return cachedUser;
  });

  const [loading, setLoading] = useState(
    () => Boolean(token && !profileChecked)
  );

  useEffect(() => {
    let active = true;

    const restoreProfile = async () => {
      if (!getStoredToken()) {
        if (active) {
          setUserState(null);
          setLoading(false);
        }

        return;
      }

      try {
        const profileUser = await loadProfileOnce();

        if (active) {
          setUserState(profileUser);
        }
      } catch {
        if (active) {
          setUserState(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    const handleAuthChanged = (event) => {
      const updatedUser =
        event?.detail?.user || readStoredUser();

      saveUser(updatedUser);
      profileChecked = true;

      setUserState(updatedUser);
      setLoading(false);
    };

    const handleAuthExpired = () => {
      cachedUser = null;
      profileChecked = false;
      profileRequest = null;

      localStorage.removeItem('user');

      setUserState(null);
      setLoading(false);
    };

    const handleStorageChange = (event) => {
      if (
        event.key === 'user' ||
        event.key === 'token' ||
        event.key === 'auth' ||
        event.key === 'persist:root'
      ) {
        const updatedUser = readStoredUser();

        cachedUser = updatedUser;
        setUserState(updatedUser);
        setLoading(false);
      }
    };

    restoreProfile();

    window.addEventListener(
      'artisans:auth-changed',
      handleAuthChanged
    );

    window.addEventListener(
      'artisans:auth-expired',
      handleAuthExpired
    );

    window.addEventListener(
      'storage',
      handleStorageChange
    );

    return () => {
      active = false;

      window.removeEventListener(
        'artisans:auth-changed',
        handleAuthChanged
      );

      window.removeEventListener(
        'artisans:auth-expired',
        handleAuthExpired
      );

      window.removeEventListener(
        'storage',
        handleStorageChange
      );
    };
  }, []);

  const setUser = (updatedUser) => {
    saveUser(updatedUser);
    profileChecked = true;
    setUserState(updatedUser);

    window.dispatchEvent(
      new CustomEvent('artisans:auth-changed', {
        detail: {
          user: updatedUser,
        },
      })
    );
  };

  return {
    user,
    setUser,
    loading,
    authenticated: Boolean(token),
  };
}

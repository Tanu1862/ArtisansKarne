import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiEye, FiEyeOff, FiLock } from 'react-icons/fi';
import Empty from '../../components/common/Empty.jsx';
import Loading from '../../components/common/Loading.jsx';
import useAuth from '../../hooks/useAuth.js';
import { logout as logoutRequest } from '../../services/authService.js';
import { addAddress, changePassword, getAddresses, removeAddress, updateProfile } from '../../services/userService.js';
import { apiMessage } from '../../utils/helpers.js';

function PasswordForm() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const strength = [
    form.newPassword.length >= 8,
    /[A-Z]/.test(form.newPassword),
    /[0-9]/.test(form.newPassword),
    /[^A-Za-z0-9]/.test(form.newPassword),
  ].filter(Boolean).length;

  return (
    <form
      className="profile-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          await changePassword(form);
          setForm({ currentPassword: '', newPassword: '' });
          toast.success('Password updated');
        } catch (error) {
          toast.error(apiMessage(error, 'Unable to update password.'));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Security</h3>
      <label className="floating-field">
        <FiLock />
        <input type={showCurrent ? 'text' : 'password'} value={form.currentPassword} onChange={(event) => setForm({ ...form, currentPassword: event.target.value })} placeholder=" " required />
        <span>Current password</span>
        <button type="button" aria-label={showCurrent ? 'Hide current password' : 'Show current password'} onClick={() => setShowCurrent((value) => !value)}>
          {showCurrent ? <FiEyeOff /> : <FiEye />}
        </button>
      </label>
      <label className="floating-field">
        <FiLock />
        <input type={showNew ? 'text' : 'password'} value={form.newPassword} onChange={(event) => setForm({ ...form, newPassword: event.target.value })} placeholder=" " minLength="8" required />
        <span>New password</span>
        <button type="button" aria-label={showNew ? 'Hide new password' : 'Show new password'} onClick={() => setShowNew((value) => !value)}>
          {showNew ? <FiEyeOff /> : <FiEye />}
        </button>
      </label>
      {form.newPassword && (
        <div className={`password-strength score-${strength}`} aria-live="polite">
          <div>{[1, 2, 3, 4].map((step) => <i className={strength >= step ? 'active' : ''} key={step} />)}</div>
          <small>{strength < 2 ? 'Use 8+ characters, a number and symbol' : strength < 4 ? 'Good password' : 'Strong password'}</small>
        </div>
      )}
      <button className="button" disabled={busy}>
        {busy ? <span className="button-loader" aria-label="Updating password" /> : 'Change password'}
      </button>
    </form>
  );
}

export default function Profile() {
  const { user, setUser } = useAuth();
  const [profile, setProfile] = useState(user);
  const [profileError, setProfileError] = useState('');
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    country: '',
    type: 'both',
    isDefault: false,
  });

  const load = useCallback(async (signal) => {
    try {
      const { data: addressData } = await getAddresses(signal ? { signal } : {});
      setAddresses(Array.isArray(addressData?.addresses) ? addressData.addresses : []);
      setProfileError('');
    } catch (error) {
      if (signal?.aborted) return;
      const message = apiMessage(error, 'Unable to load profile.');
      setProfileError(message);
      toast.error(message);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    setProfile(user);
  }, [user]);

  if (profileError) {
    return <main className="wrap"><Empty title="Profile unavailable" text={profileError} action="Retry" onAction={() => load()} /></main>;
  }
  if (!profile) return <main className="wrap"><Loading text="Loading profile…" /></main>;

  return (
    <main className="wrap simple">
      <p className="eyebrow">Your Artisan’s Corner</p>
      <h1>My profile</h1>
      <form
        className="profile-form"
        onSubmit={async (event) => {
          event.preventDefault();
          try {
            const { data } = await updateProfile(profile);
            setProfile(data.user);
            localStorage.setItem('user', JSON.stringify(data.user));
            setUser(data.user);
            toast.success('Profile saved');
          } catch (error) {
            toast.error(apiMessage(error, 'Unable to save profile.'));
          }
        }}
      >
        <h3>Personal information</h3>
        <div className="form-grid">
          <input aria-label="Full name" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} required />
          <input aria-label="Email address" type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} required />
          <input aria-label="Phone number" value={profile.phone || ''} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} placeholder="Phone" />
        </div>
        <button className="button">Save changes</button>
      </form>
      <section className="profile-form">
        <h3>Addresses</h3>
        {addresses.map((address) => (
          <div className="table-card" key={address._id}>
            <b>{address.label}{address.isDefault ? ' · Default' : ''}</b>
            <p>{address.fullName}, {address.address}, {address.city}</p>
            <button type="button" aria-label={`Delete ${address.label} address`} onClick={async () => { await removeAddress(address._id); load(); }}>Delete</button>
          </div>
        ))}
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              await addAddress(form);
              setForm({ ...form, address: '', city: '', pincode: '' });
              toast.success('Address added');
              load();
            } catch (error) {
              toast.error(apiMessage(error, 'Unable to add address.'));
            }
          }}
        >
          <div className="form-grid">
            {['fullName', 'phone', 'address', 'city', 'state', 'pincode', 'country'].map((field) => (
              <input aria-label={field} key={field} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} placeholder={field} required={!['state'].includes(field)} />
            ))}
          </div>
          <button className="button">Add address</button>
        </form>
      </section>
      <PasswordForm />
      <section className="profile-form">
        <h3>Account</h3>
        <p className="intro">Logout from this account and sign in with another account.</p>
        <button
          type="button"
          className="logout-btn"
          onClick={async () => {
            try {
              await logoutRequest();
              window.location.replace('/login');
            } catch (error) {
              toast.error(apiMessage(error, 'Unable to sign out.'));
            }
          }}
        >
          🚪 Logout
        </button>
      </section>
    </main>
  );
}

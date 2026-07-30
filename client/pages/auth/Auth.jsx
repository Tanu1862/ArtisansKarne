import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { toast } from 'react-hot-toast';
import {
  FiArrowRight,
  FiCheck,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiShield,
  FiShoppingBag,
  FiUser,
} from 'react-icons/fi';
import { setCart } from '../../redux/cartSlice.js';
import { forgotPassword, login as loginRequest, register as registerRequest, resetPassword, } from '../../services/authService.js';
import { addCartItem, getCart } from '../../services/cartService.js';
import store from '../../store/store.js';
import { cartItems } from '../../utils/cartHelpers.js';
import { apiMessage } from '../../utils/helpers.js';

export default function Auth({ mode = 'login' }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [registerStep, setRegisterStep] = useState(1);
  const [accountRole, setAccountRole] = useState(
    searchParams.get('role') === 'seller' ? 'seller' : 'buyer',
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const dispatch = useDispatch();
  const isRegister = mode === 'register';
  const isForgot = mode === 'forgot';
  const isReset = mode === 'reset';
  const passwordScore = [
    form.password.length >= 8,
    /[A-Z]/.test(form.password),
    /[0-9]/.test(form.password),
    /[^A-Za-z0-9]/.test(form.password),
  ].filter(Boolean).length;

  const mergeGuest = async () => {
    const guest = store.getState().cart.items;
    if (!guest.length) return;
    for (const item of guest) await addCartItem(item.productId, item.quantity);
    const { data } = await getCart();
    dispatch(setCart(cartItems(data.cart)));
    localStorage.removeItem('ac-cart');
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (isForgot) {
        const { data } = await forgotPassword(form.email);
        toast.success(data.message);
        if (data.resetToken) navigate(`/reset-password?token=${encodeURIComponent(data.resetToken)}`);
        return;
      }
      if (isReset) {
        await resetPassword(searchParams.get('token'), form.password);
        toast.success('Password updated');
        navigate('/login', { replace: true });
        return;
      }
      const auth = isRegister
        ? await registerRequest({
            ...form,
            role: accountRole,
          })
        : await loginRequest({ email: form.email, password: form.password });
      if (auth.user.role === 'buyer') {
        await mergeGuest();
      }
      toast.success(isRegister ? 'Account created' : 'Welcome back');
      if (auth.user.role === 'seller') {
        navigate('/dashboard', { replace: true });
      } else if (auth.user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (error) {
      toast.error(apiMessage(error, 'Unable to authenticate.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <aside aria-label="Artisan marketplace introduction">
        <img
          src="https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1400&q=85"
          alt="Artisan shaping a handmade piece in a sunlit studio"
        />
        <div className="auth-story">
          <span className="auth-story-icon"><FiShoppingBag /></span>
          <p className="eyebrow">Made with meaning</p>
          <h2>Discover pieces that carry a human story.</h2>
          <ul>
            <li><FiCheck /> Curated independent makers</li>
            <li><FiCheck /> Secure, protected checkout</li>
            <li><FiCheck /> Thoughtful goods for every day</li>
          </ul>
        </div>
      </aside>

      <section>
        <Link className="brand" to="/">artisan’s <i>corner</i></Link>
        <div className="auth-card">
          <p className="eyebrow">Welcome to Artisan’s Corner</p>
          <h1>{isRegister ? 'Create your account' : isForgot || isReset ? 'Reset your password' : 'Welcome back'}</h1>
          <p>{isRegister ? 'Join a marketplace built around independent creativity.' : isForgot ? 'Enter your email and we’ll help you get back in.' : isReset ? 'Choose a strong new password for your account.' : 'Sign in to continue to your saved finds and orders.'}</p>

          {isRegister && (
            <div className="registration-progress" aria-label="Registration progress">
              <span className="active"><b>1</b> Account type</span>
              <i />
              <span className={registerStep === 2 ? 'active' : ''}><b>2</b> Your details</span>
            </div>
          )}

          {isRegister && registerStep === 1 && (
            <div className="role-step">
              <button className={accountRole === 'buyer' ? 'selected' : ''} type="button" onClick={() => setAccountRole('buyer')}>
                <FiShoppingBag />
                <span><b>I’m here to shop</b><small>Discover and collect one-of-a-kind handmade goods.</small></span>
                <i>{accountRole === 'buyer' && <FiCheck />}</i>
              </button>
              <button className={accountRole === 'seller' ? 'selected' : ''} type="button" onClick={() => setAccountRole('seller')}>
                <FiUser />
                <span><b>I’m here to sell</b><small>Build your storefront and reach thoughtful shoppers.</small></span>
                <i>{accountRole === 'seller' && <FiCheck />}</i>
              </button>
              <button className="button role-continue" type="button" onClick={() => setRegisterStep(2)}>
                Continue <FiArrowRight />
              </button>
            </div>
          )}

          {!isForgot && !isReset && (!isRegister || registerStep === 2) && (
            <>
              <div className="social-auth">
                <button type="button" onClick={() => toast('Google sign-in is coming soon.')}>
                  <b>G</b> Continue with Google
                </button>
                <button type="button" onClick={() => toast('Apple sign-in is coming soon.')}>
                  <b>●</b> Continue with Apple
                </button>
              </div>
              <div className="auth-divider"><span>or continue with email</span></div>
            </>
          )}

          {(!isRegister || registerStep === 2) && <form onSubmit={submit}>
            {isRegister && (
              <label className="floating-field">
                <FiUser />
                <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder=" " required />
                <span>Full name</span>
              </label>
            )}
            {!isReset && (
              <label className="floating-field">
                <FiMail />
                <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder=" " required />
                <span>Email address</span>
              </label>
            )}
            {!isForgot && (
              <label className="floating-field">
                <FiLock />
                <input type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder=" " minLength="8" required />
                <span>{isReset ? 'New password' : 'Password'}</span>
                <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </label>
            )}
            {(isRegister || isReset) && form.password && (
              <div className={`password-strength score-${passwordScore}`}>
                <div>{[1, 2, 3, 4].map((step) => <i className={passwordScore >= step ? 'active' : ''} key={step} />)}</div>
                <small>{passwordScore < 2 ? 'Use 8+ characters, a number and symbol' : passwordScore < 4 ? 'Good password' : 'Strong password'}</small>
              </div>
            )}
            {isRegister && (
              <label className="terms-check">
                <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} required />
                <span>I agree to the Terms of Service and Privacy Policy.</span>
              </label>
            )}
            {mode === 'login' && <Link className="forgot" to="/forgot-password">Forgot password?</Link>}
            <button className="button" disabled={busy}>
              {busy ? <span className="button-loader" /> : isRegister ? 'Create account' : isForgot ? 'Send reset link' : isReset ? 'Update password' : 'Sign in'} {!busy && <FiArrowRight />}
            </button>
          </form>}
          {!isForgot && !isReset && (
            <p className="switch">
              {isRegister && registerStep === 2 && <button type="button" onClick={() => setRegisterStep(1)}>← Change account type</button>}
              {isRegister && registerStep === 2 && <br />}
              {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
              <Link to={mode === 'login' ? '/register' : '/login'}>
                {mode === 'login' ? 'Create an account' : 'Sign in'}
              </Link>
            </p>
          )}
          {(isForgot || isReset) && <p className="switch"><Link to="/login">← Back to sign in</Link></p>}
          <p className="auth-safe"><FiShield /> Your information is encrypted and secure.</p>
        </div>
      </section>
    </main>
  );
}

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createStore } from '../../services/storeService.js';
import useAuth from '../../hooks/useAuth.js';

export default function BecomeSeller() {
  const navigate = useNavigate();
  const { user, loading, authenticated } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    phone: '',
    email: '',
    city: '',
    state: '',
    country: 'India',
    postalCode: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!authenticated || !user) {
      navigate('/login', {
        replace: true,
        state: {
          from: '/become-seller',
        },
      });
      return;
    }

    if (user.role === 'seller') {
      navigate('/dashboard', {
        replace: true,
      });
    }

    if (user.role === 'admin') {
      navigate('/admin', {
        replace: true,
      });
    }
  }, [authenticated, loading, navigate, user]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const storeName = formData.name.trim();

    if (storeName.length < 3) {
      setError('Store name must contain at least 3 characters.');
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        name: storeName,
        description: formData.description.trim(),
        contact: {
          phone: formData.phone.trim(),
          email: formData.email.trim() || user?.email || '',
        },
        address: {
          city: formData.city.trim(),
          state: formData.state.trim(),
          country: formData.country.trim(),
          postalCode: formData.postalCode.trim(),
        },
      };

      const response = await createStore(payload);
      const responseData = response?.data || {};
      const updatedUser = responseData.user;

      if (!updatedUser) {
        throw new Error(
          'Store was created, but the seller account was not updated.'
        );
      }

      localStorage.setItem(
        'user',
        JSON.stringify(updatedUser)
      );

      window.dispatchEvent(
        new CustomEvent('artisans:auth-changed', {
          detail: {
            user: updatedUser,
          },
        })
      );

      navigate('/dashboard', {
        replace: true,
      });
    } catch (requestError) {
      const message =
        requestError?.response?.data?.message ||
        requestError?.message ||
        'Unable to create your store. Please try again.';

      if (
        requestError?.response?.status === 409 &&
        message.toLowerCase().includes('already have a store')
      ) {
        try {
          const sellerUser = {
            ...user,
            role: 'seller',
          };

          localStorage.setItem(
            'user',
            JSON.stringify(sellerUser)
          );

          window.dispatchEvent(
            new CustomEvent('artisans:auth-changed', {
              detail: {
                user: sellerUser,
              },
            })
          );

          navigate('/dashboard', {
            replace: true,
          });

          return;
        } catch {
          setError(message);
          return;
        }
      }

      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="wrap simple">
        <p>Checking your account...</p>
      </main>
    );
  }

  return (
    <main className="wrap simple">
      <p className="eyebrow">Sell with us</p>
      <h1>Open your shop</h1>

      <p className="intro">
        Create your store and start selling your handmade
        products on Artisan&apos;s Corner.
      </p>

      {error && (
        <div
          role="alert"
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: '#fee2e2',
            color: '#991b1b',
          }}
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        style={{
          display: 'grid',
          gap: '1rem',
          maxWidth: '700px',
          marginTop: '2rem',
        }}
      >
        <label>
          Store name
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Enter your store name"
            minLength={3}
            maxLength={120}
            required
          />
        </label>

        <label>
          Store description
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Tell customers about your store"
            rows={5}
          />
        </label>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
          }}
        >
          <label>
            Contact email
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder={user?.email || 'Business email'}
            />
          </label>

          <label>
            Phone number
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="Enter phone number"
            />
          </label>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '1rem',
          }}
        >
          <label>
            City
            <input
              type="text"
              name="city"
              value={formData.city}
              onChange={handleChange}
              placeholder="City"
            />
          </label>

          <label>
            State
            <input
              type="text"
              name="state"
              value={formData.state}
              onChange={handleChange}
              placeholder="State"
            />
          </label>

          <label>
            Country
            <input
              type="text"
              name="country"
              value={formData.country}
              onChange={handleChange}
              placeholder="Country"
            />
          </label>

          <label>
            Postal code
            <input
              type="text"
              name="postalCode"
              value={formData.postalCode}
              onChange={handleChange}
              placeholder="Postal code"
            />
          </label>
        </div>

        <button
          className="button"
          type="submit"
          disabled={submitting}
        >
          {submitting
            ? 'Creating your store...'
            : 'Create seller store'}
        </button>
      </form>
    </main>
  );
}

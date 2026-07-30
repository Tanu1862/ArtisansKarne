import React from "react";
import { useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import Footer from './components/layout/Footer.jsx';
import Header from './components/layout/Header.jsx';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import AppRoutes from './routes/AppRoutes.jsx';

export default function App() {
  const { pathname } = useLocation();
  const workspace = pathname.startsWith('/dashboard') || pathname.startsWith('/admin');

  return (
    <>
      {!workspace && <Header />}
      <AnimatePresence mode="wait">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          <ErrorBoundary key={pathname}>
            <AppRoutes />
          </ErrorBoundary>
        </motion.div>
      </AnimatePresence>
      {!workspace && <Footer />}
      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 3500,
          style: {
            borderRadius: '14px',
            padding: '14px 16px',
            boxShadow: '0 18px 50px rgba(15, 23, 42, .16)',
          },
        }}
      />
    </>
  );
}

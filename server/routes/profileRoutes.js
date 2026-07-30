import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { addAddress, changePassword, deleteAddress, getAddresses, updateAddress, updateProfile } from '../controllers/profileController.js';

const router = express.Router();
router.use(protect);
router.patch('/me', updateProfile);
router.patch('/me/password', changePassword);
router.get('/me/addresses', getAddresses);
router.post('/me/addresses', addAddress);
router.patch('/me/addresses/:id', updateAddress);
router.delete('/me/addresses/:id', deleteAddress);
export default router;

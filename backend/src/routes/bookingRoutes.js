import { Router } from 'express';
import {
  createBooking,
  deleteBooking,
  downloadAllAttachmentsZip,
  downloadAttachment,
  getBookingById,
  searchBookings,
  updateBooking,
} from '../controllers/bookingController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadTicketPdfs } from '../middleware/upload.js';

const router = Router();

router.use(requireAuth);

router.get('/', searchBookings);
router.post('/', uploadTicketPdfs, createBooking);
router.get('/:id', getBookingById);
router.put('/:id', uploadTicketPdfs, updateBooking);
router.get('/:id/attachments/download', downloadAttachment);
router.get('/:id/attachments/zip', downloadAllAttachmentsZip);
router.delete('/:id', requireRole('ADMIN'), deleteBooking);

export default router;

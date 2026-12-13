import { Router } from 'express';
import {
  createUser,
  listUsers,
  updateUser,
} from '../controllers/authController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createUserSchema, updateUserSchema } from '../validators/authValidator.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/', listUsers);
router.post('/', validateBody(createUserSchema), createUser);
router.put('/:id', validateBody(updateUserSchema), updateUser);

export default router;

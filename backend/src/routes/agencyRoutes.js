import { Router } from 'express';
import {
  createAgency,
  getAgencyById,
  listAgencies,
  searchAgenciesAutocomplete,
  updateAgency,
} from '../controllers/agencyController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { agencySchema, updateAgencySchema } from '../validators/agencyValidator.js';

const router = Router();

router.use(requireAuth);

router.get('/', listAgencies);
router.get('/search', searchAgenciesAutocomplete);
router.get('/:id', getAgencyById);
router.post('/', validateBody(agencySchema), createAgency);
router.put('/:id', requireRole('ADMIN'), validateBody(updateAgencySchema), updateAgency);

export default router;

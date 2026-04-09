import express from 'express';
import { saveToken, getGeneratedToken, updateToken, getSales, addSalesData, deleteToken } from '../Controllers/TokenController.js';
import { forbidRoles } from '../Middlewares/RoleMiddleware.js';

const router = express.Router();

router.post('/save-token', saveToken);
router.get('/view-token-detail', getGeneratedToken);
router.put('/update-token/:id', forbidRoles('Receptionist'), updateToken);
router.delete('/delete-token/:id', forbidRoles('Receptionist'), deleteToken);
router.get('/get_sales', getSales);
router.post('/postsales', addSalesData);

export default router;

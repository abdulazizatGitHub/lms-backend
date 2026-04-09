import express from 'express';
import rateLimit from 'express-rate-limit';
import verifyToken from '../Middlewares/Verifytoken.js';
import StaffService from '../Services/StaffService.js';
import * as StaffController from '../Controllers/StaffController.js';
import { formatResponse } from '../Utils/responseHelper.js';

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 failed attempts per 15 min (enterprise standard)
    skipSuccessfulRequests: true, // Only count failed attempts
    standardHeaders: true, // Return RateLimit-* headers
    legacyHeaders: false,
    message: { message: "Too many login attempts. Please try again after 15 minutes.", statusCode: 429 },
    // Uses default keyGenerator which is IPv6-safe
});

// Public Routes
router.post('/login', loginLimiter, StaffController.login);
router.post('/refresh', StaffController.refreshToken);
router.post('/logout', StaffController.logout);

// Protected Routes
router.get('/me', verifyToken, async (req, res, next) => {
    try {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ message: "Not authenticated" });
        }

        const staff = await StaffService.getStaffById(req.user.id);
        
        if (!staff) {
            return res.status(404).json({ message: "User no longer exists" });
        }

        res.status(200).json({ 
            user: formatResponse(staff), 
            role: staff.role 
        });
    } catch (error) {
        next(error);
    }
});

export default router;

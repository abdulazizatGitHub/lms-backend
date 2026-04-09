import StaffService from "../Services/StaffService.js";
import AuthService from "../Services/AuthService.js";
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import cloudinary from "../Cloudinaryconfig.js";
import { formatResponse } from "../Utils/responseHelper.js";

export const staffRegistration = async (req, res, next) => {
    try {
        const { name, fatherName, gender, dateOfBirth, role, shift, contactNumber, cnic, address, email } = req.body;
        const performedBy = req.user?.empId || req.user?.id || 'system';

        if (req.user && req.user.role === 'Admin') {
            if (role === 'SuperAdmin' || role === 'Admin') {
                return res.status(403).json({ message: 'Admin cannot create SuperAdmin or Admin accounts.' });
            }
        }

        const existingStaff = await StaffService.findExistingStaff(contactNumber, cnic, email);
        if (existingStaff) {
            return res.status(400).json({ message: 'User Already Exists' });
        }

        const imageupload = await cloudinary.uploader.upload(req.file.path, {
            folder: "staffImages",
        });

        const empId = `LMS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const plaintextPassword = crypto.randomBytes(4).toString('hex');
        const hashedPassword = await bcrypt.hash(plaintextPassword, 10);

        await StaffService.createStaff({
            name, fatherName, gender, dateOfBirth, role, shift, contactNumber, cnic, address, email,
            imagePublicId: imageupload.public_id,
            imageUrl: imageupload.secure_url,
            empId,
            password: hashedPassword,
            forcePasswordChange: true
        }, performedBy);

        res.status(201).json({ 
            message: 'Staff registered successfully',
            empId,
            temporaryPassword: plaintextPassword 
        });

    } catch (error) {
        next(error);
    }
};

export const getStaffDetais = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const { staff, total } = await StaffService.getAllStaff(skip, limit);

        res.status(200).json({
            staffDetails: formatResponse(staff),
            totalPages: Math.ceil(total / limit),
            currentPage: page,
            totalCount: total
        });
    } catch (error) {
        next(error);
    }
}

export const login = async (req, res, next) => {
    const username = req.body.username?.trim();
    const password = req.body.password?.trim();

    try {
        if (!username || !password) {
            return res.status(400).json({ message: 'Username and password are required' });
        }

        const staff = await StaffService.findStaffByCredentials(username);
        if (!staff) {
            return res.status(401).json({ message: 'Invalid username or password' });
        }

        const isMatch = await bcrypt.compare(password, staff.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid username or password' });
        }

        // Create session + sign both tokens atomically (no require() needed)
        const { accessToken, refreshToken } = await AuthService.createLoginTokens(staff, {
            userAgent: req.get('User-Agent'),
            ipAddress: req.ip,
        });

        const sanitizedStaff = formatResponse(staff);
        delete sanitizedStaff.password;

        AuthService.setAuthCookies(res, accessToken, refreshToken);
        res.status(200).json({ user: sanitizedStaff, role: staff.role });
    } catch (error) {
        next(error);
    }
};

export const refreshToken = async (req, res) => {
    const cookies = req.cookies;
    if (!cookies?.refreshToken) {
        return res.status(401).json({ message: 'Refresh token is required', code: 'NO_REFRESH_TOKEN' });
    }

    try {
        // rotateTokens handles decode, validate, revoke-old, create-new atomically
        const { newRefreshToken, staffId } = await AuthService.rotateTokens(
            cookies.refreshToken,
            { userAgent: req.get('User-Agent'), ipAddress: req.ip }
        );

        const staff = await StaffService.getStaffById(staffId);
        if (!staff) {
            return res.status(404).json({ message: 'Staff not found' });
        }

        const newAccessToken = AuthService.signAccessToken(staff);
        AuthService.setAuthCookies(res, newAccessToken, newRefreshToken);
        res.status(200).json({ message: 'Token refreshed successfully' });
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Refresh token has expired', code: 'REFRESH_TOKEN_EXPIRED' });
        }
        res.status(403).json({ message: 'Invalid refresh token', code: 'INVALID_REFRESH_TOKEN' });
    }
};

export const logout = async (req, res) => {
    try {
        const cookies = req.cookies;
        if (!cookies?.refreshToken) {
            AuthService.clearAuthCookies(res);
            return res.status(200).json({ message: 'Logged out successfully' });
        }

        // Decode to get sessionId
        const decoded = jwt.verify(cookies.refreshToken, process.env.REFRESH_TOKEN_SECRET);
        const { sessionId } = decoded;

        // Revoke the session
        if (sessionId) {
            await AuthService.revokeSession(sessionId);
        }

        AuthService.clearAuthCookies(res);
        res.status(200).json({ message: 'Logged out successfully' });
    } catch (error) {
        // Even if token is invalid, clear cookies
        AuthService.clearAuthCookies(res);
        res.status(200).json({ message: 'Logged out successfully' });
    }
};

export const changePassword = async (req, res, next) => {
    try {
        // CRITICAL SECURITY FIX: userId ONLY from verified JWT, never from req.body
        const userId = req.user?.id;
        const newPassword = req.body.newPassword?.trim();
        const performedBy = req.user?.empId || req.user?.id;

        if (!userId) {
            return res.status(401).json({ message: "Authentication required" });
        }

        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters" });
        }

        // Increase bcrypt cost for security
        const hashedPassword = await bcrypt.hash(newPassword, 12);
        await StaffService.updateStaff(userId, {
            password: hashedPassword,
            forcePasswordChange: false
        }, performedBy);

        // Revoke all other sessions on password change (security best practice)
        await AuthService.revokeAllSessions(userId);

        res.status(200).json({ message: "Password changed successfully" });
    } catch (error) {
        next(error);
    }
};

export const deleteStaffData = async (req, res, next) => {
    try {
        const performedBy = req.user?.empId || req.user?.id || 'system';
        const staffData = await StaffService.getStaffById(req.params.id);

        if (!staffData) {
            return res.status(404).send("Staff data not found.");
        }

        if (staffData.imagePublicId) {
            await cloudinary.uploader.destroy(staffData.imagePublicId);
        }

        await StaffService.deleteStaff(req.params.id, performedBy);
        res.status(200).send("Staff data deleted successfully.");
    } catch (error) {
        next(error);
    }
};

export const updateStaff = async (req, res, next) => {
    try {
      const { id } = req.params;
      const performedBy = req.user?.empId || req.user?.id || 'system';
      const updatedStaff = await StaffService.updateStaff(id, req.body, performedBy);
  
      res.status(200).json(formatResponse(updatedStaff));
    } catch (error) {
      next(error);
    }
};

export const resetStaffPassword = async (req, res, next) => {
    try {
        const { id } = req.params;
        const performedBy = req.user?.empId || req.user?.id || 'system';

        const staff = await StaffService.getStaffById(id);
        if (!staff) {
            return res.status(404).json({ message: "Staff not found" });
        }

        const plaintextPassword = crypto.randomBytes(4).toString('hex');
        const hashedPassword = await bcrypt.hash(plaintextPassword, 10);

        await StaffService.updateStaff(id, { 
            password: hashedPassword, 
            forcePasswordChange: true 
        }, performedBy);

        res.status(200).json({ 
            message: "Password reset successfully", 
            temporaryPassword: plaintextPassword 
        });
    } catch (error) {
        next(error);
    }
};

export const getStaffDetailsByRole = async (_req, res, next) => {
    try {
        const staffDetails = await StaffService.getStaffByRole('Receptionist');
        res.status(200).json(formatResponse(staffDetails));
    } catch (error) {
        next(error);
    }
}

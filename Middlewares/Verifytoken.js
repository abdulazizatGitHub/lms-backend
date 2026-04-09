import jwt from 'jsonwebtoken';

const verifyToken = (req, res, next) => {
  const token = req.cookies.accessToken || (req.headers.authorization?.split(' ')[1]);

  if (!token) {
    return res.status(401).json({
      message: 'Authentication required.',
      code: 'NO_TOKEN',
      statusCode: 401,
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    // Distinguish between expired and invalid tokens
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Token expired.',
        code: 'TOKEN_EXPIRED',
        statusCode: 401,
      });
    }
    return res.status(401).json({
      message: 'Invalid token.',
      code: 'TOKEN_INVALID',
      statusCode: 401,
    });
  }
};

export default verifyToken;

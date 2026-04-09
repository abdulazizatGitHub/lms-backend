export const formatResponse = (data) => {
  if (Array.isArray(data)) {
    return data.map(item => formatResponse(item));
  }

  if (typeof data !== 'object' || data === null || (data instanceof Date)) {
    return data;
  }

  const formatted = { ...data };
  
  if (formatted.id && !formatted._id) {
    formatted._id = formatted.id;
  }

  for (const key in formatted) {
    const val = formatted[key];
    if (val === null || val === undefined) continue;

    // Detect Prisma Decimal (either through constructor or internal structure)
    if (
      val.constructor?.name === 'Decimal' || 
      (typeof val === 'object' && val.s !== undefined && val.d !== undefined)
    ) {
      // Use .toFixed() if available (decimal.js), otherwise toString()
      const numericStr = typeof val.toFixed === 'function' ? val.toFixed() : val.toString();
      const parsed = Number(numericStr);
      
      // If toString() returned "[object Object]", fall back to manual reconstruction
      if (isNaN(parsed) || numericStr === "[object Object]") {
        if (Array.isArray(val.d) && val.e !== undefined) {
          // Simplest fallback for common Prisma Decimal structure
          formatted[key] = (val.s || 1) * (val.d[0] * Math.pow(10, val.e));
        } else {
          formatted[key] = 0;
        }
      } else {
        formatted[key] = parsed;
      }
    } else if (typeof val === 'bigint') {
      formatted[key] = val.toString();
    } else if (typeof val === 'object' && !(val instanceof Date)) {
      // Deep formatting for nested objects (relations)
      formatted[key] = formatResponse(val);
    }
  }

  return formatted;
};

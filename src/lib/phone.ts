import { z } from "zod";

/** Indian mobile number, stored as 10 digits. Accepts spaces, dashes and a +91, 91 or 0 prefix. */
export const indianMobile = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number."));

import { z } from "zod";
export const monthCloseSchema = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), confirmReclose: z.boolean().optional() });

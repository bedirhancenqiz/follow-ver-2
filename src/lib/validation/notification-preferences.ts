import { z } from "zod";

export const digestModeSchema = z.enum(["INSTANT", "DAILY", "OFF"]);

export const notificationPreferencesSchema = z.object({
  emailOnAssigned: z.boolean(),
  emailOnMentioned: z.boolean(),
  emailOnStatusChanged: z.boolean(),
  emailOnDueSoon: z.boolean(),
  emailOnMessage: z.boolean(),
  digestMode: digestModeSchema,
  digestHour: z.coerce.number().int().min(0).max(23),
});

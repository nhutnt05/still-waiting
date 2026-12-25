// Scheduled jobs (docs/02 §5). docs/scheduling/cron-jobs.mdx:
// "crons.daily("send reminder", { hourUTC: 17 }, internal.emails.send);"
import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// S4: one long-stay dog a day to every iMessage chat that opted in.
crons.daily("dog-of-the-day", { hourUTC: 16, minuteUTC: 0 }, internal.photon.dogOfTheDay.sendAll);

// Daily re-check of every waiting dog's listing (docs/02 §5): adopted / gone ribbons.
crons.daily("adopted-check", { hourUTC: 14, minuteUTC: 0 }, internal.adopted.checkAll);

export default crons;

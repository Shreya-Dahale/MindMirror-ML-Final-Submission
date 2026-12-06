import { getCalendarMonthData } from "../services/calendar.js";

export function createCalendarController({ store }) {
  return {
    async getCalendar(req, res, next) {
      try {
        const month = String(req.query.month || new Date().toISOString().slice(0, 7));
        if (!/^\d{4}-\d{2}$/.test(month)) {
          return res.status(400).json({ error: "Query parameter 'month' must be YYYY-MM." });
        }

        const user = await store.findUserById(req.authUser.userId);
        if (!user) {
          return res.status(404).json({ error: "User not found." });
        }

        const data = await getCalendarMonthData(store, user._id, month, user.timezone);
        return res.json(data);
      } catch (err) {
        return next(err);
      }
    },
  };
}

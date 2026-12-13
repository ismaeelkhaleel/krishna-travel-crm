import { Agency } from '../models/Agency.js';
import { Booking } from '../models/Booking.js';
import { localStorageService } from '../services/localStorageService.js';
import { toUtcMidnight } from '../utils/dateUtils.js';

export async function getDashboardStats(_req, res, next) {
  try {
    const todayUtc = toUtcMidnight(new Date());
    const sevenDaysAgo = new Date(todayUtc.getTime());
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

    const activeFilter = { deletionStatus: 'ACTIVE' };

    const [
      totalBookings,
      totalAgencies,
      totalB2BBookings,
      totalB2CBookings,
      recentBookings,
      upcomingTravelBookings,
      activityRaw,
    ] = await Promise.all([
      Booking.countDocuments(activeFilter),
      Agency.countDocuments(),
      Booking.countDocuments({ ...activeFilter, bookingType: 'B2B' }),
      Booking.countDocuments({ ...activeFilter, bookingType: 'B2C' }),
      Booking.find(activeFilter)
        .populate('agencyId', 'agencyName agencyCode mobileNumber')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Booking.find({
        ...activeFilter,
        travelDate: { $gte: todayUtc },
      })
        .populate('agencyId', 'agencyName agencyCode')
        .sort({ travelDate: 1 })
        .limit(6)
        .lean(),
      Booking.aggregate([
        {
          $match: {
            deletionStatus: 'ACTIVE',
            createdAt: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const activityMap = new Map(activityRaw.map((item) => [item._id, item.count]));
    const bookingActivity = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(sevenDaysAgo.getTime());
      d.setUTCDate(d.getUTCDate() + i);
      const key = d.toISOString().slice(0, 10);
      bookingActivity.push({
        date: key,
        count: activityMap.get(key) || 0,
      });
    }

    return res.json({
      stats: {
        totalBookings,
        totalAgencies,
        totalB2BBookings,
        totalB2CBookings,
      },
      recentBookings,
      upcomingTravelBookings,
      bookingActivity,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getStorageUsage(_req, res, next) {
  try {
    const usage = await localStorageService.getDiskSpaceStatus();
    return res.json({ usage });
  } catch (err) {
    return next(err);
  }
}

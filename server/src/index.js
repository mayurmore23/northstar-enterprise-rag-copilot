
import "dotenv/config";

import app from "./app.js";
import { connectDB } from "./config/db.js";
import {
  Incident,
  SlaPolicy,
  Notification,
  Audit,
} from "./models/index.js";

async function slaSweep() {
  try {
    const policies = await SlaPolicy.find({ active: true });

    for (const policy of policies) {
      const due = new Date(
        Date.now() - policy.resolutionMinutes * 60000
      );

      const oldIncidents = await Incident.find({
        priority: policy.priority,
        status: { $nin: ["Resolved", "Closed"] },
        createdAt: { $lt: due },
        slaBreachedAt: null,
      }).limit(100);

      for (const incident of oldIncidents) {
        incident.slaBreachedAt = new Date();
        await incident.save();

        await Notification.create({
          user: incident.requester,
          title: "SLA breach",
          message: `Incident ${incident.title} has exceeded its resolution target.`,
        });

        await Audit.create({
          action: "sla.resolution_breached",
          entityType: "incident",
          entityId: incident._id,
          details: {
            priority: incident.priority,
          },
        });
      }
    }
  } catch (error) {
    console.error("SLA sweep:", error.message);
  }
}

async function startServer() {
  try {
    await connectDB(process.env.MONGODB_URI);

    await SlaPolicy.bulkWrite([
      {
        updateOne: {
          filter: { priority: "Critical" },
          update: {
            $setOnInsert: {
              responseMinutes: 15,
              resolutionMinutes: 240,
            },
          },
          upsert: true,
        },
      },
      {
        updateOne: {
          filter: { priority: "High" },
          update: {
            $setOnInsert: {
              responseMinutes: 60,
              resolutionMinutes: 480,
            },
          },
          upsert: true,
        },
      },
      {
        updateOne: {
          filter: { priority: "Medium" },
          update: {
            $setOnInsert: {
              responseMinutes: 240,
              resolutionMinutes: 1440,
            },
          },
          upsert: true,
        },
      },
      {
        updateOne: {
          filter: { priority: "Low" },
          update: {
            $setOnInsert: {
              responseMinutes: 480,
              resolutionMinutes: 2880,
            },
          },
          upsert: true,
        },
      },
    ]);

    setInterval(slaSweep, 60000);

    const port = Number(process.env.PORT || 5000);

    app.listen(port, () => {
      console.log(`Northstar API listening on ${port}`);
    });
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

startServer();

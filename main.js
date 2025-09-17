import fs from "fs";
import csv from "csv-parser";
import { createObjectCsvWriter } from "csv-writer";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
dotenv.config();

const INPUT_CSV = "./csail-mit-edu-grad-students.csv"; // your input CSV (format = name,email,description)
const LOG_CSV = "./email_log.csv"; // where sent logs are saved and used to not sent mail again to already sent emails (format = email,template,sent time)
const TEST_MODE = process.argv[2] === "test"; // pass "test" as arg
const TEST_EMAILS = []; // for testing (test1@example.com, test2@example.com, etc...)
const FROM_NAME = "Ashwani Gupta"; // your name
const FROM_EMAIL = process.env.EMAIL_USER; // your email


// Email templates (subject, text, html)
const templates = [
    ({ first_name }) => ({
      subject: `Quick hello from DeepVid AI`,
      text: `
  Hi ${first_name},
  
  Hope your week’s going well! I’m Ashwani, co-founder of DeepVid AI - we’re building a platform that makes creating videos, images, and music seamless in one place.
  
  We’re experimenting with LoRA training, character consistency for stories, and tools that generate ads from a single image. Still early, but moving fast and fun to build.
  
  Would love to connect if AI + startups are on your radar.
  
  Best,  
  Ashwani Gupta  
  Co-Founder – DeepVid AI
      `,
      html: `
  <p>Hi ${first_name},</p>
  <p>Hope your week’s going well! I’m <b>Ashwani</b>, co-founder of <b>DeepVid AI</b> - we’re building a platform that makes creating <b>videos, images, and music</b> seamless in one place.</p>
  <p>We’re experimenting with LoRA training, character consistency for stories, and tools that generate ads from a single image. Still early, but moving fast and fun to build.</p>
  <p>Would love to connect if AI + startups are on your radar.</p>
  <p>Best,<br/>Ashwani Gupta<br/><i>Co-Founder – DeepVid AI</i></p>
      `
    }),
    ({ first_name }) => ({
      subject: `Exploring AI + creativity`,
      text: `
  Hi ${first_name},
  
  I’m Ashwani, building DeepVid AI (deepvid.ai). Our goal is simple - make creating with AI effortless across video, images, and music.
  
  Always open to connecting with people curious about AI and startups, especially around growth and fundraising.
  
  Cheers,  
  Ashwani
      `,
      html: `
  <p>Hi ${first_name},</p>
  <p>I’m Ashwani, building <b>DeepVid AI</b> (<a href="https://deepvid.ai">deepvid.ai</a>). Our goal is simple - make creating with AI effortless across <b>video, images, and music</b>.</p>
  <p>Always open to connecting with people curious about AI and startups, especially around growth and fundraising.</p>
  <p>Cheers,<br/>Ashwani</p>
      `
    }),
    ({ first_name }) => ({
      subject: `AI + storytelling project`,
      text: `
  Hey ${first_name},
  
  Quick hello from Ashwani at DeepVid AI - we’re making it simple to create with AI across formats. 
  
  Happy to connect if you’re into AI, startups, or just curious about where this space is heading.
  
  Best,  
  Ashwani
      `,
      html: `
  <p>Hey ${first_name},</p>
  <p>Quick hello from <b>Ashwani</b> at <b>DeepVid AI</b> - we’re making it simple to create with AI across formats.</p>
  <p>Happy to connect if you’re into AI, startups, or just curious about where this space is heading.</p>
  <p>Best,<br/>Ashwani</p>
      `
    }),
    ({ first_name }) => ({
      subject: `Building DeepVid AI`,
      text: `
  Hi ${first_name},
  
  I’m Ashwani, co-founder of DeepVid AI. We’re exploring next-gen AI tools for creators and would love to exchange ideas if this sparks your interest.
  
  Thanks,  
  Ashwani
      `,
      html: `
  <p>Hi ${first_name},</p>
  <p>I’m Ashwani, co-founder of <b>DeepVid AI</b>. We’re exploring next-gen AI tools for creators and would love to exchange ideas if this sparks your interest.</p>
  <p>Thanks,<br/>Ashwani</p>
      `
    }),
  ];
  

const requiredEnv = ["SMTP_HOST", "SMTP_PORT", "EMAIL_USER", "EMAIL_PASS"];
const missingEnv = requiredEnv.filter((k) => !process.env[k]);
if (missingEnv.length > 0) {
  console.error(
    `Missing required environment variables: ${missingEnv.join(", ")}. Please set them in your .env.`
  );
  process.exit(1);
}

const smtpPort = Number(process.env.SMTP_PORT);
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: smtpPort,
  secure: smtpPort === 465,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// =================== HELPERS =================== //
function loadLog() {
  if (!fs.existsSync(LOG_CSV)) return new Set();
  const lines = fs.readFileSync(LOG_CSV, "utf8").trim().split("\n");
  return new Set(
    lines
      .map(l => (l.split(",")[0] || "").trim().toLowerCase())
  );
}

function appendLog(email, templateId) {
    const csvWriter = createObjectCsvWriter({
      path: LOG_CSV,
      header: [
        { id: "email", title: "email" },
        { id: "templateId", title: "templateId" },
        { id: "sentAt", title: "sentAt" }
      ],
      append: true
    });
    const sentAt = new Date().toISOString();
    return csvWriter.writeRecords([{ email, templateId, sentAt }]);
}
  

async function sendEmail(contact) {
  const { first_name, email } = contact;

  const templateId = Math.floor(Math.random() * templates.length);
  const { subject, text, html } = templates[templateId]({ first_name });

  const mailOptions = {
    from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
    to: email,
    subject,
    text,
    html
  };

  await transporter.sendMail(mailOptions);
  console.log(`✅ Email sent to ${email} (Template ${templateId + 1})`);
  await appendLog(email, templateId + 1);
}

// =================== MAIN =================== //
(async () => {
  const sentSet = loadLog();
  const contacts = [];

  fs.createReadStream(INPUT_CSV)
    .pipe(csv())
    .on("data", (row) => {
      const first_name = row.first_name || row.FirstName || row.name?.split(" ")[0] || "";
      const email = row.email || row.Email || "";
      const description = row.description || row.Description || "";
      if (email) contacts.push({ first_name, email, description });
    })
    .on("end", async () => {
      console.log(`Loaded ${contacts.length} contacts.`);

      const normalize = (e) => (e || "").trim().toLowerCase();
      const targetList = (TEST_MODE
        ? TEST_EMAILS.map(e => ({ first_name: "TestUser", email: e }))
        : contacts
      ).filter(c => !sentSet.has(normalize(c.email)));

      console.log(TEST_MODE
        ? `⚡ Test Mode ON - Sending to ${targetList.length} test emails.`
        : `⚡ Live Mode - Sending to ${targetList.length} unsent contacts.`);

      for (const contact of targetList) {
        try {
          const normalized = (contact.email || "").trim().toLowerCase();
          if (sentSet.has(normalized)) {
            console.log(`⏭️  Skipping already-sent: ${contact.email}`);
            continue;
          }

          await sendEmail(contact);
          sentSet.add(normalized);

          const delay = 180000 + Math.floor(Math.random() * 120000);
        //   const delay = 2000;
          console.log(`⏳ Waiting ${(delay / 60000).toFixed(1)} min before next email...`);
          await new Promise(res => setTimeout(res, delay));

        } catch (err) {
          console.error(`❌ Failed to send to ${contact.email}:`, err.message);
        }
      }

      console.log("🎯 All done!");
    });
})();

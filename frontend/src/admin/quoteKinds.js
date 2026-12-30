/**
 * The three quotations we send and the wording each one starts with. Everything can be changed in the form.
 * {client} and {valid until} are filled in when it is shown (see `fillIn`).
 */
const item = (description, details, points = []) => ({ description, details, points, quantity: "1", rate: "" });
const service = (name) => ({ name, amount: "" });
const pairs = (a, b) => (rows) => rows.map((r) => ({ [a]: r[0], [b]: r[1] }));
const weeks = pairs("period", "milestone"), shares = pairs("milestone", "share");

const SUPPORT = service("Maintenance & Support — security updates, backups and minor changes (up to 3 hours per month)");
const MONTHLY_SEO = service("Monthly SEO — local keywords, 2 blog posts, ranking report");
const PAID_TO = ["Payment by bank transfer / UPI to HaizoTech’s current account.", "A GST tax invoice will be issued against each payment received."];
const WEBSITE_ITEMS = [
  item("Public Website", "Home, About Us, Services, Portfolio, Testimonials and Contact pages; fully responsive and fast-loading", [
    "Gallery of completed work, filterable by category",
    "Enquiry form capturing the details your team needs",
    "WhatsApp chat button, click-to-call, Google Maps location and social media links",
    "On-page SEO foundation: meta tags, schema markup, sitemap, image optimisation",
  ]),
  item("Admin Panel", "Secure dashboard for the {client} team", ["Add and update pages, photos, services and testimonials without a developer", "Role-based staff logins (Admin, Staff)"]),
  item("Lead & Enquiry Management", "Every website enquiry in one place", [
    "Status pipeline: New → Contacted → Quote sent → Won / Lost",
    "Notes, follow-up dates and staff assignment per enquiry",
    "Instant email notification for every new enquiry; export to Excel",
  ]),
  item("Deployment, SEO Setup & Training", "Hosting setup, SSL, domain linking, Google Business Profile, Google Search Console and Analytics setup, automated backups and one staff training session"),
];
const WEBSITE = {
  billing: "once",
  timeline: weeks([
    ["Week 1", "Requirements discussion, sitemap and design approval; content and photos collected"],
    ["Week 2", "Website development, gallery and admin panel"],
    ["Week 3", "Lead management, content upload and testing; client review"],
    ["Week 4", "Revisions, SEO setup, go-live, staff training and handover"],
  ]),
  duration: "Estimated duration: about 4 weeks from advance payment and receipt of content.",
  payment_plan: shares([["Advance on order confirmation", "20"], ["Website design approval and staging preview", "30"], ["Go-live and final handover", "50"]]),
  payment_notes: PAID_TO,
  notes: [
    "Source code, content and data belong to {client} after full payment.",
    "Two rounds of design revisions are included; further changes are quoted separately.",
    "Features outside this scope are handled as change requests with a separate estimate.",
    "Client to provide logo, photos, service details and content within 7 days of kickoff; delays shift the timeline.",
    "30 days of free bug fixes after final handover.",
    "SEO results depend on competition; search rankings and enquiry volumes are not guaranteed.",
    "This quotation is valid until {valid until}.",
  ],
};

export const KINDS = {
  marketing: {
    label: "Digital marketing", hint: "Social media, ads and content, billed every month",
    preset: {
      billing: "monthly",
      subject: "Digital Marketing, Social Media & Paid Advertising",
      intro: "Thank you for the opportunity. Please find below our quotation for the digital marketing of {client} — planned to build your brand online, reach the right customers and bring in regular enquiries.",
      items: [
        item("Social Media Management", "Facebook and Instagram pages planned, posted and looked after", ["Monthly content calendar shared for approval", "Profile set-up, captions, hashtags and scheduled posting", "Replies to comments and messages during working hours"]),
        item("Content & Creative Design", "Posts, stories and reels in your brand style", ["Poster and carousel designs", "Short reels edited from your photos and videos", "Festival and offer creatives"]),
        item("Meta Ads (Facebook & Instagram)", "Lead and awareness campaigns", ["Audience research, ad copy and creatives", "Weekly monitoring and improvement"]),
        item("Google Ads", "Search campaigns for customers who are already looking", ["Keyword research, ad groups and conversion tracking", "Budget control and negative keywords"]),
        item("Reporting & Review", "Monthly report of reach, leads and cost per lead, with a review call"),
      ],
      optional_services: [MONTHLY_SEO, service("Website design & development"), service("Professional photo and video shoot")],
      exclusions: "ad spend (paid directly to Meta / Google), paid stock photos and videos, influencer fees, and photo or video shoots.",
      timeline: weeks([
        ["Week 1", "Kickoff, account access, brand and competitor study, content calendar"],
        ["Week 2", "Pages optimised, first creatives approved, tracking set up"],
        ["Week 3", "Posting starts and ad campaigns go live"],
        ["Week 4", "Campaign improvements, first monthly report and review call"],
      ]),
      duration: "The same cycle of planning, posting, improving and reporting repeats every month.",
      payment_plan: shares([["Advance at the start of every month", "100"]]),
      payment_notes: PAID_TO,
      notes: [
        "Ad spend is paid by {client} directly to Meta and Google and is not part of our fee.",
        "Client to provide logo, photos, offers and page access within 7 days of kickoff; delays shift the schedule.",
        "Creatives are shared for approval; two rounds of changes are included for each.",
        "Work outside this scope is quoted separately.",
        "Either side can stop the service with 30 days’ written notice.",
        "Results depend on competition, budget and offer; reach, leads and sales are not guaranteed.",
        "This quotation is valid until {valid until}.",
      ],
    },
  },
  website: {
    label: "Website & SEO", hint: "Website, admin panel and SEO, one-time price",
    preset: {
      ...WEBSITE,
      subject: "Website Design & Development, SEO & Digital Setup",
      intro: "Thank you for the opportunity. Please find below our quotation for a professional website for {client} — one that showcases your work, is easy to find on Google, and turns visitors into enquiries.",
      items: WEBSITE_ITEMS,
      optional_services: [SUPPORT, MONTHLY_SEO],
      exclusions: "domain and hosting charges (billed at actuals, approx. ₹4,000–8,000 per year), paid stock photos and professional photography.",
    },
  },
  complete: {
    label: "Website, SEO & digital marketing", hint: "Everything: one-time website, monthly services listed beside it",
    preset: {
      ...WEBSITE,
      subject: "Website Design & Development, SEO & Digital Marketing",
      intro: "Thank you for the opportunity. Please find below our quotation for a professional website for {client} — one that showcases your work, turns visitors into enquiries, and is supported by SEO and digital marketing that bring those visitors in.",
      items: WEBSITE_ITEMS,
      optional_services: [SUPPORT, MONTHLY_SEO, service("Google and Meta Ads"), service("Digital Business Marketing")],
      exclusions: "domain and hosting charges (billed at actuals, approx. ₹4,000–8,000 per year), Meta/Google ad spend, paid stock photos and professional photography.",
    },
  },
};

export const fillIn = (text, client, validUntil) =>
  String(text || "").replaceAll("{client}", client || "your business").replaceAll("{valid until}", validUntil || "the date agreed");
